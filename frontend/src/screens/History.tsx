import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { HistoryLinks } from '../components/HistoryLinks'
import type { Exercise } from '../db/db'
import { type Performance, trainingHistory } from '../db/queries'
import { useApp } from '../lib/context'
import { shortDate } from '../lib/dates'
import { groupHistory } from '../lib/history'
import { MUSCLES } from '../lib/labels'
import { page, secondary, title } from '../lib/styles'
import { countSets, describeSets } from '../lib/workout'

const PAGE = 20
const row = 'flex min-h-14 flex-col justify-center gap-0.5 py-2'

type Exercises = Map<number, Exercise>
type ListProps = { history: Performance[]; exercises: Exercises }

export function History() {
  const { db } = useApp()
  const [params] = useSearchParams()
  const view = params.get('ver') ?? 'treinos'
  const muscle = params.get('musculo')
  const data = useLiveQuery(async () => {
    const [history, exercises] = await Promise.all([trainingHistory(db), db.exercises.toArray()])
    return { history, exercises: new Map(exercises.map((e) => [e.id, e])) }
  }, [db])
  if (!data) return null

  return (
    <main className={page}>
      <header className="flex flex-col">
        <Link to="/" className="flex min-h-11 items-center self-start text-sm text-soft">
          ‹ Hoje
        </Link>
        <h1 className={title}>Histórico</h1>
      </header>
      <HistoryLinks current={view} />
      {!data.history.length ? (
        <p className="text-muted">Ainda não terminaste nenhum treino.</p>
      ) : view === 'exercicios' ? (
        <ByExercise {...data} />
      ) : view === 'musculos' ? (
        muscle ? (
          <OneMuscle key={muscle} muscle={muscle} {...data} />
        ) : (
          <ByMuscle {...data} />
        )
      ) : (
        <Workouts {...data} />
      )}
    </main>
  )
}

const muscleOf = (exercises: Exercises) => (set: { exercise: number }) =>
  exercises.get(set.exercise)?.primary_muscle

function Workouts({ history, exercises }: ListProps) {
  const { visible, more } = usePages(history)
  return (
    <>
      <ul aria-label="Treinos" className="divide-y divide-line">
        {visible.map(({ session, sets }) => (
          <li key={session.id}>
            <Link to={`/treino/${session.id}`} className={row}>
              <span className="flex justify-between gap-3">
                <span>{session.name}</span>
                <span className="shrink-0 text-sm text-muted">{shortDate(session.date)}</span>
              </span>
              <span className="text-sm text-muted">
                {[
                  countSets(sets.length),
                  ...groupHistory([{ session, sets }], muscleOf(exercises)).keys(),
                ]
                  .map((each) => MUSCLES[each] ?? each)
                  .join(' · ')}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {more}
    </>
  )
}

function ByMuscle({ history, exercises }: ListProps) {
  const groups = groupHistory(history, muscleOf(exercises))
  return (
    <ul aria-label="Músculos" className="divide-y divide-line">
      {Object.entries(MUSCLES).map(([muscle, name]) => {
        const days = groups.get(muscle)
        return (
          days && (
            <li key={muscle}>
              <Link to={`/historico?ver=musculos&musculo=${muscle}`} className={row}>
                <span>{name}</span>
                <span className="text-sm text-muted">
                  Último: {shortDate(days[0].session.date)} · {countSets(days[0].sets.length)}
                </span>
              </Link>
            </li>
          )
        )
      })}
    </ul>
  )
}

function OneMuscle({ muscle, history, exercises }: ListProps & { muscle: string }) {
  const days = groupHistory(history, muscleOf(exercises)).get(muscle) ?? []
  const { visible, more } = usePages(days)
  return (
    <>
      <h2 className="num text-2xl font-bold uppercase">{MUSCLES[muscle]}</h2>
      {!days.length && <p className="text-muted">Ainda não há séries de trabalho deste músculo.</p>}
      <ul aria-label="Sessões" className="flex flex-col gap-4">
        {visible.map((day) => (
          <li key={day.session.id} className="flex flex-col">
            <p className="flex justify-between gap-3 border-b border-line pb-1 text-sm text-muted">
              <span>
                {shortDate(day.session.date)} · {day.session.name}
              </span>
              <span className="shrink-0">{countSets(day.sets.length)}</span>
            </p>
            {[...groupHistory([day], (set) => set.exercise)].map(([exercise, [{ sets }]]) => (
              <Link key={exercise} to={`/exercicios/${exercise}/historico`} className={row}>
                <span>{exercises.get(exercise)?.name}</span>
                <span className="num text-lg font-semibold">{describeSets(sets)}</span>
              </Link>
            ))}
          </li>
        ))}
      </ul>
      {more}
    </>
  )
}

function ByExercise({ history, exercises }: ListProps) {
  const groups = [...groupHistory(history, (set) => exercises.get(set.exercise)?.id)]
  return (
    <ul aria-label="Exercícios" className="divide-y divide-line">
      {groups.map(([id, [last]]) => (
        <li key={id}>
          <Link to={`/exercicios/${id}/historico`} className={row}>
            <span className="flex justify-between gap-3">
              <span>{exercises.get(id)?.name}</span>
              <span className="shrink-0 text-sm text-muted">{shortDate(last.session.date)}</span>
            </span>
            <span className="num text-lg font-semibold">{describeSets(last.sets)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function usePages<T>(items: T[]) {
  const [shown, setShown] = useState(PAGE)
  return {
    visible: items.slice(0, shown),
    more: items.length > shown && (
      <button type="button" onClick={() => setShown(shown + PAGE)} className={secondary}>
        Mostrar mais
      </button>
    ),
  }
}
