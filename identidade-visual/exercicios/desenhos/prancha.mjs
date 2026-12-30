// Prancha: não há movimento a fazer. Só se vê a respiração.
import { add, dir, place } from '../figura.mjs'
import { person, floor, mix } from '../cena.mjs'

const pose = (q) => {
  const ankle = [0, 19], g = mix(8.4, 9.2, q), p = person({ hip: add(ankle, dir(g), 84.4), back: g, nod: 10 }), s = p.shoulder
  const E = [s[0], 6.4], Q = [E[0] + 26, 5], H = [E[0] + 32, 5], far = (o) => add(o, [4, 1.2])
  const belly = p.abs.map((y) => ({ ...y, pts: place(y.pts.map(([x, k]) => [x - p.torso([[0, 0]])[0][0], k - p.torso([[0, 0]])[0][1]]), add(p.torso([[0, 0]])[0], dir(g - 90), 1.4 * q)) }))
  return [
    floor(-26, 182), ...p.leg(add(ankle, [2, 1]), { far: 1, foot: -76 }), ...p.limb(far(s), far(E), far(Q), far(H), { far: 1 }),
    ...p.head, ...p.trunk, ...belly, ...p.leg(ankle, { foot: -76 }), ...p.limb(s, E, Q, H),
  ]
}

export default { title: 'Prancha', scale: 1.5, origin: [44, 176], pose, still: 0, up: 1.7, top: 0.3, down: 2.1, bottom: 0.4 }
