// Leg press a 45 graus, visto de lado.
import { L, add, sub, dir, place, bend, leg, arm, along, SHOULDER, NECK, TORSO, PELVIS, HEAD, HAIR, EAR, SHOE, SOLE, FIST, logo } from '../figura.mjs'
import { LEG_MUSCLES, painted } from '../cena.mjs'

const RAIL = 45 // inclinação dos carris
const BACK = 148 // direção do tronco: encosto a 32 graus do chão
const hip = [0, 0]
const u = dir(RAIL), v = dir(RAIL + 90)
const on = (a, b) => add(add(hip, u, a), v, b) // a ao longo dos carris, b para o lado dos pés
const torso = (pts) => place(pts, hip, BACK - 90)
const [shoulder] = torso([SHOULDER])
const headAt = torso([[-0.5, 57]])[0], headTilt = BACK - 90 - 14 // queixo ligeiramente recolhido
const GROUND = -38
const REACH = 59 // da anca ao tornozelo, em baixo
const grip = [3, -13]
const elbow = bend(shoulder, add(grip, dir(150), 4), L.arm, L.forearm, -1)
const FAR = [3.5, 2.5] // o lado de lá vê-se um pouco à frente

/** `feet`: altura dos pés na chapa. `travel`: quanto o carro sobe. `calf`: pernas direitas, só o tornozelo mexe. */
export const legPress = ({ feet = 5, travel = 25, calf } = {}) => (q) => {
  const FEET = calf ? -10 : feet, BALL = [11, -8]
  // Na panturrilha, o tornozelo fica quase parado e a ponta do pé empurra a chapa.
  const tilt = (k) => calf ? 18 - 48 * k : 0, push = (k) => sub(place([BALL], [0, 0], RAIL + 90 + tilt(k))[0], place([BALL], [0, 0], RAIL + 90)[0])
  const START = calf ? 82.6 - REACH : 0, TRAVEL = calf ? 1 : travel
  const along45 = (k) => { const d = push(k); return d[0] * u[0] + d[1] * u[1] }
  const go = calf ? START + along45(q) : TRAVEL * q
  const ankle = calf ? on(REACH + START, FEET) : on(REACH + TRAVEL * q, FEET)
  const knee = bend(hip, ankle, L.thigh, L.shank, 1)
  const move = [u[0] * go, u[1] * go]
  const a0 = on(REACH, FEET), foot = (p) => place(p, calf ? ankle : a0, RAIL + 90 + tilt(q)) // planta virada para a chapa
  const shod = (layers) => calf ? layers : [{ move, of: layers }]
  const thigh = (pts) => along(hip, knee, pts)
  const farHip = add(hip, FAR), farKnee = add(knee, FAR), farAnkle = add(ankle, FAR)
  const plateAt = REACH + L.sole
  const grow = 1 - q
  return [
    // estrutura fixa
    { c: 'm st', rod: [[-60, GROUND + 2.5], [on(130, -30)[0], GROUND + 2.5]], w: 5 },
    { c: 'm st', rod: [on(-15, -30), on(132, -30)], w: 5 },
    { c: 'm st', rod: [on(130, -30), [on(130, -30)[0], GROUND + 3]], w: 5 },
    { c: 'm st', rod: [[-44, GROUND + 3], torso([[-20, 38]])[0]], w: 5 },
    { c: 'm st', rod: [[4, GROUND + 3], [2, -20]], w: 5 },
    // carro: chapa dos pés, braços e discos
    { move, of: [
      { c: 'e st', rod: [on(plateAt + 3, -26), on(plateAt + 3, 8)], w: 4 },
      { c: 'e st', rod: [on(plateAt - 8, -26), on(plateAt + 26, -26)], w: 6 },
      { c: 'e st', rod: [on(plateAt + 3, 4), on(plateAt + 24, -24)], w: 4 },
      { c: 'p', disc: on(plateAt + 17, -9), r: 17 },
      { c: 'e', disc: on(plateAt + 17, -9), r: 11 },
      { c: 'p', disc: on(plateAt + 17, -9), r: 3 },
      { c: 'n', poly: [on(plateAt, -13), on(plateAt + 3.4, -13), on(plateAt + 3.4, FEET + 27), on(plateAt, FEET + 27)] },
    ] },
    { c: 'f', pts: leg(farHip, farKnee, farAnkle) },
    ...shod([{ c: 'n', pts: foot(SHOE).map((p) => add(p, FAR)) }]),
    // banco
    { c: 'e st', rod: torso([[-19, 2], [-19, 60]]), w: 7 },
    { c: 'e st', rod: [[-7, -19], [17, -13]], w: 7 },
    { c: 'e st', rod: torso([[-13.5, 63], [-12.5, 77]]), w: 7 },
    // corpo
    { c: 'b', pts: torso(NECK) },
    { c: 'b', pts: place(HEAD, headAt, headTilt) },
    { c: 'k', pts: place(HAIR, headAt, headTilt) },
    { c: 'l', pts: place(EAR, headAt, headTilt), open: 1 },
    { c: 'p g', pts: torso(TORSO) },
    { c: 'q', pts: torso(PELVIS) },
    { c: 'b g', pts: leg(hip, knee, ankle) },
    { c: 'q', pts: thigh([[-0.1, 9], [0.1, 11.6], [0.3, 12.7], [0.44, 12.4], [0.44, 12.4], [0.4, -10.6], [0.4, -10.6], [0.2, -12.2], [0, -12.5], [-0.2, -9], [-0.22, 0]]) },
    logo('e', thigh([[0.28, -5]])[0], 9, Math.atan2(knee[1], knee[0]) * 180 / Math.PI + 90),
    ...(calf ? painted(LEG_MUSCLES.calf, (pts) => along(knee, ankle, pts)) : [
      { c: 'h', pts: thigh([[0.04, 9], [0.2, 11.8 + grow / 2], [0.4, 12.2 + grow], [0.6, 10.6 + grow], [0.78, 8.4], [0.92, 7], [0.97, 4.4], [0.92, 0.6], [0.8, -2.2], [0.6, -2.6], [0.36, -1], [0.14, 4]]) },
      { c: 'j', pts: thigh([[0.16, 7], [0.4, 5], [0.62, 4.6], [0.84, 5.6]]), open: 1 },
      { c: 'j', pts: thigh([[0.56, -2.4], [0.7, 0.6], [0.82, 3], [0.93, 5]]), open: 1 },
    ]),
    { c: 'l', pts: along(knee, ankle, [[0.16, -2], [0.34, -3], [0.5, -4.6], [0.62, -5]]), open: 1 },
    ...shod([{ c: 'k', pts: foot(SHOE) }, { c: 'e', pts: foot(SOLE) }]),
    // braço na pega
    { c: 'n st', rod: [add(grip, [1, -9]), add(grip, [-1, 7])], w: 3 },
    { c: 'b g', pts: arm(shoulder, elbow, add(grip, dir(150), 4)) },
    { c: 'b', pts: place(FIST, grip, -30) },
  ]
}

export default { title: 'Leg press', scale: 1.5, origin: [134, 167], pose: legPress(), still: 0 }
