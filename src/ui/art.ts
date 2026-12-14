import duck from './duck.svg?raw'

// Each miniature occupies a 64 × 54 sketchbook square.
const cup = `
  <path d="M45 23 Q64 18 57 33 Q54 38 46 37" fill="#fffefb"/>
  <path d="M10 18 Q23 16 48 18 Q49 44 41 46 Q26 49 16 46 Q10 42 10 18Z" fill="#fba68b"/>
  <path d="M11 19 Q26 14 48 18 Q43 26 18 23Z" fill="#865039"/>
  <path d="M22 11 Q17 8 22 3 M34 11 Q38 8 34 2" fill="none" stroke-width="2.5"/>
  <path d="M29 40 Q17 32 24 30 Q27 29 29 33 Q34 27 36 32 Q37 35 29 40" fill="white" stroke="none"/>`
const laptop = `
  <path fill="#b7cbeb" d="M4 9 Q4 6 9 6 L44 5 Q48 5 48 9 L54 41 L11 42Z"/>
  <path fill="#eef5ff" d="M10 41 L60 40 Q61 46 57 47 L14 48 Q10 48 10 41Z"/>
  <path fill="#fff" stroke-width="2.2" d="M21 24 Q22 17 28 18 Q34 18 34 23 L38 24 Q37 31 28 31 Q20 31 21 24Z"/>
  <path d="M25 22 l.1 .6" stroke-width="2"/>`
const robot = `
  <path d="M29 13 L28 5 M17 34 L13 44 M45 34 L53 38 M23 44 L22 50 M39 44 L40 50"/>
  <path fill="#94d7b5" d="M18 29 L45 28 L45 45 L18 46Z"/>
  <path fill="#c0ecd9" d="M10 14 Q13 11 50 12 Q53 13 52 31 Q51 34 12 33 Q9 33 10 14Z"/>
  <path d="M22 21 L22 24 M39 21 L39 24 M27 28 h6"/>
  <path d="M25 5 Q26 1 31 3 Q34 9 27 8Z" fill="#ff856a"/>`
const sketches = [
  `<g transform="rotate(-12 32 27)">
  <path fill="#8bda98" d="M3 11 Q21 14 59 9 L61 42 Q25 46 4 43Z"/>
  <path stroke-width="2" d="M11 25 l.1 3 M53 24 l.1 3 M16 18 L10 18 L10 21 M47 37 L54 36 L54 33" fill="none"/>
  <path stroke-width="3" d="M38 20 C29 14 20 25 32 27 C45 29 35 39 25 34 M32 15 L31 39" fill="none"/></g>`,
  `<path fill="#ffe266" d="M23 37 C22 30 14 29 15 19 Q16 6 31 6 C50 5 54 24 43 31 L40 37Z"/>
  <path d="M24 38 L40 37 L38 45 L33 49 L27 46Z" fill="#afb9cb"/>
  <path fill="none" d="M31 36 L27 24 L33 27 L37 23 L35 36 M7 21 L3 21 M55 20 L60 18 M11 8 L7 4 M51 7 L54 3"/>`,
  `<path d="M23 13 l-6 -8 M38 13 l6 -9 M15 22 l-9 -5 M14 31 L4 32 M18 40 l-8 6 M47 20 l9 -6 M49 30 l10 1 M46 39 l9 5"/>
  <path fill="#32302d" d="M21 19 Q20 8 31 9 Q40 9 42 19Z"/>
  <path fill="#ff9074" d="M14 31 Q14 16 32 16 Q49 16 49 32 Q47 49 32 49 Q14 48 14 31Z"/>
  <path d="M32 17 L32 49 M22 26 l.1 1 M41 35 l.1 1 M23 38 l.1 1 M40 24 l.1 1"/>`,
  cup,
  `<path fill="#e59c54" d="M9 29 Q1 25 5 15 Q8 5 26 6 Q49 2 57 14 Q62 24 54 29 L54 46 L10 47Z"/>
  <path fill="#ffe7ab" d="M16 28 C5 23 12 13 21 13 Q48 8 50 19 Q52 24 47 27 L47 40 L16 41Z" stroke="none"/>
  <path d="M24 30 l1 1 M38 21 l-1 2" stroke="#dd953d"/>`,
  laptop,
  `<path fill="#ffdb43" d="M7 33 Q32 42 46 14 L45 6 L52 4 L54 13 C58 39 32 56 8 40Z"/>
  <path d="M15 41 Q38 45 49 25 M6 33 L8 40 M45 6 L52 4" fill="none"/>`,
]
export const icon = (content: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${content}</svg>`
export const gear = icon(
  '<path d="M9 4l1-2h4l1 3 2 1 3-.3 2 3-2 3v2l1.8 2.5-2 3-3-.4-2 1-.9 2h-4l-1-2-2-1-3 .3-2-3L4 14v-3L2 9l2-3 3 .4Z"/><path d="M8.6 12q0-3.6 3.5-3.5t3.4 3.7-3.5 3.4-3.4-3.6Z"/>',
)
export const arrow = icon('<path d="M6 18L18 6M7 6h11v11"/>')
export const close = icon('<path d="M6 6l12 12M6 18L18 6"/>')
export { duck }

export function petArt() {
  return duck.replace(
    '</svg>',
    `
    <g id="extra" visibility="hidden" stroke-width="3.2">
      <g id="laptop">${laptop}</g>
      <g id="coffee">${cup}</g>
      <g id="robot">${robot}</g>
    </g>
    <g id="marks" visibility="hidden" fill="#ffce3a" stroke-width="3.4">
      <path d="M21 39 l-8 -9 M32 32 l-2 -14 M43 31 l5 -10" fill="none"/>
    </g>
    <g id="sparks" visibility="hidden" fill="#ffdc63" stroke-width="3">
      <path d="M24 29 Q24 43 34 44 Q24 45 22 58 Q20 46 12 45 Q22 42 24 29Z"/>
      <path d="M165 7 Q167 20 178 22 Q167 23 166 35 Q164 25 154 22 Q163 20 165 7Z"/>
    </g>
    <g id="snooze" visibility="hidden" fill="none" stroke-width="4">
      <path d="M131 50 l9 -1 -8 12 11 -1 M148 29 l15 -2 -13 19 16 -2"/>
    </g>
    <g id="dream" stroke-width="3.7">
      <path id="dot1" d="M126 8 q-1 -6 5 -6 q6 1 4 6 q-2 5 -9 0Z"/>
      <path id="dot2" d="M130 -6 q-4 -9 5 -10 q8 -1 8 7 q0 10 -13 3Z"/>
      <path id="dot3" d="M107 -23 q-4 -11 8 -13 q10 -1 10 10 q-1 12 -18 3Z"/>
      <g id="cloud">
        <path d="M45 -67 C21 -78 28 -106 50 -109 Q51 -129 78 -125 C88 -144 125 -139 130 -122 Q159 -125 161 -101 C183 -89 174 -64 155 -61 Q148 -42 123 -49 Q105 -34 85 -48 Q54 -39 45 -67Z"/>
        <g id="picture" stroke-width="3">${sketches.map((s) => '<g>' + s + '</g>').join('')}</g>
      </g>
    </g>
  </svg>`,
  )
}
