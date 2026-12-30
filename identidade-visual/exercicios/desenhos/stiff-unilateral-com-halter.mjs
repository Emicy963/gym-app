// Stiff numa perna: a outra sobe atrás, em linha com o tronco.
import { add, dir } from '../figura.mjs'
import { person, floor, dumbbell, lerp, mix, hang } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: lerp([-10, 91], [0, 92.4], q), back: mix(8, 90, q), nod: mix(12, 0, q) }), g = mix(-176, -98, q)
  const h = hang(p.shoulder, mix(-10, 9, q)), w = dumbbell(h, 0, 14)
  return [
    floor(-60, 66), ...p.leg(add(p.torso([[0, 0]])[0], dir(g), 83), { far: 1, foot: g + 90 }), ...p.arm([...hang(p.shoulder, mix(-2, 4, q)), -20], [-1, 0, 0.3], { far: 1 }),
    ...p.head, ...p.trunk, ...p.leg([0, 8], { muscle: 'ham' }), ...w.behind, ...p.arm([...h, 20], [-1, 0, 0.3]), ...w.front,
  ]
}

export default { title: 'Stiff unilateral com halter', scale: 1.32, origin: [160, 248], pose, still: 0.12 }
