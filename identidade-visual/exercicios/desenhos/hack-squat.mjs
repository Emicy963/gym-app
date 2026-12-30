// Hack squat: as costas deslizam encostadas aos carris inclinados.
import { add, dir, place } from '../figura.mjs'
import { person, floor, rod, pad } from '../cena.mjs'

const RAIL = 118, ankle = [32, 23], FOOT = 16, TOP = [-3, 98]

const pose = (q) => {
  const slide = -43 * (1 - q), hip = add(TOP, dir(RAIL), slide), p = person({ hip, back: RAIL }), top = person({ hip: TOP, back: RAIL })
  const move = dir(RAIL).map((v) => v * slide), t = (x, y) => top.torso([[x, y]])[0]
  const sole = place([[-16, -10], [26, -10]], ankle, FOOT), h = [...p.torso([[13, 53]])[0], 22]
  return [
    floor(-72, 72), rod('m', t(-27, 76), t(-27, -84), 5), rod('m', t(-27, 72), [t(-27, 72)[0], 0], 5),
    rod('m', [sole[1][0] - 4, 0], [sole[1][0] - 4, sole[1][1] - 2], 5), rod('n', sole[0], sole[1], 4),
    { move, of: [rod('e', t(-19.4, -6), t(-19.4, 78), 7), rod('n', t(-26, 8), t(-26, 40), 5)] },
    ...p.leg(add(ankle, [3, 1]), { far: 1, foot: FOOT }), ...p.arm([...h.slice(0, 2), -22], [1, -0.4, 0], { far: 1, soft: 1 }),
    ...p.head, ...p.trunk, ...p.leg(ankle, { foot: FOOT, muscle: 'quad' }),
    { move, of: [rod('e', t(-17, 59), t(9, 59), 6)] }, ...p.arm(h, [1, -0.4, 0.2], { soft: 1 }),
  ]
}

export default { title: 'Hack squat', scale: 1.3, origin: [160, 247], pose, still: 0.15 }
