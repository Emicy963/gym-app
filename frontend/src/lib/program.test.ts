import { expect, test } from 'vitest'

import type { Program } from '../db/db'
import { ApiError, errorMessage } from './api'
import { type Draft, fromDraft, move, newDay, newExercise, toDraft } from './program'

const PROGRAM: Program = {
  id: 1,
  name: 'Plano',
  description: '',
  is_active: true,
  days: [
    {
      id: 7,
      name: 'Pull',
      weekday: 3,
      exercises: [
        {
          exercise: 12,
          sets: 4,
          rep_min: 8,
          rep_max: 12,
          target_rir: 2,
          target_rir_last: 0,
          rest_seconds: 150,
          load_increment: '2.50',
          progression_strategy: 'top_set',
          progression_params: { backoff_percent: 12 },
          notes: 'Pés à frente da barra',
        },
      ],
    },
  ],
}

const draftWith = (changes: Partial<ReturnType<typeof newExercise>>): Draft => ({
  name: 'Plano',
  description: '',
  days: [{ ...newDay(), name: 'A', exercises: [{ ...newExercise(1), key: 'x', ...changes }] }],
})

test('abrir e guardar sem mexer devolve o mesmo programa, com os ids dos dias', () => {
  const { program, errors } = fromDraft(toDraft(PROGRAM))
  expect(errors).toEqual({})
  expect(program).toEqual({ name: 'Plano', description: '', days: PROGRAM.days })
})

test('um dia novo não leva id', () => {
  const { program } = fromDraft(draftWith({}))
  expect(program.days[0]).not.toHaveProperty('id')
})

test('RIR da última série vazio é null, e 0 é 0', () => {
  const last = (target_rir_last: string) =>
    fromDraft(draftWith({ target_rir_last })).program.days[0].exercises[0].target_rir_last
  expect(last(' ')).toBeNull()
  expect(last('0')).toBe(0)
})

test.each([
  ['sets', '0'],
  ['sets', '21'],
  ['sets', ''],
  ['rep_min', '0'],
  ['rep_max', '7'],
  ['target_rir', '11'],
  ['target_rir_last', 'x'],
  ['rest_seconds', '901'],
  ['load_increment', '0'],
  ['load_increment', '100'],
] as const)('recusa %s = %j', (field, value) => {
  expect(Object.keys(fromDraft(draftWith({ [field]: value })).errors)).toEqual([`x.${field}`])
})

test('a descida do back-off só conta no top set', () => {
  const bad = { backoff_percent: '16' }
  expect(fromDraft(draftWith(bad)).program.days[0].exercises[0].progression_params).toEqual({})
  const { errors } = fromDraft(draftWith({ ...bad, progression_strategy: 'top_set' }))
  expect(Object.keys(errors)).toEqual(['x.backoff_percent'])
})

test('programa e dias precisam de nome', () => {
  const day = newDay()
  const { errors } = fromDraft({ name: ' ', description: '', days: [day] })
  expect(Object.keys(errors)).toEqual(['name', `${day.key}.name`])
})

test('move troca com o vizinho e ignora os extremos', () => {
  expect(move(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c'])
  expect(move(['a', 'b'], 1, 1)).toEqual(['a', 'b'])
  expect(move(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
})

test('mensagens de erro legíveis, mesmo com erros aninhados', () => {
  const nested = { days: [{}, { exercises: [{ sets: ['Mínimo 1.'] }] }] }
  expect(errorMessage(new ApiError(400, nested))).toBe('Mínimo 1.')
  expect(errorMessage(new ApiError(401, { detail: 'x' }))).toMatch('sessão expirou')
  expect(errorMessage(new ApiError(502, null))).toMatch('Sem ligação')
  expect(errorMessage(new TypeError('Failed to fetch'))).toMatch('Sem ligação')
  expect(errorMessage(new ApiError(400, null))).toMatch('Algo correu mal')
})
