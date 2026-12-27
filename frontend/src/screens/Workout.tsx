import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'

import { ExercisePicker } from '../components/ExercisePicker'
import { SuggestionCard } from '../components/SuggestionCard'
import { SetDialog } from '../components/SetDialog'
import { SetRow } from '../components/SetRow'
import type { Exercise, Session, SetLog, SetType } from '../db/db'
import { readSwaps, suggestionFor, swapExercise } from '../db/queries'
import { deleteSession, removeRow, updateSession, updateSet } from '../db/records'
import { useApp } from '../lib/context'
import { clock, shortDate } from '../lib/dates'
import { SET_TYPES, STRATEGIES } from '../lib/labels'
import { plannedLoads } from '../lib/progression'
import {
  defaultLoad,
  describeSets,
  toRows,
  type WorkoutItem,
  workoutItems,
} from '../lib/workout'

const link = 'inline-flex min-h-11 items-center text-sm text-soft'

export function Workout() {
  const { db } = useApp()
  const { sessionId = '' } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const data = useLiveQuery(async () => {
    const session = await db.sessions.get(sessionId)
    if (!session || session.deleted_at) return { session: null }
    const [programs, exercises, logs, swaps] = await Promise.all([
      db.programs.toArray(),
      db.exercises.toArray(),
      db.sets.where({ session: sessionId }).sortBy('performed_at'),
      readSwaps(db, sessionId),
    ])
    const day = programs.flatMap((p) => p.days).find((d) => d.id === session.training_day)
    const live = logs.filter((log) => !log.deleted_at)
    return {
      session,
      logs: live,
      exercises: new Map(exercises.map((e) => [e.id, e])),
      items: workoutItems(day?.exercises ?? [], swaps, live),
    }
  }, [db, sessionId])

  if (!data) return null
  if (!data.session) return <Navigate to="/" replace />

  const { session, logs, exercises, items } = data
  const index = Math.min(Math.max(Number(params.get('e')) || 0, 0), Math.max(items.length - 1, 0))
  const item = items.at(index)
  const next = items.at(index + 1)
  const nameOf = (id: number) => exercises.get(id)?.name ?? 'Exercício removido'
  const goTo = (e: number) => {
    setParams({ e: String(e) }, { replace: true })
    window.scrollTo(0, 0)
  }

  async function finish() {
    if (!logs?.length) {
      if (!confirm('Não registaste nenhuma série. Descartar este treino?')) return
      await deleteSession(db, sessionId)
    } else {
      if (!confirm('Terminar o treino?')) return
      await updateSession(db, sessionId, { ended_at: new Date().toISOString() })
    }
    await navigate('/', { replace: true })
  }

  async function discard() {
    if (!confirm('Apagar este treino e todas as suas séries?')) return
    await deleteSession(db, sessionId)
    await navigate('/', { replace: true })
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4.5 py-5">
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <Link to="/" className={link}>
          ‹ Hoje
        </Link>
        <div className="text-center">
          <p className="num text-[22px] leading-tight font-bold uppercase">{session.name}</p>
          <p className="text-xs text-muted">
            {items.length > 0 && `Exercício ${index + 1} de ${items.length} · `}
            {session.ended_at
              ? shortDate(session.date)
              : new Date(session.started_at).toLocaleTimeString('pt-PT', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
          </p>
        </div>
        <button
          type="button"
          onClick={session.ended_at ? discard : finish}
          className={`${link} justify-self-end`}
        >
          {session.ended_at ? 'Apagar' : 'Terminar'}
        </button>
      </header>

      <div className="flex gap-1" aria-hidden="true">
        {items.map((each, i) => (
          <div
            key={each.exercise}
            className={`h-1 flex-1 rounded-sm ${i <= index ? 'bg-accent' : 'bg-line'}`}
          />
        ))}
      </div>

      {item ? (
        <ExerciseLog
          key={item.exercise}
          session={session}
          item={item}
          name={nameOf(item.exercise)}
          logs={logs.filter((log) => log.exercise === item.exercise)}
          exercises={exercises}
          onSwap={(exercise) => swapExercise(db, sessionId, item.slot!, exercise)}
        />
      ) : (
        <p>Este treino não tem exercícios.</p>
      )}

      {!session.ended_at && <RestTimer logs={logs} items={items} />}

      <footer className="mt-auto flex flex-col gap-2.5 pt-2">
        {next && (
          <p className="text-[13px] text-muted">
            A seguir: {nameOf(next.exercise)}
            {next.plan && ` · ${next.plan.sets} × ${next.plan.rep_min}–${next.plan.rep_max}`}
          </p>
        )}
        <div className="flex gap-2.5">
          {index > 0 && (
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              className="min-h-13 rounded-[10px] border border-edge px-4 font-semibold"
            >
              Anterior
            </button>
          )}
          {next ? (
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              className="min-h-13 flex-1 rounded-[10px] bg-accent font-semibold text-ground"
            >
              Próximo exercício
            </button>
          ) : (
            !session.ended_at && (
              <button
                type="button"
                onClick={finish}
                className="min-h-13 flex-1 rounded-[10px] bg-accent font-semibold text-ground"
              >
                Terminar treino
              </button>
            )
          )}
        </div>
      </footer>
    </main>
  )
}

type LogProps = {
  session: Session
  item: WorkoutItem
  name: string
  logs: SetLog[]
  exercises: Map<number, Exercise>
  onSwap: (exercise: number) => void
}

function ExerciseLog({ session, item, name, logs, exercises, onSwap }: LogProps) {
  const { db } = useApp()
  const { exercise, plan } = item
  // Linhas a mais (ou a menos) do que o plano, e as chaves das que foram removidas.
  const [extra, setExtra] = useState({ warmup: 0, feeder: 0, work: 0 })
  const [removed, setRemoved] = useState<string[]>([])
  const [editing, setEditing] = useState<{ type: SetType; index: number; key: string }>()
  const [adding, setAdding] = useState(false)
  const [picking, setPicking] = useState(false)
  const past = useLiveQuery(
    () => suggestionFor(db, exercise, plan, session),
    [db, exercise, plan, session.id, session.started_at],
  )
  const last = past?.last ?? []
  // Num treino já terminado, sugerir uma carga não faz sentido.
  const suggestion = session.ended_at ? null : past?.suggestion

  // Num treino já terminado só se corrige: não se mostram séries por fazer.
  const planned = session.ended_at ? 0 : (plan?.sets ?? 0)
  const rowsOf = (type: SetType) =>
    toRows(
      logs.filter((log) => log.set_type === type),
      extra[type] + (type === 'work' ? planned : 0),
    )
  const rows = { warmup: rowsOf('warmup'), feeder: rowsOf('feeder'), work: rowsOf('work') }
  const resized = (type: SetType, by: 1 | -1) => ({
    [type]: rows[type].length + by - (type === 'work' ? planned : 0),
  })

  // As séries de back-off seguem a top set que foi mesmo feita, e não a sugerida.
  const top = plan?.progression_strategy === 'top_set' ? rows.work[0]?.load_kg : undefined
  const proposed =
    plan && suggestion
      ? plannedLoads(plan, top ?? suggestion.load)
      : last.map((set) => set.load_kg)

  /** Chaves estáveis: ao remover uma linha, o que está escrito nas outras não muda de sítio. */
  function keysOf(type: SetType) {
    const keys: string[] = []
    for (let n = 0; keys.length < rows[type].length; n++) {
      if (!removed.includes(`${type}${n}`)) keys.push(`${type}${n}`)
    }
    return keys
  }

  async function changeRow(to?: SetType) {
    if (!editing || to === editing.type) return setEditing(undefined)
    const { type, index, key } = editing
    const log = rows[type][index]
    setEditing(undefined)
    if (to && log) {
      await removeRow(db, rows[type].with(index, undefined), index)
      await updateSet(db, log.id, {
        set_type: to,
        set_number: rows[to].length + 1,
        ...(to !== 'work' && { rir: null }),
      })
    } else await removeRow(db, rows[type], index)
    setRemoved([...removed, key])
    setExtra({ ...extra, ...resized(type, -1), ...(to && resized(to, 1)) })
  }

  return (
    <>
      <div className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-[22px] leading-tight font-semibold">{name}</h1>
          <div className="-my-2 flex shrink-0 gap-2">
            {item.slot !== null && !session.ended_at && (
              <button
                type="button"
                onClick={() => setPicking(true)}
                className="min-h-11 px-1 text-sm text-soft underline"
              >
                Trocar
              </button>
            )}
            <Link to={`/exercicios/${exercise}/historico`} className={`${link} px-1 underline`}>
              Histórico
            </Link>
          </div>
        </div>
        {plan && (
          <p className="text-[13px] text-muted">
            {STRATEGIES[plan.progression_strategy]} · {plan.sets} × {plan.rep_min}–{plan.rep_max} ·
            RIR {plan.target_rir}
            {plan.target_rir_last !== null &&
              plan.target_rir_last !== plan.target_rir &&
              ` → ${plan.target_rir_last}`}
          </p>
        )}
        {/* A nota é do exercício planeado, não do que o substituiu. */}
        {plan?.notes && plan.exercise === exercise && (
          <p className="text-sm text-soft">{plan.notes}</p>
        )}
      </div>

      <SuggestionCard suggestion={suggestion}>
        {last.length ? (
          <>
            Última sessão:{' '}
            <span className="num text-[17px] font-semibold text-ink">{describeSets(last)}</span>
          </>
        ) : (
          past && 'Ainda não há registos deste exercício.'
        )}
      </SuggestionCard>

      <table className="w-full table-fixed border-separate border-spacing-0">
        <thead className="text-xs text-muted">
          <tr className="*:border-b *:border-line *:p-1 *:pb-2 *:font-medium">
            <th scope="col" className="w-[18%] text-left">
              Série
            </th>
            <th scope="col" className="w-[25%]">
              kg
            </th>
            <th scope="col" className="w-[20%]">
              Reps
            </th>
            <th scope="col" className="w-[18%]">
              RIR
            </th>
            <th scope="col" className="w-[19%]">
              <span className="sr-only">Feita</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {(['warmup', 'feeder', 'work'] as const).flatMap((type) =>
            keysOf(type).map((key, index) => (
              <SetRow
                key={key}
                session={session}
                exercise={exercise}
                type={type}
                log={rows[type][index]}
                number={index + 1}
                onOptions={() => setEditing({ type, index, key })}
                {...(type === 'work' && {
                  load: defaultLoad(index, rows.work, proposed),
                  lastReps: last[index]?.reps,
                  targetRir:
                    plan && index === plan.sets - 1
                      ? (plan.target_rir_last ?? plan.target_rir)
                      : plan?.target_rir,
                })}
              />
            )),
          )}
        </tbody>
      </table>

      <button
        type="button"
        onClick={() => setAdding(true)}
        className="min-h-11 rounded-lg border border-line text-sm text-soft"
      >
        + Adicionar série
      </button>

      {adding && (
        <SetDialog
          title="Adicionar série"
          onPick={(type) => {
            setAdding(false)
            setExtra({ ...extra, ...resized(type, 1) })
          }}
          onClose={() => setAdding(false)}
        />
      )}
      {editing && (
        <SetDialog
          title={`${editing.type === 'work' ? 'Série' : SET_TYPES[editing.type].name} ${editing.index + 1}`}
          current={editing.type}
          onPick={changeRow}
          onRemove={() => changeRow()}
          onClose={() => setEditing(undefined)}
        />
      )}

      {picking && (
        <ExercisePicker
          title="Trocar exercício"
          exercises={[...exercises.values()]}
          current={exercises.get(exercise)}
          onPick={(id) => {
            setPicking(false)
            onSwap(id)
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </>
  )
}

/** Conta desde a última série registada, por isso resiste ao ecrã bloqueado e a recarregar. */
function RestTimer({ logs, items }: { logs: SetLog[]; items: WorkoutItem[] }) {
  const [now, setNow] = useState(Date.now)
  const [skipped, setSkipped] = useState<string>()
  const latest = logs.findLast((log) => log.set_type === 'work')

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const target = items.find((item) => item.exercise === latest?.exercise)?.plan?.rest_seconds
  if (!latest || !target || latest.id === skipped) return null
  const elapsed = Math.max(0, Math.floor((now - Date.parse(latest.performed_at)) / 1000))
  if (elapsed > 15 * 60) return null
  const done = elapsed >= target

  return (
    <section
      aria-label="Descanso"
      className="flex flex-col gap-2 rounded-xl border border-line bg-surface px-3.5 py-3"
    >
      <p className="flex items-baseline justify-between">
        <span className={done ? 'font-semibold' : 'text-[13px] text-soft'}>
          {done ? 'Descanso feito. Próxima série.' : 'Descanso'}
        </span>
        <span className="num text-[22px] font-semibold">
          {clock(Math.min(elapsed, target))} <span className="text-[15px] text-muted">/ {clock(target)}</span>
        </span>
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div
          className="h-full rounded-full bg-target"
          style={{ width: `${Math.min(100, (elapsed / target) * 100)}%` }}
        />
      </div>
      {!done && (
        <button
          type="button"
          onClick={() => setSkipped(latest.id)}
          className="min-h-11 rounded-lg border border-edge text-sm font-semibold"
        >
          Saltar descanso
        </button>
      )}
    </section>
  )
}
