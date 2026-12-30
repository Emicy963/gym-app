// Mesa flexora: deitado de barriga para baixo, os calcanhares sobem até perto das nádegas.
import { add, dir } from '../figura.mjs'
import { person, floor, rod, pad, stack, mix } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [0, 70], back: 0, nod: 14 }), g = mix(182, 72, q), knee = [-44, 69], ankle = add(knee, dir(g), 40.9), d = dir(g)
  const roller = add(add(knee, d, 34), dir(g + 90), -8.4), hold = [72, 42]
  return [
    floor(-104, 112), ...stack(98, 44 * q, 130), rod('m', [-44, 5], [98, 5], 4), rod('m', [-44, 5], [-44, 60], 5), rod('m', [44, 5], [44, 48], 5),
    ...p.leg(add(ankle, [3, 1]), { far: 1, foot: g + 90 }), ...p.arm([...hold, -18], [0.4, -1, 0.3], { far: 1 }),
    ...p.head, ...p.trunk, pad([-36, 54], [54, 50], 7), rod('m', [66, 42], [78, 42], 3), rod('m', [66, 42], [52, 48], 3),
    rod('n', knee, add(add(knee, d, 34), dir(g + 90), -3), 3.4),
    ...p.leg(ankle, { foot: g + 90, muscle: 'ham' }), { c: 'n', disc: knee, r: 4 },
    { move: roller, of: [{ c: 'e g', disc: [0, 0], r: 5.4 }, { c: 'n', disc: [0, 0], r: 1.8 }] }, ...p.arm([...hold, 18], [0.4, -1, 0.3]),
  ]
}

export default { title: 'Mesa flexora', scale: 1.42, origin: [156, 222], pose, still: 0.6 }
