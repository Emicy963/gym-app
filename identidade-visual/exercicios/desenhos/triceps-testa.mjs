// Tríceps testa: deitado, a barra desce até à testa e só os antebraços mexem.
import { person, floor, bench, barbell, mix } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [0, 58], back: 180 }), up = 98, low = (k) => mix(208, 94, k), h = p.tip(up, low(q)), w = barbell(p.tip(up, low(0)), h, 11)
  return [
    floor(-108, 66), ...bench(-84, 8), w.behind, ...p.leg([42, 9], { far: 1 }), ...p.swing(up, low(q), { far: 1 }),
    ...p.head, ...p.trunk, ...p.leg([38, 8]), ...p.swing(up, low(q), { muscle: 'triceps' }), w.front,
  ]
}

export default { title: 'Tríceps testa', scale: 1.55, origin: [194, 228], pose, still: 0.35 }
