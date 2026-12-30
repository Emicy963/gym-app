// Extensão na polia alta, com cotovelos parados. Serve a barra e a corda.
import { person, floor, rod, cable, cableMachine, knob, mix } from '../cena.mjs'

export const pushdown = (rope) => (q) => {
  const p = person({ hip: [-2, 92.2], back: 82, nod: 4 }), up = -82, low = (k) => mix(58, rope ? -82 : -76, k), tip = (k) => p.tip(up, low(k)), h = tip(q), at = [52, 192]
  const knot = (k) => { const [x, y] = tip(k); return rope ? [x + 5, y + 15] : [x, y] }
  return [
    floor(-40, 96), ...cableMachine(78, at, knot(q), knot(0)), ...p.leg([7, 9], { far: 1 }),
    ...(rope ? [rod('p', knot(q), [h[0] + 6 + 4 * q, h[1] - 1], 2.4)] : []), ...p.swing(up, low(q), { far: 1 }),
    ...p.head, ...p.trunk, ...p.leg([0, 8]), cable(at, knot(q)),
    ...(rope ? [rod('p', knot(q), [h[0] - 1, h[1] - 6], 2.6)] : []), ...p.swing(up, low(q), { muscle: 'triceps' }),
    rope ? { move: [h[0] - tip(0)[0], h[1] - tip(0)[1]], of: [{ c: 'p', disc: [tip(0)[0] - 1, tip(0)[1] - 7], r: 3.4 }] } : knob(tip(0), h, 2.8),
  ]
}

export default { title: 'Tríceps na polia', scale: 1.2, origin: [120, 249], pose: pushdown(false), still: 0.7 }
