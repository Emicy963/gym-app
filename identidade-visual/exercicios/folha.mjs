// Uma folha com vários desenhos, uma linha por exercício: 4 fases em claro, 2 em escuro e a miniatura de 64 px.
// PASTA=... lê os rascunhos dessa pasta.
// node folha.mjs saida.png leg-press rosca-direta-com-barra ...
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const { chromium } = createRequire(new URL('../../frontend/package.json', import.meta.url))('playwright')
const [out, ...names] = process.argv.slice(2)
const times = [0, 0.45, 0.7, 1.2]
const cell = (svg, t, dark, w = 250) => `<div data-t="${t}" style="width:${w}px;height:${w * 0.8}px;background:${dark ? '#181b2a' : '#fafbfe'}">${dark ? svg.replaceAll('@media(prefers-color-scheme:dark)', '@media all') : svg}</div>`
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 6 * 254 + 72, height: names.length * 204 } })
await page.setContent('<body style="margin:0">')
// Cada desenho no seu próprio documento sombra: as cores de um não passam para o outro.
await page.evaluate((rows) => {
  for (const cells of rows) {
    const row = document.body.appendChild(document.createElement('div'))
    row.style = 'display:flex;gap:4px;margin-bottom:4px'
    for (const html of cells) {
      const root = row.appendChild(document.createElement('div')).attachShadow({ mode: 'open' })
      root.innerHTML = html
      const svg = root.querySelector('svg')
      svg.pauseAnimations(); svg.setCurrentTime(+root.firstElementChild.dataset.t)
    }
  }
}, names.map((n) => {
  const svg = readFileSync(process.env.PASTA ? `${process.env.PASTA}/${n}.svg` : new URL(`../../frontend/src/exercises/${n}.svg`, import.meta.url), 'utf8')
  return [...times.map((t) => cell(svg, t)), cell(svg, 0, 1), cell(svg, 1.2, 1), cell(svg, 1.2, 0, 64)]
}))
await page.screenshot({ path: out })
await browser.close()
