// Rosca martelo: a palma fica virada para dentro, por isso o halter vê-se ao comprido.
import { person, floor, dumbbell, mix } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [0, 92.6] }), low = mix(-76, 46, q), h = p.tip(-88, low), w = dumbbell(h, low + 90, 13), f = dumbbell([h[0] + 4, h[1] + 1.2], low + 90, 13)
  return [
    floor(-40, 58), ...p.leg([7, 9], { far: 1 }), ...f.behind, ...p.swing(-88, low, { far: 1, flex: q }), ...f.front,
    ...p.head, ...p.trunk, ...p.leg([0, 8]), ...w.behind, ...p.swing(-88, low, { flex: q, muscle: 'biceps' }), ...w.front,
  ]
}

export default { title: 'Rosca martelo', scale: 1.3, origin: [146, 248], pose, still: 0.6 }
