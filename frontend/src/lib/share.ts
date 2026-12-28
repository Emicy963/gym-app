import logoDark from '../assets/logo-fundo-escuro.svg'
import logoLight from '../assets/logo-preto.svg'
import { formatDecimal } from './decimal'
import { HUES, HUES_ON_NIGHT } from './theme'

/** As imagens para partilhar. Desenhadas no telemóvel: saem sem rede e nunca vão para o servidor. */
export type ShareForm = 'treino' | 'coluna' | 'carga' | 'evolucao'
export type ShareGround = 'cor' | 'escuro' | 'foto' | 'transparente'

export interface ShareContent {
  /** A cor do dia. */
  tone: number
  name: string
  stats: { label: string; value: string; up?: boolean }[]
  minutes: number
  /** Um disco por dia do programa; `tone` só nos já feitos. Vazio num treino fora do programa. */
  plates: { letter: string; tone?: number }[]
  top?: { exercise: string; load: number; reps: number; record: boolean }
  progress?: { exercise: string; gain: number; points: { date: string; value: number }[]; from: string; to: string }
}

const WIDTH = 1080
const HEIGHT = 1920
const EDGE = 80
const NIGHT = '#0d0f1a'
const PAPER = '#f3f4fa'
const LIME = HUES[2]
const FONT = "'Familjen Grotesk Variable', sans-serif"

/** As cores de cada fundo. Um disco nunca tem a cor do fundo, senão desaparecia. */
export function shareColors(ground: ShareGround, tone: number) {
  const back = ground === 'cor' ? HUES[tone] : NIGHT
  const ink = back === NIGHT ? PAPER : NIGHT
  const hues = back === NIGHT ? HUES_ON_NIGHT : HUES
  return {
    back,
    ink,
    accent: back === NIGHT ? LIME : ink,
    plate: (each: number) => (hues[each] === back ? PAPER : hues[each]),
  }
}

function image(source: string): Promise<HTMLImageElement> {
  const element = new Image()
  element.src = source
  return element.decode().then(() => element)
}

