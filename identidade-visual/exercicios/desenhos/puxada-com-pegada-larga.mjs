// Puxada com barra larga, vista de costas, para se ver o dorsal a trabalhar.
import { FIST, logo, place } from '../figura.mjs'
import { arm, bodyBack, flip, lat, LAT_LINE, SHOULDER, sym } from '../frente.mjs'
import { reach, floor, rod, cable, stack, pulley, pad, lerp } from '../cena.mjs'

const SEAT = -42 // o corpo sentado, em relação ao corpo em pé
const up = (pts) => pts.map(([x, y]) => [x, y + SEAT])
const both = (c, pts, open) => [{ c, pts, open }, { c, pts: flip(pts), open }]
const HIPS = sym([[14, 104], [16.4, 99], [20, 92], [19.6, 85], [14, 81.6], [6, 81.4]])
const SHANK = [[11.4, 50], [20.4, 50], [22.4, 38], [21.4, 28], [18.6, 18], [18, 8], [13, 8], [12.6, 18], [10.6, 28], [10, 38]]
const HEEL = [[12, 11], [11, 5], [11, 0.6], [20, 0.6], [20, 5], [19, 11]]
const A = [41, 164, -5], B = [41, 106, -12]

const pose = (q) => {
  const { back, front } = bodyBack()
  const h = lerp(A, B, q), s = [SHOULDER[0], SHOULDER[1] + SEAT + 4 - 4 * q, 0]
  const { el, wr } = reach(s, h, [0.35, -1, 0.1])
  const body = (l) => l.map((y) => ({ ...y, pts: up(y.pts) }))
  const g = (Math.atan2(h[1] - el[1], h[0] - el[0]) * 180) / Math.PI
  return [
    floor(-48, 48), ...stack(0, 58 * q, 196),
    ...pulley([0, 192]), cable([0, 190], [0, h[1]]),
    rod('p', [-50, h[1] - 3], [-44, h[1]], 2.6), rod('p', [-44, h[1]], [44, h[1]], 2.6), rod('p', [44, h[1]], [50, h[1] - 3], 2.6),
    ...both('b', SHANK), ...both('k', HEEL),
    rod('m', [0, 0], [0, 36], 7),
    ...body(back.slice(back.findIndex((y, i) => i > 1 && y.c === 'b'))), // do tronco para cima
    { c: 'q', pts: up(HIPS) }, ...body(front.slice(1)),
    ...both('h', up(lat(q))), ...both('j', up(LAT_LINE), 1),
    logo('s', [0, 140 + SEAT], 14),
    pad([-17, 36], [17, 36], 6),
    ...both('b g', arm(s, el, wr, 1)), ...both('b', place(FIST, h, g)),
  ]
}

export default { title: 'Puxada com pegada larga', scale: 1.24, origin: [160, 250], pose, still: 0.5 }
