// Tríceps francês com um halter nas duas mãos, sentado: desce atrás da cabeça.
import { add, dir } from '../figura.mjs'
import { person, floor, rod, pad, dumbbell, mix } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [0, 50], back: 92 }), up = 82, low = mix(216, 84, q), h = p.tip(up, low), w = dumbbell(add(h, dir(low), 3), low, 17)
  return [
    floor(-44, 68), rod('m', [0, 0], [0, 36], 6), rod('m', [-24, 34], [0, 34], 4), rod('m', [-24, 34], [-24, 60], 4), pad([-20.4, 56], [-20.6, 88], 6),
    ...p.leg([42, 9.2], { far: 1 }), ...p.swing(up, low, { far: 1 }), ...p.head, ...p.trunk, pad([-13, 35.4], [15, 35.4], 6), ...p.leg([40, 8]),
    ...w.behind, ...w.front, ...p.swing(up, low, { muscle: 'triceps' }),
  ]
}

export default { title: 'Tríceps francês com halter', scale: 1.3, origin: [146, 248], pose, still: 0.4 }
