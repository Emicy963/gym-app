// Remada sentada na polia baixa. Serve a pegada fechada e a aberta.
import { person, floor, rod, cable, stack, pulley, knob, pad, lerp, mix } from '../cena.mjs'

export const seatedRow = (wide) => (q) => {
  const p = person({ hip: [0, 47], back: mix(84, 93, q) })
  const A = wide ? [56, 90, 34] : [63, 86, 7], B = wide ? [19, 83, 34] : [19, 70, 9]
  const h = lerp(A, B, q), pole = wide ? [-0.8, -0.45, 0.45] : [-0.6, -1, 0.2], low = [106, 72]
  const slide = [4 - 4 * q, 0] // no início, os ombros vão um pouco à frente
  return [
    floor(-30, 140), ...stack(126, Math.hypot(low[0] - h[0], low[1] - h[1]) - Math.hypot(low[0] - A[0], low[1] - A[1]), 150),
    rod('m', [106, 0], [106, 78], 5), ...pulley(low),
    rod('m', [-10, 0], [-10, 32], 5), rod('m', [-10, 8], [106, 8], 5), rod('m', [40, 8], [40, 32], 5), pad([-16, 31.6], [44, 31.6], 6),
    rod('e', [90, 30], [84, 66], 4),
    ...p.leg([76, 45], { far: 1, foot: 76 }), ...p.arm([h[0], h[1], -h[2]], pole, { far: 1, slide }),
    ...p.head, ...p.trunk, ...p.lat, ...p.leg([75, 42], { foot: 76 }),
    cable(low, [h[0] + 8, h[1]]), rod('p', [h[0] + 8, h[1]], h, 2.4),
    ...p.arm(h, pole, { flex: q * 0.5, slide }), knob(A, h, wide ? 3 : 2.4),
  ]
}

export default { title: 'Remada sentada na polia', scale: 1.5, origin: [76, 236], pose: seatedRow(false), still: 0.6 }
