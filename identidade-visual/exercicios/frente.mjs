// Base reutilizável: a mesma figura vista de frente. Desenha-se o lado direito do ecrã e espelha-se.
// Origem no chão, a meio do corpo.
import { add, along, limb, segment } from './figura.mjs'

export const flip = (pts) => pts.map(([x, y]) => [-x, y])
/** Forma simétrica a partir da metade direita, de cima para baixo. */
export const sym = (half) => [...half, ...flip(half).reverse()]

export const HIP = [9.5, 92], KNEE = [11, 48.1], ANKLE = [12, 8]
export const SHOULDER = [19, 144]

// Meias larguras: [posição 0 a 1, fora, dentro]
const LEG = [
  [[-0.1, 6, 6], [0, 8.6, 8.4], [0.15, 10, 9], [0.35, 10.4, 8.6], [0.55, 9.4, 7.6], [0.75, 7.4, 7.2], [0.9, 6.2, 6.4]],
  [5.8, 6],
  [[0.08, 5.6, 5.8], [0.22, 6.8, 6.2], [0.36, 7, 6.6], [0.52, 5.8, 5.8], [0.68, 4.3, 4.4], [0.84, 3.4, 3.5], [1, 3.6, 3.9], [1.06, 3.4, 3.6]],
]
const ARM = [
  [[-0.24, 2, 1], [-0.18, 6, 4], [-0.04, 8.8, 7], [0.14, 8.8, 6.6], [0.3, 7, 6.4], [0.45, 5.6, 6.6], [0.65, 5.2, 6.2], [0.85, 4.6, 5]],
  [4.6, 4.8],
  [[0.1, 5.6, 5.2], [0.26, 6, 5.4], [0.5, 4.8, 4.6], [0.78, 3.4, 3.3], [1, 2.9, 2.9], [1.1, 2.9, 2.9]],
]
export const leg = (hip = HIP, knee = KNEE, ankle = ANKLE) => limb(LEG, hip, knee, ankle, -1)
export const arm = (sh, el, wr, inner = -1) => limb(ARM, sh, el, wr, inner)

export const TRUNK = sym([[5.8, 162], [6, 156], [8, 153.4], [12.6, 151], [16.6, 146], [17, 138], [17.6, 131], [15.6, 116], [14, 107], [15.4, 100], [16, 94]])
export const SHIRT = sym([[7, 146], [9.4, 153.4], [9.4, 153.4], [13.6, 151.8], [13.6, 151.8], [13.4, 144], [17.6, 136.6], [19.4, 133], [18.6, 127], [15.8, 116], [14.2, 107], [15.2, 100], [15.2, 100]])
export const SHORTS = sym([[14, 104], [15.6, 101], [18.4, 92], [21, 78], [20.8, 72.6], [20.8, 72.6], [2, 71], [2, 71], [0.7, 80], [0.3, 82]])
export const HEAD = sym([[3, 185], [7, 182.6], [8.4, 176], [8.2, 169], [6.8, 163], [3.6, 158.4], [1.4, 157.6]])
export const HAIR = sym([[3, 187], [7.4, 185], [9.4, 179], [8.8, 172], [7.8, 172], [7.4, 177.4], [6, 179.6], [2, 180]])
export const EAR = [[7.6, 173.6], [9.6, 174], [9.8, 171], [8.8, 167.6], [7.4, 168]]
export const BROW = [[2, 174.6], [4, 175.4], [6, 174.4]]
export const EYE = [[3, 171.4], [3.6, 172.5], [5, 172.5], [5.6, 171.4], [4.3, 170.9]]
export const NOSE = [[0.7, 172], [1.2, 168.6], [1.4, 167.2], [0, 166.6], [-1, 167]]
export const MOUTH = [[-2.4, 163.4], [0, 162.8], [2.4, 163.4]]
export const SHOE = [[8.6, 10], [8, 5], [7.4, 1.6], [7.8, 0.6], [17.8, 0.6], [18.4, 1.8], [17, 5.4], [15.4, 10], [12, 10.6]]
export const SOLE = [[7.4, 1.8], [7.4, 0], [7.4, 0], [18.6, 0], [18.6, 0], [18.6, 1.8]]
/** Linhas de músculo do lado direito: gémeo e joelho. */
export const LINES = [[[7, 41], [7.8, 33], [9, 27]], [[7.6, 51], [9, 48.6], [13, 48.6], [14.6, 51]]]

/** Camadas do corpo parado, de trás para a frente. Os braços entram entre `back` e `front`. */
export const body = () => {
  const both = (c, pts, open) => [{ c, pts, open }, { c, pts: flip(pts), open }]
  return {
    back: [
      ...both('b', leg()), ...both('k', SHOE), ...both('e', SOLE), ...LINES.flatMap((l) => both('l', l, 1)),
      { c: 'b', pts: TRUNK }, ...both('b', EAR), { c: 'b', pts: HEAD }, { c: 'k', pts: HAIR },
      { c: 'l', pts: [[-5.4, 160], [-3, 157], [0, 156], [3, 157], [5.4, 160]], open: 1 },
      ...both('l', BROW, 1), ...both('k', EYE), { c: 'l', pts: NOSE, open: 1 }, { c: 'l', pts: MOUTH, open: 1 },
    ],
    front: [{ c: 'q', pts: SHORTS }, { c: 'p', pts: SHIRT }],
  }
}

