// Peças para montar um exercício: corpo de lado em qualquer posição, braços em 3 dimensões, pesos, cabos e bancos.
// Eixos: x para a direita, y para cima, z para quem vê. Desenha-se a projeção (x, y).
import {
  L, add, sub, dir, place, bend, leg, arm, along, logo, segment,
  SHOULDER, NECK, TORSO, PELVIS, HEAD, HAIR, EAR, SHOE, SOLE, FIST,
} from './figura.mjs'

const deg = (a, b) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
export const mix = (a, b, q) => a + (b - a) * q
/** Ponto entre dois pontos. */
export const lerp = (a, b, q) => a.map((v, i) => mix(v, b[i], q))

/**
 * Braço em 3 dimensões, do ombro `s` à pega `h`. O cotovelo dobra para o lado de `pole`.
 * Os ossos têm sempre o mesmo comprimento; o que encurta no desenho é a perspetiva.
 */
export function reach(s, h, pole) {
  const l1 = L.arm, l2 = L.forearm + L.grip
  const v = h.map((c, i) => c - s[i]), d = Math.hypot(...v), u = v.map((c) => c / d)
  if (d > l1 + l2 || d < 12) throw new Error(`pega fora do alcance: ${d.toFixed(1)} de ${l1 + l2}`)
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), k = pole.reduce((t, c, i) => t + c * u[i], 0)
  const p = pole.map((c, i) => c - k * u[i]), n = Math.hypot(...p), r = Math.sqrt(l1 * l1 - x * x)
  const el = s.map((c, i) => c + u[i] * x + (p[i] / n) * r)
  return { el, wr: lerp(el, h, L.forearm / l2) }
}

/** Mão aberta, assente no chão. */
const PALM = [[-5, 4], [-4.6, -2.4], [-4, -3.4], [10, -3.4], [11, -2], [6, 0.6], [3.4, 4]]
/** O lado de lá vê-se um pouco ao lado, braço e mão. */
const FAR = [4, 1.2]

// Músculos ao longo de um osso, como em `along`: positivo é a frente do corpo. `q` engrossa-os.
const ARM_MUSCLES = {
  biceps: (q) => [[[0.14, 6.2], [0.28, 6.5], [0.45, 5.5 + 1.6 * q], [0.62, 5.3 + 1.8 * q], [0.78, 4.6 - 0.2 * q], [0.9, 3.4 - 1.6 * q], [0.95 - 0.04 * q, 1.4 - q], [0.84, -1.2], [0.64, -2.6 - 0.4 * q], [0.42, -1.8], [0.24, 1.4], [0.14, 4]]],
  triceps: () => [[[0.14, -6], [0.28, -7.9], [0.46, -8.3], [0.64, -7.4], [0.82, -5.8], [0.93, -3.8], [0.88, -0.6], [0.68, 1.6], [0.42, 1.2], [0.2, -1.6]], [[0.26, -3.4], [0.48, -2.6], [0.72, -2.8]]],
  frontDelt: () => [[[-0.2, 4.6], [-0.06, 8.6], [0.12, 8.8], [0.28, 7], [0.42, 5], [0.52, 2.4], [0.38, 0.2], [0.14, -1.4], [-0.1, -1]], [[-0.02, 4.4], [0.16, 4], [0.34, 3]]],
  rearDelt: () => [[[-0.2, -4.8], [-0.06, -8.4], [0.12, -8.4], [0.28, -7.2], [0.42, -5], [0.52, -2], [0.38, 0.4], [0.14, 1.6], [-0.1, 1]], [[-0.02, -4.2], [0.16, -3.8], [0.34, -2.6]]],
}
export const LEG_MUSCLES = {
  quad: [[[0.04, 9], [0.2, 11.8], [0.4, 12.3], [0.6, 10.8], [0.78, 8.4], [0.92, 7], [0.97, 4.4], [0.92, 0.6], [0.8, -2.2], [0.6, -2.6], [0.36, -1], [0.14, 4]], [[0.16, 7], [0.4, 5], [0.62, 4.6], [0.84, 5.6]]],
  ham: [[[0.12, -11.6], [0.3, -11.2], [0.5, -10], [0.7, -8.4], [0.88, -6.8], [0.98, -5], [0.92, -2.6], [0.7, -1.8], [0.44, -2.4], [0.2, -5]], [[0.26, -7.6], [0.5, -6], [0.8, -4.6]]],
  calf: [[[0.06, -5.6], [0.18, -9], [0.34, -10], [0.5, -8.4], [0.64, -5.6], [0.7, -3.4], [0.56, -1.6], [0.34, -0.8], [0.14, -1.6]], [[0.18, -5], [0.36, -5.2], [0.54, -4]]],
}
const GLUTE = [[[-6, 9.6], [-12, 6], [-15.6, 0], [-15.4, -7], [-11, -12.4], [-4.6, -11.6], [-0.6, -6], [-1, 2]], [[-6, 5], [-10, -0.6], [-9.6, -7]]]
export const painted = ([shape, line], to) => [{ c: 'h', pts: to(shape) }, ...(line ? [{ c: 'j', pts: to(line), open: 1 }] : [])]

