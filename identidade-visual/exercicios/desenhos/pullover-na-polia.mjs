// Pullover na polia: braços quase direitos, num arco da altura da cabeça até às coxas.
import { dir, add } from '../figura.mjs'
import { person, floor, cable, cableMachine, knob, mix } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [-6, 89.5], back: 66, nod: 14 })
  const hand = (k) => [...add(p.shoulder, dir(mix(42, -94, k)), 59), 14]
  const h = hand(q), top = [74, 192]
  return [
    floor(-34, 112), ...cableMachine(98, top, h, hand(0)),
    ...p.leg([9, 9], { far: 1 }), ...p.arm([h[0], h[1], -14], [0, -0.35, 1], { far: 1 }),
    ...p.head, ...p.trunk, ...p.lat, ...p.leg([4, 8]),
    cable(top, h), ...p.arm(h, [0, -0.35, 1]), knob(hand(0), h),
  ]
}

export default { title: 'Pullover na polia', scale: 1.2, origin: [114, 249], pose, still: 0.4 }
