// Key drawings in duck.svg coordinates. Seated and nesting share the standing
// contour's Bézier segments. The back rounds forward while the belly stays put.
const seated = `M97 230
 C96.5 223 98 216 100 209
 Q105 194 115 181 Q120 175 128 169
 C137 162 151 155 163 153
 Q170 151 177 151 L181 150
 Q192 149 203 151 C220 154 237 161 250 173
 Q260 183 266 195 Q271 205 273 216
 L275 226 Q276 231 276 235 L278 245
 Q283 255 283 265 Q283 277 280 288
 C276 300 269 308 260 312
 Q254 315 246 317 Q228 320 216 320
 L194 320.5 L182 320 L152 320 Q133 320 121 318
 Q103 314 94 306 Q85 298 82 285
 C79 273 80 263 82 255 Q85 244 97 232`
const nesting = `M83 246
 C84 237 85 230 88 222
 Q94 205 108 194 Q114 189 121 186
 C132 180 145 178 156 178
 Q164 178 170 179 L175 179.4
 Q188 181 201 187 C215 194 219 202 229 206
 Q239 210 250 215 Q264 221 272 230
 L282 243 Q286 249 288 254 L291 263
 Q294 272 292 282 Q290 295 283 302
 C276 311 265 315 254 317
 Q244 319 234 319 Q222 320 210 320
 L186 320.5 L173 320 L145 320 Q122 320 109 317
 Q92 314 84 305 Q76 297 74 284
 C72 275 74 265 77 258 Q79 252 83 246`

const smooth = (x: number) => {
  const n = Math.max(0, Math.min(1, x))
  return n * n * (3 - 2 * n)
}
const ramp = (t: number, start: number, end: number) => smooth((t - start) / (end - start))
const pulse = (t: number, center: number, width: number) => smooth(1 - Math.abs(t - center) / width)
const move = (x: number, y: number) => `translate(${x} ${y})`
const rotate = (deg: number, x: number, y: number) => `rotate(${deg} ${x} ${y})`

function drawing(path: SVGElement, sitting: string, asleep: string) {
  const original = path.getAttribute('d')!
  const numbers = /-?\d+(?:\.\d+)?/g
  const points = (d: string) => d.match(numbers)!.map(Number)
  const commands = original.split(numbers)
  const a = points(original),
    b = points(sitting),
    c = points(asleep)
  return {
    render(sit: number, nest: number, inhale = 0) {
      let d = commands[0]
      for (let i = 0; i < a.length; i++) {
        const value = a[i] + (b[i] - a[i]) * sit + (c[i] - b[i]) * nest
        // Expand the back on inhalation. Points at floor level never move.
        const lift = i % 2 ? inhale * ramp(320 - value, 0, 97) : 0
        d += (value - lift).toFixed(2) + commands[i + 1]
      }
      path.setAttribute('d', d)
    },
    restore() {
      path.setAttribute('d', original)
    },
  }
}

export function sleepAnimation(parts: Record<string, SVGElement>) {
  const body = drawing(parts.body, seated, nesting)
  const far = drawing(
    parts.far,
    'M100 234 Q92 234 83 242 C75 249 69 260 71 265 Q73 270 78 268 Q84 267 90 261 L107 246',
    'M92 246 Q82 247 74 257 C65 269 61 281 66 285 Q69 289 76 286 Q82 283 88 274 L99 256',
  )
  // The near wing swings forward, then cups the tip of the bill.
  const wing = drawing(
    parts.wingTip,
    'M271 248 Q276 266 266 279 Q259 287 252 282 Q247 278 248 269 Q248 266 249 264',
    'M255 250 Q257 272 229 292 Q205 307 192 295 Q186 289 194 281 Q202 272 230 263',
  )
  const eyelids = drawing(
    parts.sleepEyes,
    'M159 180 Q165 186 172 181 M188 181 Q194 187 201 181',
    'M157 180 Q164 187 172 180.6 M187 180.6 Q194 188 202 181',
  )
  const transform = (id: string, value: string) => parts[id].setAttribute('transform', value)
  const visible = (id: string, on: boolean) =>
    parts[id].setAttribute('visibility', on ? 'visible' : 'hidden')

  function drift(id: string, phase: number, depth: number) {
    const k = Math.max(0, phase) % 1
    const fade = ramp(k, 0, 0.22) * (1 - ramp(k, 0.62, 1))
    parts[id].setAttribute('opacity', String(depth * fade))
    transform(
      id,
      move(141 + 25 * k + 4 * Math.sin(2 * Math.PI * k), 61 - 47 * k) +
        `rotate(${-12 + 19 * k}) scale(${0.76 + 0.32 * k})`,
    )
  }

  return {
    start() {
      for (const id of ['pose', 'near', 'far']) parts[id].removeAttribute('transform')
      visible('snooze', true)
    },
    draw(t: number, duration: number) {
      const left = duration - t
      const sit = ramp(t, 0.71, 1.62) * ramp(left, 0.16, 1.08)
      const nest = ramp(t, 1.5, 2.85) * ramp(left, 0.96, 2.08)
      const fold = ramp(t, 1.24, 2.46) * ramp(left, 0.78, 1.84)
      const deep = ramp(t, 2.8, 3.4) * ramp(left, 1.94, 2.65)
      const cycle = (t - 2.8) / 3.7
      const phase = Math.max(cycle, 0) % 1
      const breath = deep * ramp(phase, 0, 0.37) * (1 - ramp(phase, 0.37, 0.91))
      const nod = pulse(t, 0.55, 0.48) + 0.45 * pulse(t, 1.36, 0.35)
      const settle = pulse(t, 2.81, 0.32)
      const stir = pulse(t, duration * 0.59, 0.18) - 0.45 * pulse(t, duration * 0.59 + 0.21, 0.13)

      body.render(sit, nest, 4.6 * breath)
      far.render(sit, nest, 1.7 * breath)
      wing.render(sit, fold, 2.8 * breath)
      visible('wingSeam', sit < 0.2)
      transform('near', rotate(7 * stir + 2 * settle, 255, 250))
      const tuckL = ramp(t, 0.77, 1.22) * ramp(left, 0.25, 0.8)
      const tuckR = ramp(t, 0.91, 1.42) * ramp(left, 0.38, 0.9)
      transform('leftLeg', move(12 * tuckL, -13 * tuckL) + rotate(-29 * tuckL, 115, 305))
      transform('rightLeg', move(-12 * tuckR, -13 * tuckR) + rotate(29 * tuckR, 247, 309))

      // The face moves as a rigid unit. A sleepy double nod precedes the tuck.
      const lean = -3 * nod - 9 * nest - 1.8 * settle + 1.3 * breath
      transform(
        'face',
        move(-3 * sit - 21 * nest, 8 * nod + 19 * sit + 45 * nest + 3 * settle - 3.3 * breath) +
          rotate(lean, 180, 211),
      )
      const close = Math.max(
        0.96 * pulse(t, 0.54, 0.32),
        ramp(t, 1, 1.5) * ramp(left, 1.05, 1.61),
        0.97 * pulse(left, 0.73, 0.155),
      )
      visible('eyes', close < 0.88)
      visible('sleepEyes', close >= 0.88)
      transform('eyes', move(0, 181) + `scale(1 ${1 - close})` + move(0, -181))
      eyelids.render(sit, nest)
      drift('smallZ', cycle - 0.33, deep)
      drift('largeZ', cycle - 0.64, deep)
    },
    end() {
      for (const path of [body, far, wing, eyelids]) path.restore()
      visible('snooze', false)
      parts.wingSeam.removeAttribute('visibility')
    },
  }
}
