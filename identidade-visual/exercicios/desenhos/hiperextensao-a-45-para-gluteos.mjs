// Hiperextensão a 45 graus: as pernas ficam presas e o tronco sobe até ficar em linha com elas.
import { add, dir } from '../figura.mjs'
import { person, floor, rod, pad, mix } from '../cena.mjs'

const ANKLE = [-54, 26], HIP = add(ANKLE, dir(45), 84)

const pose = (q) => {
  const p = person({ hip: HIP, back: mix(-42, 43, q), nod: 8 }), h = p.torso([[17, 35]])[0], on = (t, w) => add(add(ANKLE, dir(45), t), dir(-45), w)
  return [
    floor(-84, 74), rod('m', [-72, 2], [44, 2], 5), rod('m', [-20, 2], on(62, 18), 5), rod('m', on(62, 18), [32, 2], 5), rod('m', on(-6, 14), on(62, 18), 5),
    rod('n', on(-9.6, -14), on(-9.6, 22), 4), ...p.leg(add(ANKLE, [2, -2]), { far: 1, foot: -45 }), ...p.arm([...h, -4], [0.6, -1, 0.5], { far: 1, soft: 1 }),
    ...p.head, ...p.trunk, ...p.leg(ANKLE, { foot: -45, muscle: 'glute' }), pad(on(54, 15), on(76, 15), 8), rod('e', on(5, -9), on(9, -9), 7),
    ...p.arm([...h, 4], [0.6, -1, 0.5], { soft: 1 }),
  ]
}

export default { title: 'Hiperextensão a 45° para glúteos', scale: 1.4, origin: [140, 240], pose, still: 0.7 }
