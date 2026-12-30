import { expect, test } from 'vitest'

import type { Session, SetLog } from '../db/db'
import type { Performance } from '../db/queries'
import { loadProgress, records, summarize, totals } from './progress'

const day = (id: string, date: string, ...sets: [load: number, reps: number][]): Performance => ({
  session: {
    id,
    date,
    started_at: `${date}T10:00:00Z`,
    ended_at: `${date}T10:52:00Z`,
  } as Session,
  sets: sets.map(([load_kg, reps]) => ({ load_kg, reps }) as SetLog),
})

// Do mais recente para o mais antigo, como vem da base de dados.
const bench = [
  day('c', '2026-12-20', [82.5, 9], [80, 9]),
  day('b', '2026-12-13', [80, 10]),
  day('a', '2026-09-01', [60, 10]),
]
const curl = [day('c', '2026-12-20', [20, 10]), day('b', '2026-12-13', [20, 10])]
const pullUp = [day('c', '2026-12-20', [0, 8]), day('b', '2026-12-13', [0, 7])]
const groups = new Map([[1, curl], [2, bench], [3, pullUp], [4, [day('c', '2026-12-20', [90, 5])]]])

test('a carga que mais subiu vem primeiro, só dentro do período', () => {
  const [first, second, ...rest] = loadProgress(groups, '2026-10-01')
  expect([first.exercise, first.gain]).toEqual([2, 2.5])
  expect(first.points.map((point) => point.value)).toEqual([80, 82.5])
  expect([second.exercise, second.gain]).toEqual([1, 0])
  // Sem carga, ou com um só treino, não há linha para mostrar.
  expect(rest).toEqual([])
})

test('recordes dos exercícios mais treinados, sem os que não têm carga', () => {
  expect(records(groups, 2)).toEqual([
    { exercise: 2, load: 82.5 },
    { exercise: 1, load: 20 },
  ])
})

test('o resumo conta as cargas que subiram e só celebra o que bateu o passado', () => {
  const summary = summarize(bench[0].session, groups)
  expect(summary).toMatchObject({ minutes: 52, raised: 1, best: { load_kg: 82.5, reps: 9 } })
  // Repetir o mesmo não é um recorde, e a primeira vez também não.
  expect(summarize(curl[0].session, new Map([[1, curl], [4, groups.get(4)!]])).best).toBeUndefined()
})

test('totais de tudo o que já se treinou', () => {
  // 21 e 27 de dezembro são segunda e domingo da mesma semana.
  const history = [
    day('c', '2026-12-27', [80, 10], [0, 12]),
    day('b', '2026-12-21', [100, 5]),
    day('a', '2026-12-20'),
  ]
  expect(totals(history)).toEqual({ workouts: 3, sets: 3, tonnes: 1.3, weeks: 2 })
  expect(totals([])).toEqual({ workouts: 0, sets: 0, tonnes: 0, weeks: 0 })
})
