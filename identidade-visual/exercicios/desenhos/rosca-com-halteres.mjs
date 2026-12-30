// Rosca com halteres, de frente: cotovelos parados, os antebraços sobem para quem vê.
import { FIST, dir, logo, place, segment } from '../figura.mjs'
import { armsToViewer, body, both, mirror, SHOULDER } from '../frente.mjs'
import { floor, dumbbell, mix } from '../cena.mjs'

const pose = (q) => {
  const el = [24, 113.5], [cos, sin] = dir(mix(-84, 48, q)), at = (r) => [el[0] + 0.13 * r * (1 - q), el[1] + r * sin]
  const wr = at(26), h = at(33), { back, front } = body(), bell = dumbbell(h)
  return [
    floor(-52, 52), ...back, ...front, logo('s', [0, 134], 17),
    ...armsToViewer(SHOULDER, el, wr), ...both('h', segment([20.4, 134], [22.8, 121], [3.6 + q, 5 + 1.4 * q, 3.8])),
    ...mirror(bell.behind), ...both('b g', place(FIST, h, sin < 0 ? -90 : 90).map(([x, y]) => [x, h[1] + (y - h[1]) * mix(1, 0.7, cos)])), ...mirror(bell.front),
  ]
}

export default { title: 'Rosca com halteres', scale: 1.28, origin: [160, 246], pose, still: 0.75 }
