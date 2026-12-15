import './style.css'
import type { Bridge, Settings, State, Phase, Feed, Event } from '../shared'
import { duck, petArt, gear, arrow, close, icon } from './art'
import { animator } from './motion'

declare global {
  interface Window {
    buddy: Bridge
  }
}
const { send, listen } = window.buddy
const $ = (id: string) => document.getElementById(id)!
const root = $('root')
const labels: Record<Phase, string> = {
  approval: '승인 필요',
  input: '입력 필요',
  working: '작업 중',
  failed: '오류',
  completed: '완료',
  idle: '대기 중',
  history: '저장됨',
  interrupted: '중단',
}
const connections: Record<Feed['mode'], string> = {
  off: '연동 꺼짐',
  connecting: '연결 중',
  offline: '연결 끊김',
  shared: '서버 연결됨',
  local: '로컬 기록',
}
const resetIcon = icon('<path d="M4 10Q6 3 13 4Q21 5 20 13Q19 21 10 20Q5 19 4 15M3 4L3 11L10 10"/>')
const power = icon('<path d="M12 3v9 M6 6C-3 17 13 27 20 16Q23 11 18 6"/>')
const link = icon('<path d="M8 11L6 13Q1 19 7 21Q10 22 15 16 M9 8Q15 0 19 4Q23 8 16 13M8 16L16 8"/>')
function panel() {
  document.body.className = 'settings'
  const toggle = (key: keyof Settings, title: string) =>
    `<label class="row">${title}<input type="checkbox" id="${key}"><span class="toggle"></span></label>`
  root.innerHTML = `
    <header><div class="badge">${duck}</div><div><h1>Codi</h1><p>Your little coding buddy.</p></div>
      <button id="close" aria-label="설정 닫기">${close}</button>
    </header>
    <div class="scroll">
    <h2>오리의 하루</h2>
    <section>
      <label class="row">크기 <div class="sizing"><input id="size" type="range" min="92" max="228" step="4"><output></output></div></label>
      ${toggle('roam', '자유롭게 걷기')}
      <div class="row">행동 빈도 <div class="choices">${['가끔', '보통', '자주'].map((s, i) => `<button data-f="${i + 1}">${s}</button>`).join('')}</div></div>
      ${toggle('thoughts', '엉뚱한 생각 버블')}
    </section>
    <h2>Codex <span id="connection"></span></h2>
    <section>
      ${toggle('integration', 'Codex 연동')}
      <div id="linkOptions" hidden>
        <p id="detail" role="status"></p>
        <div class="portline">
          <button id="autoCli">자동 찾기</button>
          <button id="chooseCli">CLI 직접 선택</button>
          <button id="reconnect">${resetIcon} 다시 연결</button>
        </div>
        <details id="advanced">
          <summary>고급 설정 · 로컬 서버</summary>
          <label>로컬 포트 <input id="port" type="number" placeholder="자동" min="1" max="65535"></label>
          <p>직접 실행한 App Server에만 포트를 입력하세요. 기본값은 비어 있어요.</p>
        </details>
      </div>
      ${toggle('celebrate', '작업 완료 댄스')}
      ${toggle('sound', '완료 소리')}
    </section>
    <h2>데스크톱</h2>
    <section>
      ${toggle('top', '항상 위에 표시')}
      ${toggle('login', '로그인할 때 시작')}
    </section>
    <footer><button id="reset">${resetIcon} 위치 초기화</button><button id="quit">${power} Codi 종료</button></footer>
    </div><aside id="toast" hidden></aside>`
  for (const el of document.querySelectorAll('input[type=checkbox]') as NodeListOf<HTMLInputElement>)
    el.onchange = () => send({ type: 'save', patch: { [el.id]: el.checked } })
  const size = $('size') as HTMLInputElement,
    port = $('port') as HTMLInputElement
  size.oninput = () => {
    document.querySelector('output')!.textContent = size.value + ' px'
    send({ type: 'save', patch: { size: size.valueAsNumber } })
  }
  for (const el of document.querySelectorAll<HTMLButtonElement>('[data-f]'))
    el.onclick = () => send({ type: 'save', patch: { frequency: Number(el.dataset.f) } })
  port.onchange = () => {
    if (!port.checkValidity()) {
      port.reportValidity()
      return
    }
    send({ type: 'save', patch: { port: Number(port.value) } })
  }
  port.onkeydown = (e) => {
    if (e.key === 'Enter') port.blur()
  }
  for (const type of ['close', 'reset', 'quit', 'reconnect', 'chooseCli', 'autoCli'] as const)
    $(type).onclick = () => send({ type })
  document.onkeydown = (e) => {
    if (e.key === 'Escape') send({ type: 'close' })
  }
  let timer = 0
  return (event: Event) => {
    if (event.type === 'notice') {
      clearTimeout(timer)
      $('toast').textContent = event.text
      $('toast').hidden = false
      timer = window.setTimeout(() => ($('toast').hidden = true), 4000)
    }
    if (event.type !== 'state') return
    const { prefs, feed } = event.state
    for (const [key, v] of Object.entries(prefs)) {
      if (typeof v === 'boolean') ($(key) as HTMLInputElement).checked = v
    }
    if (!size.matches(':active')) size.value = String(prefs.size)
    document.querySelector('output')!.textContent = size.value + ' px'
    for (const el of document.querySelectorAll<HTMLButtonElement>('[data-f]'))
      el.setAttribute('aria-pressed', String(Number(el.dataset.f) === prefs.frequency))
    $('linkOptions').hidden = !prefs.integration
    $('connection').textContent = connections[feed.mode]
    $('detail').textContent =
      (prefs.port ? '포트 연결 · ' : event.state.manualCli ? '직접 선택 · ' : '') + feed.detail
    if (prefs.port && !port.matches(':focus')) $('advanced').setAttribute('open', '')
    if (document.activeElement !== port) port.value = prefs.port ? String(prefs.port) : ''
  }
}

