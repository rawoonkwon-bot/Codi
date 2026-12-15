import WebSocket from 'ws'
import { Duplex } from 'node:stream'
import type { Socket } from 'node:net'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { cli } from './platform'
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
type Slot = { resolve: (v: Reply) => void; reject: () => void; alarm: NodeJS.Timeout }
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
const active = (p: Phase) => ['approval', 'input', 'working'].includes(p)

// One transport per connection. Never reply to incoming server requests, start
// a turn, subscribe through resume, or request the body of a conversation.
class Link {
  private pending = new Map<number, Slot>()
  private sequence = 0
  private ended = false
  private sendLine!: (s: string) => void
  private dispose = () => {}
  constructor(
    private notify: (m: Wire) => void,
    private lost: () => void,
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
    if (m.error || !m.result) slot.reject()
    else slot.resolve(m.result)
  }
  async open(mode: Mode, port: number) {
    const fail = () => {
      if (!this.ended) {
        this.close()
        this.lost()
      }
    }
    let stream: Duplex | undefined
    if (mode !== 'socket') {
      const { exe, env } = cli()
      const child = spawn(
        exe,
        ['app-server', ...(mode === 'proxy' ? ['proxy'] : ['--listen', 'stdio://'])],
        {
          env,
          windowsHide: true,
          stdio: ['pipe', 'pipe', 'ignore'],
          cwd: process.env.USERPROFILE || process.env.HOME,
        },
      )
      child.once('error', fail).once('exit', fail)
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
    await this.ask('initialize', {
      clientInfo: { name: 'codi', title: 'Codi', version: '1.0.1' },
      capabilities: null,
    })
    this.sendLine(JSON.stringify({ method: 'initialized' }))
  }
  ask(method: string, params: object) {
    return new Promise<Reply>((resolve, reject) => {
      if (this.ended) return reject()
      const id = ++this.sequence
      const alarm = setTimeout(() => {
        this.pending.delete(id)
        reject()
      }, 10000)
      this.pending.set(id, { resolve, reject, alarm })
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
  configure(on: boolean, port: number) {
    this.stop()
    this.port = port
    this.delay = 2000
    this.seen.clear()
    if (!on) return this.output({ mode: 'off', jobs: [], detail: '설정에서 Codex를 연결해 보세요.' })
    this.output({ mode: 'connecting', jobs: [], detail: 'Codex에 연결하고 있어요.' })
    void this.connect(port ? 'socket' : 'proxy')
  }
  private async connect(mode: Mode) {
    this.mode = mode
    this.started = Date.now() / 1000
    const link: Link = new Link(
      (m) => this.event(m),
      () => this.retry(link),
    )
    this.link = link
    try {
      await link.open(mode, this.port)
      if (link === this.link) await this.scan(link)
    } catch {
      this.retry(link)
    }
  }
  private retry(link: Link) {
    if (link !== this.link) return
    this.stop()
    if (this.mode === 'proxy') {
      void this.connect('stdio')
      return
    }
    this.output({
      mode: 'offline',
      jobs: [],
      detail: this.port ? '로컬 서버와 포트를 확인해 주세요.' : 'Codex CLI를 찾거나 연결할 수 없어요.',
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
    if (link) this.timer = setTimeout(() => void this.scan(link).catch(() => this.retry(link)), ms)
  }
  private async scan(link: Link) {
    this.busy = true
    this.dirty = false
    const response = await link.ask('thread/list', {
      limit: 24,
      sortKey: 'updated_at',
      modelProviders: [],
    })
    if (!Array.isArray(response.data)) throw new Error('no list')
    const list = (response.data as Thread[]).filter((t) => typeof t?.id === 'string')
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
      const state = phase(t.status)
      const title =
        [t.name, t.preview]
          .find((s) => typeof s === 'string' && s.trim())
          ?.replace(/\s+/g, ' ')
          .slice(0, 90) || t.id.slice(0, 8)
      const row: Row = { id: t.id, title, phase: state, updated: t.updatedAt, checked: 0 }
      if (state === 'idle' || state === 'history') {
        if (
          prev &&
          prev.updated === t.updatedAt &&
          Date.now() - prev.checked < 60000 &&
          !active(prev.phase)
        ) {
          row.phase = prev.turn ? prev.phase : state
          row.turn = prev.turn
          row.checked = prev.checked
        } else {
          const r = await link
            .ask('thread/turns/list', { threadId: t.id, limit: 1, itemsView: 'notLoaded' })
            .catch(() => null)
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
