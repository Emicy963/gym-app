// Cria todos os ficheiros desta pasta: node identidade-visual/logo/gerar.cjs
const fs = require('fs')
const path = require('path')
const { chromium } = require('../../frontend/node_modules/@playwright/test')

const NIGHT = '#0d0f1a'
const PAPER = '#f3f4fa'
const GROUND = '#e9ebf4'
const LIME = '#c8f031'
const HUES = ['#9478ff', '#5b9bff', LIME]

// "Sópeso" em Familjen Grotesk, peso 700, já em contorno: abre igual sem a letra instalada.
const NAME = 'M363 15Q272 15 209.5 -9.5Q147 -34 108.5 -74Q70 -114 51.5 -161.5Q33 -209 30 -255H186Q188 -219 208 -186Q228 -153 268 -132Q308 -111 368 -111Q433 -111 464.5 -137.5Q496 -164 496 -207Q496 -248 468.5 -274Q441 -300 396 -315L283 -353Q229 -371 179.5 -397.5Q130 -424 98 -467.5Q66 -511 66 -579Q66 -649 101.5 -697Q137 -745 199.5 -770Q262 -795 343 -795Q447 -795 507 -760Q567 -725 594.5 -671.5Q622 -618 628 -560H472Q470 -588 456.5 -613.5Q443 -639 414 -655Q385 -671 336 -671Q281 -671 254.5 -648Q228 -625 228 -590Q228 -552 255.5 -529Q283 -506 329 -490L442 -452Q497 -434 546 -407Q595 -380 626.5 -335.5Q658 -291 658 -219Q658 -110 580.5 -47.5Q503 15 363 15ZM988 15Q839 15 765.5 -70.5Q692 -156 692 -300Q692 -444 765.5 -529.5Q839 -615 988 -615Q1137 -615 1210.5 -529.5Q1284 -444 1284 -300Q1284 -156 1210.5 -70.5Q1137 15 988 15ZM988 -93Q1054.4 -93 1085.2 -145Q1116 -197 1116 -300.5Q1116 -404 1085.2 -455.5Q1054.4 -507 988 -507Q921.6 -507 890.8 -455.5Q860 -404 860 -300.5Q860 -197 890.8 -145Q921.6 -93 988 -93ZM922 -660V-666L996 -840H1146V-834L1054 -660ZM1350 200V-600H1500V-522H1524Q1545 -560 1585 -586Q1625 -612 1692 -612Q1774 -612 1827 -571.5Q1880 -531 1906 -460.5Q1932 -390 1932 -299Q1932 -207 1905.5 -136.5Q1879 -66 1825.5 -27Q1772 12 1692 12Q1634 12 1596 -9Q1558 -30 1536 -66H1512V200ZM1646 -102Q1701 -102 1732.5 -151.5Q1764 -201 1764 -300Q1764 -399 1732.5 -448.5Q1701 -498 1646 -498Q1585 -498 1548.5 -445Q1512 -392 1512 -300Q1512 -209 1548.5 -155.5Q1585 -102 1646 -102ZM2249 15Q2107 15 2032.5 -70Q1958 -155 1958 -301Q1958 -399 1991.5 -469Q2025 -539 2089.5 -577Q2154 -615 2247 -615Q2381 -615 2452.5 -534Q2524 -453 2524 -296V-262H2116Q2121 -186 2155.5 -142.5Q2190 -99 2249 -99Q2296 -99 2324.5 -127Q2353 -155 2362 -192H2516Q2507 -137 2476 -90Q2445 -43 2389 -14Q2333 15 2249 15ZM2116 -364H2366Q2362 -432 2332 -469.5Q2302 -507 2246 -507Q2191 -507 2157.5 -471.5Q2124 -436 2116 -364ZM2810 15Q2710 15 2650.5 -16.5Q2591 -48 2563.5 -96Q2536 -144 2532 -192H2686Q2691 -166 2707.5 -144.5Q2724 -123 2751.5 -111Q2779 -99 2818 -99Q2866 -99 2887 -115.5Q2908 -132 2908 -158Q2908 -182 2888.5 -198.5Q2869 -215 2825 -229L2753 -253Q2701 -271 2657 -292.5Q2613 -314 2586.5 -348Q2560 -382 2560 -436Q2560 -516 2621 -565.5Q2682 -615 2794 -615Q2875 -615 2926.5 -590Q2978 -565 3004 -523.5Q3030 -482 3034 -432H2886Q2881 -468 2856 -487.5Q2831 -507 2788 -507Q2749 -507 2729.5 -492Q2710 -477 2710 -451Q2710 -425 2731 -408Q2752 -391 2795 -377L2867 -354Q2919 -338 2962.5 -316.5Q3006 -295 3032 -260.5Q3058 -226 3058 -171Q3058 -87 2994.5 -36Q2931 15 2810 15ZM3370 15Q3221 15 3147.5 -70.5Q3074 -156 3074 -300Q3074 -444 3147.5 -529.5Q3221 -615 3370 -615Q3519 -615 3592.5 -529.5Q3666 -444 3666 -300Q3666 -156 3592.5 -70.5Q3519 15 3370 15ZM3370 -93Q3436.4 -93 3467.2 -145Q3498 -197 3498 -300.5Q3498 -404 3467.2 -455.5Q3436.4 -507 3370 -507Q3303.6 -507 3272.8 -455.5Q3242 -404 3242 -300.5Q3242 -197 3272.8 -145Q3303.6 -93 3370 -93Z'
const NAME_LEFT = 30
const NAME_WIDTH = 3636
const CAPS = 780

