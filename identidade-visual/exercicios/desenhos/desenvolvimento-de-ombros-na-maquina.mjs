// Desenvolvimento na máquina, visto de lado: as pegas sobem num arco.
import { add, dir } from '../figura.mjs'
import { person, floor, rod, pad, stack, knob, mix } from '../cena.mjs'

const PIVOT = [-38, 122], ARM = 58

const pose = (q) => {
  const p = person({ hip: [0, 50], back: 95 })
  const at = (k) => add(PIVOT, dir(mix(-12, 36, k)), ARM), h = at(q), pole = [0.7, -1, 0.5]
  return [
    floor(-76, 66), ...stack(-60, 44 * q, 150), rod('m', [-38, 0], [-38, 150], 5), rod('m', [-60, 150], [-38, 150], 4),
    rod('m', [0, 0], [0, 36], 6), rod('m', [-38, 5], [0, 5], 4), rod('m', [-38, 88], [-22, 88], 4),
    rod('e', PIVOT, h, 4), { c: 'n', disc: PIVOT, r: 4.4 },
    pad(p.torso([[-19.4, 4]])[0], p.torso([[-19.4, 60]])[0], 7),
    ...p.leg([42, 9.2], { far: 1 }), ...p.arm([...h, -26], pole, { far: 1 }),
    ...p.head, ...p.trunk, pad([-13, 35.4], [15, 35.4], 6), ...p.leg([40, 8]),
    ...p.arm([...h, 26], pole, { muscle: 'frontDelt' }), knob(at(0), h, 2.8),
  ]
}

export default { title: 'Desenvolvimento de ombros na máquina', scale: 1.38, origin: [166, 244], pose, still: 0.5 }