/** Corpo de lado. `curl`: graus que a coluna enrola para a frente. `back`: direção da anca para o pescoço (90 em pé, 180 deitado). `nod`: inclinação da cabeça. */
export function person({ hip, back = 90, nod = 0, curl = 0, logoAt = true }) {
  const bent = (pts) => curl ? pts.map(([x, y]) => {
    const c = (curl * Math.PI) / 180, g = c * Math.max(0, Math.min(1.2, y / 50)), r = 50 / c
    return y < 0 ? [x, y] : [r * (1 - Math.cos(g)) + x * Math.cos(g), r * Math.sin(g) - x * Math.sin(g)]
  }) : pts
  const torso = (pts) => place(bent(pts), hip, back - 90)
  const [shoulder, headAt] = torso([SHOULDER, [0, 57]])
  const tilt = back - 90 + nod - curl * 1.14
  const PEC = [[4.4, 47], [10, 49.6], [15, 46], [16.8, 41], [15.4, 35], [11.6, 32], [7, 33.6], [3.6, 39]]
  const ABS = [[10.6, 0], [12, 8], [11.7, 17], [13, 26], [15.6, 32.4], [9, 33.6], [3.6, 27], [2, 17], [3, 5]]
  const LAT = [[0.4, 41], [-6, 45.6], [-12.4, 45], [-14.4, 39], [-13, 30], [-9.6, 20.4], [-8.6, 12.6], [-5, 14], [-2, 23], [1.6, 33]]
  return {
    torso, shoulder,
    head: [
      { c: 'b', pts: torso(NECK) }, { c: 'b', pts: place(HEAD, headAt, tilt) }, { c: 'k', pts: place(HAIR, headAt, tilt) },
      { c: 'l', pts: place(EAR, headAt, tilt), open: 1 },
    ],
    trunk: [{ c: 'p g', pts: torso(TORSO) }, { c: 'q', pts: torso(PELVIS) }],
    pec: [{ c: 'h', pts: torso(PEC) }, { c: 'j', pts: torso([[6.4, 42], [10.6, 42.4], [14.4, 40]]), open: 1 }],
    lat: [{ c: 'h', pts: torso(LAT) }, { c: 'j', pts: torso([[-3, 40], [-7, 32], [-8, 21]]), open: 1 }],

    abs: [{ c: 'h', pts: torso(ABS) }, ...[8, 16.4, 25].map((y) => ({ c: 'j', pts: torso([[3, y], [7, y - 0.6], [11.8, y + 0.4]]), open: 1 }))],

    /** Perna até ao tornozelo. `muscle`: quad, ham, calf ou glute. `foot`: direção da ponta do pé. `side` 1 dobra o joelho para a frente. */
    leg(ankle, { foot = 0, far, side = 1, from = hip, muscle } = {}) {
      const h = far ? add(from, [1.5, 0]) : from
      if (far) { // a perna de lá é só a sombra da de cá: se não chega, encurta-se o alcance
        const v = sub(ankle, h), d = Math.hypot(...v)
        if (d > 84.8) ankle = add(h, v, 84.8 / d)
      }
      const knee = bend(h, ankle, L.thigh, L.shank, side)
      if (far) return [{ c: 'f', pts: leg(h, knee, ankle) }, { c: 'n', pts: place(SHOE, ankle, foot) }]
      const thigh = (pts) => along(h, knee, pts)
      return [
        { c: 'b g', pts: leg(h, knee, ankle) },
        { c: 'l', pts: along(knee, ankle, [[0.16, -2], [0.34, -3], [0.5, -4.6], [0.62, -5]]), open: 1 },
        { c: 'k', pts: place(SHOE, ankle, foot) }, { c: 'e', pts: place(SOLE, ankle, foot) },
        { c: 'q', pts: thigh([[-0.1, 9], [0.1, 11.8], [0.3, 13], [0.42, 12.9], [0.42, 12.9], [0.4, -11.4], [0.4, -11.4], [0.2, -12.6], [0, -12.6], [-0.2, -9], [-0.22, 0]]) },
        ...(logoAt ? [muscle === 'quad' ? logo('e', thigh([[0.26, -5.6]])[0], 9, deg(h, knee) + 90) : logo('e', thigh([[0.26, 1]])[0], 11, deg(h, knee) + 90)] : []),
        ...(muscle === 'glute' ? painted(GLUTE, (pts) => place(pts, h, (back + (((deg(h, knee) + 270) % 360) - 180)) / 2)) : []),
        ...(LEG_MUSCLES[muscle] ? painted(LEG_MUSCLES[muscle], muscle === 'calf' ? (pts) => along(knee, ankle, pts) : thigh) : []),
      ]
    },

    /** Braço até à pega `h` (com z: positivo é o lado de cá). `slide` avança ou recua o ombro, no eixo do tronco. */
    arm(h, pole, { far, slide = [0, 0], ...rest } = {}) {
      const at = add(torso([add(SHOULDER, slide)])[0], far ? FAR : [0, 0])
      const s = [...at, far ? -18 : 18]
      if (far) h = [h[0] + FAR[0], h[1] + FAR[1], h[2]]
      const { el, wr } = reach(s, h, far ? [pole[0], pole[1], -pole[2]] : pole)
      return this.limb(s.slice(0, 2), el.slice(0, 2), wr.slice(0, 2), h.slice(0, 2), { far, ...rest })
    },
    /** Braço com direções fixas: `up` do ombro ao cotovelo, `low` do cotovelo à mão. */
    swing(up, low, { far, ...rest } = {}) {
      const s = far ? add(shoulder, FAR) : shoulder, el = add(s, dir(up), L.arm)
      return this.limb(s, el, add(el, dir(low), L.forearm), add(el, dir(low), L.forearm + L.grip), { far, ...rest })
    },
    /** Onde fica a mão com `swing(up, low)`. */
    tip: (up, low) => add(add(shoulder, dir(up), L.arm), dir(low), L.forearm + L.grip),
    /** Desenha o braço. `soft`: em dois segmentos, para quando vem para quem vê. `muscle`: ver ARM_MUSCLES, ou forearm. */
    limb(S, E, Q, H, { far, flex = 0, inner = 1, fist, flat, soft, muscle } = {}) {
      if (far) return [{ c: 'f', pts: arm(S, E, Q, flex) }, { c: 'f', pts: flat ? place(PALM, H) : place(FIST, H, fist ?? deg(E, H)) }]
      const hand = { c: 'b', pts: flat ? place(PALM, H) : place(FIST, H, fist ?? deg(E, H)) }
      const paint = muscle ? painted(ARM_MUSCLES[muscle](flex), (pts) => along(S, E, pts)) : []
      if (soft) {
        const parts = [segment(add(S, [0, -1]), E, [8.6, 8, 5.2]), segment(E, Q, [5.2, 5.6, 3.4])]
        return [...['b g', 'b'].flatMap((c) => parts.map((pts) => ({ c, pts }))), ...paint, hand]
      }
      return [
        { c: 'b g', pts: arm(S, E, Q, flex, inner) },
        { c: 'l', pts: along(S, E, [[0.12, -6], [0.26, -3.4], [0.36, 0.2]]), open: 1 },
        { c: 'l', pts: along(S, E, [[0.46, -4.8], [0.62, -4.6], [0.78, -3.2]]), open: 1 },
        { c: 'l', pts: along(E, Q, [[0.24, 0.8], [0.42, 0.6], [0.62, 0]]), open: 1 },
        ...paint, hand,
      ]
    },
  }
}

