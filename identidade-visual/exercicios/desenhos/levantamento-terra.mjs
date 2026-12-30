// Levantamento terra: a barra sobe na vertical, junto às pernas. Primeiro os joelhos, depois a anca.
import { dir, add } from '../figura.mjs'
import { person, floor, barbell, mix } from '../cena.mjs'

const BAR = 13.5

const pose = (q) => {
  const bar = [BAR, mix(22.5, 79, q), 24]
  const lean = mix(38, 90, q ** 1.5)
  const shoulder = [mix(18, 1, q), bar[1] + mix(61.5, 60.5, q)]
  const hip = add(shoulder, dir(lean), -48)
  const p = person({ hip, back: lean, nod: mix(14, 0, q) })
  const w = barbell([BAR, 22.5], bar, 22.5)
  const spine = p.torso([[-7.6, 55], [-12.4, 51.6], [-15, 43], [-13.8, 32], [-10.2, 21], [-9.8, 11], [-5.6, 11.6], [-5, 21], [-7, 32], [-7, 43]])
  return [
    floor(-52, 68),
    ...p.leg([4, 9], { far: 1 }), ...p.arm([BAR, bar[1], -24], [-1, 0, 0.4], { far: 1 }),
    ...p.head, ...p.trunk, { c: 'h', pts: spine },
    { c: 'j', pts: p.torso([[-10.4, 48], [-11, 38], [-8.4, 26], [-7.4, 15]]), open: 1 }, ...p.leg([0, 8]),
    w.behind, ...p.arm(bar, [-1, 0, 0.4]), w.front,
  ]
}

export default { title: 'Levantamento terra', scale: 1.32, origin: [152, 248], pose, still: 0 }
