// Elevação lateral com halteres, em pé, vista de frente. O halter vê-se de topo: um disco.
import { L, add, dir, place, along, FIST, logo } from '../figura.mjs'
import { arm, body, flip, SHOULDER } from '../frente.mjs'

const START = -79, END = -3 // ângulo do braço: quase ao lado do corpo, até à altura do ombro
const SOFT = 11 // cotovelo ligeiramente dobrado, sempre igual

const hand = (q) => {
  const sh = add(SHOULDER, [-0.6 * q, 1.4 * q]) // a omoplata sobe um pouco com o braço
  const a = START + (END - START) * q
  const el = add(sh, dir(a), L.arm), wr = add(el, dir(a - SOFT), L.forearm)
  return { sh, el, wr, low: a - SOFT, grip: add(wr, dir(a - SOFT), L.grip) }
}

const pose = (q) => {
  const { sh, el, wr, low, grip } = hand(q), g0 = hand(0).grip
  const upper = (pts) => along(sh, el, pts)
  const both = (c, pts, open) => [{ c, pts, open }, { c, pts: flip(pts), open }]
  // o disco de cá é só um aro, como na barra, para se ver a mão
  const at = (s) => [s * g0[0], g0[1]]
  const bell = (s, of) => ({ move: [s * (grip[0] - g0[0]), grip[1] - g0[1]], of })
  const behind = (s) => bell(s, [{ c: 'm', disc: at(s), r: 7.4 }])
  const rim = (s) => bell(s, [{ c: 'p st', disc: at(s), r: 7.4, w: 1.8 }, { c: 'p', disc: at(s), r: 1.8 }])
  const { back, front } = body()
  return [
    { c: 'm st', rod: [[-48, -1.6], [48, -1.6]], w: 3 },
    ...back,
    ...both('b g', arm(sh, el, wr)),
    ...front,
    logo('s', [0, 134], 17),
    ...both('h', upper([[-0.14, 6.4], [-0.02, 8.2 + 0.6 * q], [0.14, 8.2 + 0.8 * q], [0.28, 6.8 + 0.6 * q], [0.42, 5], [0.53, 3], [0.46, 0.8], [0.3, -0.4], [0.12, -0.4], [-0.04, 1.8]])),
    ...both('j', upper([[0, 5.4], [0.18, 4.8], [0.4, 3]]), 1),
    ...both('l', upper([[0.42, -3.4], [0.56, -2.4], [0.76, -2.2]]), 1),
    behind(1), behind(-1),
    ...both('b', place(FIST, grip, low)),
    rim(1), rim(-1),
  ]
}

export default { title: 'Elevação lateral com halteres', scale: 1.28, origin: [160, 246], pose, still: 0.85 }