// --- De costas ------------------------------------------------------------------------------------
const NAPE = sym([[3, 187], [7.4, 185], [9.4, 179], [9, 171], [7.8, 165.6], [5.6, 163.4], [2, 164]])
const RACER = sym([[5.4, 153], [8.6, 154], [8.6, 154], [12, 152.6], [12, 152.6], [9.6, 144], [13, 136], [18.6, 131], [18.4, 126], [15.8, 116], [14.2, 107], [15.2, 100], [15.2, 100]])
const HEEL = [[9, 11], [8.2, 6], [8, 1.6], [8.4, 0.6], [15.6, 0.6], [16.2, 1.6], [16, 6], [15, 11], [12, 11.6]]
const CALF = [[[12, 42], [12.4, 35], [11.6, 28]], [[7.6, 50.4], [11, 49.4], [14.6, 50.6]]]
/** Grande dorsal, lado direito: da axila à cintura. `q` alarga-o quando contrai. */
export const lat = (q = 0) => [[12.6, 137], [16.6, 135.4], [19 + 0.8 * q, 130], [17.4 + q, 121], [13.6, 112], [8, 106.4], [1.6, 103.6], [1.2, 112], [2.4, 121], [6, 129.6]]
export const LAT_LINE = [[14.4, 131], [11.6, 121], [6, 111]]

/** O mesmo corpo, visto de trás. */
export const bodyBack = () => {
  const both = (c, pts, open) => [{ c, pts, open }, { c, pts: flip(pts), open }]
  return {
    back: [
      ...both('b', leg()), ...both('k', HEEL), ...both('e', SOLE.map(([x, y]) => [12 + (x - 13) * 0.75, y])), ...CALF.flatMap((l) => both('l', l, 1)),
      { c: 'b', pts: TRUNK }, ...both('b', EAR), { c: 'b', pts: HEAD }, { c: 'k', pts: NAPE },
    ],
    front: [{ c: 'q', pts: SHORTS }, { c: 'p', pts: RACER }],
  }
}

// --- Peito e posição sentada, de frente -----------------------------------------------------------
/** Peitoral, lado direito. */
export const PEC = [[1.4, 140], [6, 144.6], [13, 145.4], [18, 141.6], [17.6, 134], [13, 129], [6.6, 127.4], [1.4, 130]]
export const PEC_LINE = [[4, 139.6], [9.6, 137.6], [15.4, 139.4]]

/** Sentado, de frente: as coxas vêm para quem vê. O tronco desce `SEATED`. */
export const SEATED = -42
export const seatedLegs = () => {
  const both = (c, pts, open) => [{ c, pts, open }, { c, pts: flip(pts), open }]
  return [
    ...both('b', [[10, 48], [21, 48], [23, 38], [21.6, 28], [18.6, 18], [18.2, 8], [13, 8], [12.4, 18], [10, 28], [9.4, 38]]),
    ...both('k', SHOE.map(([x, y]) => [x + 2.6, y])), ...both('e', SOLE.map(([x, y]) => [x + 2.6, y])),
    { c: 'q', pts: sym([[13.6, 63], [18, 61], [22.6, 55], [23.6, 48], [20, 45.6], [10, 45.4], [5, 48], [1, 54]]) },
    ...both('b', [[10.4, 50], [14, 53], [19.4, 52.4], [22.4, 47.4], [20.6, 41], [15.6, 39], [10.8, 41.6], [9.2, 46]]),
    ...both('l', [[12, 43.4], [15.8, 41.6], [19.6, 43.4]], 1),
  ]
}

// --- Braço a vir para quem vê ---------------------------------------------------------------------
/** Os dois braços, do ombro ao pulso: primeiro o contorno, depois a cor, para não haver risco no cotovelo. */
export const armsToViewer = (sh, el, wr) => {
  const parts = [segment(add(sh, [-0.6, -2]), el, [8.4, 8, 5.2]), segment(el, wr, [5.2, 5.6, 3.4])]
  return ['b g', 'b'].flatMap((c) => parts.flatMap((pts) => [{ c, pts }, { c, pts: flip(pts) }]))
}

/** Músculos vistos de frente, ao longo do braço direito. */
export const frontDelt = (sh, el) => along(sh, el, [[-0.16, 3], [-0.02, 7], [0.18, 7], [0.36, 5], [0.5, 0.6], [0.4, -3.4], [0.2, -5.6], [0, -5.4], [-0.14, -2.4]])
export const sideDelt = (sh, el, q = 0) => along(sh, el, [[-0.14, 6.4], [-0.02, 8.2 + 0.6 * q], [0.14, 8.2 + 0.8 * q], [0.28, 6.8 + 0.6 * q], [0.42, 5], [0.53, 3], [0.46, 0.8], [0.3, -0.4], [0.12, -0.4], [-0.04, 1.8]])
export const both = (c, pts, open) => [{ c, pts, open }, { c, pts: flip(pts), open }]
/** Tudo o que está à direita, e o mesmo espelhado. */
export const mirror = (l) => l.flatMap((y) => [y, y.rod ? { ...y, rod: flip(y.rod) } : y.poly ? { ...y, poly: flip(y.poly) } : y.disc ? { ...y, disc: flip([y.disc])[0] } : { ...y, pts: flip(y.pts) }])
export const lowered = (l, dy = SEATED) => l.map((y) => ({ ...y, pts: y.pts.map(([x, k]) => [x, k + dy]) }))
/** Só o tronco e a cabeça, sem as pernas. */
export const upperBody = (l) => l.slice(l.findIndex((y, i) => i > 1 && y.c === 'b'))
