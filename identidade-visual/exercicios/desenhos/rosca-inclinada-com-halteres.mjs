// Rosca no banco inclinado: os braços ficam pendurados atrás do tronco.
import { person, floor, rod, pad, barbell, mix } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [0, 53], back: 128 }), low = (k) => mix(-86, 48, k)
  const near = p.swing(-96, low(q), { flex: q, muscle: 'biceps' }), hand = (k) => p.tip(-96, low(k))
  const w = barbell(hand(0), hand(q), 8.5), f = p.swing(-96, low(q), { far: 1, flex: q })
  return [
    floor(-74, 68), rod('m', [-32, 0], [-32, 62], 5), rod('m', [2, 0], [2, 34], 5), rod('m', [-32, 6], [2, 6], 4),
    ...f, pad(p.torso([[-19, 4]])[0], p.torso([[-19, 76]])[0], 7), pad([-6, 35.4], [20, 38], 7),
    ...p.leg([46, 9], { far: 1 }), ...p.head, ...p.trunk, ...p.leg([42, 8]), w.behind, ...near, w.front,
  ]
}

export default { title: 'Rosca inclinada com halteres', scale: 1.5, origin: [160, 240], pose, still: 0.6 }
