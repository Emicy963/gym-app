import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'

import { ExercisePicker } from '../components/ExercisePicker'
import { SetRow } from '../components/SetRow'
import type { Exercise, Session, SetLog } from '../db/db'
import { lastPerformance, readSwaps, swapExercise } from '../db/queries'
import { deleteSession, updateSession } from '../db/records'
import { useApp } from '../lib/context'
import { clock, shortDate } from '../lib/dates'
import { STRATEGIES } from '../lib/labels'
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
  const [extra, setExtra] = useState({ warmup: 0, work: 0 })
  const [picking, setPicking] = useState(false)
  const last =
    useLiveQuery(
      () => lastPerformance(db, exercise, session.id, session.started_at),
      [db, exercise, session.id, session.started_at],
    ) ?? []

  // Num treino já terminado só se corrige: não se mostram séries por fazer.
  const planned = session.ended_at ? 0 : (plan?.sets ?? 0)
  const work = logs.filter((log) => !log.is_warmup)
  const warmups = toRows(
    logs.filter((log) => log.is_warmup),
    extra.warmup,
  )
  const rows = toRows(work, planned + extra.work)
  const base = { session, exercise }

  return (
    <>
      <div className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-[22px] leading-tight font-semibold">{name}</h1>
          {item.slot !== null && !session.ended_at && (
            <button
              type="button"
              onClick={() => setPicking(true)}
              className="-my-2 min-h-11 shrink-0 px-1 text-sm text-soft underline"
            >
              Trocar
            </button>
          )}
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
      </div>

      <p className="rounded-xl border border-line bg-surface p-3.5 text-sm">
        {last.length ? (
          <>
            Última sessão:{' '}
            <span className="num text-[17px] font-semibold">{describeSets(last)}</span>
          </>
        ) : (
          'Ainda não há registos deste exercício.'
        )}
      </p>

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
          {warmups.map((log, i) => (
            <SetRow key={`w${i}`} {...base} log={log} number={i + 1} warmup />
          ))}
          {rows.map((log, i) => (
            <SetRow
              key={i}
              {...base}
              log={log}
              number={i + 1}
              load={defaultLoad(i, rows, last)}
              lastReps={last[i]?.reps}
              targetRir={
                plan
                  ? i === plan.sets - 1
                    ? (plan.target_rir_last ?? plan.target_rir)
                    : plan.target_rir
                  : undefined
              }
            />
          ))}
        </tbody>
      </table>

      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={() => setExtra({ ...extra, warmup: warmups.length + 1 })}
          className="min-h-11 flex-1 rounded-lg border border-line text-sm text-soft"
        >
          + Aquecimento
        </button>
        <button
          type="button"
          onClick={() => setExtra({ ...extra, work: rows.length + 1 - planned })}
          className="min-h-11 flex-1 rounded-lg border border-line text-sm text-soft"
        >
          + Série
        </button>
      </div>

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
  const latest = logs.findLast((log) => !log.is_warmup)

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const target = items.find((item) => item.exercise === latest?.exercise)?.plan?.rest_seconds
  if (!latest || !target) return null
  const elapsed = Math.max(0, Math.floor((now - Date.parse(latest.performed_at)) / 1000))
  if (elapsed > 15 * 60) return null

  return (
    <section
      aria-label="Descanso"
      className="flex flex-col gap-2 rounded-xl border border-line bg-surface px-3.5 py-3"
    >
      <p className="flex items-baseline justify-between">
        <span className="text-[13px] text-soft">
          {elapsed < target ? 'Descanso' : 'Descanso feito'}
        </span>
        <span className="num text-[22px] font-semibold">
          {clock(elapsed)} <span className="text-[15px] text-muted">/ {clock(target)}</span>
        </span>
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div
          className="h-full rounded-full bg-target"
          style={{ width: `${Math.min(100, (elapsed / target) * 100)}%` }}
        />
      </div>
    </section>
  )
}
