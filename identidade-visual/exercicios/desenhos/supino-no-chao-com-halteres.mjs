// Supino deitado no chão: a descida acaba quando o braço toca no chão.
import { person, floor, barbell, lerp } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [0, 16], back: 180 })
  const A = [-32, 38, 40], B = [-47, 75, 12], h = lerp(A, B, q), w = barbell(A, h, 8.5), pole = [0.8, -1, 0.9]
  return [
    floor(-104, 80),
    ...p.leg([51, 9], { far: 1 }), ...p.arm([h[0], h[1], -h[2]], pole, { far: 1 }),
    ...p.head, ...p.trunk, ...p.pec, ...p.leg([47, 8]), w.behind, ...p.arm(h, pole), w.front,
  ]
}

export default { title: 'Supino no chão com halteres', scale: 1.65, origin: [180, 194], pose, still: 0.5 }
