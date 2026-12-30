// Rosca concentrada: sentado, com o cotovelo apoiado na coxa.
import { person, floor, bench, barbell, mix } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [0, 54], back: 48, nod: -6 }), up = -84, low = (k) => mix(-80, 62, k), h = p.tip(up, low(q)), w = barbell(p.tip(up, low(0)), h, 8.5)
  return [
    floor(-52, 88), ...bench(-40, 22, 42),
    ...p.arm([50, 58, -14], [-1, 0.2, 0], { far: 1 }), ...p.leg([50, 9], { far: 1 }),
    ...p.head, ...p.trunk, ...p.leg([42, 8]), w.behind, ...p.swing(up, low(q), { flex: q, muscle: 'biceps' }), w.front,
  ]
}

export default { title: 'Rosca concentrada', scale: 1.55, origin: [130, 238], pose, still: 0.6 }
