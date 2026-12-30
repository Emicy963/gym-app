// Tríceps francês na polia: de costas para a máquina, braços ao lado da cabeça.
import { person, floor, cable, cableMachine, knob, mix } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [2, 90.5], back: 80 }), up = 78, low = (k) => mix(212, 74, k), h = p.tip(up, low(q)), A = p.tip(up, low(0)), at = [-62, 14]
  return [
    floor(-104, 46), ...cableMachine(-84, at, h, A, 170), ...p.leg([22, 9], { far: 1 }), ...p.swing(up, low(q), { far: 1 }),
    ...p.head, ...p.trunk, ...p.leg([-8, 8]), cable(at, h), ...p.swing(up, low(q), { muscle: 'triceps' }), knob(A, h, 2.8),
  ]
}

export default { title: 'Tríceps francês na polia', scale: 1.13, origin: [186, 249], pose, still: 0.6 }
