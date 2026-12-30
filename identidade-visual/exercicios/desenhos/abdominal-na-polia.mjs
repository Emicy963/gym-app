// Abdominal na polia: de joelhos, a corda junto à cabeça, a coluna enrola para baixo.
import { person, floor, rod, cable, cableMachine, mix } from '../cena.mjs'

const pose = (q) => {
  const at = (k) => { const p = person({ hip: [-6, 50], back: mix(84, 58, k), curl: mix(4, 62, k) }); return { p, h: p.torso([[17, 61]])[0] } }
  const { p, h } = at(q), top = [44, 178], tie = (o) => [o[0] + 4, o[1] + 11], A = at(0).h
  return [
    floor(-54, 102), ...cableMachine(82, top, tie(h), tie(A), 186), ...p.leg([-33, 10], { far: 1, foot: -112 }), ...p.arm([...h, -10], [0.5, -1, 0.3], { far: 1, soft: 1 }),
    ...p.head, ...p.trunk, ...p.abs, ...p.leg([-36, 9], { foot: -112 }), cable(top, tie(h)), rod('p', tie(h), h, 2.6), ...p.arm([...h, 10], [0.5, -1, 0.3], { soft: 1 }),
  ]
}

export default { title: 'Abdominal na polia', scale: 1.28, origin: [128, 246], pose, still: 0.6 }
