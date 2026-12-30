// Base reutilizável: figura vista de lado, a olhar para a direita, e escrita do SVG animado.
// Medidas em centímetros (pessoa de 1,80 m), com y para cima.
export const L = { thigh: 44, shank: 41, arm: 31, forearm: 26, grip: 7, sole: 8 }

export const rad = (g) => (g * Math.PI) / 180
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k]
export const sub = (a, b) => add(a, b, -1)
export const dir = (g) => [Math.cos(rad(g)), Math.sin(rad(g))]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1]
const unit = (a) => { const n = Math.hypot(...a); return [a[0] / n, a[1] / n] }
const left = (d) => [-d[1], d[0]]
/** Pontos desenhados num referencial próprio (x à frente, y para cima) postos em `o`, rodados `g` graus. */
export const place = (pts, o, g = 0) => pts.map(([x, y]) => add(add(o, dir(g), x), dir(g + 90), y))

/** Articulação do meio de dois ossos de comprimento fixo entre `a` e `c`. `side` 1 dobra para a esquerda de a→c. */
export function bend(a, c, l1, l2, side) {
  const v = sub(c, a), d = Math.hypot(...v)
  if (d > l1 + l2 || d < Math.abs(l1 - l2)) throw new Error(`fora do alcance: ${d.toFixed(1)} de ${l1 + l2}`)
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), u = unit(v)
  return add(add(a, u, x), left(u), side * Math.sqrt(l1 * l1 - x * x))
}

// Meias larguras ao longo de cada osso: [posição 0 a 1, à frente, atrás]
const LEG = [
  [[-0.1, 5, 6], [0, 10, 11], [0.15, 12, 12], [0.35, 12.4, 11], [0.55, 11.2, 9.6], [0.75, 9, 7.6], [0.9, 7.4, 6.6]],
  [7.2, 6],
  [[0.08, 6.6, 6.2], [0.22, 5.2, 9.2], [0.36, 4.9, 10], [0.52, 4.4, 8], [0.68, 3.9, 5.2], [0.84, 3.4, 3.9], [1, 3.7, 4], [1.06, 3.5, 3.8]],
]
const ARM = [
  [[-0.27, 1.6, 2], [-0.2, 6, 6.4], [-0.05, 9, 8.8], [0.14, 9, 8.6], [0.3, 7, 7.6], [0.45, 6.3, 7.6], [0.65, 6, 6.8], [0.85, 5, 5.2]],
  [4.8, 4.8],
  [[0.1, 5.8, 5], [0.26, 6.2, 5.2], [0.5, 5, 4.4], [0.78, 3.5, 3.4], [1, 3.1, 3], [1.1, 3.1, 3]],
]

/** Contorno de um membro inteiro, com a pele contínua na articulação. `inner` é o lado da dobra: 1 frente, -1 trás. */
export function limb([p1, joint, p2], a, j, c, inner, bulge = () => 0, from = -1) {
  const l1 = Math.hypot(...sub(j, a)), l2 = Math.hypot(...sub(c, j))
  const d1 = unit(sub(j, a)), d2 = unit(sub(c, j)), m = unit(add(d1, d2))
  const side = (s) => {
    const k = s === 1 ? 1 : 2
    const pt = (o, d, l, [t, ...w]) => add(add(o, d, t * l), left(d), s * (w[k - 1] + (d === d1 && s === 1 ? bulge(t) : 0)))
    const w = joint[k - 1]
    const cut = (q, sign) => { // na dobra, a pele encosta: nada passa para lá da bissetriz
      const over = sign * dot(sub(q, j), m)
      return s === inner && over < 0.2 ? add(q, m, sign * (0.2 - over)) : q
    }
    const mid = s === inner
      ? [add(j, left(m), s * w)]
      : [add(add(j, left(d1), s * w), d1, -1.6), add(j, left(m), s * w * (1.1 - 0.1 * dot(d1, d2))), add(add(j, left(d2), s * w), d2, 1.6)]
    return [
      ...p1.filter((r) => r[0] >= from).map((r) => cut(pt(a, d1, l1, r), -1)), ...mid,
      ...p2.map((r) => cut(pt(j, d2, l2, r), 1)),
    ]
  }
  return [...side(1), ...side(-1).reverse()]
}
export const leg = (hip, knee, ankle) => limb(LEG, hip, knee, ankle, -1)
export const arm = (sh, el, wr, flex = 0, inner = 1) =>
  limb(ARM, sh, el, wr, inner, (t) => 2 * flex * Math.max(0, 1 - ((t - 0.58) / 0.4) ** 2))

