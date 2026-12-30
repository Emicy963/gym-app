// Coice na polia: apoiado na máquina, a perna de cá vai atrás contra o cabo preso ao tornozelo.
import { add, dir } from '../figura.mjs'
import { person, floor, rod, cable, cableMachine, mix } from '../cena.mjs'

const HIP = [0, 91]

const pose = (q) => {
  const p = person({ hip: HIP, back: mix(66, 60, q), nod: 14 }), g = (k) => mix(-74, -136, k), foot = (k) => add(HIP, dir(g(k)), 83), a = foot(q), at = [66, 14], h = [68, 118]
  return [
    floor(-76, 108), ...cableMachine(88, at, a, foot(0), 170), rod('n', [80, 118], [66, 118], 3.4), ...p.leg([6, 9], { far: 1 }), ...p.arm([...h, -12], [0.2, -1, 0.2], { far: 1 }),
    ...p.head, ...p.trunk, cable(at, a), ...p.leg(a, { foot: g(q) + 90, muscle: 'glute' }),
    rod('p', add(a, dir(g(q) + 90), -4.4), add(a, dir(g(q) + 90), 4.4), 3.4), ...p.arm([...h, 12], [0.2, -1, 0.2]),
  ]
}

export default { title: 'Coice de glúteo na polia', scale: 1.36, origin: [138, 246], pose, still: 0.9 }
