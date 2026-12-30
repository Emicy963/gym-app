// Barra fixa, vista de costas: as mãos não saem do sítio, sobe o corpo.
import { FIST, logo, place } from '../figura.mjs'
import { arm, bodyBack, flip, lat, LAT_LINE, SHOULDER } from '../frente.mjs'
import { reach, floor, rod, mix } from '../cena.mjs'

const BAR = 217, HANDS = 34
const both = (c, pts, open) => [{ c, pts, open }, { c, pts: flip(pts), open }]

const pose = (q) => {
  const { back, front } = bodyBack()
  const rise = mix(8, 60, q), move = [0, rise]
  const s = [SHOULDER[0], SHOULDER[1] + rise + 4 - 4 * q, 0], h = [HANDS, BAR, -8]
  const { el, wr } = reach(s, h, [0.4, -1, 0.1])
  const g = (Math.atan2(h[1] - el[1], h[0] - el[0]) * 180) / Math.PI
  return [
    floor(-74, 74),
    ...[-62, 62].flatMap((x) => [rod('m', [x, 0], [x, BAR], 5), rod('m', [x - 10, 1], [x + 10, 1], 4)]),
    rod('n', [-62, BAR], [62, BAR], 3),
    { move, of: back },
    { move, of: [...front, ...both('h', lat(0.6)), ...both('j', LAT_LINE, 1), logo('s', [0, 140], 14)] },
    ...both('b g', arm(s, el, wr, 1)), ...both('b', place(FIST, h, 90)),
  ]
}

export default { title: 'Barra fixa', scale: 0.98, origin: [160, 249], pose, still: 0.5 }
