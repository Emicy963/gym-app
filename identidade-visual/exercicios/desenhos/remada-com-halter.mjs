// Remada com um halter: joelho e mão do lado de lá no banco, halter até à anca.
import { person, floor, rod, pad, dumbbell, lerp } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [0, 91], back: 14, nod: 14 })
  const h = lerp([49, 41, 20], [21, 82, 20], q), bell = dumbbell(h)
  return [
    floor(-66, 88),
    rod('m', [-46, 0], [-46, 38], 5), rod('m', [58, 0], [58, 38], 5), pad([-54, 38], [66, 38], 7),
    ...p.arm([51, 48, -18], [-1, 0, 0], { far: 1 }), ...p.leg([-39, 49], { far: 1, foot: 186, from: [-1, 91] }),
    ...p.head, ...p.trunk, ...p.lat, ...p.leg([-14, 8]),
    ...bell.behind, ...p.arm(h, [-1, 0.8, 0.1], { flex: q * 0.4 }), ...bell.front,
  ]
}

export default { title: 'Remada com halter', scale: 1.55, origin: [142, 238], pose, still: 0.6 }
