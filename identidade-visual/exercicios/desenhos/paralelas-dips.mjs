// Paralelas com o tronco inclinado, para trabalhar o peito.
import { add, sub, dir, place, SHOULDER } from '../figura.mjs'
import { person, floor, rod, lerp, mix } from '../cena.mjs'

const BAR = 112

const pose = (q) => {
  const lean = mix(58, 74, q), s = lerp([33, BAR + 42], [12, BAR + 63], q)
  const hip = sub(s, place([SHOULDER], [0, 0], lean - 90)[0])
  const p = person({ hip, back: lean, nod: mix(16, 8, q) }), ankle = add(hip, [-46, -58])
  const h = [8, BAR + 4, 26], pole = [-1, 0.2, 0.5]
  const frame = (k, c) => [rod(c, [-34, BAR + k], [40, BAR + k], 4), rod(c, [-28, 0], [-28, BAR + k], 5), rod(c, [34, 0], [34, BAR + k], 5)]
  return [
    floor(-60, 66), ...frame(1.2, 'm'),
    ...p.leg(add(ankle, [4, 1]), { far: 1, foot: -72 }), ...p.arm([h[0], h[1], -26], pole, { far: 1, fist: -90 }),
    ...p.head, ...p.trunk, ...p.pec, ...p.leg(ankle, { foot: -72 }),
    ...frame(0, 'e'), ...p.arm(h, pole, { fist: -90 }),
  ]
}

export default { title: 'Paralelas (dips)', scale: 1.13, origin: [156, 249], pose, still: 0.5 }
