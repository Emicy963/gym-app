import { expect, test } from 'vitest'

import type { PlannedExercise, SetLog } from '../db/db'
import { clock, localDate, mondayOf, weekday } from './dates'
import { defaultLoad, defaultReps, describeSets, endTime, PARSERS, toRows, workoutItems } from './workout'

const log = (set_number: number, load_kg = 50, reps = 10, more: Partial<SetLog> = {}) =>
  ({ id: `${set_number}`, exercise: 1, performed_at: '', set_number, load_kg, reps, ...more }) as SetLog
const plan = (exercise: number, sets = 3) => ({ exercise, sets }) as PlannedExercise

test('plano com troca, seguido do que foi feito fora dele', () => {
  const items = workoutItems([plan(1), plan(2)], { 1: 9 }, [log(1), log(1, 50, 10, { exercise: 2 })])
  expect(items.map((i) => [i.exercise, i.slot])).toEqual([
    [1, 0],
    [9, 1],
    [2, null],
  ])
})

test('exercício repetido no dia junta as séries', () => {
  const items = workoutItems([plan(1, 3), plan(2), plan(1, 2)], {}, [])
  expect(items.map((i) => i.plan?.sets)).toEqual([5, 3])
})

test('séries com o mesmo número aparecem todas', () => {
  const a = log(2, 50, 10, { id: 'a', performed_at: '1' })
  const b = log(2, 50, 9, { id: 'b', performed_at: '2' })
  expect(toRows([b, a], 3).map((r) => r?.id)).toEqual([undefined, 'a', 'b'])
  expect(toRows([log(5)], 3)).toHaveLength(5)
})

test('carga sugerida segue a proposta, incluindo back-off', () => {
  const last = [100, 85, 85]
  expect(defaultLoad(0, toRows([], 3), last)).toBe(100)
  expect(defaultLoad(1, toRows([log(1, 100)], 3), last)).toBe(85)
})

test('carga sugerida segue a de hoje quando mudou', () => {
  const last = [45, 45]
  expect(defaultLoad(1, toRows([log(1, 47.5)], 3), last)).toBe(47.5)
  expect(defaultLoad(2, toRows([log(1, 45), log(2, 45)], 3), last)).toBe(45)
  expect(defaultLoad(0, toRows([], 3), [])).toBeUndefined()
})

test('um treino esquecido aberto não dura até ao dia seguinte', () => {
  const at = (time: string) => log(1, 50, 10, { performed_at: `2026-12-01T${time}Z` })
  const logs = [at('18:30:00.000'), at('18:00:00.000')]
  expect(endTime(logs, Date.parse('2026-12-01T18:40:00Z'))).toBe('2026-12-01T18:40:00.000Z')
  expect(endTime(logs, Date.parse('2026-12-02T09:00:00Z'))).toBe('2026-12-01T19:30:00.000Z')
})

test('resumo da última sessão', () => {
  expect(describeSets([log(1, 47.5, 12), log(2, 47.5, 11)])).toBe('47,5 kg × 12, 11')
  expect(describeSets([log(1, 100, 6), log(2, 85, 10)])).toBe('100 × 6 · 85 × 10')
})

test.each([
  ['load_kg', '47,5', 47.5],
  ['load_kg', '0', 0],
  ['load_kg', '10000', null],
  ['load_kg', '47,555', 47.56],
  ['reps', '10', 10],
  ['reps', '10,5', null],
  ['reps', '', null],
  ['rir', '11', null],
] as const)('PARSERS.%s(%j) = %j', (field, text, expected) => {
  expect(PARSERS[field](text)).toBe(expected)
})

test('datas usam o fuso local e semana a começar à segunda', () => {
  const sunday = new Date(2026, 11, 27, 0, 30)
  expect(weekday(sunday)).toBe(6)
  expect(localDate(sunday)).toBe('2026-12-27')
  expect(mondayOf(sunday)).toBe('2026-12-21')
  expect(mondayOf(new Date(2027, 0, 1))).toBe('2026-12-28')
  expect(clock(102)).toBe('1:42')
})

test('as reps que vêm preenchidas seguem a carga', () => {
  const last = [log(1, 80, 10), log(2, 80, 9)]
  const planned = { ...plan(1), rep_min: 6 }
  expect(defaultReps(1, 80, [], last, planned)).toBe(9)
  // Com mais carga, conta-se com o mínimo da faixa, até se ver o que saiu na série anterior.
  expect(defaultReps(0, 82.5, [], last, planned)).toBe(6)
  expect(defaultReps(1, 82.5, [log(1, 82.5, 7)], last, planned)).toBe(7)
  expect(defaultReps(0, undefined, [], [], null)).toBeUndefined()
})
