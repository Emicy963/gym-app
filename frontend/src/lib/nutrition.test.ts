import { expect, test } from 'vitest'

import type { NutritionTarget, Phase, PhaseKind } from '../db/db'
import { addDays } from './dates'
import {
  ageOn,
  bmi,
  missingFields,
  nextReview,
  paceOn,
  planPhase,
  restingKcal,
  review,
  weighingsFor,
} from './nutrition'

const ATHLETE = {
  sex: 'male',
  birth_date: '2001-06-01',
  height_cm: 180,
  activity_level: 'moderate',
}
const TODAY = '2026-12-27'
const plan = (kind: PhaseKind, maintenance?: number) =>
  planPhase(kind, ATHLETE, 84, TODAY, maintenance)
const phase = (kind: PhaseKind) => ({ ...plan(kind), kind, start_date: '2026-12-01' }) as unknown as Phase

test('idade e gasto em repouso', () => {
  expect(ageOn('2001-12-28', TODAY)).toBe(24)
  expect(ageOn('2001-12-27', TODAY)).toBe(25)
  expect(restingKcal('male', 84, 180, 25)).toBe(1845)
  expect(restingKcal('female', 60, 165, 30)).toBe(1320)
  expect(bmi(81, 180)).toBeCloseTo(25)
})

test('as metas de partida seguem a fase', () => {
  expect(plan('bulk')).toEqual({
    kcal: 3150,
    protein_g: 150,
    fat_g: 90,
    carbs_g: 435,
    rate_min: 0.3,
    rate_max: 0.48,
    resting_kcal: 1845,
  })
  expect(plan('cut')).toMatchObject({ kcal: 2300, protein_g: 185, rate_min: -1, rate_max: -0.5 })
  expect(plan('maintenance').kcal).toBe(2850)
  // Quem já sabe quanto come para manter o peso não precisa da fórmula.
  expect(plan('bulk', 3000).kcal).toBe(3300)
})

test('as metas de partida nunca ficam abaixo do repouso', () => {
  expect(plan('cut', 2000).kcal).toBe(1850)
})

test('diz o que falta no perfil', () => {
  const empty = { sex: '', birth_date: null, height_cm: null, activity_level: '' }
  expect(missingFields(empty)).toHaveLength(4)
  expect(missingFields({ ...ATHLETE, activity_level: '' })).toEqual(['nível de atividade'])
  expect(missingFields({ ...ATHLETE, activity_level: '' }, 2800)).toEqual([])
})

test.each<[PhaseKind, number, string, number]>([
  ['bulk', 0.3, 'on_pace', 0],
  ['bulk', 0.1, 'below', 150],
  ['bulk', 0.6, 'above', -150],
  ['cut', -0.6, 'on_pace', 0],
  ['cut', -0.1, 'above', -150],
  ['cut', -1.2, 'below', 150],
  ['maintenance', 0.1, 'on_pace', 0],
  ['maintenance', 0.4, 'above', -150],
  ['maintenance', -0.4, 'below', 150],
])('revisão em %s com %s kg por semana: %s', (kind, change, reason, step) => {
  const current = plan(kind)
  const next = review(phase(kind), current, { weight: 84, change })
  expect(next.reason).toBe(reason)
  expect(next.kcal - current.kcal).toBe(step)
  // Só mudam os hidratos, e as contas continuam a bater certo.
  expect([next.protein_g, next.fat_g]).toEqual([current.protein_g, current.fat_g])
  expect(Math.abs(4 * next.protein_g + 9 * next.fat_g + 4 * next.carbs_g - next.kcal)).toBeLessThan(15)
})

test('não propõe descer abaixo do gasto em repouso', () => {
  const current = { ...plan('cut'), kcal: 1950 }
  const next = review(phase('cut'), current, { weight: 84, change: 0 })
  expect(next).toMatchObject({ kcal: 1950, reason: 'floor' })
})

test('a primeira revisão é às 3 semanas e as outras 2 semanas depois da última decisão', () => {
  const on = (date: string) => nextReview(phase('bulk'), { date } as NutritionTarget)
  expect(on('2026-12-01')).toBe('2026-12-22')
  expect(on('2026-12-05')).toBe('2026-12-22')
  expect(on('2026-12-22')).toBe('2027-01-05')
})

test('o ritmo compara duas médias de 7 dias e exige 3 pesagens em cada', () => {
  const week = (end: string, value: number, days = 3) =>
    Array.from({ length: days }, (_, i) => ({ date: addDays(end, -i), value }))
  const before = addDays(TODAY, -14)
  expect(paceOn([...week(TODAY, 84.6), ...week(before, 84)], TODAY)?.change).toBeCloseTo(0.3)
  const few = [...week(TODAY, 84.6), ...week(before, 84, 2)]
  expect(paceOn(few, TODAY)).toBeNull()
  expect(weighingsFor(few, TODAY)).toEqual({ now: 3, before: 2, needed: 3 })
})
