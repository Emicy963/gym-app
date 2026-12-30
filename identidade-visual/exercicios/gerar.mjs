// Cria os SVG animados da app a partir de desenhos/. Correr: node identidade-visual/exercicios/gerar.mjs
// Com uma pasta no fim, escreve lá os SVG em vez de os pôr na app (rascunhos).
// O ficheiro chama-se como o exercício do catálogo, em minúsculas, sem acentos e com hífenes.
import { pathToFileURL } from 'node:url'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { write } from './figura.mjs'

const folder = new URL('desenhos/', import.meta.url)
const out = process.argv[2] ? pathToFileURL(`${process.argv[2]}/`) : new URL('../../frontend/src/exercises/', import.meta.url)
for (const file of readdirSync(folder)) {
  const { default: exercise } = await import(new URL(file, folder))
  const target = new URL(file.replace('.mjs', '.svg'), out), svg = write(exercise)
  if (!existsSync(target) || readFileSync(target, 'utf8') !== svg) writeFileSync(target, svg)
}
