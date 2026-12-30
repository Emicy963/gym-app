// Abdominal no chão: só os ombros saem do chão, a zona lombar fica assente.
import { person, floor, mix } from '../cena.mjs'

const pose = (q) => {
  const p = person({ hip: [0, 16], back: mix(180, 175, q), curl: mix(0, 38, q), nod: mix(0, 14, q) }), h = p.torso([[15, 38]])[0]
  return [
    floor(-104, 76), ...p.leg([44, 9], { far: 1 }), ...p.arm([...h, 2], [0.8, 0.3, 0.6], { far: 1, soft: 1 }),
    ...p.head, ...p.trunk, ...p.abs, ...p.leg([40, 8]), ...p.arm([...h, -2], [0.8, 0.3, 0.6], { soft: 1 }),
  ]
}

export default { title: 'Abdominal no chão', scale: 1.65, origin: [184, 192], pose, still: 0.9 }
