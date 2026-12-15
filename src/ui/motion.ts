import { sleepAnimation } from './sleep'
import type { Settings, Feed, Action } from '../shared'

type Motion =
  | 'idle'
  | 'walk'
  | 'look'
  | 'stretch'
  | 'sleep'
  | 'roll'
  | 'laptop'
  | 'coffee'
  | 'glasses'
  | 'robot'
  | 'think'
  | 'dance'
  | 'wave'
  | 'drag'
  | 'land'
  | 'sulk'
  | 'oops'
const choices: [Motion, number, number][] = [
  ['look', 32, 2700],
  ['walk', 22, 3900],
  ['stretch', 13, 2200],
  ['sleep', 9, 13500],
  ['roll', 3, 1400],
  ['laptop', 6, 6000],
  ['coffee', 5, 4000],
  ['glasses', 4, 4300],
  ['robot', 2, 6000],
  ['think', 4, 5200],
  ['dance', 2, 2600],
]
const rand = (min: number, max: number) => min + Math.random() * (max - min)
const clamp = (n: number) => Math.min(1, Math.max(n, 0))
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n))
const pivot = (x: number, y: number, angle = 0, w = 1, h = w) =>
  `translate(${x} ${y}) rotate(${angle}) scale(${w} ${h}) translate(${-x} ${-y})`
const move = (x: number, y: number) => `translate(${x} ${y})`
const { sin, PI, abs } = Math

