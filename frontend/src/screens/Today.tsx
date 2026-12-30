import { useLiveQuery } from 'dexie-react-hooks'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { DrawingThumb } from '../components/Drawing'
import { PhaseLinks } from '../components/Nutrition'
import { Tip } from '../components/Tip'
import { WeekBar } from '../components/WeekBar'
import type { Exercise, Program, TrainingDay } from '../db/db'
import { nutritionStatus, suggestionFor } from '../db/queries'
import { addSession } from '../db/records'
import type { SyncStatus } from '../db/sync'
import { signed } from '../lib/body'
import { useApp } from '../lib/context'
import { localDate, mondayOf, shortDate, weekday } from '../lib/dates'
import { doneInWeek, musclesText, nextDay, splitName, titleSize, toneOf } from '../lib/days'
import { formatDecimal } from '../lib/decimal'
import { drawingOf } from '../lib/drawings'
import { PHASES, WEEKDAYS } from '../lib/labels'
import { workingLoad } from '../lib/progression'
import { act, card, heading, quiet } from '../lib/styles'
import { useTone } from '../lib/theme'
import { TONES } from '../lib/tones'
import { countSets, workoutItems } from '../lib/workout'

const STATUS_TEXT: Record<SyncStatus, string> = {
  idle: 'Sincronizado',
  syncing: 'A sincronizar',
  offline: 'Sem ligação ao servidor',
  expired: 'A sessão expirou. Entra de novo para enviar os treinos.',
  error: 'Erro ao sincronizar',
}

