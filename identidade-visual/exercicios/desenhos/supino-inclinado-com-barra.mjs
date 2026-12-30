// Supino com o banco a 30 graus. Serve a barra, os halteres e o Smith, onde a barra sobe na vertical.
import { person, floor, rod, pad, barbell, lerp } from '../cena.mjs'

const PATHS = {
  bar: [[-29, 92, 30], [-40, 135, 30]],
  bells: [[-33, 89, 36], [-41, 134, 10]],
  smith: [[-30, 91, 30], [-30, 133, 30]],
}

export const inclinePress = (kind) => (q) => {
  const hip = [0, 53], p = person({ hip, back: 150 })
  const [A, B] = PATHS[kind], h = lerp(A, B, q), bells = kind === 'bells'
  const w = barbell(A, h, bells ? 8.5 : 18), pole = [0.9, -1, 0.9]
  const rack = {
    bar: [rod('m', [-72, 0], [-72, 130], 5), rod('m', [-72, 124], [-63, 124], 3), rod('m', [-63, 124], [-63, 129], 3)],
    bells: [],
    smith: [rod('m', [-30, 0], [-30, 164], 5), rod('m', [-44, 1], [-16, 1], 4), rod('m', [-44, 164], [-16, 164], 4)],
  }[kind]
  return [
    floor(-90, 68), ...rack,
    rod('m', [-46, 0], [-46, 52], 5), rod('m', [2, 0], [2, 34], 5), rod('m', [-46, 6], [2, 6], 4),
    pad(p.torso([[-19, 4]])[0], p.torso([[-19, 78]])[0], 7), pad([-8, 35.4], [20, 38], 7),
    ...(bells ? [] : [w.behind]),
    ...p.leg([46, 9], { far: 1 }), ...p.arm([h[0], h[1], -h[2]], pole, { far: 1 }),
    ...p.head, ...p.trunk, ...p.pec, ...p.leg([42, 8]),
    ...(bells ? [w.behind] : []), ...p.arm(h, pole), w.front,
  ]
}

export default { title: 'Supino inclinado com barra', scale: 1.45, origin: [180, 240], pose: inclinePress('bar'), still: 0.5 }
