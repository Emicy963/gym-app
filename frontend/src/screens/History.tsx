import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { HistoryLinks } from '../components/HistoryLinks'
import { LineChart } from '../components/LineChart'
import { SelectField } from '../components/SelectField'
import { WeekBars } from '../components/WeekBars'
import type { Exercise, Program, Session } from '../db/db'
import { type Performance, trainingHistory } from '../db/queries'
import { useApp } from '../lib/context'
import { addDays, mondayOf, shortDate } from '../lib/dates'
import { toneOf } from '../lib/days'
import { formatDecimal } from '../lib/decimal'
import { groupHistory } from '../lib/history'
import { MUSCLES } from '../lib/labels'
import { loadProgress, records } from '../lib/progress'
import { back, card, heading, page, secondary, title } from '../lib/styles'
import { TONES } from '../lib/tones'
import { lastWeeks, plannedByMuscle, setsInWeek } from '../lib/volume'
import { countSets, describeSets } from '../lib/workout'

const PAGE = 20
/** Quantas semanas entram no gráfico e nas barras. */
const WEEKS = 12
const BARS = 6
const row = 'flex min-h-14 flex-col justify-center gap-0.5 py-2'

type Exercises = Map<number, Exercise>
type ListProps = {
  history: Performance[]
  exercises: Exercises
  program?: Program
  programs: Program[]
  /** O primeiro dia desta semana. */
  monday: string
}

