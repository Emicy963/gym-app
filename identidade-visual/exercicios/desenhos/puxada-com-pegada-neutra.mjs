// Puxada na máquina, sentado, vista de lado. Serve também a puxada unilateral.
import { person, floor, rod, cable, cableMachine, knob, pad, lerp } from '../cena.mjs'

export const pulldown = (one) => (q) => {
  const hip = [0, 50], p = person({ hip, back: 100, nod: -4 })
  const A = [12, 154, one ? 14 : 8], B = [one ? 11 : 16, one ? 92 : 97, one ? 17 : 10]
  const h = lerp(A, B, q), top = [24, 192], pole = [-0.35, -1, 0.25]
  const slide = [0, 3 - 3 * q] // a omoplata desce primeiro
  return [
    floor(-34, 82),
    ...cableMachine(66, top, h, A),
    rod('m', [2, 0], [2, 36], 6), rod('m', [30, 66], [56, 66], 4), rod('m', [56, 0], [56, 66], 4),
    ...p.leg([42, 9.2], { far: 1 }),
    ...(one ? p.arm([27, 64, -14], [-1, 0, 0], { far: 1 }) : p.arm([h[0], h[1], -h[2]], pole, { far: 1, slide })),
    ...p.head, ...p.trunk, ...p.lat,
    pad([-13, 35.4], [15, 35.4], 6),
    ...p.leg([40, 8]),
    { c: 'n', disc: [27, 67], r: 5.4 },
    cable(top, [h[0], h[1] + 6]), rod('p', [h[0], h[1] + 6], h, 2.4),
    ...p.arm(h, pole, { flex: q * 0.6, slide }),
    knob(A, h),
  ]
}

export default { title: 'Puxada com pegada neutra', scale: 1.2, origin: [138, 249], pose: pulldown(false), still: 0.5 }
