// Supino no banco plano, visto de lado. Serve a barra, os halteres e a pegada fechada.
import { person, floor, rod, pad, barbell, lerp } from '../cena.mjs'

export const flatPress = (bells, close) => (q) => {
  const p = person({ hip: [0, 58], back: 180 })
  const A = bells ? [-40, 75, 36] : close ? [-30, 78, 20] : [-35, 78, 30], B = bells ? [-48, 117, 10] : [-46, 118, close ? 20 : 30]
  const h = lerp(A, B, q), w = barbell(A, h, bells ? 8.5 : 18), pole = close ? [0.7, -1, 0.1] : [0.7, -1, 0.9]
  return [
    floor(-104, 66),
    ...(bells ? [] : [rod('m', [-74, 0], [-74, 108], 5), rod('m', [-74, 104], [-66, 104], 3), rod('m', [-66, 104], [-66, 109], 3)]),
    rod('m', [-58, 0], [-58, 40], 5), rod('m', [4, 0], [4, 40], 5), pad([-84, 38.6], [8, 38.6], 7),
    ...(bells ? [] : [w.behind]),
    ...p.leg([42, 9], { far: 1 }), ...p.arm([h[0], h[1], -h[2]], pole, { far: 1 }),
    ...p.head, ...p.trunk, ...(close ? [] : p.pec), ...p.leg([38, 8]),
    ...(bells ? [w.behind] : []), ...p.arm(h, pole, { muscle: close && 'triceps' }), w.front,
  ]
}

export default { title: 'Supino plano com barra', scale: 1.6, origin: [190, 228], pose: flatPress(false), still: 0.5 }
