// Abertura para trás, vista de costas: na polia, em pé, e no peck deck, sentado.
import { FIST, logo, place } from '../figura.mjs'
import { armsToViewer, bodyBack, both, mirror, SHOULDER } from '../frente.mjs'
import { reach, floor, rod, cable, pulley, lerp } from '../cena.mjs'

const REAR = [[-7, 1], [-5, 5.4], [0, 8], [6, 8], [11, 5], [12.6, 0.6], [9, -3.6], [2, -5.6], [-5, -4]]

/** Braços quase esticados, da frente do corpo até aos lados. `y` é a altura dos ombros. */
export const rearFly = (q, y) => {
  const s = [SHOULDER[0], y, 0], A = [-13, 3, -60], B = [57, 0, -14]
  const v = lerp(A, B, q), d = Math.hypot(...v), h = v.map((c, i) => s[i] + (c / d) * 61)
  const { el, wr } = reach(s, h, [0.5, -0.6, 0.5])
  return { h, arms: [...both('b g', place(FIST, h, (Math.atan2(h[1] - el[1], h[0] - el[0]) * 180) / Math.PI)), ...armsToViewer(s, el, wr)], delts: both('h', REAR.map(([a, b]) => [s[0] + a, s[1] + b])) }
}

const pose = (q) => {
  const { h, arms, delts } = rearFly(q, SHOULDER[1]), top = [88, 178], { back, front } = bodyBack()
  return [
    floor(-106, 106),
    ...mirror([rod('m', [94, 0], [94, 196], 6), rod('m', [82, 1], [106, 1], 4), rod('m', [94, 178], top, 4), ...pulley(top)]),
    rod('m', [-94, 196], [94, 196], 5),
    ...mirror([cable([-top[0], top[1]], h)]), // cada mão puxa o cabo do lado contrário
    ...arms, ...back, ...front, ...delts, logo('s', [0, 138], 13),
  ]
}

export default { title: 'Crossover invertido', scale: 1.24, origin: [160, 249], pose, still: 0.75 }
