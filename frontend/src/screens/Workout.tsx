import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'

import { DrawingThumb } from '../components/Drawing'
import { ExercisePicker } from '../components/ExercisePicker'
import { Rest } from '../components/Rest'
import { SetDialog } from '../components/SetDialog'
import { SetPanel } from '../components/SetPanel'
import { Tip } from '../components/Tip'
import type { Exercise, Session, SetLog, SetType } from '../db/db'
import { readSwaps, suggestionFor, swapExercise } from '../db/queries'
import { deleteSession, removeRow, updateSession, updateSet } from '../db/records'
import { useApp } from '../lib/context'
import { clock, shortDate } from '../lib/dates'
import { toneOf } from '../lib/days'
import { formatDecimal } from '../lib/decimal'
import { ACTIONS, SET_TYPES } from '../lib/labels'
import { plannedLoads, type Suggestion } from '../lib/progression'
import { act, quiet } from '../lib/styles'
import { useTone } from '../lib/theme'
import {
  defaultLoad,
  defaultReps,
  describeSets,
  endTime,
  toRows,
  type WorkoutItem,
  workoutItems,
} from '../lib/workout'

const TYPES = ['warmup', 'feeder', 'work'] as const
const top = 'flex min-h-11 items-center text-[17px] font-semibold'

/** O que se decidiu sobre o descanso depois de uma série. */
interface RestChoice {
  set?: string
  skipped?: boolean
  hidden?: boolean
  extra?: number
}

export function Workout() {
  const { db } = useApp()
  const { sessionId = '' } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [rest, setRest] = useState<RestChoice>({})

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
      tone: toneOf(programs, session.training_day),
      logs: live,
      exercises: new Map(exercises.map((e) => [e.id, e])),
      items: workoutItems(day?.exercises ?? [], swaps, live),
    }
  }, [db, sessionId])
  useTone(data?.session ? data.tone : undefined)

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
  const missing = items.some(
    ({ exercise, plan }) =>
      (plan?.sets ?? 0) >
      logs.filter((log) => log.exercise === exercise && log.set_type === 'work').length,
  )

  async function finish() {
    if (!logs?.length) {
      if (!confirm('Não registaste nenhuma série. Descartar este treino?')) return
      await deleteSession(db, sessionId)
      return navigate('/', { replace: true })
    }
    if (missing && !confirm('Ainda há séries por fazer. Terminar o treino?')) return
    await updateSession(db, sessionId, { ended_at: endTime(logs, Date.now()) })
    await navigate(`/treino/${sessionId}/feito`, { replace: true })
  }

  async function discard() {
    if (!confirm('Apagar este treino e todas as suas séries?')) return
    await deleteSession(db, sessionId)
    await navigate('/', { replace: true })
  }

  const arrow = (to: number, sign: string, name: string) => (
    <button
      type="button"
      aria-label={name}
      disabled={to < 0 || to >= items.length}
      onClick={() => goTo(to)}
      className="press size-11 text-2xl leading-none font-semibold disabled:invisible"
    >
      {sign}
    </button>
  )

  return (
    <div className="bg-field text-onfield">
      <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-3 px-6 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center">
          <Link to="/" className={top}>
            Sair
          </Link>
          <div className="flex items-center">
            {arrow(index - 1, '‹', 'Exercício anterior')}
            <p className="text-center text-[15px] leading-tight font-medium">
              {items.length > 0 && `${index + 1} de ${items.length}`}
              <span className="block max-w-36 truncate">
                {session.ended_at ? shortDate(session.date) : session.name}
              </span>
            </p>
            {arrow(index + 1, '›', 'Exercício seguinte')}
          </div>
          <button
            type="button"
            onClick={session.ended_at ? discard : finish}
            className={`${top} justify-self-end`}
          >
            {session.ended_at ? 'Apagar' : 'Terminar'}
          </button>
        </header>

        {/* Em cima: num telemóvel baixo, o painel da série tapa o que fica a meio. */}
        {logs.length ? (
          <Tip step={5} points="corner">
            Série guardada. Faz as outras e, no fim do treino, toca em <strong>Terminar</strong>.
          </Tip>
        ) : (
          <Tip step={4}>
            Em baixo, acerta a carga e as reps. Quando acabares a série, toca no botão grande: o
            descanso começa sozinho.
          </Tip>
        )}
        {item ? (
          <ExerciseLog
            key={item.exercise}
            session={session}
            item={item}
            name={nameOf(item.exercise)}
            tone={data.tone}
            logs={logs}
            items={items}
            exercises={exercises}
            rest={rest}
            onRest={setRest}
            next={next && nameOf(next.exercise)}
            onNext={() => goTo(index + 1)}
            onFinish={finish}
            onSwap={(exercise) => swapExercise(db, sessionId, item.slot!, exercise)}
          />
        ) : (
          <p>Este treino não tem exercícios.</p>
        )}
      </main>
    </div>
  )
}

