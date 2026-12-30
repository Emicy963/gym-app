// Panturrilha sentado: a almofada carrega nos joelhos.
import { add, bend, L } from '../figura.mjs'
import { person, floor, rod, pad, mix } from '../cena.mjs'
import { heel } from './panturrilha-em-pe-com-halteres.mjs'

const HIP = [0, 62], BALL = [52, 14], PIVOT = [92, 58]

const pose = (q) => {
  const p = person({ hip: HIP, back: 86 }), { foot, ankle } = heel(q, BALL), knee = bend(HIP, ankle, L.thigh, L.shank, 1), over = add(knee, [-4, 12]), low = heel(0, BALL).ankle
  const up = (over[1] - add(bend(HIP, low, L.thigh, L.shank, 1), [-4, 12])[1]) * 0.6, h = [over[0] + 7, over[1] + 8]
  return [
    floor(-44, 106), rod('m', [0, 2], [92, 2], 5), rod('m', [0, 2], [0, 46], 6), rod('m', [92, 2], PIVOT, 5), { c: 'e', poly: [[46, 4], [70, 4], [70, 14], [46, 14]] },
    rod('n', PIVOT, over, 4), { move: [0, up], of: [{ c: 'p', disc: [76, 72], r: 13 }, { c: 'e', disc: [76, 72], r: 8 }, { c: 'p', disc: [76, 72], r: 2.4 }] },
    ...p.leg(add(ankle, [3, 0.8]), { far: 1, foot }), ...p.arm([...h, -14], [-0.6, -1, 0.2], { far: 1 }),
    ...p.head, ...p.trunk, pad([-14, 47.4], [16, 47.4], 6), ...p.leg(ankle, { foot, muscle: 'calf' }), pad(add(over, [-7, 0]), add(over, [7, 0]), 8),
    rod('n', over, h, 3), ...p.arm([...h, 14], [-0.6, -1, 0.2]),
  ]
}

export default { title: 'Panturrilha sentado', scale: 1.42, origin: [114, 244], pose, still: 0.9 }
