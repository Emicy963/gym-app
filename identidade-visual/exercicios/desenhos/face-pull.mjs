// Face pull: a corda vem à altura da cara, com os cotovelos altos e abertos.
import { person, floor, rod, cable, cableMachine, lerp } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [-4, 92], back: 93 })
  const A = [50, 156, 8], B = [15, 160, 26], h = lerp(A, B, q), top = [86, 162], knot = [h[0] + 13 - 5 * q, h[1] + 0.4], pole = [-0.35, -0.15, 1]
  return [
    floor(-40, 122), ...cableMachine(106, top, knot, [63, 156.4]),
    ...p.leg([8, 9], { far: 1 }), rod('p', knot, [h[0] + 4, h[1] + 3], 2.2), ...p.arm([h[0], h[1], -h[2]], pole, { far: 1, soft: 1 }),
    ...p.head, ...p.trunk, ...p.leg([-6, 8]),
    cable(top, knot), rod('p', knot, h, 2.4), ...p.arm(h, pole, { soft: 1, muscle: 'rearDelt' }),
  ]
}

export default { title: 'Face pull', scale: 1.22, origin: [104, 249], pose, still: 0.6 }
