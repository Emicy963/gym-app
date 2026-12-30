// Desenvolvimento em pé, visto de lado: a barra sobe da clavícula até ficar por cima dos ombros.
import { person, floor, barbell, lerp } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [0, 92.4], back: 91.5 })
  const A = [16, 147, 26], B = [1, 200, 26], h = lerp(A, B, q)
  h[0] += 5 * Math.sin(Math.PI * q) // contorna a cara
  const w = barbell(A, h, 15), pole = [0.9, -1, 0.25]
  return [
    floor(-44, 54), w.behind,
    ...p.leg([5, 9], { far: 1 }), ...p.arm([h[0], h[1], -26], pole, { far: 1 }),
    ...p.head, ...p.trunk, ...p.leg([0, 8]), ...p.arm(h, pole, { muscle: 'frontDelt' }), w.front,
  ]
}

export default { title: 'Desenvolvimento militar com barra', scale: 1.1, origin: [156, 246], pose, still: 0.45 }
