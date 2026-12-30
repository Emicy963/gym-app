// Cadeira abdutora, de frente: os joelhos afastam-se contra as almofadas.
import { FIST, logo, place } from '../figura.mjs'
import { arm, body, both, lowered, mirror, seatedLegs, SHOULDER, upperBody } from '../frente.mjs'
import { floor, rod } from '../cena.mjs'

const pose = (q) => {
  const open = 19 * q - 4 * (1 - q), { back, front } = body(), sh = [SHOULDER[0], SHOULDER[1] - 42]
  // Quanto mais longe da anca, mais o ponto se afasta.
  const spread = (pts) => pts.map(([x, y]) => [x + Math.sign(x) * open * Math.min(1, Math.max(0, (66 - y) / 14)), y])
  const knee = 23 + open, legs = seatedLegs().map((y) => ({ ...y, pts: spread(y.pts) })), h = [27, 45]
  const GLUTE = [[14, 63.4], [19, 62.4], [23.6 + open * 0.3, 57], [25 + open * 0.66, 50.6], [21 + open * 0.5, 51.4], [17 + open * 0.2, 55.6], [13, 59]]
  return [
    floor(-60, 60), rod('m', [0, 0], [0, 36], 7), rod('e', [0, 48], [0, 116], 30),
    ...mirror([rod('n', [8, 24], [knee + 7, 30], 3.4), rod('n', [knee + 7, 30], [knee + 7, 40], 3.4)]), rod('n', [-8, 24], [8, 24], 5),
    ...lowered(upperBody(back)), ...lowered(front.slice(1)), logo('s', [0, 92], 15),
    rod('e', [-20, 38], [20, 38], 7), ...both('b g', arm(sh, [25.6, 72], [27.4, 51])), ...both('b', place(FIST, h, -88)),
    ...legs, ...both('h', GLUTE), ...mirror([rod('e', [knee + 4.4, 36], [knee + 4.4, 52], 7)]),
  ]
}

export default { title: 'Cadeira abdutora', scale: 1.5, origin: [160, 246], pose, still: 1 }
