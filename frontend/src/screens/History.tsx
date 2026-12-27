import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { HistoryLinks } from '../components/HistoryLinks'
import { WeekBars } from '../components/WeekBars'
import type { Exercise, Program } from '../db/db'
import { type Performance, trainingHistory } from '../db/queries'
import { useApp } from '../lib/context'
import { mondayOf, shortDate } from '../lib/dates'
import { groupHistory } from '../lib/history'
import { MUSCLES } from '../lib/labels'
import { card, page, secondary, title } from '../lib/styles'
import { lastWeeks, plannedByMuscle, setsInWeek } from '../lib/volume'
import { countSets, describeSets } from '../lib/workout'

const PAGE = 20
const row = 'flex min-h-14 flex-col justify-center gap-0.5 py-2'

type Exercises = Map<number, Exercise>
type ListProps = {
  history: Performance[]
  exercises: Exercises
  program?: Program
  /** O primeiro dia desta semana. */
  monday: string
}

export function History() {
  const { db } = useApp()
  const [params] = useSearchParams()
  const view = params.get('ver') ?? 'treinos'
  const muscle = params.get('musculo')
  const [monday] = useState(() => mondayOf(new Date()))
  const data = useLiveQuery(async () => {
    const [history, exercises, program] = await Promise.all([
      trainingHistory(db),
      db.exercises.toArray(),
      db.programs.filter((p) => p.is_active).first(),
    ])
    return { history, program, exercises: new Map(exercises.map((e) => [e.id, e])) }
  }, [db])
  if (!data) return null
  const props = { ...data, monday }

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
        <ByExercise {...props} />
      ) : view === 'musculos' ? (
        muscle ? (
          <OneMuscle key={muscle} muscle={muscle} {...props} />
        ) : (
          <ByMuscle {...props} />
        )
      ) : (
        <Workouts {...props} />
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

function ByMuscle({ history, exercises, program, monday }: ListProps) {
  const groups = groupHistory(history, muscleOf(exercises))
  const planned = plannedByMuscle(program, exercises)
  return (
    <>
      <p className="text-sm text-muted">
        Séries de trabalho desde segunda, {shortDate(monday)}
        {program && `, e as que o programa ${program.name} pede por semana`}. Cada série conta só
        para o músculo principal.
      </p>
      <ul aria-label="Músculos" className="divide-y divide-line">
        {Object.entries(MUSCLES).map(([muscle, name]) => {
          const days = groups.get(muscle) ?? []
          const target = planned.get(muscle) ?? 0
          if (!days.length && !target) return null
          const done = setsInWeek(days, monday)
          return (
            <li key={muscle}>
              <Link to={`/historico?ver=musculos&musculo=${muscle}`} className={row}>
                <span className="flex items-baseline justify-between gap-3">
                  <span>{name}</span>
                  <span className="num shrink-0 text-xl font-semibold">
                    {done}
                    {target > 0 && <span className="text-base text-muted"> / {target}</span>}
                  </span>
                </span>
                {target > 0 && (
                  <span aria-hidden="true" className="my-1 h-1.5 rounded-full bg-line">
                    <span
                      className="block h-full rounded-full bg-target"
                      style={{ width: `${Math.min(1, done / target) * 100}%` }}
                    />
                  </span>
                )}
                <span className="text-sm text-muted">
                  {days.length
                    ? `Último: ${shortDate(days[0].session.date)} · ${countSets(days[0].sets.length)}`
                    : 'Ainda não treinado'}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function OneMuscle({ muscle, history, exercises, program, monday }: ListProps & { muscle: string }) {
  const days = groupHistory(history, muscleOf(exercises)).get(muscle) ?? []
  const { visible, more } = usePages(days)
  const done = setsInWeek(days, monday)
  const target = plannedByMuscle(program, exercises).get(muscle)
  return (
    <>
      <h2 className="num text-2xl font-bold uppercase">{MUSCLES[muscle]}</h2>
      <section aria-label="Volume semanal" className={card}>
        <div>
          <p className="text-sm text-muted">Séries esta semana</p>
          <p className="num text-4xl font-semibold">
            {done} {target && <span className="text-xl text-muted">/ {target}</span>}
          </p>
          {done > 0 && (
            <p className="text-sm text-muted">
              {days
                .filter(({ session }) => session.date >= monday)
                .map(({ session, sets }) => `${session.name}: ${sets.length}`)
                .join(' · ')}
            </p>
          )}
        </div>
        {days.length > 0 && (
          <WeekBars label="Últimas 8 semanas" weeks={lastWeeks(days, monday, 8)} />
        )}
      </section>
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