type LogProps = {
  session: Session
  item: WorkoutItem
  name: string
  tone?: number
  /** Todas as séries do treino: o descanso conta desde a última, seja de que exercício for. */
  logs: SetLog[]
  items: WorkoutItem[]
  exercises: Map<number, Exercise>
  rest: RestChoice
  onRest: (choice: RestChoice) => void
  next?: string
  onNext: () => void
  onFinish: () => void
  onSwap: (exercise: number) => void
}

function ExerciseLog(props: LogProps) {
  const { session, item, name, tone, logs, exercises, next, onNext, onFinish, onSwap } = props
  const { db } = useApp()
  const { exercise, plan } = item
  const own = logs.filter((log) => log.exercise === exercise)
  // Linhas a mais (ou a menos) do que o plano, e as chaves das que foram removidas.
  const [extra, setExtra] = useState({ warmup: 0, feeder: 0, work: 0 })
  const [removed, setRemoved] = useState<string[]>([])
  const [picked, setPicked] = useState<string>()
  const [dialog, setDialog] = useState<'add' | 'edit' | 'swap'>()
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
      own.filter((log) => log.set_type === type),
      extra[type] + (type === 'work' ? planned : 0),
    )
  const rows = { warmup: rowsOf('warmup'), feeder: rowsOf('feeder'), work: rowsOf('work') }
  const resized = (type: SetType, by: 1 | -1) => ({
    [type]: rows[type].length + by - (type === 'work' ? planned : 0),
  })

  // As séries de back-off seguem a top set que foi mesmo feita, e não a sugerida.
  const topLoad = plan?.progression_strategy === 'top_set' ? rows.work[0]?.load_kg : undefined
  const proposed =
    plan && suggestion
      ? plannedLoads(plan, topLoad ?? suggestion.load)
      : last.map((set) => set.load_kg)

  /** Chaves estáveis: ao remover uma linha, as outras não mudam de identidade. */
  function keysOf(type: SetType) {
    const keys: string[] = []
    for (let n = 0; keys.length < rows[type].length; n++) {
      if (!removed.includes(`${type}${n}`)) keys.push(`${type}${n}`)
    }
    return keys
  }

  const sets = TYPES.flatMap((type) =>
    keysOf(type).map((key, index) => ({
      key,
      type,
      index,
      log: rows[type][index],
      label: `${type === 'work' ? 'Série' : SET_TYPES[type].name} ${index + 1}`,
    })),
  )
  const current =
    sets.find((set) => set.key === picked) ??
    sets.find((set) => !set.log) ??
    (session.ended_at ? sets[0] : undefined)
  const load = current?.type === 'work' ? defaultLoad(current.index, rows.work, proposed) : undefined
  const reps =
    current?.type === 'work' ? defaultReps(current.index, load, rows.work, last, plan) : undefined

  async function changeRow(to?: SetType) {
    setDialog(undefined)
    if (!current || to === current.type) return
    const { type, index, key, log } = current
    if (to && log) {
      await removeRow(db, rows[type].with(index, undefined), index)
      await updateSet(db, log.id, {
        set_type: to,
        set_number: rows[to].length + 1,
        ...(to !== 'work' && { rir: null }),
      })
    } else await removeRow(db, rows[type], index)
    setPicked(undefined)
    setRemoved([...removed, key])
    setExtra({ ...extra, ...resized(type, -1), ...(to && resized(to, 1)) })
  }

  return (
    <>
      <div>
        <div className="flex items-start justify-between gap-3">
          <h1
            // Ao lado do desenho, "Desenvolvimento" não cabe em letra grande.
            className={`min-w-0 leading-[1.05] font-bold tracking-[-0.02em] text-balance wrap-anywhere ${name.length > 24 ? 'text-[26px]' : 'text-[32px]'}`}
          >
            {name}
          </h1>
          <DrawingThumb exercise={exercises.get(exercise)} tone={tone} className="w-24" />
        </div>
        {/* A nota é do exercício planeado, não do que o substituiu. */}
        {plan?.notes && plan.exercise === exercise && (
          <p className="mt-1.5 font-bold">{plan.notes}</p>
        )}
        <Advice suggestion={suggestion}>
          {last.length > 0
            ? `Da última vez: ${describeSets(last)}.`
            : past && 'Ainda não há registos deste exercício.'}
        </Advice>
        <div className="flex gap-5">
          {item.slot !== null && !session.ended_at && (
            <button type="button" onClick={() => setDialog('swap')} className={quiet}>
              Trocar
            </button>
          )}
          <Link
            to={`/exercicios/${exercise}/historico`}
            className={`${quiet} inline-flex items-center`}
          >
            Histórico
          </Link>
        </div>
      </div>

      <ul aria-label="Séries" className="flex flex-wrap gap-1.5">
        {sets.map(({ key, type, index, log, label }) => (
          <li key={key}>
            <button
              type="button"
              aria-pressed={key === current?.key}
              aria-label={
                log
                  ? `${label}, ${formatDecimal(log.load_kg)} kg, ${log.reps} reps`
                  : `${label}, por fazer`
              }
              onClick={() => setPicked(key)}
              className={`press num min-h-11 min-w-11 rounded-xl border-2 px-2.5 font-bold ${log ? 'border-transparent bg-step' : 'border-dashed border-onfield'} aria-pressed:border-solid aria-pressed:border-onfield`}
            >
              {type !== 'work' && `${SET_TYPES[type].short} `}
              {log ? `${formatDecimal(log.load_kg)} × ${log.reps}` : index + 1}
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            aria-label="Adicionar série"
            onClick={() => setDialog('add')}
            className="press size-11 rounded-xl bg-step text-xl font-bold"
          >
            +
          </button>
        </li>
        {current && (
          <li className="ml-auto">
            <button
              type="button"
              aria-label={`Opções: ${current.label.toLowerCase()}`}
              onClick={() => setDialog('edit')}
              className={quiet}
            >
              Opções
            </button>
          </li>
        )}
      </ul>

      {/* Sem saber o que se fez antes, as cargas vinham vazias e já não mudavam. */}
      {past &&
        (current ? (
          <SetPanel
            key={`${current.key} ${current.log?.id}`}
            session={session}
            exercise={exercise}
            label={current.label}
            number={current.index + 1}
            type={current.type}
            log={current.log}
            load={load}
            reps={reps}
            targetRir={
              plan && current.index === plan.sets - 1
                ? (plan.target_rir_last ?? plan.target_rir)
                : plan?.target_rir
            }
            step={Number(plan?.load_increment ?? 2.5)}
            barbell={exercises.get(exercise)?.equipment === 'barbell'}
            onDone={() => setPicked(undefined)}
          />
        ) : (
          <div className="mt-auto flex animate-enter flex-col gap-4">
            <p className="text-[56px] leading-[0.95] font-bold tracking-[-0.045em] text-title">
              {next ? 'Exercício feito.' : 'Foi o último.'}
            </p>
            {next && <p className="text-lg">A seguir: {next}.</p>}
            <button type="button" onClick={next ? onNext : onFinish} className={act}>
              {next ? 'Próximo exercício' : 'Terminar treino'}
            </button>
          </div>
        ))}

      {!session.ended_at && (
        <RestControl
          {...props}
          upcoming={
            current
              ? {
                  next: current.label.toLowerCase(),
                  detail: [
                    load !== undefined && `${formatDecimal(load)} kg`,
                    reps !== undefined && `${reps} reps`,
                  ]
                    .filter(Boolean)
                    .join(', '),
                }
              : next
                ? { next: 'o próximo exercício', detail: next }
                : undefined
          }
        />
      )}

      {dialog === 'add' && (
        <SetDialog
          title="Adicionar série"
          onPick={(type) => {
            setDialog(undefined)
            setExtra({ ...extra, ...resized(type, 1) })
          }}
          onClose={() => setDialog(undefined)}
        />
      )}
      {dialog === 'edit' && current && (
        <SetDialog
          title={current.label}
          current={current.type}
          onPick={changeRow}
          onRemove={() => changeRow()}
          onClose={() => setDialog(undefined)}
        />
      )}
      {dialog === 'swap' && (
        <ExercisePicker
          title="Trocar exercício"
          exercises={[...exercises.values()]}
          current={exercises.get(exercise)}
          onPick={(id) => {
            setDialog(undefined)
            onSwap(id)
          }}
          onClose={() => setDialog(undefined)}
        />
      )}
    </>
  )
}

type AdviceProps = { suggestion: Suggestion | null | undefined; children: React.ReactNode }

/** O que fazer hoje e porquê. Sem sugestão, mostra só a última sessão (`children`). */
function Advice({ suggestion, children }: AdviceProps) {
  return (
    <section aria-label="Sugestão" className="num mt-1.5 leading-snug">
      <p>{children}</p>
      {suggestion && (
        <p>
          <strong>
            {suggestion.load
              ? `${ACTIONS[suggestion.action]}: ${formatDecimal(suggestion.load)} kg.`
              : 'Mais repetições.'}
          </strong>{' '}
          {suggestion.reason}
        </p>
      )}
      {suggestion?.stalled && (
        <p className="mt-1 font-bold">
          As reps desceram em 2 sessões seguidas com esta carga. Revê o descanso, o sono e a
          alimentação antes de mudares o treino.
        </p>
      )}
    </section>
  )
}

type RestProps = LogProps & { upcoming?: { next: string; detail: string } }

/** Conta desde a última série registada, por isso resiste ao ecrã bloqueado e a recarregar. */
function RestControl({ logs, items, rest, onRest, upcoming }: RestProps) {
  const [now, setNow] = useState(Date.now)
  const resting = useRef(false)
  const latest = logs.findLast((log) => log.set_type === 'work')
  const choice = rest.set === latest?.id ? rest : {}

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const wanted = items.find((item) => item.exercise === latest?.exercise)?.plan?.rest_seconds
  const total = (wanted ?? 0) + (choice.extra ?? 0)
  const elapsed = latest
    ? Math.max(0, Math.floor((now - Date.parse(latest.performed_at)) / 1000))
    : 0
  const active = Boolean(latest && wanted && upcoming && !choice.skipped && elapsed < total)

  useEffect(() => {
    if (resting.current && !active && !choice.skipped) navigator.vibrate?.([120, 80, 120])
    resting.current = active
  }, [active, choice.skipped])

  if (!latest || !wanted || !upcoming || choice.skipped || elapsed > 15 * 60) return null
  const choose = (changes: RestChoice) => onRest({ ...choice, set: latest.id, ...changes })
  if (!active)
    return (
      <p role="status" className="text-center font-bold">
        Descanso feito. Próxima série.
      </p>
    )
  if (choice.hidden)
    return (
      <button
        type="button"
        onClick={() => choose({ hidden: false })}
        className="num min-h-11 text-center font-bold underline underline-offset-4"
      >
        A descansar: {clock(total - elapsed)}
      </button>
    )
  return (
    <Rest
      key={latest.id}
      elapsed={elapsed}
      total={total}
      {...upcoming}
      onMore={() => choose({ extra: (choice.extra ?? 0) + 30 })}
      onSkip={() => choose({ skipped: true })}
      onHide={() => choose({ hidden: true })}
    />
  )
}
