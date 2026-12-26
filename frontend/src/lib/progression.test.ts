import { describe, expect, test } from 'vitest'

import type { PlannedExercise } from '../db/db'
import { oneRepMax, plannedLoads, suggestNext } from './progression'

const plan = (more: Partial<PlannedExercise> = {}) =>
  ({
    exercise: 1,
    sets: 3,
    rep_min: 8,
    rep_max: 12,
    target_rir: 2,
    load_increment: '2.50',
    progression_strategy: 'double',
    ...more,
  }) as PlannedExercise

/** Uma sessão: a mesma carga em todas as séries, ou `[carga, reps]` em cada uma. */
const at = (load_kg: number, ...reps: number[]) => reps.map((r) => ({ load_kg, reps: r }))
const mixed = (...sets: [number, number][]) => sets.map(([load_kg, reps]) => ({ load_kg, reps }))
type Case = [string, ReturnType<typeof at>[], 'up' | 'hold' | 'down', number]

describe('dupla progressão', () => {
  test.each<Case>([
    ['sobe com todas no topo', [at(45, 12, 12, 13)], 'up', 47.5],
    ['mantém dentro da faixa', [at(45, 12, 12, 11)], 'hold', 45],
    ['mantém com séries por fazer', [at(45, 12, 12)], 'hold', 45],
    ['mantém se uma série foi mais leve', [mixed([45, 12], [45, 12], [40, 12])], 'hold', 45],
    ['mantém à 1.ª falha', [at(45, 9, 8, 7), at(42.5, 12, 12, 12)], 'hold', 45],
    ['desce se todas falham', [at(45, 7, 6, 5)], 'down', 42.5],
    ['desce à 2.ª falha seguida', [at(45, 9, 8, 7), at(45, 8, 8, 7)], 'down', 42.5],
    ['falhas com outra carga não contam', [at(45, 9, 8, 7), at(47.5, 8, 7, 7)], 'hold', 45],
    ['salto grande pede 2 reps extra', [at(10, 12, 12, 13)], 'hold', 10],
    ['salto grande com as reps extra', [at(10, 14, 14, 14)], 'up', 12.5],
    ['sem carga nunca muda a carga', [at(0, 20, 20, 20)], 'hold', 0],
    ['sem carga também não desce', [at(0, 3, 2, 1), at(0, 3, 2, 1)], 'hold', 0],
    ['não desce até zero', [at(2.5, 5, 5, 5)], 'hold', 2.5],
  ])('%s', (_name, history, action, load) => {
    expect(suggestNext(history, plan())).toMatchObject({ action, load })
  })

  test('sem histórico não sugere nada', () => {
    expect(suggestNext([], plan())).toBeNull()
  })

  test('um método desconhecido usa a dupla progressão', () => {
    const result = suggestNext([at(45, 12, 12, 12)], plan({ progression_strategy: 'novo' }))
    expect(result?.action).toBe('up')
  })
})

describe('linear', () => {
  test.each<Case>([
    ['sobe com todas no mínimo', [at(100, 8, 8, 8)], 'up', 102.5],
    ['mantém à 1.ª falha, mesmo em todas', [at(100, 7, 6, 5), at(97.5, 8, 8, 8)], 'hold', 100],
    ['desce 10% à 2.ª seguida', [at(100, 8, 8, 7), at(100, 8, 7, 7)], 'down', 90],
    ['desce pelo menos um incremento', [at(10, 7, 7, 7), at(10, 7, 7, 7)], 'down', 7.5],
    ['mantém com séries por fazer', [at(100, 8, 8)], 'hold', 100],
  ])('%s', (_name, history, action, load) => {
    const linear = plan({ progression_strategy: 'linear' })
    expect(suggestNext(history, linear)).toMatchObject({ action, load })
  })
})

describe('top set + back-off', () => {
  const topSet = plan({ progression_strategy: 'top_set', rep_min: 4, rep_max: 6 })
  test.each<Case>([
    ['só conta a mais pesada', [mixed([100, 6], [90, 3], [90, 3])], 'up', 102.5],
    ['mantém dentro da faixa', [mixed([100, 5], [90, 12], [90, 12])], 'hold', 100],
    ['desce abaixo do mínimo', [mixed([100, 3], [90, 8], [90, 8])], 'down', 97.5],
  ])('%s', (_name, history, action, load) => {
    expect(suggestNext(history, topSet)).toMatchObject({ action, load })
  })

  test('cargas das séries seguintes', () => {
    expect(plannedLoads(topSet, 100)).toEqual([100, 90, 90])
    expect(plannedLoads({ ...topSet, progression_params: { backoff_percent: 15 } }, 100)).toEqual([
      100, 85, 85,
    ])
    expect(plannedLoads(plan(), 45)).toEqual([45, 45, 45])
  })
})

describe('estagnação', () => {
  const stalled = (...history: ReturnType<typeof at>[]) => suggestNext(history, plan())?.stalled
  test('reps a descer em 2 sessões seguidas, à mesma carga', () => {
    expect(stalled(at(45, 9, 9, 8), at(45, 10, 9, 8), at(45, 10, 10, 9))).toBe(true)
  })
  test('uma descida só, reps iguais ou outra carga não contam', () => {
    expect(stalled(at(45, 9, 9, 8), at(45, 10, 9, 8))).toBe(false)
    expect(stalled(at(45, 9, 9, 8), at(45, 9, 9, 8), at(45, 10, 10, 9))).toBe(false)
    expect(stalled(at(45, 9, 9, 8), at(45, 10, 9, 8), at(42.5, 12, 12, 12))).toBe(false)
  })
  test('fazer menos séries não é perder força', () => {
    expect(stalled(at(45, 10), at(45, 10, 9), at(45, 10, 9, 9))).toBe(false)
  })
})

test('1RM pela melhor série, sem as de mais de 12 reps', () => {
  expect(oneRepMax(mixed([100, 5], [90, 10]))).toBe(120)
  expect(oneRepMax(at(100, 1))).toBe(100)
  expect(oneRepMax(mixed([60, 12], [60, 20]))).toBe(84)
  expect(oneRepMax(at(60, 13, 15))).toBeNull()
  expect(oneRepMax(at(0, 10))).toBeNull()
})
