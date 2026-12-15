import WebSocket from 'ws'
import { Duplex } from 'node:stream'
import type { Socket } from 'node:net'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { cli, refreshCli } from './platform'
import type { Feed, Job, Phase } from '../shared'

type Status = { type: string; activeFlags?: string[] }
type Thread = { id: string; name?: string; preview?: string; updatedAt: number; status?: Status }
type Turn = { id: string; status: string; completedAt?: number | null }
type Reply = { data?: unknown[]; thread?: Thread }
type Wire = {
  method?: string
  params?: { threadId?: string; status?: Status; turn?: Turn }
  id?: number
  result?: Reply
  error?: unknown
}
type Mode = 'proxy' | 'stdio' | 'socket'
// Only expose our own diagnostics. Protocol errors and CLI stderr may contain
// private thread data, account information or local file paths.
class ConnectionIssue extends Error {}
class MissingMethod extends ConnectionIssue {}
function explain(error: unknown) {
  return error instanceof ConnectionIssue
    ? error.message
    : 'Codex와 통신하지 못했어요. 다시 연결해 주세요.'
}
type Slot = { resolve: (v: Reply) => void; reject: (error?: Error) => void; alarm: NodeJS.Timeout }
type Row = Job & { updated: number; turn?: string; checked: number }

const priority: Phase[] = [
  'approval',
  'input',
  'working',
  'failed',
  'completed',
  'idle',
  'interrupted',
  'history',
]
function phase(status?: Status): Phase {
  if (status?.type === 'active') {
    if (status.activeFlags?.includes('waitingOnApproval')) return 'approval'
    if (status.activeFlags?.includes('waitingOnUserInput')) return 'input'
    return 'working'
  }
  if (status?.type === 'systemError') return 'failed'
  return status?.type === 'idle' ? 'idle' : 'history'
}
function toRow(t: Thread): Row {
  const title =
    [t.name, t.preview]
      .find((s) => typeof s === 'string' && s.trim())
      ?.replace(/\s+/g, ' ')
      .slice(0, 90) || t.id.slice(0, 8)
  return { id: t.id, title, phase: phase(t.status), updated: t.updatedAt, checked: 0 }
}
const active = (p: Phase) => ['approval', 'input', 'working'].includes(p)

