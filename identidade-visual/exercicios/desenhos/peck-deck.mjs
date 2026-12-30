// Peck deck, visto de frente: os antebraços nas almofadas fecham à frente do peito.
import { dir, FIST, logo, place } from '../figura.mjs'
import { armsToViewer, body, flip, PEC, PEC_LINE, SEATED, seatedLegs, SHOULDER } from '../frente.mjs'
import { floor, rod, stack, mix } from '../cena.mjs'

const both = (c, pts, open) => [{ c, pts, open }, { c, pts: flip(pts), open }]
const up = (pts) => pts.map(([x, y]) => [x, y + SEATED])

const pose = (q) => {
  const s = [SHOULDER[0], SHOULDER[1] + SEATED], t = dir(mix(0, 105, q))
  const drop = 9, r = Math.sqrt(31 ** 2 - drop ** 2) // cotovelo um pouco abaixo do ombro
  const el = [s[0] + r * t[0], s[1] - drop], wr = [el[0], el[1] + 26], h = [el[0], el[1] + 33]
  const px = el[0] - mix(0, 4.6, q) // a almofada fica à frente do antebraço, e ao fechar, do lado de dentro
  const { back, front } = body()
  const both2 = (a, b, c, w) => [rod(c, a, b, w), rod(c, ...flip([a, b]), w)]
  return [
    floor(-60, 60), ...stack(0, 44 * q, 176),
    ...both2([8, 176], [52, 176], 'm', 5), rod('m', [0, 0], [0, 36], 7),
    ...both2([px, 176], [px, el[1] + 24], 'n', 3), // o braço da máquina passa por trás
    rod('e', [0, 48], [0, 112], 30),
    ...back.slice(back.findIndex((y, i) => i > 1 && y.c === 'b')).map((y) => ({ ...y, pts: up(y.pts) })), { c: 'p', pts: up(front[1].pts) },
    ...both('h', up(PEC)), ...both('j', up(PEC_LINE), 1), logo('s', [0, 76], 11),
    rod('e', [-20, 38], [20, 38], 7), ...seatedLegs(),
    ...armsToViewer(s, el, wr), ...both('b', place(FIST, h, 90)),
    ...both2([px, el[1] + 5], [px, el[1] + 21], 'e', 6),
  ]
}

export default { title: 'Peck deck', scale: 1.34, origin: [160, 247], pose, still: 0.4 }
