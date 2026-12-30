// Ponte de glúteos: como a elevação pélvica, mas com os ombros no chão.
import { add, dir } from '../figura.mjs'
import { person, floor, barbell, mix } from '../cena.mjs'

const SH = [-48, 16]

const pose = (q) => {
  const at = (k) => { const g = mix(0, 31, k); return person({ hip: add(SH, dir(g), 48), back: 180 + g, nod: -g }) }
  const p = at(q), crease = (k) => at(k).torso([[18.6, 1]])[0], h = crease(q), w = barbell(crease(0), h, 9)
  return [
    floor(-104, 72), w.behind, ...p.leg([40, 9], { far: 1 }), ...p.arm([...h, -20], [-0.3, 1, 0.8], { far: 1 }),
    ...p.head, ...p.trunk, ...p.leg([36, 8], { muscle: 'glute' }), ...p.arm([...h, 20], [-0.3, 1, 0.8]), w.front,
  ]
}

export default { title: 'Ponte de glúteos com halter', scale: 1.65, origin: [184, 194], pose, still: 0.9 }
