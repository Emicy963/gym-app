// Imagens de várias fases, em claro e escuro: node fases.mjs leg-press saida.png [ampliação] [segundos]
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const { chromium } = createRequire(new URL('../../frontend/package.json', import.meta.url))('playwright')
const [name, out, zoom = '1', at = '0,.35,.55,.8,1.2,2.6'] = process.argv.slice(2)
const svg = readFileSync(process.env.PASTA ? `${process.env.PASTA}/${name}.svg` : new URL(`../../frontend/src/exercises/${name}.svg`, import.meta.url), 'utf8')
const times = at.split(',').map(Number), cols = Math.min(3, times.length)
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: Math.round(cols * 400 * zoom), height: Math.round(Math.ceil(times.length / cols) * 320 * zoom) } })
await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},1fr)">${times.map(() => svg).join('')}`)
await page.evaluate((ts) => document.querySelectorAll('svg').forEach((s, i) => { s.pauseAnimations(); s.setCurrentTime(ts[i]) }), times)
for (const [scheme, bg] of [['light', '#fafbfe'], ['dark', '#181b2a']]) {
  await page.emulateMedia({ colorScheme: scheme })
  await page.evaluate((c) => { document.body.style.background = c }, bg)
  await page.screenshot({ path: out.replace('.png', `-${scheme}.png`) })
}
await browser.close()
