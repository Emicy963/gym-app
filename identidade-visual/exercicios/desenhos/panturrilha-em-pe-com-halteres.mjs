// Panturrilha em pé: a ponta do pé fica no degrau, o calcanhar desce e sobe.
import { add, place, sub } from '../figura.mjs'
import { person, floor, rod, pad, stack, dumbbell, mix, hang } from '../cena.mjs'

const STEP = 14
/** Tornozelo e direção do pé, a rolar para a ponta sobre o ponto de apoio, do calcanhar em baixo (q = 0) até à ponta do pé (q = 1). */
export const heel = (q, ball) => { const foot = mix(20, -33, q); return { foot, ankle: sub(ball, place([[mix(10, 17, q), -8]], [0, 0], foot)[0]) } }

export const calfRaise = (kind) => (q) => {
  const ball = [14, STEP], { foot, ankle } = heel(q, ball), hip = add(ankle, [3 - ankle[0] * 0.5, 84]), low = heel(0, ball).ankle
  const p = person({ hip, back: 89 }), h = hang(p.shoulder, 1), w = dumbbell(h, 0, 13), f = dumbbell([h[0] + 4, h[1] + 1.2], 0, 13)
  const one = kind === 'single', rise = ankle[1] - low[1], post = [52, hip[1] + 24]
  const top = person({ hip: add(low, [3 - low[0] * 0.5, 84]), back: 89 }).shoulder
  return [
    floor(-48, kind === 'machine' ? 84 : 66), { c: 'e', poly: [[7, 0], [36, 0], [36, STEP], [7, STEP]] },
    ...(kind === 'machine' ? stack(62, rise * 1.6, 178) : []), ...(one ? [rod('m', [52, 0], [52, 150], 5), rod('m', [44, 1], [60, 1], 4)] : []),
    ...(one ? p.leg(add(hip, [-24, -66]), { far: 1, foot: -58 }) : p.leg(add(ankle, [3, 0.8]), { far: 1, foot })),
    ...(kind === 'machine' ? [{ move: [0, rise], of: [rod('n', [top[0] - 2, top[1] + 13], [54, top[1] + 13], 5)] }] : []),
    ...(kind === 'pair' ? f.behind : []), ...p.arm(one ? [50, 122, -14] : kind === 'machine' ? [p.shoulder[0] + 15, p.shoulder[1] + 9, -22] : [...h, -20], [one ? 0 : kind === 'machine' ? 1 : -1, one ? -1 : -0.4, 0], { far: 1, soft: kind === 'machine' }), ...(kind === 'pair' ? f.front : []),
    ...p.head, ...p.trunk, ...p.leg(ankle, { foot, muscle: 'calf' }),
    ...(kind === 'machine' ? [{ move: [0, rise], of: [pad([top[0] - 9, top[1] + 13], [top[0] + 7, top[1] + 13], 7)] }] : w.behind),
    ...p.arm(kind === 'machine' ? [p.shoulder[0] + 15, p.shoulder[1] + 9, 22] : [...h, 20], [kind === 'machine' ? 1 : -1, -0.4, 0], { soft: kind === 'machine' }), ...(kind === 'machine' ? [] : w.front),
  ]
}

export default { title: 'Panturrilha em pé com halteres', scale: 1.18, origin: [150, 248], pose: calfRaise('pair'), still: 0.9 }