// One transport per connection. Never reply to incoming server requests, start
// a turn, subscribe through resume, or request the body of a conversation.
class Link {
  private pending = new Map<number, Slot>()
  private sequence = 0
  private stage = 'Codex 실행'
  private launchError?: ConnectionIssue
  private ended = false
  private sendLine!: (s: string) => void
  private dispose = () => {}
  constructor(
    private notify: (m: Wire) => void,
    private lost: (issue: ConnectionIssue) => void,
  ) {}
  private read = (line: string) => {
    if (this.ended) return
    let m: Wire
    try {
      m = JSON.parse(line)
    } catch {
      return
    }
    if (!m || typeof m !== 'object') return
    if (m.method) {
      if (m.id === undefined) this.notify(m)
      return
    }
    if (typeof m.id !== 'number') return
    const slot = this.pending.get(m.id)
    if (!slot) return
    clearTimeout(slot.alarm)
    this.pending.delete(m.id)
    if ((m.error as { code?: number } | undefined)?.code === -32601)
      slot.reject(
        new MissingMethod('Codex CLI가 이 요청을 지원하지 않아요. 최신 버전을 사용해 주세요.'),
      )
    else if (m.error || !m.result) slot.reject()
    else slot.resolve(m.result)
  }
  async open(mode: Mode, port: number, selected: string) {
    const fail = (err?: unknown) => {
      if (!this.ended) {
        this.close()
        const code = (err as NodeJS.ErrnoException | undefined)?.code
        const reason =
          code === 'EACCES' || code === 'EPERM'
            ? 'Codex CLI 실행 권한이 없어요.'
            : code === 'ENOENT'
              ? 'Codex CLI 실행 파일이 없어졌어요. 자동 찾기를 눌러 주세요.'
              : mode === 'socket'
                ? '지정한 로컬 포트에 연결할 수 없어요.'
                : this.stage + ' 중 연결이 끊겼어요. CLI 설치와 설정을 확인해 주세요.'
        this.lost(this.launchError ?? new ConnectionIssue(reason))
      }
    }
    let stream: Duplex | undefined
    if (mode !== 'socket') {
      const found = await cli(selected)
      if (this.ended) return
      if (!found)
        throw new ConnectionIssue(
          selected
            ? '선택한 Codex 파일을 찾지 못했어요. 자동 찾기를 눌러 주세요.'
            : 'Codex CLI를 찾지 못했어요. 설치된 CLI를 직접 선택해 주세요.',
        )
      const { exe, env } = found
      const child = spawn(exe, mode === 'proxy' ? ['app-server', 'proxy'] : ['app-server'], {
        env,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
        cwd: process.env.USERPROFILE || process.env.HOME,
      })
      child.stderr.on('data', (chunk: Buffer) => {
        if (
          /failed to (load|parse) (config|configuration)|error loading config/i.test(chunk.toString())
        )
          this.launchError = new ConnectionIssue(
            'Codex 설정을 불러오지 못했어요. config.toml을 확인해 주세요.',
          )
      })
      child.stderr.on('error', fail)
      child.once('error', fail).once('close', fail)
      child.stdin.on('error', fail)
      child.stdout.on('error', fail)
      this.dispose = () => {
        child.stdin.end()
        child.kill()
      }
      if (mode === 'stdio') {
        const lines = createInterface({ input: child.stdout })
        lines.on('line', this.read)
        lines.on('error', fail)
        this.sendLine = (s) => {
          child.stdin.write(s + '\n')
        }
        const stop = this.dispose
        this.dispose = () => {
          lines.close()
          stop()
        }
      } else {
        // The CLI proxy relays raw control-socket bytes, including the HTTP
        // upgrade. Only a standalone stdio server speaks newline JSON.
        stream = Duplex.from({ readable: child.stdout, writable: child.stdin })
        stream.on('error', fail)
      }
    }
    if (mode !== 'stdio') {
      const socket = new WebSocket(stream ? 'ws://localhost/rpc' : 'ws://127.0.0.1:' + port, {
        createConnection: stream ? () => stream as Socket : undefined,
        perMessageDeflate: false,
        maxPayload: 8 * 1024 * 1024,
      })
      const stop = this.dispose
      this.dispose = () => {
        socket.terminate()
        stop()
      }
      this.sendLine = (s) => socket.send(s)
      socket.on('message', (data) => this.read(data.toString()))
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject()
          fail()
        }, 7000)
        socket.once('open', () => {
          clearTimeout(timeout)
          resolve()
        })
        const abort = () => {
          clearTimeout(timeout)
          reject()
          fail()
        }
        socket.on('error', abort).on('close', abort)
      })
    }
    this.stage = 'Codex 초기화'
    await this.ask('initialize', {
      clientInfo: { name: 'codi', title: 'Codi', version: '1.0.2' },
      capabilities: null,
    })
    this.sendLine(JSON.stringify({ method: 'initialized' }))
    this.stage = '작업 목록 조회'
  }
  ask(method: string, params: object) {
    return new Promise<Reply>((resolve, reject) => {
      if (this.ended) return reject()
      const id = ++this.sequence
      const alarm = setTimeout(
        () => {
          this.pending.delete(id)
          reject(new ConnectionIssue(this.stage + ' 응답이 늦어 다시 시도합니다.'))
        },
        method === 'initialize' ? 20000 : 10000,
      )
      this.pending.set(id, {
        resolve,
        reject: (error) =>
          reject(
            error ??
              new ConnectionIssue(this.stage + ' 요청이 거절됐어요. Codex CLI 버전을 확인해 주세요.'),
          ),
        alarm,
      })
      this.sendLine(JSON.stringify({ id, method, params }))
    })
  }
  close() {
    if (this.ended) return
    this.ended = true
    for (const slot of this.pending.values()) {
      clearTimeout(slot.alarm)
      slot.reject()
    }
    this.pending.clear()
    this.dispose()
  }
}