export function Today() {
  const { account, db } = useApp()
  const navigate = useNavigate()
  const [choosing, setChoosing] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const starting = useRef(false)

  // A app pode ficar aberta de um dia para o outro.
  useEffect(() => {
    const refresh = () => setNow(new Date())
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [])

  const data = useLiveQuery(async () => {
    const [programs, sessions, exercises] = await Promise.all([
      db.programs.toArray(),
      db.sessions.filter((s) => !s.deleted_at).toArray(),
      db.exercises.toArray(),
    ])
    return { programs, sessions, exercises: new Map(exercises.map((e) => [e.id, e])) }
  }, [db])

  const program = data?.programs.find((p) => p.is_active)
  const open = data?.sessions.find((s) => !s.ended_at)
  const today = program?.days.find((d) => d.weekday === weekday(now))
  const tone = data && toneOf(data.programs, open ? open.training_day : (today?.id ?? null))
  useTone(tone)
  if (!data) return null

  const done = program ? doneInWeek(program, data.sessions, mondayOf(now)) : new Set<number>()
  const doneToday = data.sessions.some(
    (s) => s.ended_at && s.training_day === today?.id && s.date === localDate(now),
  )

  async function start(day: TrainingDay) {
    // Dois toques seguidos criavam dois treinos.
    if (starting.current) return
    starting.current = true
    try {
      const startedAt = new Date()
      const id = await addSession(db, {
        training_day: day.id,
        name: day.name,
        date: localDate(startedAt),
        started_at: startedAt.toISOString(),
        ended_at: null,
      })
      await navigate(`/treino/${id}`)
    } finally {
      starting.current = false
    }
  }

  const bar = program && program.days.length > 0 && (
    <WeekBar
      program={program}
      done={done}
      today={open ? (open.training_day ?? undefined) : doneToday ? undefined : today?.id}
      onField
    />
  )
  const others = program && !open && (
    <OtherDays
      days={program.days.map((day, i) => ({ day, tone: i % TONES })).filter(({ day }) => day !== today || doneToday)}
      open={choosing}
      onToggle={() => setChoosing(!choosing)}
      onStart={start}
    />
  )

  return (
    <main className="mx-auto max-w-md animate-enter">
      <header className="flex flex-col gap-4.5 rounded-b-[28px] bg-field px-6 pt-4.5 pb-6 text-onfield">
        <div className="flex items-center justify-between">
          <p className="text-[17px] font-medium first-letter:uppercase">
            {now.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <Link
            to="/perfil"
            aria-label="Perfil"
            className="press flex size-11 items-center justify-center rounded-full bg-step font-bold uppercase"
          >
            {account.email.slice(0, 2)}
          </Link>
        </div>

        {open ? (
          <>
            <Title name={open.name} text={`Treino por terminar, de ${shortDate(open.date)}.`} />
            {bar}
            <Link to={`/treino/${open.id}`} className={act}>
              Continuar treino
            </Link>
          </>
        ) : !program ? (
          <>
            <Title name="Hoje" text="Ainda não tens um plano. Escolhe um e começa já." />
            <Link to="/programas" className={act}>
              Escolher plano
            </Link>
            <Tip step={1} points="up">
              Começa aqui. O plano diz-te o que treinar em cada dia.
            </Tip>
          </>
        ) : today && !doneToday ? (
          <>
            <Title name={today.name} text={`${musclesText(today, data.exercises)} ${sizeOf(today)}.`} />
            {bar}
            <button type="button" onClick={() => start(today)} className={act}>
              Começar treino
            </button>
            <Tip step={3} points="up">
              Quando estiveres no ginásio, toca em <strong>Começar treino</strong>.
            </Tip>
            {others}
          </>
        ) : (
          <>
            <Title
              name={today?.name ?? 'Descanso'}
              text={`${doneToday ? 'Feito hoje. ' : ''}${nextText(program, done, now)}`}
            />
            {bar}
            <Tip step={3} points="down">
              O teu plano não tem treino hoje. Se quiseres treinar já, toca em{' '}
              <strong>Treinar outro dia</strong>.
            </Tip>
            {others}
          </>
        )}
      </header>

      <div className="flex flex-col gap-3.5 px-6 pt-4">
        {today && !doneToday && !open && <DayPlan day={today} exercises={data.exercises} tone={tone} />}
        <Nutrition today={localDate(now)} />
        <SyncPanel />
      </div>
    </main>
  )
}

const sizeOf = (day: TrainingDay) =>
  `${day.exercises.length} exercícios, ${countSets(day.exercises.reduce((sum, e) => sum + e.sets, 0))}`

/** O que vem a seguir, para quem já treinou ou está a descansar. */
function nextText(program: Program, done: Set<number>, now: Date): string {
  const next = nextDay(program, done, weekday(now))
  if (!next) return program.days.length ? 'Barra cheia: fizeste a semana toda.' : ''
  const [name] = splitName(next.name)
  if (next.weekday === null) return `A seguir: ${name}.`
  const tomorrow = next.weekday === (weekday(now) + 1) % 7
  return `A seguir: ${name}, ${tomorrow ? 'amanhã' : WEEKDAYS[next.weekday].toLowerCase()}.`
}

function Title({ name, text }: { name: string; text: ReactNode }) {
  const [main, rest] = splitName(name)
  const size = titleSize(main)
  return (
    <div>
      <h1
        className="leading-[0.9] font-bold tracking-[-0.045em] text-title"
        // Num ecrã mais estreito do que 390 px, encolhe na mesma proporção.
        style={{ fontSize: `min(${size}px, ${(size / 3.9).toFixed(1)}vw)` }}
      >
        {main}
      </h1>
      <p className="mt-5 text-lg leading-snug">
        {rest && <span className="block font-bold first-letter:uppercase">{rest}</span>}
        {text}
      </p>
    </div>
  )
}

type OtherProps = {
  days: { day: TrainingDay; tone: number }[]
  open: boolean
  onToggle: () => void
  onStart: (day: TrainingDay) => void
}

function OtherDays({ days, open, onToggle, onStart }: OtherProps) {
  if (!days.length) return null
  return (
    <div className="-mb-2 flex flex-col gap-2">
      <button type="button" aria-expanded={open} onClick={onToggle} className={quiet}>
        Treinar outro dia
      </button>
      {open && (
        <ul className="flex animate-enter flex-col gap-2">
          {days.map(({ day, tone }) => (
            <li key={day.id}>
              <button
                type="button"
                onClick={() => onStart(day)}
                className="press flex min-h-14 w-full items-center gap-3.5 rounded-2xl bg-surface px-4 text-left text-[17px] font-bold text-ink"
              >
                <span
                  aria-hidden="true"
                  data-plate={tone}
                  className="h-9 w-4 shrink-0 rounded-[5px] border-2 border-rim bg-hue"
                />
                <span className="flex-1">{day.name}</span>
                <span className="text-[15px] font-normal text-soft">
                  {day.weekday !== null && WEEKDAYS[day.weekday]}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** As metas do dia ou, sem fase em curso, a escolha entre bulking e cutting. */
function Nutrition({ today }: { today: string }) {
  const { db } = useApp()
  const status = useLiveQuery(() => nutritionStatus(db, today), [db, today])
  if (!status) return null
  if (!status.phase || !status.target) {
    return (
      <section aria-labelledby="phase" className={card}>
        <h2 id="phase" className={heading}>
          Bulking ou cutting?
        </h2>
        <p className="text-[15px] text-soft">Escolhe e a app calcula as tuas calorias e proteína.</p>
        <PhaseLinks />
      </section>
    )
  }
  return (
    <section aria-label="Metas de hoje" className={card}>
      <Link to="/corpo/fase" className="press flex flex-wrap items-end gap-x-6 gap-y-3">
        <p className="flex-1">
          <span className="num block text-[28px] leading-none font-bold">{status.target.kcal}</span>
          <span className="text-[15px] text-soft">kcal para hoje</span>
        </p>
        <p className="flex-1">
          <span className="num block text-[28px] leading-none font-bold">
            {status.target.protein_g} g
          </span>
          <span className="text-[15px] text-soft">proteína</span>
        </p>
        <span className="w-full font-bold underline underline-offset-4">
          {status.due ? 'Rever as calorias' : `${PHASES[status.phase.kind]}: ver ou mudar`}
        </span>
      </Link>
    </section>
  )
}

/** Os exercícios de hoje, com a carga sugerida e o que muda desde a última vez. */
type DayPlanProps = { day: TrainingDay; exercises: Map<number, Exercise>; tone?: number }

function DayPlan({ day, exercises, tone }: DayPlanProps) {
  const { db } = useApp()
  const pictured = day.exercises.some((each) => drawingOf(exercises.get(each.exercise)))
  const rows = useLiveQuery(
    () =>
      Promise.all(
        workoutItems(day.exercises, {}, []).map(async ({ exercise, plan }) => ({
          exercise,
          plan: plan!,
          ...(await suggestionFor(db, exercise, plan)),
        })),
      ),
    [db, day],
  )

  return (
    <section aria-labelledby="loads" className={card}>
      <h2 id="loads" className={heading}>
        As tuas cargas hoje
      </h2>
      <ul aria-label="Exercícios de hoje" className="-my-2 divide-y divide-line">
        {rows?.map(({ exercise, plan, suggestion, last }) => {
          const change = suggestion?.load ? suggestion.load - workingLoad(last) : 0
          return (
            <li key={exercise} className="flex items-center gap-3">
              <Link
                to={`/exercicios/${exercise}/historico`}
                className="flex min-h-12 flex-1 items-baseline gap-2 py-3"
              >
                <span className="flex-1 leading-snug">
                  {exercises.get(exercise)?.name ?? 'Exercício removido'}
                  {suggestion?.stalled && (
                    <span className="block text-[15px] text-soft">Reps a descer há 2 sessões</span>
                  )}
                </span>
                {suggestion && suggestion.load > 0 ? (
                  <>
                    <span className="num shrink-0 text-[17px] font-bold">
                      {formatDecimal(suggestion.load)} kg
                    </span>
                    <span className="num w-10 shrink-0 text-right text-[15px] text-soft">
                      {change ? signed(change, 2) : 'igual'}
                    </span>
                  </>
                ) : (
                  <span className="num shrink-0 text-[15px] text-soft">
                    {plan.sets} × {plan.rep_min}–{plan.rep_max}
                  </span>
                )}
              </Link>
              {/* O lugar fica guardado, para os números continuarem alinhados. */}
              {pictured && (
                <div className="w-14 shrink-0">
                  <DrawingThumb exercise={exercises.get(exercise)} tone={tone} className="w-full" />
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function SyncPanel() {
  const { db, status, syncNow, login } = useApp()
  const unsynced = useLiveQuery(() => db.countUnsynced(), [db]) ?? 0
  const rejected = useLiveQuery(() => db.sets.where({ sync: 'rejected' }).toArray(), [db]) ?? []

  return (
    <section aria-label="Sincronização" className="px-1 text-[15px] text-soft">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <p role="status">{STATUS_TEXT[status]}</p>
        <button
          type="button"
          onClick={status === 'expired' ? login : syncNow}
          className="min-h-11 underline underline-offset-4"
        >
          {status === 'expired' ? 'Entrar de novo' : 'Sincronizar agora'}
        </button>
      </div>
      {unsynced > 0 && <p>Por enviar: {unsynced}</p>}
      {rejected.length > 0 && (
        <Link
          to={`/treino/${rejected[0].session}`}
          className="flex min-h-11 items-center font-bold text-alert underline"
        >
          Recusado pelo servidor: {countSets(rejected.length)}. Corrigir.
        </Link>
      )}
    </section>
  )
}