// As versões: com que tinta se desenha a barra e o nome, e com que cores os discos.
const VERSIONS = {
  'fundo-claro': { ink: NIGHT, discs: HUES, outline: true },
  'fundo-escuro': { ink: PAPER, discs: HUES },
  preto: { ink: NIGHT, discs: [NIGHT, NIGHT, NIGHT] },
  branco: { ink: '#ffffff', discs: ['#ffffff', '#ffffff', '#ffffff'] },
}

/** A barra de `from` a `to`, com o primeiro disco em `x`. Mede 288 de altura; o centro é 144. */
function bar({ ink, discs, outline }, from, to, x) {
  const each = discs
    .map((color, i) => `<rect x="${x + i * 90}" y="3" width="72" height="282" rx="16" fill="${color}"/>`)
    .join('')
  return (
    `<path fill="${ink}" d="M${from} 124h${to - from}v40H${from}z"/>` +
    `<rect x="${x - 53}" y="84" width="34" height="120" rx="10" fill="${ink}"/>` +
    (outline ? `<g stroke="${NIGHT}" stroke-width="6">${each}</g>` : each)
  )
}

/** O nome com as maiúsculas a `caps` de altura, a começar em `x` e assente em `base`. */
function name(ink, caps, x, base) {
  const scale = caps / CAPS
  return `<path fill="${ink}" transform="translate(${(x - NAME_LEFT * scale).toFixed(2)} ${base}) scale(${scale.toFixed(5)})" d="${NAME}"/>`
}
const nameWidth = (caps) => (NAME_WIDTH * caps) / CAPS

