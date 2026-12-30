// Crucifixo invertido, de frente: o tronco dobrado vem para quem vê, e os braços abrem para os lados.
import { FIST, place } from '../figura.mjs'
import { armsToViewer, body, both, mirror, SHORTS, sym } from '../frente.mjs'
import { reach, floor, dumbbell, lerp } from '../cena.mjs'

const BACK = sym([[5, 128], [12, 125], [18, 119], [21, 111], [18, 102], [12, 97], [5, 95.4]])
const REAR = [[13, 119.6], [17, 121], [22, 119.6], [27, 116], [28, 112], [23, 110], [17, 111.6], [13, 115]]
const DROP = -58 // a cabeça fica à frente do tronco

const pose = (q) => {
  const s = [19, 112, 0], v = lerp([-3, -58, 14], [58, 3, 12], q), d = Math.hypot(...v), h = v.map((c, i) => s[i] + (c / d) * 61)
  const { el, wr } = reach(s, h, [0.8, 0.6, -0.4]), { back } = body()
  const g = (Math.atan2(h[1] - el[1], h[0] - el[0]) * 180) / Math.PI, bell = dumbbell(h, g + 90)
  const i = back.findIndex((y, k) => k > 1 && y.c === 'b')
  return [
    floor(-60, 60), ...back.slice(0, i), { c: 'q', pts: SHORTS }, { c: 'p g', pts: BACK },
    ...armsToViewer(s, el, wr), ...both('h', REAR),
    ...back.slice(i + 1).map((y) => ({ ...y, c: y.c, pts: y.pts.map(([x, k]) => [x, k + DROP]) })),
    ...mirror(bell.behind), ...both('b g', place(FIST, h, g)), ...mirror(bell.front),
  ]
}

export default { title: 'Crucifixo invertido com halteres', scale: 1.5, origin: [160, 226], pose, still: 0.8 }
