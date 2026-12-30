// Subida ao banco: a força vem da perna que está em cima, e a outra acompanha.
import { person, floor, bench, dumbbell, lerp, mix, hang } from '../cena.mjs'

const TOP = 38

const pose = (q) => {
  const p = person({ hip: lerp([-10, 88], [17, TOP + 92], q), back: mix(74, 88, q) }), h = hang(p.shoulder, 1), w = dumbbell(h, 0, 13), f = dumbbell([h[0] + 4, h[1] + 1.2], 0, 13)
  const far = lerp([-26, 12], [24, TOP + 9], q)
  far[0] -= 14 * Math.sin(Math.PI * q) // o pé passa por trás do banco
  far[1] += 7 * Math.sin(Math.PI * q)
  return [
    floor(-56, 76), ...bench(0, 60, TOP), ...p.leg(far, { far: 1, foot: mix(-14, 0, q) }), ...f.behind, ...p.arm([...h, -20], [-1, 0, 0], { far: 1 }), ...f.front,
    ...p.head, ...p.trunk, ...p.leg([18, TOP + 8], { muscle: 'glute' }), ...w.behind, ...p.arm([...h, 20], [-1, 0, 0]), ...w.front,
  ]
}

export default { title: 'Subida ao banco com halteres', scale: 1.1, origin: [150, 248], pose, still: 0.25 }
