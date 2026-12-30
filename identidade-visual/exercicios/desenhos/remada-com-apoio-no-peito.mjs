// Remada na máquina com apoio no peito: o tronco não sai da almofada.
import { add, dir } from '../figura.mjs'
import { person, floor, rod, pad, stack, knob, mix } from '../cena.mjs'

const PIVOT = [40, 172], ARM = 84

const pose = (q) => {
  const p = person({ hip: [0, 50], back: 90 })
  const at = (k) => add(PIVOT, dir(mix(-77, -106, k)), ARM), h = at(q), pole = [-1, -0.55, 0.4]
  const slide = [4 - 4 * q, 0]
  return [
    floor(-34, 104), ...stack(90, 44 * q, 178), rod('m', [90, 178], [40, 178], 4), rod('m', [64, 0], [64, 178], 5),
    rod('m', [2, 0], [2, 36], 6), rod('m', [2, 4], [64, 4], 4),
    rod('m', [22, 92], [64, 92], 4), pad([21.5, 78], [21.5, 106], 6),
    ...p.leg([42, 9.2], { far: 1 }), ...p.arm([...h, -21], pole, { far: 1, slide }),
    ...p.head, ...p.trunk, ...p.lat, pad([-13, 35.4], [15, 35.4], 6), ...p.leg([40, 8]),
    rod('e', PIVOT, h, 4), { c: 'n', disc: PIVOT, r: 4 },
    ...p.arm([...h, 21], pole, { flex: q * 0.4, slide }), knob(at(0), h, 2.8),
  ]
}

export default { title: 'Remada com apoio no peito', scale: 1.32, origin: [114, 246], pose, still: 0.6 }
