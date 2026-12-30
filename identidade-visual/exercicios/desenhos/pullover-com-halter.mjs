// Pullover com um halter, deitado ao comprido no banco.
import { dir, add } from '../figura.mjs'
import { person, floor, rod, pad, dumbbell, mix } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [0, 58], back: 180 })
  const g = mix(170, 86, q), h = add(p.shoulder, dir(g), 58), z = 5
  const bell = dumbbell(add(h, dir(g), -3), g, 21)
  return [
    floor(-122, 66),
    rod('m', [-58, 0], [-58, 40], 5), rod('m', [4, 0], [4, 40], 5), pad([-84, 38.6], [8, 38.6], 7),
    ...p.leg([42, 9], { far: 1 }), ...p.arm([...h, -z], [0, 0.4, 1], { far: 1 }),
    ...p.head, ...p.trunk, ...p.lat, ...p.leg([38, 8]),
    ...bell.behind, ...bell.front, ...p.arm([...h, z], [0, 0.4, 1]),
  ]
}

export default { title: 'Pullover com halter', scale: 1.5, origin: [204, 216], pose, still: 0.4 }