/** Pontos ao longo de um osso: [posição 0 a 1, afastamento em cm, positivo à frente]. */
export const along = (a, b, pts) => { const d = sub(b, a), n = left(unit(d)); return pts.map(([t, w]) => add(add(a, d, t), n, w)) }

/** Segmento com 3 grossuras (início, meio e fim). Continua inteiro quando a perspetiva o encurta até quase nada. */
export const segment = (a, b, [r1, rm, r2]) => {
  const g = Math.atan2(b[1] - a[1], b[0] - a[0]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const at = (o, r, t) => [o[0] + r * Math.cos(g + t), o[1] + r * Math.sin(g + t)]
  const arc = (o, r, from) => [0, 1, 2, 3, 4].map((i) => at(o, r * 1.08, from + (i * Math.PI) / 4))
  return [...arc(b, r2, -Math.PI / 2), at(m, rm, Math.PI / 2), ...arc(a, r1, Math.PI / 2), at(m, rm, -Math.PI / 2)]
}

// Peças fixas, no seu próprio referencial.
/** Tronco: origem na anca, y para o ombro. */
export const SHOULDER = [-1, 48]
export const NECK = [[-9, 46], [-8.4, 55], [-6.4, 60], [-6, 68], [0, 72], [6, 68], [6, 61], [9, 53], [3, 46]]
export const TORSO = [[10, -3], [11.8, 6], [11.4, 16], [12.8, 26], [16, 34], [17.6, 41], [15.4, 49], [10, 53.6], [10, 53.6], [2, 50.5], [-6, 57.4], [-6, 57.4], [-12.6, 52.5], [-15.6, 43], [-14.4, 32], [-10.4, 20], [-9.8, 11], [-12, 3], [-11, -3]]
export const PELVIS = [[10.8, 8], [11.4, 7], [11.6, 0], [10.4, -8], [0, -12], [-9, -12], [-14.8, -6], [-15.4, 1], [-11.4, 8], [-10.6, 8.4]]
/** Cabeça: origem na base do pescoço (0, 58 do tronco). */
export const HEAD = [[2, 5], [7, 4], [10.2, 4], [11.4, 6], [10.6, 8.2], [12, 9.4], [10.9, 10.7], [11.2, 11.6], [14.2, 12.4], [13.2, 14.4], [10.9, 17], [11.6, 19.4], [11, 24.4], [6.6, 28.8], [0, 29.8], [-6.6, 27], [-9, 20.4], [-8.2, 13], [-6, 6], [-3, 3]]
export const HAIR = [[11.4, 21.4], [11.4, 21.4], [11, 25.4], [6.8, 29.8], [0, 30.6], [-7, 27.8], [-9.6, 20.4], [-8.7, 13], [-7.6, 9.4], [-6.4, 9.4], [-4.4, 13], [-3.4, 18], [-0.4, 19.6], [0.8, 16.4], [1.8, 16.4], [2.2, 21], [4.4, 22.4]]
export const EAR = [[-2.6, 12.4], [-1, 12], [0.6, 14.4], [1.2, 17.4], [-0.6, 18.8], [-3, 17.6], [-3.4, 14.6]]
/** Sapato: origem no tornozelo, planta em y = -8. */
export const SHOE = [[-4.4, 2.6], [-5.6, 0], [-7.6, -4], [-7.4, -6.6], [-7, -6.6], [6, -6.6], [19, -6.6], [20, -6], [19.4, -3], [13, -0.4], [6, 3.4], [4, 4.2], [0, 2.4]]
export const SOLE = [[-7.4, -6.2], [-7.6, -8], [-7, -8], [6, -8], [18, -8], [20.4, -7.4], [20.4, -6], [19, -6.2]]
/** Punho fechado: origem no centro da pega, x no sentido do antebraço. */
export const FIST = [[-6, 2.8], [-2, 4], [2.4, 4.6], [4.6, 2.4], [4.6, -2.4], [2.4, -4.4], [-2, -3.8], [-6, -2.8]]

/** O símbolo da Sópeso (logo/gerar.cjs) numa só cor. `o` é o centro. Esconde-se nas miniaturas, onde era um borrão. */
export const logo = (c, o, width, g = 0) => {
  const k = width / 492
  return { c: `${c} o`, polys: [[0, 124, 492, 40], [82, 84, 34, 120], [135, 3, 72, 282], [225, 3, 72, 282], [315, 3, 72, 282]].map(([x, y, w, h]) =>
    place([[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([a, b]) => [(a - 246) * k, (144 - b) * k]), o, g)) }
}

// --- Escrita do SVG -------------------------------------------------------------------------------
const W = 1280, H = 1024 // 4 unidades por píxel: coordenadas inteiras, ficheiro mais leve

/** Curva fechada (ou aberta) suave com 2 números por ponto. Repetir um ponto faz um canto. */
function spline(pts, px, open) {
  const q = pts.map(px), n = q.length
  const R = (v) => v.map(Math.round)
  const path = open ? q : [...q, q[0], q[1]]
  let ctl = R(path[0]), at = open ? ctl : R([(q[n - 1][0] + ctl[0]) / 2, (q[n - 1][1] + ctl[1]) / 2])
  const f = (a) => a.join(' ').replace(/ -/g, '-')
  let d = `M${f(at)}`
  if (open) { // começa no primeiro ponto e acaba no último
    ctl = R(path[1])
    for (let i = 1; i < n - 1; i++) {
      const to = i === n - 2 ? R(path[n - 1]) : R([(path[i][0] + path[i + 1][0]) / 2, (path[i][1] + path[i + 1][1]) / 2])
      d += `q${f([...sub(R(path[i]), at), ...sub(to, at)])}`; at = to
    }
    return d
  }
  for (let i = 0; i < n; i++) { // o arredondamento corrige-se a cada ponto, para não se acumular
    const to = R([(ctl[0] + path[i + 1][0]) / 2, (ctl[1] + path[i + 1][1]) / 2])
    d += i ? `t${f(sub(to, at))}` : `q${f([...sub(ctl, at), ...sub(to, at)])}`
    ctl = [2 * to[0] - ctl[0], 2 * to[1] - ctl[1]]; at = to
  }
  return d + 'z'
}

// O endereço da imagem escolhe a cor do dia: #t0 a #t6 a mexer, #p0 a #p6 parado.
// No dia preto o músculo é lima: a preto ou a branco, confundia-se com a roupa ou o fundo.
const CSS = `
svg{--s:#fafbfe;--b:#5f6583;--f:#a9aec4;--k:#0d0f1a;--n:#41465e;--q:#2d3146;--m:#c9cddd;--e:#9398b1;--p:#0d0f1a;--h:#9478ff}
@media(prefers-color-scheme:dark){svg{--s:#181b2a;--b:#a9aec4;--f:#5d6380;--k:#0d0f1a;--n:#7d839d;--q:#0d0f1a;--m:#3a3f58;--e:#6c7292;--p:#f3f4fa}}
#t1:target~g,#p1:target~g{--h:#5b9bff}#t2:target~g,#p2:target~g{--h:#c8f031}#t3:target~g,#p3:target~g{--h:#35d07f}#t4:target~g,#p4:target~g{--h:#c8f031}#t5:target~g,#p5:target~g{--h:#ffb020}#t6:target~g,#p6:target~g{--h:#ff7ab6}
path,circle{stroke-linejoin:round;stroke-linecap:round}.n{fill:var(--n)}
.b{fill:var(--b)}.f{fill:var(--f)}.k{fill:var(--k)}.q{fill:var(--q)}.m{fill:var(--m)}.e{fill:var(--e)}.p{fill:var(--p)}.h{fill:var(--h)}.s{fill:var(--s)}
.st{fill:none}.m.st{stroke:var(--m)}.e.st{stroke:var(--e)}.n.st{stroke:var(--n)}.p.st{stroke:var(--p)}.g{stroke:var(--s);stroke-width:6}
.l{fill:none;stroke:var(--n);stroke-width:5}.j{fill:none;stroke:var(--k);stroke-width:4;opacity:.45}
.r,[id^=p]:target~.a{display:none}[id^=p]:target~.r{display:inline}@media(prefers-reduced-motion:reduce){.a{display:none}.r{display:inline}}
@media(max-width:120px){.o{display:none}}
`.trim().replace(/\n/g, '')

/** O menor número de fases em que nenhum ponto se afasta mais de 1 px do movimento certo. Menos fases, ficheiro mais leve. */
function framesFor(pose, unit) {
  const coords = (t) => pose((1 - Math.cos(Math.PI * t)) / 2).flatMap((y) => (y.of ? y.move : (y.pts ?? y.rod ?? y.poly ?? y.polys?.flat() ?? []).flat()))
  for (let n = 4; n < 10; n++) {
    const off = Array.from({ length: n }, (_, i) => {
      const a = coords(i / n), b = coords((i + 1) / n)
      return Math.max(...coords((i + 0.5) / n).map((v, k) => Math.abs(v - (a[k] + b[k]) / 2)))
    })
    if (Math.max(...off) * unit < 4) return n
  }
  return 10
}

/**
 * Escreve um exercício. `pose(q)` devolve as camadas de trás para a frente, com q de 0 (início) a 1 (fim da subida):
 * { c: classes, pts, open } | { c, rod: [a, b], w } | { c, disc: centro, r } | { move: deslocação, of: [camadas fixas] }
 */
export function write({ title, scale, origin, pose, still, up = 1.1, top = 0.35, down = 2.2, bottom = 0.25 }) {
  const px = ([x, y]) => [(origin[0] + x * scale) * 4, (origin[1] - y * scale) * 4]
  const total = up + top + down + bottom
  const n = framesFor(pose, scale * 4)
  const ease = (i) => (1 - Math.cos((Math.PI * i) / n)) / 2
  const steps = Array.from({ length: n + 1 }, (_, i) => i)
  const order = [...steps, ...steps.slice().reverse(), 0]
  const times = [...steps.map((i) => (up * i) / n), ...steps.map((i) => up + top + (down * i) / n), total].map((t) => +(t / total).toFixed(3))
  const anim = `dur="${total.toFixed(1)}s" repeatCount="indefinite" keyTimes="${times.join(';')}"`

  const shape = (y) => {
    if (y.pts) return ['d', spline(y.pts, px, y.open)]
    if (y.rod) { const [a, b] = y.rod.map((p) => px(p).map(Math.round)); return ['d', `M${a}L${b}`] }
    if (y.poly || y.polys) return ['d', (y.polys ?? [y.poly]).map((q) => `M${q.map((p) => px(p).map(Math.round)).join('L')}z`).join('')]
    return ['disc', px(y.disc).map(Math.round)]
  }
  const el = (y, inner = '') => {
    const [k, v] = shape(y)
    const at = y.w ? ` stroke-width="${Math.round(y.w * scale * 4)}"` : ''
    const geo = k === 'd' ? `path d="${v}"` : `circle cx="${v[0]}" cy="${v[1]}" r="${Math.round(y.r * scale * 4)}"`
    return `<${geo} class="${y.c}"${at}${inner ? `>${inner}</${k === 'd' ? 'path' : 'circle'}>` : '/>'}`
  }
  const flat = (y) => y.of
    ? `<g transform="translate(${shift(y)})">${y.of.map((z) => el(z)).join('')}</g>` : el(y)
  const shift = (y) => y.move.map((v, i) => Math.round(v * scale * 4 * (i ? -1 : 1))).join(' ')

  const frames = steps.map((i) => pose(ease(i)))
  const moving = frames[0].map((y, i) => {
    if (y.of) {
      const v = order.map((f) => shift(frames[f][i]))
      return `<g>${y.of.map((z) => el(z)).join('')}<animateTransform attributeName="transform" type="translate" ${anim} values="${v.join(';')}"/></g>`
    }
    const v = order.map((f) => shape(frames[f][i])[1])
    if (new Set(v.map(String)).size === 1) return el(y)
    if (y.disc) throw new Error('um disco que se move vai dentro de `move`')
    return el(y, `<animate attributeName="d" ${anim} values="${v.join(';')}"/>`)
  })
  const tones = [0, 1, 2, 3, 4, 5, 6].map((t) => `<g id="t${t}"/><g id="p${t}"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}"><title>${title}</title><style>${CSS}</style>${tones}` +
    `<g class="a">${moving.join('')}</g><g class="r">${pose(still).map(flat).join('')}</g></svg>\n`
}
