import { expect, test } from 'vitest'

import type { Session, SetLog } from '../db/db'
import { groupHistory } from './history'

const session = (id: string) => ({ id }) as Session
const set = (id: string, exercise: number) => ({ id, exercise }) as SetLog

test('separa as séries por grupo, com as sessões pela mesma ordem', () => {
  const muscles = new Map([
    [1, 'chest'],
    [2, 'back'],
    [3, 'chest'],
  ])
  const history = [
    { session: session('nova'), sets: [set('a', 1), set('b', 2), set('c', 3)] },
    { session: session('vazia'), sets: [] },
    // O exercício 9 já não existe neste aparelho.
    { session: session('antiga'), sets: [set('d', 1), set('e', 9)] },
  ]
  const groups = [...groupHistory(history, (s) => muscles.get(s.exercise))].map(
    ([muscle, days]) => [muscle, days.map((d) => [d.session.id, d.sets.map((s) => s.id)])],
  )
  expect(groups).toEqual([
    ['chest', [['nova', ['a', 'c']], ['antiga', ['d']]]],
    ['back', [['nova', ['b']]]],
  ])
})
