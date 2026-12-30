// Flexões: o corpo é uma linha direita que roda nas pontas dos pés, e as mãos não saem do sítio.
import { add, dir } from '../figura.mjs'
import { person, floor, rod, pad, mix } from '../cena.mjs'

export const pushUp = ({ step = 0, hands = 30, low = 28, pole = [-1, 0.35, 0.9], close } = {}) => (q) => {
  const ankle = [0, step + 19], line = 131.6
  const tilt = (y) => (Math.asin((y - ankle[1]) / line) * 180) / Math.PI
  const g = mix(tilt(low), tilt(64), q), hip = add(ankle, dir(g), 84.4)
  const p = person({ hip, back: g, nod: 4 }), h = [line * dir(tilt(64))[0] - 2, 3.4, hands]
  return [
    floor(-26, 176),
    ...(step ? [rod('m', [-34, 0], [-34, step - 8], 5), rod('m', [16, 0], [16, step - 8], 5), pad([-44, step - 4.4], [24, step - 4.4], 7)] : []),
    ...p.leg(add(ankle, [2, 1]), { far: 1, foot: -76 }), ...p.arm([h[0], h[1], -hands], pole, { far: 1, flat: 1 }),
    ...p.head, ...p.trunk, ...(close ? [] : p.pec), ...p.leg(ankle, { foot: -76 }), ...p.arm(h, pole, { flat: 1, muscle: close && 'triceps' }),
  ]
}

export default { title: 'Flexões', scale: 1.5, origin: [48, 196], pose: pushUp(), still: 0.4 }
