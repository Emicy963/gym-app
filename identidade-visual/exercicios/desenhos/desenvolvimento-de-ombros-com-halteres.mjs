// Desenvolvimento sentado, visto de frente.
import { FIST, logo, place } from '../figura.mjs'
import { armsToViewer, body, both, frontDelt, lowered, mirror, seatedLegs, SHOULDER, upperBody } from '../frente.mjs'
import { reach, floor, rod, dumbbell, lerp } from '../cena.mjs'

const pose = (q) => {
  const s = [SHOULDER[0], SHOULDER[1] - 42 + 2 * q, 0], h = lerp([42, 124, 12], [15, 163, 6], q)
  h[0] += 5 * Math.sin(Math.PI * q)
  const { el, wr } = reach(s, h, [1, -0.8, 0.2]), { back, front } = body(), bell = dumbbell(h)
  return [
    floor(-54, 54), rod('m', [0, 0], [0, 36], 7), rod('e', [0, 48], [0, 116], 30),
    ...lowered(upperBody(back)), ...lowered(front.slice(1)), logo('s', [0, 92], 15),
    rod('e', [-20, 38], [20, 38], 7), ...seatedLegs(),
    ...armsToViewer(s, el, wr), ...both('h', frontDelt(s, el)),
    ...mirror(bell.behind), ...both('b g', place(FIST, h, 90)), ...mirror(bell.front),
  ]
}

export default { title: 'Desenvolvimento de ombros com halteres', scale: 1.36, origin: [160, 246], pose, still: 0.3 }
