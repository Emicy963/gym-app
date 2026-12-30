// Elevação lateral na máquina, de frente: cotovelos dobrados, as almofadas empurram-se com os braços.
import { L, add, along, dir, FIST, logo, place } from '../figura.mjs'
import { armsToViewer, body, both, lowered, mirror, seatedLegs, SHOULDER, sideDelt, upperBody } from '../frente.mjs'
import { floor, rod, mix } from '../cena.mjs'

const pose = (q) => {
  const s = [SHOULDER[0], SHOULDER[1] - 42 + 1.4 * q], a = mix(-76, -2, q), el = add(s, dir(a), L.arm)
  const wr = add(el, [-1, -7]), h = add(el, [-1.6, -9]) // o antebraço aponta para quem vê
  const { back, front } = body(), out = along(s, el, [[0.6, 9.4], [1.08, 9.4], [0.84, 13]]), pivot = [22, 122]
  return [
    floor(-54, 54), rod('m', [0, 0], [0, 130], 7), rod('m', [-22, 122], [22, 122], 5), rod('e', [0, 48], [0, 116], 30),
    ...mirror([rod('n', pivot, out[2], 3.4), { c: 'n', disc: pivot, r: 4.4 }]),
    ...lowered(upperBody(back)), ...lowered(front.slice(1)), logo('s', [0, 92], 15),
    rod('e', [-20, 38], [20, 38], 7), ...seatedLegs(),
    ...mirror([rod('e', out[0], out[1], 7)]),
    ...armsToViewer(s, el, wr), ...both('h', sideDelt(s, el, q)), ...both('b g', place(FIST, h, -96)),
  ]
}

export default { title: 'Elevação lateral na máquina', scale: 1.46, origin: [160, 244], pose, still: 0.7 }
