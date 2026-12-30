import { expect, it } from 'vitest'

import seed from '../../../backend/training/management/commands/seed.py?raw'
import { drawingOf, drawings, fileName } from './drawings'

it('cada desenho é de um exercício do catálogo', () => {
  const catalog = seed.slice(seed.indexOf('EXERCISES = ['), seed.indexOf('\n]'))
  const names = [...catalog.matchAll(/^ {4}\("([^"]+)"/gm)].map(([, name]) => fileName(name))
  expect(names.length).toBeGreaterThan(80)
  expect(new Set(names).size).toBe(names.length)
  expect(drawings.size).toBeGreaterThan(0)
  expect([...drawings.keys()].filter((name) => !names.includes(name))).toEqual([])
})

it('só os exercícios do catálogo têm desenho', () => {
  expect(drawingOf({ name: 'Leg press', is_global: true })).toBeTruthy()
  expect(drawingOf({ name: 'Leg press', is_global: false })).toBeUndefined()
  expect(drawingOf({ name: 'Não existe', is_global: true })).toBeUndefined()
})
