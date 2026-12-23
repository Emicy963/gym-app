import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import type { TrainingDay } from '../db/db'
import { addSession } from '../db/records'
import type { SyncStatus } from '../db/sync'
import { useApp } from '../lib/context'
import { localDate, mondayOf, shortDate, weekday } from '../lib/dates'
import { WEEKDAYS } from '../lib/labels'

const STATUS_TEXT: Record<SyncStatus, string> = {
  idle: 'Sincronizado',
  syncing: 'A sincronizar',
  offline: 'Sem ligação ao servidor',
  expired: 'A sessão expirou. Entra de novo para enviar os treinos.',
  error: 'Erro ao sincronizar',
}

const card = 'flex flex-col gap-3 rounded-xl border border-line bg-surface p-4'
const secondary = 'min-h-11 rounded-lg border border-edge px-4 font-semibold'
const primary =
  'flex min-h-13 items-center justify-center rounded-lg bg-accent font-semibold text-ground'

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
      sets: sets.filter((s) => !s.deleted_at && !s.is_warmup),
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
    <main className="mx-auto flex max-w-md flex-col gap-5 px-5 py-8">
      <header>
        <p className="text-sm text-muted">
          {now.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
        <h1 className="num text-4xl font-bold uppercase">Hoje</h1>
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
              <button type="button" onClick={() => start(today)} className={primary}>
                Começar treino
              </button>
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
          <p>Ainda não tens um programa ativo.</p>
        )}
      </section>

      {program && (
        <section aria-label="Esta semana" className={card}>
          <p className="text-sm text-muted">Treinos esta semana</p>
          <p className="num text-4xl font-semibold">
            {doneThisWeek} <span className="text-xl text-muted">/ {program.days.length}</span>
          </p>
        </section>
      )}

      {finished.length > 0 && (
        <section aria-labelledby="recent" className="flex flex-col gap-2">
          <h2 id="recent" className="font-semibold">
            Últimos treinos
          </h2>
          <ul className="flex flex-col divide-y divide-line">
            {finished.slice(0, 5).map((session) => (
              <li key={session.id}>
                <Link
                  to={`/treino/${session.id}`}
                  className="flex min-h-12 items-center justify-between gap-3"
                >
                  <span>{session.name}</span>
                  <span className="text-sm text-muted">
                    {sets.filter((s) => s.session === session.id).length} séries ·{' '}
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

function SyncPanel() {
  const { account, db, status, syncNow, login, leave } = useApp()
  const [message, setMessage] = useState<string>()
  const unsynced = useLiveQuery(() => db.countUnsynced(), [db]) ?? 0
  const rejected = useLiveQuery(() => db.sets.where({ sync: 'rejected' }).toArray(), [db]) ?? []

  return (
    <>
      <section aria-label="Sincronização" className={card}>
        <p role="status">{STATUS_TEXT[status]}</p>
        {unsynced > 0 && <p className="text-sm text-muted">Por enviar: {unsynced}</p>}
        {rejected.length > 0 && (
          <Link to={`/treino/${rejected[0].session}`} className="min-h-11 text-accent underline">
            {rejected.length} séries recusadas pelo servidor. Corrigir.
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
      <button
        type="button"
        onClick={async () => setMessage(await leave())}
        className="min-h-11 text-sm text-muted underline"
      >
        Sair de {account.email}
      </button>
      {message && <p role="alert">{message}</p>}
    </>
  )
}
