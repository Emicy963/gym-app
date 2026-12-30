import { person, floor, cable, cableMachine, knob, mix } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [0, 92.6], back: 91 }), low = (k) => mix(-66, 50, k), h = p.tip(-86, low(q)), A = p.tip(-86, low(0)), at = [62, 14]
  return [
    floor(-36, 104), ...cableMachine(84, at, h, A, 170), ...p.leg([7, 9], { far: 1 }), ...p.swing(-86, low(q), { far: 1, flex: q }),
    ...p.head, ...p.trunk, ...p.leg([0, 8]), cable(at, h), ...p.swing(-86, low(q), { flex: q, muscle: 'biceps' }), knob(A, h, 2.8),
  ]
}

export default { title: 'Rosca na polia', scale: 1.3, origin: [116, 248], pose, still: 0.6 }