// --- Material -------------------------------------------------------------------------------------
export const floor = (a, b, y = 0) => ({ c: 'm st', rod: [[a, y - 1.6], [b, y - 1.6]], w: 3 })
export const rod = (c, a, b, w = 5) => ({ c: `${c} st`, rod: [a, b], w })
export const cable = (a, b) => rod('n', a, b, 1)
/** Barra vista de topo, com discos. `o` é a posição de partida e `at` a de agora. O disco de cá é só um aro. */
export const barbell = (o, at, r = 13) => {
  const move = sub(at, o)
  return {
    behind: { move, of: [{ c: 'm', disc: o, r }, { c: 'e', disc: o, r: r * 0.55 }] },
    front: { move, of: [{ c: 'p st', disc: o, r, w: 1.8 }, { c: 'p', disc: o, r: 2.4 }] },
  }
}
/** Pega ou barra sem discos, vista de topo. */
export const knob = (o, at, r = 2.4) => ({ move: sub(at, o), of: [{ c: 'p', disc: o, r }] })
/** Halter visto de lado, ao comprido. */
export const dumbbell = (at, g = 0, size = 12) => {
  const d = dir(g), h = size / 2, w = 6.5 + size * 0.46
  const end = (k) => ({ c: 'p g', poly: place([[k * 6.5, -h], [k * w, -h], [k * w, h], [k * 6.5, h]], at, g) })
  return { behind: [rod('e', add(at, d, -9), add(at, d, 9), 2.6)], front: [end(1), end(-1)] }
}
/** Torre de pesos: a parte que sobe com o cabo é escura. */
export const stack = (x, lift, h = 150, base = 0) => [
  rod('m', [x - 8, base + 2], [x - 8, h], 3), rod('m', [x + 8, base + 2], [x + 8, h], 3), rod('m', [x - 8, h], [x + 8, h], 4),
  { c: 'm', poly: [[x - 7, base], [x + 7, base], [x + 7, base + 18], [x - 7, base + 18]] },
  { move: [0, lift], of: [{ c: 'n', poly: [[x - 7, base + 19], [x + 7, base + 19], [x + 7, base + 38], [x - 7, base + 38]] }] },
]
export const pulley = (at, r = 4) => [{ c: 'n', disc: at, r }, { c: 'm', disc: at, r: r * 0.4 }]
/** Almofada. */
export const pad = (a, b, w = 7) => rod('e', a, b, w)
/** Máquina de cabo: torre em `x`, roldana em `at` e cabo até `hand`. Sobe tanto como o cabo sai. */
export const cableMachine = (x, at, hand, start, h = 200) => {
  const out = (p) => Math.hypot(p[0] - at[0], p[1] - at[1])
  const high = at[1] > h / 2
  return [
    ...stack(x, Math.min(out(hand) - out(start), h - 50), h),
    rod('m', [x, high ? h : at[1]], [at[0], high ? h : at[1]], 4), ...(high ? [rod('m', [at[0], h], at, 3)] : []),
    ...pulley(at),
  ]
}
/** Posição da mão ao fim de um braço quase esticado, na vertical ou perto, a `dx` do ombro. */
export const hang = (shoulder, dx = 0, r = 61) => [shoulder[0] + dx, shoulder[1] - Math.sqrt(r * r - dx * dx)]
/** Banco plano, de `a` a `b`, com o tampo à altura `y`. */
export const bench = (a, b, y = 42) => [rod('m', [a + 14, 0], [a + 14, y - 4], 5), rod('m', [b - 10, 0], [b - 10, y - 4], 5), pad([a, y - 3.5], [b, y - 3.5], 7)]