export function History() {
  const { db } = useApp()
  const [params] = useSearchParams()
  const view = params.get('ver')
  const muscle = params.get('musculo')
  const [monday] = useState(() => mondayOf(new Date()))
  const data = useLiveQuery(async () => {
    const [history, exercises, programs] = await Promise.all([
      trainingHistory(db),
      db.exercises.toArray(),
      db.programs.toArray(),
    ])
    return {
      history,
      programs,
      program: programs.find((p) => p.is_active),
      exercises: new Map(exercises.map((e) => [e.id, e])),
    }
  }, [db])
  if (!data) return null
  const props = { ...data, monday }

  if (!view) return <Overview {...props} />
  return (
    <main className={page}>
      <header className="flex flex-col">
        <Link to="/historico" className={back}>
          ‹ Progresso
        </Link>
        <h1 className={title}>Histórico</h1>
      </header>
      <HistoryLinks current={view} />
      {!data.history.length ? (
        <p className="text-soft">Ainda não terminaste nenhum treino.</p>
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
                <span className="shrink-0 text-[15px] text-soft">{shortDate(session.date)}</span>
              </span>
              <span className="text-[15px] text-soft">
                {[
                  countSets(sets.length),
                  ...groupHistory([{ session, sets }], muscleOf(exercises)).keys(),
                ]
                  .map((each) => MUSCLES[each] ?? each)
                  .join(', ')}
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
  return (
    <>
      <p className="text-[15px] text-soft">
        Séries de trabalho desde segunda, {shortDate(monday)}
        {program && `, e as que o programa ${program.name} pede por semana`}. Cada série conta só
        para o músculo principal.
      </p>
      <Muscles {...{ history, exercises, program, monday }} />
    </>
  )
}

type MusclesProps = Omit<ListProps, 'programs'> & { limit?: number }

/** As séries desta semana por músculo, ao lado das que o plano pede. */
function Muscles({ history, exercises, program, monday, limit }: MusclesProps) {
  const groups = groupHistory(history, muscleOf(exercises))
  const planned = plannedByMuscle(program, exercises)
  const rows = Object.entries(MUSCLES)
    .map(([muscle, name]) => {
      const days = groups.get(muscle) ?? []
      return { muscle, name, days, target: planned.get(muscle) ?? 0, done: setsInWeek(days, monday) }
    })
    .filter(({ days, target }) => days.length || target)
  // No resumo, os que o plano mais trabalha.
  const visible = limit ? rows.toSorted((a, b) => b.target - a.target).slice(0, limit) : rows
  return (
    <ul aria-label="Músculos" className="flex flex-col gap-1">
      {visible.map(({ muscle, name, days, target, done }) => (
        <li key={muscle}>
          <Link to={`/historico?ver=musculos&musculo=${muscle}`} className={row}>
            <span className="flex items-baseline justify-between gap-3 text-[17px]">
              <span>{name}</span>
              <span className="num shrink-0">
                <strong>{done}</strong>
                {target > 0 && ` de ${target}`} {done === 1 && !target ? 'série' : 'séries'}
              </span>
            </span>
            {target > 0 && (
              <span aria-hidden="true" className="my-1 h-2.5 overflow-hidden rounded-[5px] bg-line">
                <span
                  className="block h-full origin-left animate-grow rounded-[5px] bg-mark"
                  style={{ width: `${Math.min(1, done / target) * 100}%` }}
                />
              </span>
            )}
            {!limit && (
              <span className="text-[15px] text-soft">
                {days.length
                  ? `Último: ${shortDate(days[0].session.date)}, ${countSets(days[0].sets.length)}`
                  : 'Ainda não treinado'}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** O resumo: a carga que mais subiu, os recordes, as barras de cada semana e os músculos. */
function Overview(props: ListProps) {
  const { history, exercises, program, programs, monday } = props
  const [picked, setPicked] = useState<number>()
  const groups = groupHistory(history, (set) => exercises.get(set.exercise)?.id)
  const loads = loadProgress(groups, addDays(monday, -7 * (WEEKS - 1)))
  const shown = loads.find((each) => each.exercise === picked) ?? loads.at(0)
  const nameOf = (id: number) => exercises.get(id)?.name ?? ''
  const best = records(groups, 3)

  return (
    <main className={page}>
      <header>
        <h1 className={title}>
          {shown && shown.gain > 0 ? `Mais ${formatDecimal(shown.gain)} kg` : 'Progresso'}
        </h1>
        <p className="mt-2 text-lg leading-snug text-soft">
          {!history.length
            ? 'Termina o primeiro treino e ele aparece aqui.'
            : !shown
              ? 'Repete um exercício e vês aqui a carga a subir.'
              : `${nameOf(shown.exercise)}, desde ${shortDate(shown.points[0].date)}.`}
        </p>
      </header>

      {shown && (
        <section aria-label="Carga" className="flex flex-col gap-4">
          <LineChart key={shown.exercise} points={shown.points} label="Carga mais alta" unit="kg" />
          {loads.length > 1 && (
            <SelectField
              label="Exercício"
              value={shown.exercise}
              onChange={(event) => setPicked(Number(event.target.value))}
              options={loads.map(({ exercise }): [string, string] => [String(exercise), nameOf(exercise)])}
            />
          )}
          {shown.gain > 0 && (
            <Link
              to={`/treino/${history[0].session.id}/partilhar?forma=evolucao&exercicio=${shown.exercise}`}
              className={secondary}
            >
              Partilhar a evolução
            </Link>
          )}
        </section>
      )}

      {best.length > 0 && (
        <section aria-labelledby="records" className={card}>
          <h2 id="records" className={heading}>
            Recordes
          </h2>
          <ul className="divide-y divide-line">
            {best.map(({ exercise, load }) => (
              <li key={exercise}>
                <Link
                  to={`/exercicios/${exercise}/historico`}
                  className="flex min-h-12 items-center justify-between gap-3 py-2"
                >
                  <span className="leading-snug">{nameOf(exercise)}</span>
                  <span className="num shrink-0 text-[22px] font-bold">{formatDecimal(load)} kg</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {history.length > 0 && (
        <section aria-labelledby="bars" className="flex flex-col gap-2">
          <h2 id="bars" className={heading}>
            As tuas barras
          </h2>
          <Bars sessions={history.map(({ session }) => session)} {...{ program, programs, monday }} />
        </section>
      )}

      {(history.length > 0 || program) && (
        <section aria-labelledby="muscles" className="flex flex-col gap-1">
          <h2 id="muscles" className={heading}>
            Músculos, esta semana
          </h2>
          <Muscles {...{ history, exercises, program, monday }} limit={5} />
        </section>
      )}

      {history.length > 0 && (
        <section aria-labelledby="all" className="flex flex-col gap-3">
          <h2 id="all" className={heading}>
            Todo o histórico
          </h2>
          <HistoryLinks />
        </section>
      )}
    </main>
  )
}

type BarsProps = { sessions: Session[]; program?: Program; programs: Program[]; monday: string }

/** Uma barra por semana: vê-se de relance quais ficaram cheias. */
function Bars({ sessions, program, programs, monday }: BarsProps) {
  const weeks = Array.from({ length: BARS }, (_, i) => addDays(monday, -7 * i))
  const first = sessions.at(-1)!.date
  return (
    <ul className="flex flex-col">
      {weeks
        .filter((start) => addDays(start, 7) > first)
        .map((start, i) => {
          const until = addDays(start, 7)
          const own = sessions.filter(({ date }) => date >= start && date < until).toReversed()
          // Só se sabe quantos eram para fazer se a semana foi toda deste programa.
          const whole =
            program && own.every((s) => program.days.some((day) => day.id === s.training_day))
          return (
            <li key={start} className="flex h-12 items-center gap-3.5">
              <span className="w-14 shrink-0 text-[15px] text-soft">
                {i ? shortDate(start) : 'Esta'}
              </span>
              <span aria-hidden="true" className="relative flex h-9 min-w-0 flex-1 items-center gap-1">
                <span className="absolute inset-x-0 h-1 bg-line" />
                <span className="relative h-4 w-1.5 shrink-0 rounded-xs bg-soft" />
                {own.map((session, n) => {
                  const tone = toneOf(programs, session.training_day)
                  return (
                    <span
                      key={session.id}
                      data-plate={tone === undefined ? undefined : tone % TONES}
                      className={`relative h-full max-w-5 min-w-1 flex-1 animate-plate rounded-[5px] border-2 border-rim ${tone === undefined ? 'bg-soft' : 'bg-hue'}`}
                      style={{ animationDelay: `${(i + n) * 40}ms` }}
                    />
                  )
                })}
              </span>
              <span className="num shrink-0 text-[17px] font-bold">
                {whole ? `${own.length} de ${program.days.length}` : own.length}
              </span>
            </li>
          )
        })}
    </ul>
  )
}

function OneMuscle({ muscle, history, exercises, program, monday }: ListProps & { muscle: string }) {
  const days = groupHistory(history, muscleOf(exercises)).get(muscle) ?? []
  const { visible, more } = usePages(days)
  const done = setsInWeek(days, monday)
  const target = plannedByMuscle(program, exercises).get(muscle)
  return (
    <>
      <h2 className="text-[32px] leading-none font-bold tracking-tight">{MUSCLES[muscle]}</h2>
      <section aria-label="Volume semanal" className={card}>
        <div>
          <p className="text-[15px] text-soft">Séries esta semana</p>
          <p className="num text-[44px] leading-none font-bold tracking-tight">
            {done} {target && <span className="text-xl text-soft">de {target}</span>}
          </p>
          {done > 0 && (
            <p className="text-[15px] text-soft">
              {days
                .filter(({ session }) => session.date >= monday)
                .map(({ session, sets }) => `${session.name}: ${sets.length}`)
                .join(', ')}
            </p>
          )}
        </div>
        {days.length > 0 && (
          <WeekBars label="Últimas 8 semanas" weeks={lastWeeks(days, monday, 8)} />
        )}
      </section>
      {!days.length && <p className="text-soft">Ainda não há séries de trabalho deste músculo.</p>}
      <ul aria-label="Sessões" className="flex flex-col gap-4">
        {visible.map((day) => (
          <li key={day.session.id} className="flex flex-col">
            <p className="flex justify-between gap-3 border-b border-line pb-1 text-[15px] text-soft">
              <span>
                {shortDate(day.session.date)}, {day.session.name}
              </span>
              <span className="shrink-0">{countSets(day.sets.length)}</span>
            </p>
            {[...groupHistory([day], (set) => set.exercise)].map(([exercise, [{ sets }]]) => (
              <Link key={exercise} to={`/exercicios/${exercise}/historico`} className={row}>
                <span>{exercises.get(exercise)?.name}</span>
                <span className="num text-[17px] font-bold">{describeSets(sets)}</span>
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
              <span className="shrink-0 text-[15px] text-soft">{shortDate(last.session.date)}</span>
            </span>
            <span className="num text-[17px] font-bold">{describeSets(last.sets)}</span>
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
