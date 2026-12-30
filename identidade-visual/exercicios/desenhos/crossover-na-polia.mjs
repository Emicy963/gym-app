// Crossover, visto de frente. Serve as roldanas em cima e em baixo.
import { FIST, logo, place } from '../figura.mjs'
import { armsToViewer, body, flip, PEC, PEC_LINE, SHOULDER } from '../frente.mjs'
import { reach, floor, rod, cable, pulley, lerp } from '../cena.mjs'

const both = (c, pts, open) => [{ c, pts, open }, { c, pts: flip(pts), open }]
const mirror = (l) => l.flatMap((y) => [y, y.rod ? { ...y, rod: flip(y.rod) } : y.poly ? { ...y, poly: flip(y.poly) } : { ...y, disc: flip([y.disc])[0] }])

export const crossover = (low) => (q) => {
  const [A, B] = low ? [[56, 104, 14], [6, 158, 52]] : [[74, 152, 10], [5, 98, 34]]
  const top = [90, low ? 14 : 190], s = [...SHOULDER, 0]
  // As mãos andam num arco: a distância ao ombro não muda, e o cotovelo fica sempre pouco dobrado.
  const v = lerp(A, B, q).map((c, i) => c - s[i]), d = Math.hypot(...v), h = v.map((c, i) => s[i] + (c / d) * 59)
  const { el, wr } = reach(s, h, low ? [1, -0.5, -0.4] : [0.9, 0.2, -0.8])
  const g = (Math.atan2(h[1] - el[1], h[0] - el[0]) * 180) / Math.PI
  const { back, front } = body()
  return [
    floor(-108, 108),
    ...mirror([rod('m', [96, 0], [96, 196], 6), rod('m', [84, 1], [108, 1], 4), rod('m', [96, top[1]], top, 4), ...pulley(top)]),
    rod('m', [-96, 196], [96, 196], 5),
    ...back, ...front, ...both('h', PEC), ...both('j', PEC_LINE, 1), logo('e', [11, 80], 9),
    ...mirror([cable(top, h)]),
    ...armsToViewer(s, el, wr), ...both('b g', place(FIST, h, g)),
  ]
}

export default { title: 'Crossover na polia', scale: 1.24, origin: [160, 249], pose: crossover(false), still: 0.6 }
