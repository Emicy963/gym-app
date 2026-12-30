// Rosca direta com barra, em pé, vista de lado. O disco de cá é só um aro, para não tapar o braço.
import { L, add, dir, place, bend, leg, arm, along, SHOULDER, NECK, TORSO, PELVIS, HEAD, HAIR, EAR, SHOE, SOLE, FIST, logo } from '../figura.mjs'

const hip = [0, 92.6]
const body = (pts) => place(pts, hip)
const [shoulder, headAt] = body([SHOULDER, [0, 57]])
const UPPER = -87 // cotovelo parado, junto ao corpo
const elbow = add(shoulder, dir(UPPER), L.arm)
const START = 17, END = 136 // flexão do cotovelo
const FAR = [4.5, -1]
const ankle = [0, L.sole], farHip = add(hip, [1, 0]), farAnkle = [7, L.sole + 0.8]
const R = 13 // disco de 26 cm

const pose = (q) => {
  const angle = UPPER + START + (END - START) * q, d = dir(angle)
  const wrist = add(elbow, d, L.forearm), bar = add(wrist, d, L.grip)
  const bar0 = add(elbow, dir(UPPER + START), L.forearm + L.grip)
  const move = [bar[0] - bar0[0], bar[1] - bar0[1]]
  const upper = (pts) => along(shoulder, elbow, pts)
  const lower = (pts) => along(elbow, wrist, pts)
  const knee = bend(hip, ankle, L.thigh, L.shank, 1), farKnee = bend(farHip, farAnkle, L.thigh, L.shank, 1)
  return [
    { c: 'm st', rod: [[-34, -1.6], [62, -1.6]], w: 3 },
    { c: 'f', pts: leg(farHip, farKnee, farAnkle) },
    { c: 'n', pts: place(SHOE, farAnkle) },
    { c: 'f', pts: arm(add(shoulder, FAR), add(elbow, FAR), add(wrist, FAR), q) },
    { c: 'b', pts: body(NECK) },
    { c: 'b', pts: place(HEAD, headAt) },
    { c: 'k', pts: place(HAIR, headAt) },
    { c: 'l', pts: place(EAR, headAt), open: 1 },
    { c: 'b g', pts: leg(hip, knee, ankle) },
    { c: 'l', pts: along(knee, ankle, [[0.16, -2], [0.34, -3], [0.5, -4.6], [0.62, -5]]), open: 1 },
    { c: 'k', pts: place(SHOE, ankle) },
    { c: 'e', pts: place(SOLE, ankle) },
    { c: 'q', pts: along(hip, knee, [[-0.1, 9], [0.1, 11.8], [0.3, 13], [0.42, 12.9], [0.42, 12.9], [0.4, -11.4], [0.4, -11.4], [0.2, -12.6], [0, -12]]) },
    { c: 'p g', pts: body(TORSO) },
    { c: 'q', pts: body(PELVIS) },
    logo('e', add(hip, [-1, -9]), 11),
    { move, of: [{ c: 'm', disc: bar0, r: R }, { c: 'e', disc: bar0, r: R * 0.55 }] },
    { c: 'b g', pts: arm(shoulder, elbow, wrist, q) },
    { c: 'h', pts: upper([[0.14, 6.2], [0.28, 6.5], [0.45, 5.5 + 1.6 * q], [0.62, 5.3 + 1.8 * q], [0.78, 4.6 - 0.2 * q], [0.9, 3.4 - 1.6 * q], [0.95 - 0.04 * q, 1.4 - q], [0.84, -1.2], [0.64, -2.6 - 0.4 * q], [0.42, -1.8], [0.24, 1.4], [0.14, 4]]) },
    { c: 'l', pts: upper([[0.12, -6], [0.26, -3.4], [0.36, 0.2]]), open: 1 },
    { c: 'l', pts: upper([[0.46, -4.8], [0.62, -4.6], [0.78, -3.2]]), open: 1 },
    { c: 'l', pts: lower([[0.24, 0.8], [0.42, 0.6], [0.62, 0]]), open: 1 },
    { c: 'b', pts: place(FIST, bar, angle) },
    { move, of: [{ c: 'p st', disc: bar0, r: R, w: 1.8 }, { c: 'p', disc: bar0, r: 2.4 }] },
  ]
}

export default { title: 'Rosca direta com barra', scale: 1.32, origin: [141, 248], pose, still: 0.6 }