function companion() {
  root.innerHTML = `<div id="pet">${petArt()}</div>
    <article id="menu">
      <div class="head"><b>Codi</b><span id="state"></span><button id="gear" aria-label="설정">${gear}</button></div>
      <section id="jobs"></section>
      <p id="info"></p>
      <button id="open">${link} Codex 열기 ${arrow}</button>
    </article>`
  const pet = $('pet'),
    menu = $('menu'),
    jobs = $('jobs')
  const motion = animator(pet.querySelector('svg')!, send)
  let prefs: Settings,
    drag = false,
    open = false,
    hit = false,
    leave = 0,
    cache = '',
    audio: AudioContext | undefined
  let lastTouch = 0,
    noticeUntil = 0,
    detail = '',
    noticeTimer = 0
  $('gear').onclick = () => send({ type: 'settings' })
  $('open').onclick = () => send({ type: 'codex' })
  function pop(on: boolean) {
    clearTimeout(leave)
    leave = 0
    open = on
    motion.hold(on)
    menu.classList.toggle('open', on)
  }
  function point(x: number, y: number) {
    if (drag || !prefs) return
    const target = document.elementFromPoint(x, y)
    const over = !!target && (pet.contains(target) || menu.contains(target))
    if (hit !== over) {
      hit = over
      send({ type: 'hit', on: hit })
    }
    const card = menu.getBoundingClientRect()
    const box = pet.getBoundingClientRect()
    // Keep a narrow bridge for slow pointer travel, without intercepting clicks.
    const crossing =
      open &&
      x >= box.left + box.width * 0.14 &&
      x <= box.right - box.width * 0.14 &&
      ((y >= card.bottom && y <= box.top + box.height * 0.38) ||
        (y <= card.top && y >= box.bottom - box.height * 0.38))
    if (over || crossing) {
      clearTimeout(leave)
      leave = 0
      if (!open && performance.now() > lastTouch) pop(true)
    } else if (open && !leave) {
      leave = window.setTimeout(() => pop(false), 390)
    }
  }
  document.onmousemove = (e) => point(e.clientX, e.clientY)
  pet.oncontextmenu = (e) => {
    e.preventDefault()
    send({ type: 'settings' })
  }
  pet.onpointerdown = (e) => {
    if (e.button !== 0 || drag) return
    e.preventDefault()
    pet.setPointerCapture(e.pointerId)
    drag = true
    pop(false)
    motion.grab()
    send({ type: 'grab' })
  }
  function release() {
    if (drag) send({ type: 'release' })
  }
  pet.onpointerup = pet.onpointercancel = pet.onlostpointercapture = release
  document.addEventListener('mousemove', (e) => {
    if (drag && e.buttons === 0) release()
  })
  function update({ layout: l, prefs: p, feed }: State) {
    prefs = p
    Object.assign(pet.style, {
      left: l.x + 'px',
      top: l.y + 'px',
      width: p.size + 'px',
      height: p.size * 0.9 + 'px',
    })
    Object.assign(menu.style, {
      left: l.menuX + 'px',
      top: l.below ? l.y + p.size * 0.422 + 'px' : 'auto',
      bottom: l.below ? 'auto' : innerHeight - l.y + p.size * 0.422 + 'px',
      maxHeight: Math.min(306, l.menuHeight) + 'px',
      transformOrigin: l.below ? 'top' : 'bottom',
    })
    motion.update(p, feed, l.below)
    const key = JSON.stringify(feed)
    if (key === cache) return
    cache = key
    const current = feed.jobs.find((j) => ['working', 'approval', 'input'].includes(j.phase))
    $('state').textContent = current ? labels[current.phase] : connections[feed.mode]
    $('state').className = current?.phase || feed.mode
    detail = feed.detail
    if (performance.now() > noticeUntil) $('info').textContent = detail
    const before = jobs.scrollTop
    jobs.replaceChildren()
    for (const job of feed.jobs) {
      const item = document.createElement('button')
      item.className = 'job ' + job.phase
      const name = document.createElement('span'),
        label = document.createElement('em')
      name.textContent = job.title
      label.textContent = labels[job.phase]
      item.title = job.title + ' · Codex에서 열기'
      item.append(name, label)
      item.onclick = () => send({ type: 'codex', id: job.id })
      jobs.append(item)
    }
    if (!feed.jobs.length) {
      const empty = document.createElement('div')
      empty.className = 'empty'
      empty.textContent =
        feed.mode === 'shared' || feed.mode === 'local'
          ? '아직 표시할 작업이 없어요.'
          : 'Your little coding buddy.'
      jobs.append(empty)
    }
    jobs.scrollTop = before
  }
  function chime() {
    audio ??= new AudioContext()
    void audio.resume()
    for (const [i, f] of [659, 880].entries()) {
      const osc = audio.createOscillator(),
        gain = audio.createGain(),
        t = audio.currentTime + i * 0.115
      osc.frequency.value = f
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.045, t + 0.016)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
      osc.connect(gain).connect(audio.destination)
      osc.start(t)
      osc.stop(t + 0.36)
      osc.onended = () => {
        osc.disconnect()
        gain.disconnect()
      }
    }
  }
  window.addEventListener(
    'pagehide',
    () => {
      motion.dispose()
      clearTimeout(leave)
      clearTimeout(noticeTimer)
      void audio?.close()
    },
    { once: true },
  )
  return (event: Event) => {
    switch (event.type) {
      case 'state':
        update(event.state)
        break
      case 'cursor':
        point(event.x, event.y)
        break
      case 'drag':
        motion.swing(event.velocity)
        break
      case 'drop':
        drag = false
        lastTouch = performance.now() + 1500
        motion.drop()
        break
      case 'success':
        motion.success()
        if (prefs?.sound) chime()
        break
      case 'notice':
        $('info').textContent = event.text
        noticeUntil = performance.now() + 4200
        clearTimeout(noticeTimer)
        noticeTimer = window.setTimeout(() => ($('info').textContent = detail), 4200)
        break
      case 'edge':
        motion.edge()
        break
    }
  }
}
const off = listen(location.hash === '#settings' ? panel() : companion())
window.addEventListener('pagehide', off, { once: true })
send({ type: 'ready' })
