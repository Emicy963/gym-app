import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { HistoryLinks } from '../components/HistoryLinks'
import type { TrainingDay } from '../db/db'
import { addSession } from '../db/records'
import type { SyncStatus } from '../db/sync'
import { nutritionStatus, suggestionFor } from '../db/queries'
import { useApp } from '../lib/context'
import { localDate, mondayOf, shortDate, weekday } from '../lib/dates'
import { ACTIONS, PHASES, WEEKDAYS } from '../lib/labels'
import { formatDecimal } from '../lib/decimal'
import { countSets, workoutItems } from '../lib/workout'
import { card, page, primary, secondary, title } from '../lib/styles'

const STATUS_TEXT: Record<SyncStatus, string> = {
  idle: 'Sincronizado',
  syncing: 'A sincronizar',
  offline: 'Sem ligação ao servidor',
  expired: 'A sessão expirou. Entra de novo para enviar os treinos.',
  error: 'Erro ao sincronizar',
}

export function Today() {
  const { db } = useApp()
  const navigate = useNavigate()
  const [choosing, setChoosing] = useState(false)
  const [now, setNow] = useState(() => new Date())

  // A app pode ficar aberta de um dia para o outro.
  useEffect(() => {
    const refresh = () => setNow(new Date())
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [])

  const data = useLiveQuery(async () => {
    const [program, all, sets] = await Promise.all([
      db.programs.filter((p) => p.is_active).first(),
      db.sessions.orderBy('started_at').reverse().toArray(),
      db.sets.toArray(),
    ])
    return {
      program,
      sessions: all.filter((s) => !s.deleted_at),
      sets: sets.filter((s) => !s.deleted_at && s.set_type === 'work'),
    }
  }, [db])
  if (!data) return null

  const { program, sessions, sets } = data
  const open = sessions.find((s) => !s.ended_at)
  const finished = sessions.filter((s) => s.ended_at)
  const today = program?.days.find((d) => d.weekday === weekday(now))
  const doneToday = finished.some(
    (s) => s.training_day === today?.id && s.date === localDate(now),
  )
  const monday = mondayOf(now)
  const doneThisWeek = finished.filter((s) => s.date >= monday).length

  async function start(day: TrainingDay) {
    const startedAt = new Date()
    const id = await addSession(db, {
      training_day: day.id,
      name: day.name,
      date: localDate(startedAt),
      started_at: startedAt.toISOString(),
      ended_at: null,
    })
    await navigate(`/treino/${id}`)
  }

  return (
    <main className={page}>
      <header>
        <p className="text-sm text-muted">
          {now.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
        <h1 className={title}>Hoje</h1>
      </header>

      <section aria-label="Treino" className={card}>
        {open ? (
          <>
            <h2 className="num text-2xl font-bold uppercase">{open.name}</h2>
            <p className="text-sm text-muted">Treino por terminar · {shortDate(open.date)}</p>
            <Link to={`/treino/${open.id}`} className={primary}>
              Continuar treino
            </Link>
          </>
        ) : program ? (
          <>
            <h2 className="num text-2xl font-bold uppercase">{today?.name ?? 'Descanso'}</h2>
            <p className="text-sm text-muted">
              {program.name}
              {today && (doneToday ? ' · Feito hoje' : ` · ${today.exercises.length} exercícios`)}
            </p>
            {today && !doneToday && (
              <>
                <DayPlan day={today} />
                <button type="button" onClick={() => start(today)} className={primary}>
                  Começar treino
                </button>
              </>
            )}
            <button
              type="button"
              aria-expanded={choosing}
              onClick={() => setChoosing(!choosing)}
              className={secondary}
            >
              Treinar outro dia
            </button>
            {choosing && (
              <ul className="flex flex-col gap-2">
                {program.days
                  .filter((day) => day !== today)
                  .map((day) => (
                    <li key={day.id}>
                      <button
                        type="button"
                        onClick={() => start(day)}
                        className="flex min-h-11 w-full items-center justify-between rounded-lg bg-ground px-4"
                      >
                        <span>{day.name}</span>
                        <span className="text-sm text-muted">
                          {day.weekday !== null && WEEKDAYS[day.weekday]}
                        </span>
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </>
        ) : (
          <>
            <p>Ainda não tens um programa ativo.</p>
            <Link to="/programas" className={primary}>
              Escolher programa
            </Link>
          </>
        )}
      </section>

      {program && (
        <section aria-label="Esta semana" className={card}>
          <p className="text-sm text-muted">Treinos esta semana</p>
          <p className="num text-4xl font-semibold">
            {doneThisWeek} <span className="text-xl text-muted">/ {program.days.length}</span>
          </p>
          <Link to="/historico?ver=musculos" className={secondary}>
            Volume por músculo
          </Link>
        </section>
      )}

      <Nutrition today={localDate(now)} />

      {finished.length > 0 && (
        <section aria-labelledby="history" className="flex flex-col gap-2">
          <h2 id="history" className="font-semibold">
            Histórico
          </h2>
          <HistoryLinks />
          <ul className="flex flex-col divide-y divide-line">
            {finished.slice(0, 5).map((session) => (
              <li key={session.id}>
                <Link
                  to={`/treino/${session.id}`}
                  className="flex min-h-12 items-center justify-between gap-3"
                >
                  <span>{session.name}</span>
                  <span className="text-sm text-muted">
                    {countSets(sets.filter((s) => s.session === session.id).length)} ·{' '}
                    {shortDate(session.date)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <SyncPanel />
    </main>
  )
}

/** As metas do dia. Sem fase em curso, não ocupa espaço. */
function Nutrition({ today }: { today: string }) {
  const { db } = useApp()
  const status = useLiveQuery(() => nutritionStatus(db, today), [db, today])
  if (!status?.phase || !status.target) return null
  return (
    <section aria-label="Metas de hoje" className={card}>
      <p className="text-sm text-muted">{PHASES[status.phase.kind]}</p>
      <p className="num text-2xl font-semibold">
        {status.target.kcal} kcal{' '}
        <span className="text-xl text-muted">· {status.target.protein_g} g de proteína</span>
      </p>
      <Link to="/corpo/fase" className={secondary}>
        {status.due ? 'Rever as calorias' : 'Ver a fase'}
      </Link>
    </section>
  )
}

/** Os exercícios de hoje, com a carga sugerida quando já há histórico. */
function DayPlan({ day }: { day: TrainingDay }) {
  const { db } = useApp()
  const rows = useLiveQuery(
    () =>
      Promise.all(
        workoutItems(day.exercises, {}, []).map(async ({ exercise, plan }) => ({
          exercise,
          plan: plan!,
          name: (await db.exercises.get(exercise))?.name ?? 'Exercício removido',
          suggestion: (await suggestionFor(db, exercise, plan)).suggestion,
        })),
      ),
    [db, day],
  )

  return (
    <ul aria-label="Exercícios de hoje" className="divide-y divide-line">
      {rows?.map(({ exercise, plan, name, suggestion }) => (
        <li key={exercise} className="flex items-center justify-between gap-3 py-2">
          <Link to={`/exercicios/${exercise}/historico`} className="flex min-h-11 flex-1 flex-col">
            <span>{name}</span>
            <span className="text-sm text-muted">
              {plan.sets} × {plan.rep_min}–{plan.rep_max}
              {suggestion && suggestion.load > 0 && ` · ${ACTIONS[suggestion.action]}`}
            </span>
            {suggestion?.stalled && (
              <span className="text-sm text-target">Reps a descer há 2 sessões</span>
            )}
          </Link>
          {suggestion && suggestion.load > 0 && (
            <span
              className={`num shrink-0 text-xl font-semibold ${suggestion.action === 'up' ? 'text-accent' : ''}`}
            >
              {formatDecimal(suggestion.load)} kg
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

function SyncPanel() {
  const { db, status, syncNow, login } = useApp()
  const unsynced = useLiveQuery(() => db.countUnsynced(), [db]) ?? 0
  const rejected = useLiveQuery(() => db.sets.where({ sync: 'rejected' }).toArray(), [db]) ?? []

  return (
    <section aria-label="Sincronização" className={card}>
      <p role="status">{STATUS_TEXT[status]}</p>
      {unsynced > 0 && <p className="text-sm text-muted">Por enviar: {unsynced}</p>}
      {rejected.length > 0 && (
        <Link to={`/treino/${rejected[0].session}`} className="min-h-11 text-accent underline">
          Recusado pelo servidor: {countSets(rejected.length)}. Corrigir.
        </Link>
      )}
      <button
        type="button"
        onClick={status === 'expired' ? login : syncNow}
        className={secondary}
      >
        {status === 'expired' ? 'Entrar de novo' : 'Sincronizar agora'}
      </button>
    </section>
  )
}