const svg = (w, h, body, y = 0) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${y} ${Math.round(w)} ${h}">${body}</svg>\n`
const place = (x, y, scale, body) => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`

const CAPS_H = 176
const BASE = 144 + CAPS_H / 2
const LAYOUTS = {
  simbolo: { sizes: [512, 2048], draw: (v) => svg(492, 288, bar(v, 0, 492, 135)) },
  horizontal: {
    sizes: [800, 2400],
    draw: (v) => svg(544 + nameWidth(CAPS_H), 288, bar(v, 0, 492, 135) + name(v.ink, CAPS_H, 544, BASE)),
  },
  vertical: {
    sizes: [512, 2048],
    draw: (v) => {
      const caps = (492 * CAPS) / NAME_WIDTH
      return svg(492, 482, bar(v, 0, 492, 135) + name(v.ink, caps, 0, 453))
    },
  },
  comprido: {
    sizes: [1200, 3600],
    draw: (v) => {
      const start = nameWidth(CAPS_H) + 52
      return svg(start + 1100, 288, name(v.ink, CAPS_H, 0, BASE) + bar(v, start, start + 1100, start + 640))
    },
  },
  nome: {
    sizes: [512, 2048],
    draw: (v) => svg(nameWidth(200), 268, name(v.ink, 200, 0, 216)),
  },
}

/** O ícone oficial, com a barra de ponta a ponta. `zoom` afasta os discos das margens. */
function icon({ ink, discs, outline }, back, { radius = 0, zoom = 1 } = {}) {
  const inner =
    `<rect x="92" y="196" width="34" height="120" rx="10" fill="${ink}"/>` +
    discs
      .map((color, i) => `<rect x="${142 + i * 90}" y="112" width="78" height="288" rx="18" fill="${color}"${outline ? ` stroke="${NIGHT}" stroke-width="6"` : ''}/>`)
      .join('')
  const half = 20 * zoom
  return svg(
    512,
    512,
    `<rect width="512" height="512" rx="${radius}" fill="${back}"/>` +
      `<path fill="${ink}" d="M0 ${256 - half}h512v${half * 2}H0z"/>` +
      (zoom === 1 ? inner : place(256 - 246 * zoom, 256 - 256 * zoom, zoom, inner)),
  )
}
const { 'fundo-claro': light, 'fundo-escuro': dark, preto: black } = VERSIONS
const ICONS = {
  icone: [icon(dark, NIGHT, { radius: 116 }), [16, 32, 48, 64, 128, 180, 192, 256, 512, 1024]],
  'icone-claro': [icon(light, GROUND, { radius: 116 }), [512, 1024]],
  'icone-lima': [icon(black, LIME, { radius: 116 }), [512, 1024]],
  // Sem cantos: as lojas e as redes sociais cortam-nos, em quadrado ou em círculo.
  'icone-quadrado': [icon(dark, NIGHT), [1024]],
  'perfil-redondo': [icon(dark, NIGHT, { zoom: 0.8 }), [1080]],
}

/** Imagens prontas a usar: o nome à esquerda e a barra a sair pela direita, ou tudo ao centro. */
function wide(v, back, w, h, scale) {
  const margin = w * 0.08
  const start = nameWidth(CAPS_H) + 52
  const end = (w - margin) / scale + 2
  const body = name(v.ink, CAPS_H, 0, BASE) + bar(v, start, end, end - 480)
  return svg(w, h, `<rect width="${w}" height="${h}" fill="${back}"/>` + place(margin, h / 2 - 144 * scale, scale, body))
}
function tall(v, back, w, h, scale) {
  const edge = w / 2 / scale
  const caps = (492 * CAPS) / NAME_WIDTH
  const body = bar(v, 246 - edge - 2, 246 + edge + 2, 135) + name(v.ink, caps, 0, 453)
  return svg(w, h, `<rect width="${w}" height="${h}" fill="${back}"/>` + place(w / 2 - 246 * scale, h / 2 - 241 * scale, scale, body))
}
const READY = {
  'partilha-1200x630': [wide, 1200, 630, 0.72],
  'capa-1500x500': [wide, 1500, 500, 0.8],
  'historia-1080x1920': [tall, 1080, 1920, 1.5],
  'publicacao-1080x1080': [tall, 1080, 1080, 1.4],
}
const BACKS = { escuro: [dark, NIGHT], claro: [light, GROUND], lima: [black, LIME] }

/** Um .ico é só uma lista de PNG com um índice à frente. */
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(images.length, 4)
  let offset = head.length
  for (const [i, { size, png }] of images.entries()) {
    const at = 6 + 16 * i
    head.writeUInt8(size, at)
    head.writeUInt8(size, at + 1)
    head.writeUInt16LE(1, at + 4)
    head.writeUInt16LE(32, at + 6)
    head.writeUInt32LE(png.length, at + 8)
    head.writeUInt32LE(offset, at + 12)
    offset += png.length
  }
  return Buffer.concat([head, ...images.map(({ png }) => png)])
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage()
  const save = (folder, file, data) => {
    fs.mkdirSync(path.join(__dirname, folder), { recursive: true })
    fs.writeFileSync(path.join(__dirname, folder, file), data)
  }
  const show = (source) =>
    page.setContent(`<style>*{margin:0}svg{display:block;width:100vw}</style>${source}`)
  const ratio = (source) => {
    const [, , w, h] = source.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number)
    return h / w
  }
  async function png(source, width) {
    await page.setViewportSize({ width, height: Math.round(width * ratio(source)) })
    await show(source)
    return page.screenshot({ omitBackground: true })
  }

  for (const [layout, { sizes, draw }] of Object.entries(LAYOUTS)) {
    for (const [version, look] of Object.entries(VERSIONS)) {
      const source = draw(look)
      const file = `${layout}-${version}`
      save(layout, `${file}.svg`, source)
      for (const width of sizes) save(layout, `${file}-${width}.png`, await png(source, width))
      await show(source)
      const [width, height] = [600, Math.ceil(600 * ratio(source))]
      save(layout, `${file}.pdf`, await page.pdf({ width: `${width}px`, height: `${height + 1}px`, printBackground: true, pageRanges: '1' }))
    }
  }
  for (const [file, [source, sizes]] of Object.entries(ICONS)) {
    save('icone', `${file}.svg`, source)
    const images = []
    for (const size of sizes) {
      images.push({ size, png: await png(source, size) })
      save('icone', `${file}-${size}.png`, images.at(-1).png)
    }
    if (file === 'icone') save('icone', 'favicon.ico', ico(images.filter(({ size }) => size <= 48)))
  }
  for (const [file, [compose, w, h, scale]] of Object.entries(READY)) {
    for (const [back, [look, color]] of Object.entries(BACKS))
      save('imagens', `${file}-${back}.png`, await png(compose(look, color, w, h, scale), w))
  }
  await browser.close()
}
main()
