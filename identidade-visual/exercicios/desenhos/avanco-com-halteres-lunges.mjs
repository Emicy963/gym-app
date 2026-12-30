// Avanço: um pé à frente, o joelho de trás desce quase até ao chão. Serve também o búlgaro, com o pé de trás no banco.
import { person, floor, bench, dumbbell, lerp, mix, hang } from '../cena.mjs'

export const lunge = (raised) => (q) => {
  const hip = raised ? lerp([-4, 49], [4, 86], q) : lerp([-9, 50], [-6, 83], q), p = person({ hip, back: mix(80, 87, q) })
  const h = hang(p.shoulder, -1), w = dumbbell(h, 0, 13), f = dumbbell([h[0] + 4, h[1] + 1.2], 0, 13)
  return [
    floor(-80, 62), ...(raised ? bench(-84, -38, 40) : []),
    ...p.leg(raised ? [-55, 48] : [-46, 20], { far: 1, foot: raised ? 196 : -46 }),
    ...f.behind, ...p.arm([...h, -20], [-1, 0, 0], { far: 1 }), ...f.front,
    ...p.head, ...p.trunk, ...p.leg([24, 8], { muscle: 'quad' }), ...w.behind, ...p.arm([...h, 20], [-1, 0, 0]), ...w.front,
  ]
}

export default { title: 'Avanço com halteres (lunges)', scale: 1.32, origin: [170, 247], pose: lunge(false), still: 0 }
