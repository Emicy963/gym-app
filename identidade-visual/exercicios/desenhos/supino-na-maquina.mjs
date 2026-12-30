// Supino sentado na máquina: as costas não saem do encosto.
import { add, dir } from '../figura.mjs'
import { person, floor, rod, pad, stack, knob, mix } from '../cena.mjs'

const PIVOT = [33, 172], ARM = 84

const pose = (q) => {
  const p = person({ hip: [0, 50], back: 95 })
  const at = (k) => add(PIVOT, dir(mix(-103, -73, k)), ARM), h = at(q), pole = [-1, -0.6, 0.9]
  return [
    floor(-76, 74), ...stack(-60, 44 * q, 178), rod('m', [-60, 178], PIVOT.with(1, 178), 4), rod('m', [-30, 0], [-30, 178], 5),
    rod('m', [0, 0], [0, 36], 6), rod('m', [-30, 5], [0, 5], 4), rod('m', [-30, 92], [-22, 92], 4),
    pad(p.torso([[-19.4, 4]])[0], p.torso([[-19.4, 62]])[0], 7),
    ...p.leg([42, 9.2], { far: 1 }), ...p.arm([...h, -mix(28, 18, q)], pole, { far: 1 }),
    ...p.head, ...p.trunk, ...p.pec, pad([-13, 35.4], [15, 35.4], 6), ...p.leg([40, 8]),
    rod('e', PIVOT, h, 4), { c: 'n', disc: PIVOT, r: 4 },
    ...p.arm([...h, mix(28, 18, q)], pole), knob(at(0), h, 2.8),
  ]
}

export default { title: 'Supino na máquina', scale: 1.32, origin: [160, 246], pose, still: 0.5 }
