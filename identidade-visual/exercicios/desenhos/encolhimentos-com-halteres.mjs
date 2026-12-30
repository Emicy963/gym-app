// Encolhimentos, vistos de costas: braços direitos, os ombros sobem e descem.
import { FIST, logo, place } from '../figura.mjs'
import { arm, bodyBack, both, mirror, SHOULDER, sym } from '../frente.mjs'
import { floor, rod } from '../cena.mjs'

const TRAP = sym([[2.4, 167], [5.4, 163], [8.6, 156.4], [13, 152.4], [17, 148.6], [15, 144.6], [9, 141], [5, 130], [1.2, 119]])
/** Os ombros sobem, o pescoço e a cintura não. */
const lift = (pts, up) => pts.map(([x, y]) => [x, y + up * (y < 164) * Math.min(1, Math.max(0, (Math.abs(x) - 4) / 9)) * Math.min(1, Math.max(0, (y - 112) / 26))])

export const shrug = (bells) => (q) => {
  const up = 8 * q, s = [SHOULDER[0], SHOULDER[1] + up], h = [bells ? 27 : 25, 81 + up]
  const el = [23.6, 113.4 + up], wr = [h[0] - 0.6, h[1] + 7]
  const { back, front } = bodyBack()
  const raise = (l) => l.map((y) => ({ ...y, pts: lift(y.pts, up) }))
  const bar = bells ? [] : [rod('n', [-72, h[1]], [72, h[1]], 2.6), ...mirror([rod('p', [59, h[1] - 17], [59, h[1] + 17], 4), rod('e', [64, h[1] - 12], [64, h[1] + 12], 3)])]
  return [
    floor(-60, 60), ...bar, ...raise(back), ...raise(front),
    { c: 'h', pts: lift(TRAP, up) }, { c: 'j', pts: [[0, 160], [0, 144], [0, 126]], open: 1 },
    logo('e', [11, 80], 9),
    ...both('b g', arm(s, el, wr)), ...both('b', place(FIST, h, -86)),
    ...(bells ? [1, -1].flatMap((k) => { // o halter vê-se de topo
      const o = [k * 27, 81]
      return [{ move: [0, up], of: [{ c: 'm g', disc: o, r: 7.4 }, { c: 'p st', disc: o, r: 7.4, w: 1.8 }, { c: 'p', disc: o, r: 1.8 }] }]
    }) : []),
  ]
}

export default { title: 'Encolhimentos com halteres', scale: 1.26, origin: [160, 248], pose: shrug(true), still: 0.8 }