export async function drawShare(
  form: ShareForm,
  ground: ShareGround,
  content: ShareContent,
  photo?: ImageBitmap,
): Promise<Blob> {
  const { back, ink, accent, plate } = shareColors(ground, content.tone)
  // O ecrã já usa esta letra. `fonts.load` pediria alfabetos que não estão guardados, e falharia sem rede.
  const [logo] = await Promise.all([image(ink === PAPER ? logoDark : logoLight), document.fonts.ready])
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')!
  /** Numa cor lisa o desenho enche a imagem; na foto deixa-a ver; no autocolante fica junto. */
  const full = ground === 'cor' || ground === 'escuro'
  const sticker = ground === 'transparente'

  if (!sticker) {
    context.fillStyle = back
    context.fillRect(0, 0, WIDTH, HEIGHT)
  }
  if (ground === 'foto' && photo) {
    // shortcut: a foto fica centrada, deixar arrastá-la se alguém ficar cortado.
    const scale = Math.max(WIDTH / photo.width, HEIGHT / photo.height)
    const [w, h] = [photo.width * scale, photo.height * scale]
    context.drawImage(photo, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h)
    // Escurece onde há letras, para se lerem também numa foto clara.
    const shade = context.createLinearGradient(0, 0, 0, HEIGHT)
    for (const [at, alpha] of [[0, 0.7], [0.24, 0.5], [0.36, 0.15], [0.46, 0.2], [0.6, 0.65], [1, 0.85]]) {
      shade.addColorStop(at, `rgba(5,6,10,${alpha})`)
    }
    context.fillStyle = shade
    context.fillRect(0, 0, WIDTH, HEIGHT)
  }
  if (sticker) {
    context.shadowColor = 'rgba(5,6,10,0.45)'
    context.shadowBlur = 22
  }

  const setFont = (size: number, weight = 700) => {
    context.font = `${weight} ${size}px ${FONT}`
    context.letterSpacing = `${size > 90 ? size * -0.04 : 0}px`
  }
  const fits = (value: string, size: number, room = WIDTH - 2 * EDGE) => {
    setFont(size)
    return Math.min(size, Math.floor((size * room) / context.measureText(value).width))
  }
  /** Escreve uma linha com o topo em `y` e devolve onde começa a seguinte. */
  const line = (value: string, y: number, size: number, color = ink, x = EDGE, weight = 700) => {
    setFont(size, weight)
    context.fillStyle = color
    context.fillText(value, x, y + size * 0.8)
    return y + size * (size > 90 ? 0.94 : 1.22)
  }
  const paragraph = (value: string, y: number, size: number) => {
    setFont(size, 600)
    const rows: string[] = []
    for (const word of value.split(' ')) {
      const longer = `${rows.at(-1)} ${word}`
      if (rows.length && context.measureText(longer).width <= WIDTH - 2 * EDGE) rows[rows.length - 1] = longer
      else rows.push(word)
    }
    return rows.reduce((at, row) => line(row, at, size, ink, EDGE, 600), y)
  }

  /** A barra da semana, com o topo em `y`. */
  const bar = (y: number) => {
    const { plates } = content
    if (!plates.length) return y
    const height = full ? 330 : 190
    const middle = y + height / 2
    const gap = full ? 14 : 10
    const width = Math.min(full ? 150 : 96, (WIDTH - 2 * EDGE - 60) / plates.length - gap)
    context.fillStyle = ink
    const reach = 60 + plates.length * (width + gap) + 60
    // No autocolante a barra acaba depois dos discos, para se poder encolher e mover.
    context.fillRect(sticker ? EDGE - 30 : 0, middle - 13, sticker ? reach + 30 : WIDTH, 26)
    context.beginPath()
    context.roundRect(EDGE, middle - height * 0.2, 36, height * 0.4, 10)
    context.fill()
    setFont(Math.min(54, width * 0.5))
    context.letterSpacing = '0px'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    for (const [i, { letter, tone }] of plates.entries()) {
      const x = EDGE + 50 + i * (width + gap)
      const color = tone === undefined ? back : plate(tone)
      context.beginPath()
      context.roundRect(x, y, width, height, 24)
      context.fillStyle = color
      context.fill()
      if (tone === undefined) {
        context.setLineDash([16, 12])
        context.lineWidth = 6
        context.strokeStyle = ink
        context.stroke()
      }
      context.fillStyle = color === NIGHT ? PAPER : NIGHT
      context.fillText(letter, x + width / 2, middle + 4)
    }
    context.textAlign = 'left'
    context.textBaseline = 'alphabetic'
    return y + height
  }

  /** O bloco de baixo: mais abaixo na foto, logo a seguir no autocolante. */
  const below = (y: number, onPhoto: number) => (ground === 'foto' ? Math.max(y, onPhoto) : y + (full ? 100 : 50))
  const drawLogo = (y: number, centred = false) => {
    context.drawImage(logo, centred ? (WIDTH - 380) / 2 : EDGE, full ? 1560 : y, 380, 80)
  }

  if (form === 'treino') {
    const one = `${content.name}. Feito.`
    const single = fits(one, 210)
    let y = 250
    if (!full && single >= 130) y = line(one, y, single)
    else for (const row of [content.name, 'Feito.']) y = line(row, y, fits(row, full ? 270 : 180))
    y = below(y, 1080)
    const column = (WIDTH - 2 * EDGE) / content.stats.length
    for (const [i, { label, value, up }] of content.stats.entries()) {
      const x = EDGE + i * column
      line(label, y, 42, ink, x, 600)
      line(value, y + 54, full ? 150 : 112, up ? accent : ink, x)
    }
    drawLogo(bar(y + (full ? 260 : 190)) + 50)
  }

  if (form === 'coluna') {
    const { top, minutes, name } = content
    const size = full ? 170 : 112
    const rows: [string, string, string][] = [
      ['Treino', name, ink],
      ...(top ? [['Melhor carga', `${formatDecimal(top.load)} kg`, accent] as [string, string, string]] : []),
      ...(minutes > 0 ? [['Duração', `${minutes} min`, ink] as [string, string, string]] : []),
    ]
    const step = size + (full ? 150 : 74)
    let y = ground === 'foto' ? 1500 - rows.length * step : full ? 900 - (rows.length * step) / 2 : 300
    context.textAlign = 'center'
    for (const [label, value, color] of rows) {
      line(label, y, full ? 52 : 42, ink, WIDTH / 2, 600)
      line(value, y + (full ? 66 : 52), fits(value, size), color, WIDTH / 2)
      y += step
    }
    context.textAlign = 'left'
    drawLogo(y + 14, true)
  }

  if (form === 'carga' && content.top) {
    const { exercise, load, reps, record } = content.top
    const value = `${formatDecimal(load)} kg`
    let y = line(value, 250, fits(value, full ? 340 : 230), accent)
    y = paragraph(`${exercise}, ${reps}\u00a0${reps === 1 ? 'rep' : 'reps'}`, y + 16, full ? 72 : 58)
    if (record) y = paragraph('O meu melhor de sempre.', y + 8, full ? 52 : 44)
    drawLogo(bar(full ? 1080 : below(y, 1270)) + 50)
  }

  if (form === 'evolucao' && content.progress) {
    const { exercise, gain, points, from, to } = content.progress
    const value = `+${formatDecimal(gain)} kg`
    let y = line(value, 250, fits(value, full ? 270 : 230), accent)
    y = paragraph(exercise, y + 16, full ? 72 : 58) + 30
    const height = full ? 560 : 260
    const start = full ? Math.max(y, 720) : below(y, 1080)
    const values = points.map((point) => point.value)
    const [low, high] = [Math.min(...values), Math.max(...values)]
    const at = (i: number) => EDGE + (i * (WIDTH - 2 * EDGE - 20)) / (points.length - 1)
    // A linha nunca toca no fundo: o eixo não começa em zero e não se quer que pareça.
    const up = (each: number) => start + 20 + (height - 60) * (1 - (each - low) / (high - low || 1))
    context.beginPath()
    points.forEach((point, i) => {
      if (!i) context.moveTo(at(0), up(point.value))
      else {
        context.lineTo(at(i), up(points[i - 1].value))
        context.lineTo(at(i), up(point.value))
      }
    })
    context.strokeStyle = accent
    context.lineWidth = 18
    context.lineJoin = context.lineCap = 'round'
    context.stroke()
    context.beginPath()
    context.arc(at(points.length - 1), up(values.at(-1)!), 26, 0, 2 * Math.PI)
    context.fillStyle = accent
    context.fill()
    y = start + height + 24
    line(`${formatDecimal(values[0])} kg`, y, 48)
    line(from, y + 58, 42, ink, EDGE, 600)
    context.textAlign = 'right'
    line(`${formatDecimal(values.at(-1)!)} kg`, y, 48, ink, WIDTH - EDGE)
    line(to, y + 58, 42, ink, WIDTH - EDGE, 600)
    context.textAlign = 'left'
    drawLogo(y + 150)
  }

  const result = sticker ? trim(canvas) : canvas
  // Uma foto em PNG teria vários MB; as outras imagens ficam mais nítidas em PNG.
  return new Promise((resolve, reject) =>
    result.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Sem imagem'))),
      ground === 'foto' ? 'image/jpeg' : 'image/png',
      0.92,
    ),
  )
}

/** Tira as margens vazias do autocolante. */
function trim(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, WIDTH, HEIGHT)
  let [left, top, right, bottom] = [WIDTH, HEIGHT, 0, 0]
  for (let i = 3; i < data.length; i += 4) {
    if (!data[i]) continue
    const pixel = (i - 3) / 4
    const x = pixel % WIDTH
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, Math.floor(pixel / WIDTH))
    bottom = Math.floor(pixel / WIDTH)
  }
  const cut = document.createElement('canvas')
  cut.width = right - left + 1
  cut.height = bottom - top + 1
  cut.getContext('2d')!.drawImage(canvas, -left, -top)
  return cut
}

export const shareFile = (blob: Blob) =>
  new File([blob], blob.type === 'image/jpeg' ? 'sopeso.jpg' : 'sopeso.png', { type: blob.type })

export const canShareImages = () =>
  navigator.canShare?.({ files: [new File([], 'sopeso.png', { type: 'image/png' })] }) ?? false

/** Abre a partilha do telemóvel. Fechá-la não é um erro. */
export async function shareImage(file: File) {
  try {
    await navigator.share({ files: [file] })
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'AbortError')) throw error
  }
}
