// Elevação pélvica: as omoplatas ficam no banco e a anca sobe até ao tronco ficar direito.
import { add, dir } from '../figura.mjs'
import { person, floor, rod, pad, barbell, mix } from '../cena.mjs'

const SH = [-48, 50]

/** `load`: barbell, dumbbell ou nada; `single`: uma perna no ar. */
export const thrust = ({ load, single }) => (q) => {
  const at = (k) => { const g = mix(-36, 1, k); return person({ hip: add(SH, dir(g), 48), back: 180 + g, nod: mix(-24, -14, k) }) }
  const p = at(q), hip = p.torso([[0, 0]])[0], crease = (k) => at(k).torso([[load === 'dumbbell' ? 18.6 : 14.6, 1]])[0], h = crease(q)
  const w = load && barbell(crease(0), h, load === 'dumbbell' ? 9 : 20), hand = load ? [...h, 24] : [...p.torso([[14, 34]])[0], 6], pole = [-0.4, 1, 0.9]
  return [
    floor(-92, 72), rod('m', [-74, 0], [-74, 30], 5), rod('m', [-46, 0], [-46, 30], 5), pad([-78, 31], [-43, 31], 8),
    ...(w ? [w.behind] : []),
    ...p.leg(single ? add(add(hip, dir(mix(72, 44, q)), 44), dir(mix(-10, -34, q)), 40) : [44, 9], { far: 1, foot: single ? mix(80, 56, q) : 0 }),
    ...p.arm([hand[0], hand[1], -hand[2]], pole, { far: 1, soft: !load }),
    ...p.head, ...p.trunk, ...p.leg([40, 8], { muscle: 'glute' }), ...p.arm(hand, pole, { soft: !load }), ...(w ? [w.front] : []),
  ]
}

export default { title: 'Elevação pélvica (hip thrust)', scale: 1.6, origin: [170, 216], pose: thrust({ load: 'barbell' }), still: 0.9 }
