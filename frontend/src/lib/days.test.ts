import { expect, test } from 'vitest'

import type { Program, Session } from '../db/db'
import { doneInWeek, nextDay, plateLetters, splitName, titleSize, toneOf } from './days'

const program = {
  days: [
    { id: 1, weekday: 0 },
    { id: 2, weekday: 2 },
    { id: 3, weekday: 4 },
    { id: 4, weekday: null },
  ],
} as Program

test('o nome do dia separa o que vai em grande', () => {
  expect(splitName('Lower Glúteos A (hip thrust)')).toEqual(['Lower Glúteos A', 'hip thrust'])
  expect(splitName('Pernas · posteriores')).toEqual(['Pernas', 'posteriores'])
  expect(splitName('Push')).toEqual(['Push', ''])
  expect(splitName('(só isto)')).toEqual(['(só isto)', ''])
  expect(titleSize('Push')).toBe(104)
  // A palavra mais comprida tem de caber em 342 px.
  expect(titleSize('Quadríceps') * 0.56 * 'Quadríceps'.length).toBeLessThanOrEqual(342)
})

test('letras dos discos: a inicial, ou a última palavra se fossem todas iguais', () => {
  expect(plateLetters(['Upper', 'Lower A', 'Push'])).toEqual(['U', 'L', 'P'])
  expect(plateLetters(['Full Body A', 'Full Body B', 'Full Body C (leve)'])).toEqual(['A', 'B', 'C'])
  expect(plateLetters(['Único'])).toEqual(['Ú'])
})

test('a barra só conta treinos terminados desta semana, uma vez por dia', () => {
  const session = (training_day: number, date: string, ended_at: string | null = 'x') =>
    ({ training_day, date, ended_at }) as Session
  const done = doneInWeek(
    program,
    [
      session(1, '2026-12-28'),
      session(1, '2026-12-29'),
      session(2, '2026-12-27'),
      session(3, '2027-01-04'),
      session(3, '2026-12-30', null),
      session(99, '2026-12-30'),
    ],
    '2026-12-28',
  )
  expect([...done]).toEqual([1])
})

test('o próximo dia dá a volta à semana, e o que não tem dia marcado fica para o fim', () => {
  expect(nextDay(program, new Set([1]), 0)?.id).toBe(2)
  expect(nextDay(program, new Set([3]), 5)?.id).toBe(1)
  expect(nextDay(program, new Set([1, 2, 3]), 5)?.id).toBe(4)
  expect(nextDay(program, new Set([1, 2, 3, 4]), 5)).toBeUndefined()
})

test('a cor é a posição no programa, mesmo num que já não está ativo', () => {
  const other = { days: [{ id: 8 }, { id: 9 }] } as Program
  expect(toneOf([program, other], 3)).toBe(2)
  expect(toneOf([program, other], 9)).toBe(1)
  expect(toneOf([program], 9)).toBeUndefined()
  expect(toneOf([{ days: Array.from({ length: 9 }, (_, id) => ({ id })) } as Program], 8)).toBe(1)
})
