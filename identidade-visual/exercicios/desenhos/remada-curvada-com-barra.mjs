// Remada curvada: tronco fixo a 40 graus do chão, barra até ao fundo das costelas.
import { person, floor, barbell, dumbbell, lerp } from '../cena.mjs'

export const bentRow = (bells) => (q) => {
  const p = person({ hip: [0, 84], back: 40, nod: 12 })
  const A = bells ? [37, 54, 18] : [34, 55, 26], B = bells ? [22, 89, 20] : [29, 82, 26]
  const h = lerp(A, B, q), pole = bells ? [-1, 0.7, 0.1] : [-1, 0.5, 0.5], slide = [0, 0]
  const w = bells ? dumbbell(h) : barbell(A, h, 17), list = (x) => [x].flat()
  const far = bells ? dumbbell([h[0] + 4, h[1] + 1.2]) : undefined
  return [
    floor(-30, 84),
    ...p.leg([27, 9], { far: 1 }), ...(far ? [...far.behind, ...far.front] : []),
    ...p.arm([h[0], h[1], -h[2]], pole, { far: 1, slide }),
    ...p.head, ...p.trunk, ...p.lat, ...p.leg([22, 8]),
    ...list(w.behind), ...p.arm(h, pole, { flex: q * 0.4, slide }), ...list(w.front),
  ]
}

export default { title: 'Remada curvada com barra', scale: 1.5, origin: [122, 246], pose: bentRow(false), still: 0.6 }
