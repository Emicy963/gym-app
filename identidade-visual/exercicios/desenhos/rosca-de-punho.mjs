// Rosca de punho: antebraços assentes nas coxas, só a mão mexe.
import { add, along, dir } from '../figura.mjs'
import { person, floor, bench, barbell, mix } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [0, 54], back: 60, nod: -8 }), E = [24, 66.4], Q = [50, 65.4], g = (k) => mix(-52, 38, k), hand = (k) => add(Q, dir(g(k)), 8)
  const h = hand(q), w = barbell(hand(0), h, 12), F = [4, 1.2], S = p.shoulder
  const muscle = along(E, Q, [[0.06, -4.6], [0.24, -6], [0.5, -5], [0.8, -3.4], [0.96, -1.6], [0.8, 0.6], [0.5, 1.4], [0.2, 0.8]])
  return [
    floor(-46, 84), ...bench(-36, 22, 42), w.behind, ...p.leg([50, 9], { far: 1 }), ...p.limb(add(S, F), add(E, F), add(Q, F), add(h, F), { far: 1, fist: g(q) }),
    ...p.head, ...p.trunk, ...p.leg([46, 8]), ...p.limb(S, E, Q, h, { fist: g(q) }), { c: 'h', pts: muscle }, w.front,
  ]
}

export default { title: 'Rosca de punho', scale: 1.6, origin: [120, 240], pose, still: 0.7, up: 0.8, down: 1.4 }