export function animator(svg: SVGSVGElement, send: (a: Action) => void) {
  const parts = Object.fromEntries(
    [...svg.querySelectorAll<SVGElement>('[id]')].map((el) => [el.id, el]),
  )
  const nap = sleepAnimation(parts)
  const show = (id: string, on: boolean) =>
    parts[id].setAttribute('visibility', on ? 'visible' : 'hidden')
  const set = (id: string, tx: string) => parts[id].setAttribute('transform', tx)
  let firstSync = true
  let previousErrors = new Set<string>()
  let prefs: Settings,
    mode: Motion = 'idle',
    since = performance.now(),
    span = 3800,
    last = since
  let blink = since + rand(900, 3400),
    direction = 1,
    sway = 0,
    speed = 0,
    remain = 0
  let work = false,
    waiting = false,
    pending = false,
    nextWave = 0,
    nextWork = 0,
    below = false
  let timer = 0,
    frame = 0,
    running = false,
    hovering = false
  let drawing = false
  const occupied = () => ['drag', 'land', 'sulk'].includes(mode)
  function enter(next: Motion, duration: number) {
    if (mode === 'sleep') nap.end()
    if (next === 'sleep') nap.start()
    mode = next
    since = performance.now()
    span = duration
    remain = 0
    if (next === 'walk' || next === 'roll') direction = Math.random() < 0.5 ? -1 : 1
    if (next === 'think') {
      const selected = Math.floor(rand(0, parts.picture.children.length))
      Array.from(parts.picture.children).forEach((el, i) =>
        el.setAttribute('display', i === selected ? 'inline' : 'none'),
      )
    }
    wake()
  }
  function rest() {
    const factor = [1, 1.8, 1, 0.48][prefs.frequency]
    enter('idle', rand(6000, 17000) * factor)
  }
  function pick() {
    const pool = choices.filter(
      ([m]) => (m !== 'think' || prefs.thoughts) && (m !== 'walk' || prefs.roam),
    )
    let n = rand(
      0,
      pool.reduce((sum, c) => sum + c[1], 0),
    )
    for (const [m, w, d] of pool) if ((n -= w) <= 0) return enter(m, d * rand(0.9, 1.12))
  }
  function advance(now: number) {
    if (now - since >= span) {
      if (mode === 'land') return enter('sulk', 1550)
      if (mode === 'idle' && !hovering) pick()
      else rest()
    }
    if (occupied()) return
    if (pending) {
      pending = false
      enter('dance', 2900)
      return
    }
    if (waiting && now > nextWave) {
      nextWave = now + 14000
      enter('wave', 3000)
    } else if (work && !waiting && now > nextWork && mode === 'idle') {
      nextWork = now + rand(16000, 32000)
      if (prefs.thoughts && Math.random() < 0.5) enter('think', 5200)
      else enter('laptop', rand(5000, 9000))
    }
  }
  function draw(now: number) {
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.08))
    last = now
    advance(now)
    const t = Math.max(0, (now - since) / 1000),
      u = clamp((t * 1000) / span)
    if (mode === 'sleep') {
      nap.draw(t, span / 1000)
      return
    }
    const ease = smooth(t * 3.6) * smooth(((1 - u) * span) / 310)
    if (now > blink + 180) blink = now + rand(2200, 6900)
    const shutter = now < blink ? 1 : 1 - 0.98 * sin(PI * clamp((now - blink) / 180))
    let x = 0,
      y = 0,
      angle = 0,
      h = 1 + 0.012 * sin(now * 0.0027),
      w = 1,
      faceX = 0,
      faceY = 0
    let left = 0,
      right = 0,
      leg = 0,
      propX = 49,
      propY = 105,
      propAngle = 0,
      scale = 1.22
    const beat = sin(t * 11)
    let closed = false,
      happy = false
    switch (mode) {
      case 'walk':
        angle = beat * 7 * ease
        y = -abs(beat) * 6 * ease
        leg = beat * 34 * ease
        left = beat * 13
        right = -left
        break
      case 'look':
        faceX = 6 * sin(t * 2.5) * ease
        faceY = -6 * ease
        angle = faceX * 0.38
        break
      case 'stretch':
        h += ease * 0.11
        w -= ease * 0.07
        left = 104 * ease
        right = -113 * ease
        closed = true
        break
      case 'roll':
        angle = direction * 360 * smooth(u)
        y = -16 * sin(PI * u)
        closed = true
        break
      case 'laptop':
        faceY = 8 * ease
        faceX = 5 * ease
        right = 37 * ease + beat * 9
        left = -27 * ease
        propX = 51
        propY = 99
        scale = 1.37
        break
      case 'coffee':
        propX = 53
        propY = 108 - 29 * ease
        propAngle = 14 * ease
        scale = 1.12
        right = 56 * ease
        left = -44 * ease
        closed = u > 0.2 && u < 0.8
        break
      case 'glasses':
        faceX = 6 * sin(t * 2) * ease
        angle = -5 * ease
        set('glasses', move(0, -42 * (1 - ease)))
        break
      case 'robot':
        right = 47 * ease + beat * 19
        left = -beat * 22
        faceY = 10 * ease
        propX = 62
        propY = 112 - abs(beat) * 6
        propAngle = beat * 6
        scale = 1.04
        break
      case 'think':
        angle = 5 * ease
        faceY = -6 * ease
        faceX = 10 * ease
        right = 49 * ease
        break
      case 'dance':
        happy = true
        angle = sin(t * 8) * 12 * ease
        y = -abs(sin(t * 8)) * 25 * ease
        left = 70 + beat * 43
        right = -80 + beat * 41
        leg = beat * 35
        h += 0.06 * beat
        set('sparks', move(0, beat * 6))
        break
      case 'wave':
        right = -(102 + 36 * beat) * ease
        angle = -9 * ease
        y = -6 * abs(beat) * ease
        break
      case 'drag': {
        const effort = 1 + clamp(t / 4) * 0.48
        const flutter = sin(t * 16 + ((t * t * 0.6) / (1 + t)) * 6) * effort
        sway += (speed - sway) * (1 - Math.exp(-dt * 9))
        speed *= Math.exp(-dt * 6)
        angle = sway + flutter * 2
        left = 54 + flutter * 38
        right = -52 + flutter * 39
        leg = flutter * 37
        h = 1.04 + Math.max(0, 0.1 - t * 0.3)
        y = -14
        faceY = -5
        break
      }
      case 'land':
        y = -14 + 14 * smooth(u * 2.8)
        h = 1 - 0.19 * sin(PI * clamp((u - 0.33) * 1.55))
        w = 2 - h
        closed = true
        break
      case 'sulk':
      case 'oops':
        faceY = 8 * ease
        faceX = -5 * ease
        angle = -6 * ease
        break
    }
    if ((mode === 'walk' || mode === 'roll') && prefs.roam && !hovering) {
      remain += direction * dt * ease * prefs.size * (mode === 'roll' ? 0.72 : 0.23)
      if (abs(remain) >= 1) {
        const dx = Math.trunc(remain)
        remain -= dx
        send({ type: 'step', dx })
      }
    }
    const flip = mode === 'walk' && direction === 1 ? -1 : 1
    set('pose', move(x, y) + pivot(100, 94, angle) + pivot(100, 162, 0, w * flip, h))
    set('face', move(faceX, faceY))
    set(
      'eyes',
      pivot(180, 181, 0, mode === 'drag' && t < 0.4 ? 1.42 : 1, shutter * (mode === 'drag' ? 1.28 : 1)),
    )
    show('eyes', !closed && !happy)
    show('sleepEyes', closed)
    show('happy', happy)
    show('grump', mode === 'sulk' || mode === 'oops')
    show('glasses', mode === 'glasses' && ease > 0.1)
    set('far', pivot(102, 230, left))
    set('near', pivot(265, 242, right))
    set('leftLeg', pivot(115, 305, leg))
    set('rightLeg', pivot(247, 309, -leg))
    show('marks', (mode === 'drag' && t < 0.5) || mode === 'wave' || mode === 'oops')
    show('sparks', mode === 'dance')
    for (const id of ['coffee', 'robot', 'laptop']) show(id, mode === id)
    set('extra', move(propX, propY + (1 - ease) * 21) + `scale(${scale}) rotate(${propAngle} 32 26)`)
    parts.extra.style.opacity = String(ease)
    show('extra', ease > 0.01 && ['laptop', 'coffee', 'robot'].includes(mode))
    parts.dream.style.display = mode === 'think' ? '' : 'none'
    if (mode === 'think') {
      set('dream', below ? move(0, 180) + 'scale(1 -1)' : '')
      for (const [i, id] of ['dot1', 'dot2', 'dot3', 'cloud'].entries()) {
        const k = smooth((t - 0.3 - i * 0.25) * 4.8)
        parts[id].style.opacity = String(k * smooth((1 - u) * 8))
        if (i === 3) set(id, pivot(105, -51, 0, 0.76 + 0.24 * k))
      }
      set('picture', move(63, below ? -58 : -121) + `scale(1.24 ${below ? -1.24 : 1.24})`)
      parts.picture.style.opacity = String(smooth((t - 1.38) * 5))
    }
  }
  function loop() {
    if (document.hidden || !running) return
    const now = performance.now()
    drawing = true
    draw(now)
    drawing = false
    const elapsed = now - since
    // Retain smooth blinks, tucking, wing twitches and waking up.
    const slow =
      mode === 'sleep'
        ? elapsed > 3400 && elapsed < span - 2350 && Math.abs(elapsed - span * 0.59) > 430
        : mode === 'idle' && Math.abs(now - blink) > 220
    timer = window.setTimeout(
      () => {
        frame = requestAnimationFrame(loop)
      },
      slow ? (mode === 'sleep' ? 50 : 104) : mode === 'drag' ? 0 : 19,
    )
  }
  function wake() {
    if (!running || drawing) return
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(loop)
  }
  function visibility() {
    if (!document.hidden) wake()
  }
  document.addEventListener('visibilitychange', visibility)
  return {
    update(p: Settings, f: Feed, under: boolean) {
      const busy = f.jobs.some((j) => j.phase === 'working')
      const attention = f.jobs.some((j) => j.phase === 'approval' || j.phase === 'input')
      if (busy && !work) nextWork = performance.now() + rand(700, 2600)
      if (attention && !waiting) nextWave = 0
      if (
        f.jobs.some((j) => j.phase === 'failed' && !previousErrors.has(j.id)) &&
        prefs &&
        !occupied() &&
        !firstSync
      )
        enter('oops', 1700)
      firstSync = !(f.mode === 'local' || f.mode === 'shared')
      previousErrors = new Set(f.jobs.filter((j) => j.phase === 'failed').map((j) => j.id))
      prefs = p
      work = busy
      waiting = attention
      below = under
      if (!running) {
        running = true
        wake()
      }
      if ((mode === 'think' && !p.thoughts) || (mode === 'walk' && !p.roam)) rest()
    },
    hold(on: boolean) {
      hovering = on
      if (on && mode === 'walk') rest()
    },
    grab() {
      sway = speed = 0
      enter('drag', Infinity)
    },
    swing(v: number) {
      speed = Math.min(26, Math.max(-26, v))
    },
    drop() {
      if (mode === 'drag') enter('land', 440)
    },
    success() {
      pending = true
      wake()
    },
    edge() {
      if (mode === 'walk') direction *= -1
    },
    dispose() {
      running = false
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', visibility)
    },
  }
}
