// Peck deck invertido: sentado de frente para a máquina, por isso vê-se de costas.
import { logo } from '../figura.mjs'
import { bodyBack, both, lowered, mirror, sym, upperBody } from '../frente.mjs'
import { floor, rod, pad, stack } from '../cena.mjs'
import { rearFly } from './crossover-invertido.mjs'

const HIPS = sym([[14, 104], [16.4, 99], [20, 92], [19.6, 85], [14, 81.6], [6, 81.4]])
const SHANK = [[11.4, 50], [20.4, 50], [22.4, 38], [21.4, 28], [18.6, 18], [18, 8], [13, 8], [12.6, 18], [10.6, 28], [10, 38]]
const HEEL = [[12, 11], [11, 5], [11, 0.6], [20, 0.6], [20, 5], [19, 11]]

const pose = (q) => {
  const { h, arms, delts } = rearFly(q, 104), { back, front } = bodyBack()
  return [
    floor(-58, 58), ...stack(0, 44 * q, 176), rod('m', [-72, 176], [72, 176], 5),
    ...mirror([rod('n', [h[0] * 0.9, 176], [h[0], h[1] + 9], 3), rod('p', [h[0], h[1] + 9], [h[0], h[1] - 7], 3.4)]),
    ...arms, ...both('b', SHANK), ...both('k', HEEL), rod('m', [0, 0], [0, 36], 7),
    ...lowered(upperBody(back)), ...lowered([{ c: 'q', pts: HIPS }, ...front.slice(1)]), ...delts, logo('s', [0, 96], 13),
    pad([-17, 36], [17, 36], 6),
  ]
}

export default { title: 'Peck deck invertido', scale: 1.34, origin: [160, 247], pose, still: 0.7 }