export class Monitor {
  private link?: Link
  private rows = new Map<string, Row>()
  private timer?: NodeJS.Timeout
  private port = 0
  private selected = ''
  private simpleList = false
  private canReadTurns = true
  private delay = 2000
  private mode: Mode = 'proxy'
  private started = 0
  private ready = false
  private busy = false
  private dirty = false
  private seen = new Set<string>()
  constructor(
    private output: (feed: Feed) => void,
    private success: () => void,
  ) {}
  stop() {
    clearTimeout(this.timer)
    this.link?.close()
    this.link = undefined
    this.rows.clear()
    this.ready = false
    this.busy = false
    this.dirty = false
  }
  configure(on: boolean, port: number, selected: string) {
    this.stop()
    this.port = port
    this.selected = selected
    refreshCli()
    this.delay = 2000
    this.seen.clear()
    if (!on) return this.output({ mode: 'off', jobs: [], detail: '설정에서 Codex를 연결해 보세요.' })
    this.output({ mode: 'connecting', jobs: [], detail: 'Codex에 연결하고 있어요.' })
    void this.connect(port ? 'socket' : 'proxy')
  }
  private async connect(mode: Mode) {
    this.mode = mode
    this.simpleList = false
    this.canReadTurns = true
    this.started = Date.now() / 1000
    const link: Link = new Link(
      (m) => this.event(m),
      (issue) => this.retry(link, issue),
    )
    this.link = link
    try {
      await link.open(mode, this.port, this.selected)
      if (link === this.link) await this.scan(link)
    } catch (error) {
      this.retry(link, error)
    }
  }
  private retry(link: Link, error: unknown) {
    if (link !== this.link) return
    this.stop()
    if (this.mode === 'proxy') {
      void this.connect('stdio')
      return
    }
    this.output({
      mode: 'offline',
      jobs: [],
      detail: this.port
        ? '포트 ' + this.port + '의 서버와 연결하지 못했어요. 자동 찾기로 돌아갈 수 있어요.'
        : explain(error),
    })
    this.timer = setTimeout(() => void this.connect(this.port ? 'socket' : 'proxy'), this.delay)
    this.delay = Math.min(60000, this.delay * 2)
  }
  private publish() {
    const jobs = [...this.rows.values()]
      .sort((a, b) => priority.indexOf(a.phase) - priority.indexOf(b.phase) || b.updated - a.updated)
      .map(({ id, title, phase }) => ({ id, title, phase }))
    const local = this.mode === 'stdio'
    this.output({
      mode: local ? 'local' : 'shared',
      jobs,
      detail: local
        ? '로컬 기록 · 다른 앱의 실시간 상태는 알 수 없어요.'
        : '연결된 서버의 작업만 표시해요.',
    })
  }
  private finish(row: Row, turn: Turn, live = false) {
    if (!turn?.id || !['completed', 'failed', 'interrupted'].includes(turn.status)) return
    row.phase = turn.status as Phase
    const key = row.id + '/' + turn.id
    const fresh = turn.completedAt != null && turn.completedAt >= this.started
    if (row.phase === 'completed' && this.ready && !this.seen.has(key) && (fresh || live))
      this.success()
    this.seen.add(key)
    if (this.seen.size > 500) this.seen.delete(this.seen.values().next().value!)
    row.turn = turn.id
  }
  private event({ method, params }: Wire) {
    const id = params?.threadId
    if (
      ![
        'thread/status/changed',
        'thread/started',
        'turn/completed',
        'turn/started',
        'thread/closed',
      ].includes(method || '')
    )
      return
    const row = id && this.rows.get(id)
    if (row && params) {
      if (method === 'turn/completed' && params.turn) this.finish(row, params.turn, true)
      else if (method === 'turn/started') row.phase = 'working'
      else if (params.status) row.phase = phase(params.status)
      row.checked = 0
      if (this.ready) this.publish()
    }
    this.dirty = true
    if (this.ready && !this.busy) this.schedule(350)
  }
  private schedule(ms: number) {
    clearTimeout(this.timer)
    const link = this.link
    if (link)
      this.timer = setTimeout(() => void this.scan(link).catch((error) => this.retry(link, error)), ms)
  }
  private async scan(link: Link) {
    this.busy = true
    this.dirty = false
    let response: Reply
    try {
      response = await link.ask(
        'thread/list',
        this.simpleList
          ? { limit: 24 }
          : {
              limit: 24,
              sortKey: 'updated_at',
              modelProviders: [],
            },
      )
    } catch (error) {
      if (link !== this.link || this.simpleList) throw error
      // Older releases may not accept the sort or provider options.
      this.simpleList = true
      response = await link.ask('thread/list', { limit: 24 })
    }
    if (link !== this.link) return
    if (!Array.isArray(response.data))
      throw new ConnectionIssue('Codex가 지원하지 않는 작업 목록 형식으로 응답했어요.')
    const list = (response.data as Thread[]).filter((t) => typeof t?.id === 'string')
    // A valid thread/list already establishes the connection. Show the
    // server's actual status before enriching it with optional history.
    if (!this.ready) {
      this.rows = new Map(list.map((t) => [t.id, toRow(t)]))
      this.publish()
    }
    if (this.mode !== 'stdio') {
      const loaded = await link.ask('thread/loaded/list', {}).catch(() => null)
      const ids = (loaded?.data || []).filter(
        (id): id is string => typeof id === 'string' && !list.some((t) => t.id === id),
      )
      for (const threadId of ids) {
        const read = await link.ask('thread/read', { threadId, includeTurns: false }).catch(() => null)
        if (read?.thread) list.push(read.thread)
      }
    }
    if (link !== this.link) return
    const next = new Map<string, Row>()
    for (const t of list) {
      const prev = this.rows.get(t.id)
      const row = toRow(t)
      const state = row.phase
      if (state === 'idle' || state === 'history') {
        if (
          prev &&
          prev.checked > 0 &&
          prev.updated === t.updatedAt &&
          Date.now() - prev.checked < 60000 &&
          !active(prev.phase)
        ) {
          row.phase = prev.turn ? prev.phase : state
          row.turn = prev.turn
          row.checked = prev.checked
        } else if (this.canReadTurns) {
          const r = await link
            .ask('thread/turns/list', { threadId: t.id, limit: 1, itemsView: 'notLoaded' })
            .catch((error) => {
              if (link === this.link && error instanceof MissingMethod) this.canReadTurns = false
              return null
            })
          if (link !== this.link) return
          const turn = r?.data?.[0] as Turn | undefined
          if (turn) {
            this.finish(row, turn)
          }
          row.checked = Date.now()
        }
      } else row.turn = prev?.turn
      next.set(row.id, row)
    }
    if (this.dirty && this.ready) {
      // A notification can arrive while paging. Do not undo it with stale data.
      this.busy = false
      this.schedule(350)
      return
    }
    this.rows = next
    this.ready = true
    this.delay = 2000
    this.busy = false
    this.publish()
    this.schedule(this.dirty ? 350 : this.mode === 'stdio' ? 10500 : 4500)
  }
}
