/** A imagem da barra para partilhar. Desenhada no telemóvel, por isso também sai sem rede. */
export interface SharedPlate {
  letter: string
  /** undefined = ainda por fazer. */
  color?: string
}

const WIDTH = 1080
const HEIGHT = 1350
const NIGHT = '#0d0f1a'
const PAPER = '#f3f4fa'
const FONT = "'Familjen Grotesk Variable', sans-serif"

function wrap(context: CanvasRenderingContext2D, text: string): string[] {
  const rows: string[] = []
  for (const word of text.split(' ')) {
    const longer = `${rows.at(-1)} ${word}`
    if (rows.length && context.measureText(longer).width <= WIDTH - 160) rows[rows.length - 1] = longer
    else rows.push(word)
  }
  return rows
}

export async function drawBar(title: string, detail: string, plates: SharedPlate[]): Promise<Blob> {
  // O ecrã já usa esta letra. `fonts.load` pediria alfabetos que não estão guardados, e falharia sem rede.
  await document.fonts.ready
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')!
  context.fillStyle = NIGHT
  context.fillRect(0, 0, WIDTH, HEIGHT)

  context.fillStyle = plates.findLast((plate) => plate.color)?.color ?? PAPER
  context.font = `700 168px ${FONT}`
  wrap(context, title).forEach((row, i) => context.fillText(row, 80, 240 + i * 158))

  const middle = 860
  context.fillStyle = PAPER
  context.fillRect(0, middle - 14, WIDTH, 28)
  context.beginPath()
  context.roundRect(80, middle - 58, 40, 116, 10)
  context.fill()
  const gap = 14
  const width = Math.min(150, (WIDTH - 280) / plates.length - gap)
  context.font = `700 ${Math.min(56, width * 0.5)}px ${FONT}`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  for (const [i, { letter, color }] of plates.entries()) {
    const height = color ? 320 : 240
    const x = 140 + i * (width + gap)
    context.beginPath()
    context.roundRect(x, middle - height / 2, width, height, 22)
    context.fillStyle = color ?? NIGHT
    context.fill()
    if (!color) {
      context.setLineDash([16, 12])
      context.lineWidth = 6
      context.strokeStyle = PAPER
      context.stroke()
    }
    context.fillStyle = color ? NIGHT : PAPER
    context.fillText(letter, x + width / 2, middle + 4)
  }

  context.textAlign = 'left'
  context.textBaseline = 'alphabetic'
  context.fillStyle = PAPER
  context.font = `600 52px ${FONT}`
  wrap(context, detail).forEach((row, i) => context.fillText(row, 80, 1170 + i * 66))
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Sem imagem'))), 'image/png'),
  )
}

/** Abre a partilha do telemóvel; onde não existe, descarrega a imagem. */
export async function shareImage(blob: Blob) {
  const file = new File([blob], 'a-minha-barra.png', { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
    } catch (error) {
      // Fechar a janela de partilha não é um erro.
      if (!(error instanceof DOMException && error.name === 'AbortError')) throw error
    }
    return
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
