import { expect, test } from 'vitest'

import type { Exercise, Program, SetLog } from '../db/db'
import type { Performance } from '../db/queries'
import { lastWeeks, plannedByMuscle, setsInWeek } from './volume'

const day = (date: string, sets: number) =>
  ({ session: { date }, sets: Array<SetLog>(sets).fill({} as SetLog) }) as Performance

test('a semana vai de segunda a domingo, mesmo na passagem do ano', () => {
  const history = [day('2027-01-04', 5), day('2027-01-03', 4), day('2026-12-28', 3), day('2026-12-27', 2)]
  expect(setsInWeek(history, '2026-12-28')).toBe(7)
  expect(lastWeeks(history, '2027-01-04', 4)).toEqual([
    { monday: '2026-12-14', sets: 0 },
    { monday: '2026-12-21', sets: 2 },
    { monday: '2026-12-28', sets: 7 },
    { monday: '2027-01-04', sets: 5 },
  ])
})

test('o plano soma as séries de todos os dias, só para o músculo primário', () => {
  const exercise = (id: number, primary_muscle: string): [number, Exercise] => [
    id,
    { id, primary_muscle, secondary_muscles: ['triceps'] } as Exercise,
  ]
  const program = {
    days: [
      { exercises: [{ exercise: 1, sets: 4 }, { exercise: 2, sets: 3 }] },
      { exercises: [{ exercise: 1, sets: 2 }, { exercise: 99, sets: 5 }] },
    ],
  } as Program
  const planned = plannedByMuscle(program, new Map([exercise(1, 'chest'), exercise(2, 'back')]))
  expect([...planned]).toEqual([['chest', 6], ['back', 3]])
  expect(plannedByMuscle(undefined, new Map()).size).toBe(0)
})
