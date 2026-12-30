// Cadeira extensora e cadeira flexora: sentado, só a perna abaixo do joelho mexe.
import { add, dir } from '../figura.mjs'
import { person, floor, rod, pad, stack, mix } from '../cena.mjs'

export const legChair = (curl) => (q) => {
  const p = person({ hip: [0, 62], back: 104 }), g = curl ? mix(-8, -108, q) : mix(-104, -6, q), knee = [44, 62]
  const ankle = add(knee, dir(g), 40.9), d = dir(g), side = curl ? -1 : 1
  const roller = add(add(knee, d, 34), dir(g + 90), side * 8.4), hold = [8, 50]
  return [
    floor(-62, 104), ...stack(-46, 44 * q, 150), rod('m', [-46, 5], [40, 5], 4), rod('m', [4, 5], [4, 46], 6), rod('m', [40, 5], [44, 56], 5),
    pad(p.torso([[-19.4, 2]])[0], p.torso([[-19.4, 58]])[0], 7),
    ...p.leg(add(ankle, [3, 1]), { far: 1, foot: g + 90 }), ...p.arm([...hold, -24], [-1, 0, 0.2], { far: 1 }),
    ...p.head, ...p.trunk, pad([-13, 47], [36, 47], 7),
    rod('n', knee, add(add(knee, d, 34), dir(g + 90), side * 3), 3.4),
    ...p.leg(ankle, { foot: g + 90, muscle: curl ? 'ham' : 'quad' }), { c: 'n', disc: knee, r: 4 },
    { move: roller, of: [{ c: 'e g', disc: [0, 0], r: 5.4 }, { c: 'n', disc: [0, 0], r: 1.8 }] },
    ...(curl ? [rod('e', [24, 77.6], [38, 77], 7)] : []), ...p.arm([...hold, 24], [-1, 0, 0.2]),
  ]
}

export default { title: 'Cadeira extensora', scale: 1.42, origin: [132, 244], pose: legChair(false), still: 0.75 }
