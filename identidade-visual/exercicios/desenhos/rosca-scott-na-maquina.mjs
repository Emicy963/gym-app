// Rosca Scott na máquina: o braço assenta na almofada inclinada e só o antebraço roda.
import { add, dir } from '../figura.mjs'
import { person, floor, rod, pad, knob, stack, mix } from '../cena.mjs'

const UP = -42

const pose = (q) => {
  const p = person({ hip: [0, 50], back: 76, nod: 6 }), low = (k) => mix(-34, 98, k), h = p.tip(UP, low(q))
  const el = add(p.shoulder, dir(UP), 31), under = (t) => add(add(p.shoulder, dir(UP), t), dir(UP - 90), 10.5)
  return [
    floor(-30, 104), ...stack(88, 40 * q, 130), rod('m', [46, 5], [88, 5], 4), rod('m', [2, 0], [2, 36], 6), rod('m', [2, 5], [46, 5], 4), rod('m', [40, 5], under(24), 5),
    ...p.leg([42, 9.2], { far: 1 }), ...p.swing(UP, low(q), { far: 1, flex: q }),
    ...p.head, ...p.trunk, pad([-13, 35.4], [15, 35.4], 6), ...p.leg([40, 8]), pad(under(8), under(36), 7),
    rod('n', [el[0] + 4, el[1]], add([h[0] + 4, h[1]], dir(low(q)), 0), 3.4), { c: 'n', disc: [el[0] + 4, el[1]], r: 5 },
    ...p.swing(UP, low(q), { flex: q, muscle: 'biceps' }), knob(p.tip(UP, low(0)), h, 3),
  ]
}

export default { title: 'Rosca Scott na máquina', scale: 1.5, origin: [104, 242], pose, still: 0.5 }
