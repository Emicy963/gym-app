import type { Exercise } from '../db/db'
import { plain } from './text'

/** Criados por identidade-visual/exercicios/gerar.mjs. */
const FILES = import.meta.glob<string>('../exercises/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

export const drawings = new Map(
  Object.entries(FILES).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -4), url]),
)

/** O ficheiro chama-se como o exercício: "Leg press" é `leg-press.svg`. */
export const fileName = (name: string) =>
  plain(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** O desenho de um exercício do catálogo. Os criados pelo atleta não têm. */
export const drawingOf = (exercise: Pick<Exercise, 'name' | 'is_global'> | undefined) =>
  exercise?.is_global ? drawings.get(fileName(exercise.name)) : undefined
