// Agachamento de lado. Serve a barra atrás, a barra à frente, o Smith e o halter ao peito.
// A barra fica sempre por cima do meio do pé: é ela que diz onde está a anca.
import { add, place, sub } from '../figura.mjs'
import { person, floor, rod, barbell, dumbbell, mix } from '../cena.mjs'

const KINDS = {
  back: { load: [-8.6, 52.6], lean: 52, over: 3, foot: 0, pole: [-0.5, -1, 0] },
  front: { load: [12.4, 51.6], lean: 70, over: 7, foot: 0, pole: [1, -0.1, 0] },
  smith: { load: [-8.6, 52.6], lean: 62, over: -1, foot: 9, pole: [-0.5, -1, 0] },
  goblet: { load: [21, 38], lean: 66, over: 14, foot: 0, pole: [-0.1, -1, 0.3] },
}

export const squat = (kind) => (q) => {
  const { load, lean, over, foot, pole } = KINDS[kind]
  const at = (k) => {
    const back = mix(lean, 89, k), off = place([load], [0, 0], back - 90)[0]
    return { back, hip: [mix(over, mix(over, off[0] + foot * 0.6, 0.7), k) - off[0], mix(43, 92, k)], off }
  }
  const { hip, back, off } = at(q), p = person({ hip, back, nod: (90 - back) * 0.6 })
  const o = add(at(0).hip, at(0).off), h = add(hip, off), z = kind === 'goblet' ? 5 : 40
  const w = kind === 'goblet' ? dumbbell(add(h, [0, 1]), 90, 17) : barbell(o, h, 20), list = (x) => [x].flat()
  const post = kind === 'smith' ? [rod('m', [o[0], 0], [o[0], 186], 5), rod('m', [o[0] - 14, 1], [o[0] + 14, 1], 4), rod('m', [o[0] - 14, 186], [o[0] + 14, 186], 4)] : []
  return [
    floor(-58, 62), ...post, ...(kind === 'goblet' ? [] : list(w.behind)),
    ...p.leg([foot + 5, 9], { far: 1 }), ...p.arm([...sub(h, [4, 1.2]), -z], pole, { far: 1, soft: 1 }),
    ...p.head, ...p.trunk, ...p.leg([foot, 8], { muscle: 'quad' }),
    ...(kind === 'goblet' ? [...list(w.behind), ...w.front] : []), ...p.arm([...h, z], pole, { soft: 1 }), ...(kind === 'goblet' ? [] : list(w.front)),
  ]
}

export default { title: 'Agachamento com barra', scale: 1.24, origin: [156, 247], pose: squat('back'), still: 0.12 }
