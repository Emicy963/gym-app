// Elevação lateral com um braço, de frente: o cabo vem de baixo, do outro lado, e passa à frente do corpo.
import { L, add, dir, FIST, logo, place } from '../figura.mjs'
import { arm, body, flip, SHOULDER, sideDelt } from '../frente.mjs'
import { floor, rod, cable, stack, pulley, mix } from '../cena.mjs'

const pose = (q) => {
  const at = (k) => {
    const sh = add(SHOULDER, [-0.6 * k, 1.4 * k]), a = mix(-88, -3, k), el = add(sh, dir(a), L.arm), g = a - 11
    return { sh, el, g, wr: add(el, dir(g), L.forearm), h: add(el, dir(g), L.forearm + L.grip) }
  }
  const { sh, el, wr, h, g } = at(q), low = [-62, 14], out = (p) => Math.hypot(p[0] - low[0], p[1] - low[1])
  const { back, front } = body(), rest = [[22.5, 113], [26, 87.4], [27, 80.6]]
  return [
    floor(-94, 78), ...stack(-78, out(h) - out(at(0).h), 170), rod('m', [-70, 14], low, 4), ...pulley(low),
    ...back, { c: 'b g', pts: flip(arm(SHOULDER, rest[0], rest[1])) }, { c: 'b', pts: flip(place(FIST, rest[2], -82)) },
    { c: 'b g', pts: arm(sh, el, wr) }, ...front, logo('s', [0, 134], 17),
    { c: 'h', pts: sideDelt(sh, el, q) },
    cable(low, h), { c: 'b g', pts: place(FIST, h, g) }, rod('p', add(h, dir(g + 90), -5), add(h, dir(g + 90), 5), 2.6),
  ]
}

export default { title: 'Elevação lateral na polia', scale: 1.28, origin: [166, 246], pose, still: 0.75 }
