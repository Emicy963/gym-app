// Stiff: joelhos quase direitos, a anca recua e a carga desce junto às pernas.
import { person, floor, barbell, dumbbell, lerp, mix, hang } from '../cena.mjs'

const at = (q) => {
  const p = person({ hip: lerp([-21, 87], [0, 92.4], q), back: mix(12, 90, q), nod: mix(12, 0, q) })
  return { p, h: hang(p.shoulder, mix(-14, 13, q)) }
}
export const stiff = (bells) => (q) => {
  const { p, h } = at(q), w = bells ? dumbbell(h, 0, 13) : barbell(at(0).h, h, 19), f = dumbbell([h[0] + 4, h[1] + 1.2], 0, 13), list = (x) => [x].flat()
  return [
    floor(-54, 66), ...p.leg([5, 9], { far: 1 }), ...(bells ? f.behind : []), ...p.arm([...h, -22], [-1, 0, 0.3], { far: 1 }), ...(bells ? f.front : []),
    ...p.head, ...p.trunk, ...p.leg([0, 8], { muscle: 'ham' }), ...list(w.behind), ...p.arm([...h, 22], [-1, 0, 0.3]), ...list(w.front),
  ]
}

export default { title: 'Stiff com barra', scale: 1.32, origin: [146, 248], pose: stiff(false), still: 0.12 }
