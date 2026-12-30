// Elevação de pernas: pendurado na barra, as pernas sobem à frente e a bacia enrola no fim.
import { add, dir } from '../figura.mjs'
import { person, floor, rod, mix } from '../cena.mjs'

const BAR = 214

const pose = (q) => {
  const hip = [4 * q - 6 * q, 104], p = person({ hip, back: mix(90, 97, q), curl: mix(0, 10, q) }), g = mix(-90, 2, q), a = add(hip, dir(g), 83), h = [3, BAR], pole = [1, 0, 0.6]
  return [
    floor(-52, 88), rod('m', [-36, 0], [-36, BAR], 5), rod('m', [-50, 1], [-20, 1], 4), rod('m', [-36, BAR], [8, BAR], 5),
    ...p.leg(add(a, [3, 1]), { far: 1, foot: g + 82 }), ...p.arm([...h, -22], pole, { far: 1, fist: 90 }),
    ...p.head, ...p.trunk, ...p.abs, ...p.leg(a, { foot: g + 82 }), ...p.arm([...h, 22], pole, { fist: 90 }), { c: 'p', disc: h, r: 2.4 },
  ]
}

export default { title: 'Elevação de pernas suspenso', scale: 1.08, origin: [140, 247], pose, still: 0.8 }
