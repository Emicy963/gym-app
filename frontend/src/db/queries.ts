import Dexie from 'dexie'

import { valuesOf, weekAverage, type Weighing } from '../lib/body'
import { addDays } from '../lib/dates'
import { nextReview, type Pace, paceOn } from '../lib/nutrition'
import { suggestNext } from '../lib/progression'
import {
  type BodyMetric,
  type GymDb,
  MEASURES,
  type NutritionTarget,
  type Phase,
  type PlannedExercise,
  type Program,
  type Session,
  type SetLog,
} from './db'

export interface Performance {
  session: Session
  sets: SetLog[]
}

/** As sessões em que o exercício foi feito, só com as séries de trabalho. A mais recente primeiro. */
export async function exerciseHistory(
  db: GymDb,
  exercise: number,
  /** Só as sessões anteriores a esta. */
  current?: Session,
): Promise<Performance[]> {
  const logs = await db.sets
    .where('[exercise+performed_at]')
    .between([exercise, Dexie.minKey], [exercise, Dexie.maxKey])
    .filter((set) => !set.deleted_at && set.set_type === 'work')
    .toArray()
  const bySession = new Map<string, SetLog[]>()
  for (const set of logs) {
    const sets = bySession.get(set.session)
    if (sets) sets.push(set)
    else bySession.set(set.session, [set])
  }
  const sessions = await db.sessions.bulkGet([...bySession.keys()])
  return sessions
    .filter((session) => session !== undefined)
    .filter(
      (session) =>
        !session.deleted_at &&
        (!current || Date.parse(session.started_at) < Date.parse(current.started_at)),
    )
    .toSorted((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))
    .map((session) => ({
      session,
      sets: bySession.get(session.id)!.toSorted((a, b) => a.set_number - b.set_number),
    }))
}

/** Os treinos terminados, com as séries de trabalho de cada um. O mais recente primeiro. */
export async function trainingHistory(db: GymDb): Promise<Performance[]> {
  const [sessions, logs] = await Promise.all([
    db.sessions.orderBy('started_at').reverse().toArray(),
    db.sets.filter((set) => !set.deleted_at && set.set_type === 'work').toArray(),
  ])
  const history = new Map(
    sessions
      .filter((session) => session.ended_at && !session.deleted_at)
      .map((session) => [session.id, { session, sets: [] as SetLog[] }]),
  )
  // Pelo número e só depois pela hora: corrigir uma série antiga não a tira do sítio.
  for (const set of logs.toSorted(
    (a, b) => a.set_number - b.set_number || a.performed_at.localeCompare(b.performed_at),
  ))
    history.get(set.session)?.sets.push(set)
  return [...history.values()]
}

/** Tira os dias em que o plano pede outra faixa de reps: as cargas não se comparam. */
export function sameRange(
  history: Performance[],
  programs: Program[],
  exercise: number,
  plan: PlannedExercise,
): Performance[] {
  const days = new Map(programs.flatMap((p) => p.days).map((day) => [day.id, day]))
  return history.filter(({ session }) => {
    const then = days
      .get(session.training_day ?? -1)
      ?.exercises.find((planned) => planned.exercise === exercise)
    return !then || (then.rep_min === plan.rep_min && then.rep_max === plan.rep_max)
  })
}

/** A sugestão para hoje e a sessão em que se baseia. */
export async function suggestionFor(
  db: GymDb,
  exercise: number,
  plan: PlannedExercise | null,
  current?: Session,
) {
  const [history, programs] = await Promise.all([
    exerciseHistory(db, exercise, current),
    db.programs.toArray(),
  ])
  const comparable = plan ? sameRange(history, programs, exercise, plan) : history
  return {
    last: (comparable[0] ?? history[0])?.sets ?? [],
    suggestion:
      plan &&
      suggestNext(
        comparable.map((each) => each.sets),
        plan,
      ),
  }
}

/** Um registo por dia, do mais antigo para o mais recente. */
export async function bodyHistory(db: GymDb): Promise<BodyMetric[]> {
  const days = new Map<string, BodyMetric>()
  const rows = (await db.metrics.toArray()).filter((row) => !row.deleted_at)
  // Se dois dispositivos mediram no mesmo dia, junta-os; no mesmo campo, ganha o mais recente.
  for (const row of rows.toSorted((a, b) =>
    a.client_updated_at.localeCompare(b.client_updated_at),
  )) {
    const merged = { ...row }
    for (const measure of MEASURES) merged[measure] ??= days.get(row.date)?.[measure] ?? null
    days.set(row.date, merged)
  }
  return [...days.values()].toSorted((a, b) => a.date.localeCompare(b.date))
}

export interface NutritionStatus {
  /** A fase em curso e a meta em vigor. */
  phase?: Phase
  target?: NutritionTarget
  /** Dia da próxima revisão; `due` quando já chegou. */
  reviewOn?: string
  due: boolean
  /** Só com duas semanas inteiras dentro da fase. */
  pace: Pace | null
  /** Média de 7 dias. */
  weight: number | null
  weighings: Weighing[]
  /** Todas as decisões, da mais recente para a mais antiga. */
  history: { phase: Phase; target: NutritionTarget }[]
  /** Uma fase nova não pode apagar as anteriores. */
  earliestStart?: string
}

export async function nutritionStatus(db: GymDb, today: string): Promise<NutritionStatus> {
  const [allPhases, allTargets, days] = await Promise.all([
    db.phases.toArray(),
    db.targets.toArray(),
    bodyHistory(db),
  ])
  const weighings = valuesOf(days, 'weight_kg')
  const phases = allPhases
    .filter((row) => !row.deleted_at)
    .toSorted((a, b) => b.start_date.localeCompare(a.start_date))
  const byId = new Map(phases.map((row) => [row.id, row]))
  const history = allTargets
    .filter((row) => !row.deleted_at && byId.has(row.phase))
    .toSorted(
      (a, b) =>
        b.date.localeCompare(a.date) || b.client_updated_at.localeCompare(a.client_updated_at),
    )
    .map((target) => ({ phase: byId.get(target.phase)!, target }))

  const phase = phases.find(
    (row) => row.start_date <= today && (!row.end_date || row.end_date >= today),
  )
  const own = history.filter((row) => row.phase === phase).map((row) => row.target)
  const reviewOn = phase && own.length ? nextReview(phase, own[0]) : undefined
  const earlier = phases.find((row) => row.start_date < today)
  return {
    phase,
    target: own.find((row) => row.accepted),
    reviewOn,
    due: reviewOn !== undefined && reviewOn <= today,
    pace: phase && phase.start_date <= addDays(today, -20) ? paceOn(weighings, today) : null,
    weight: weekAverage(weighings, today),
    weighings,
    history,
    earliestStart: earlier && addDays(earlier.start_date, 1),
  }
}

const swapsKey = (sessionId: string) => `swaps:${sessionId}`

/** Trocas de exercício de uma sessão. Só locais: ao servidor interessa o que foi feito. */
export async function readSwaps(db: GymDb, sessionId: string): Promise<Record<number, number>> {
  const saved = await db.meta.get(swapsKey(sessionId))
  return saved ? (JSON.parse(saved.value) as Record<number, number>) : {}
}

export async function swapExercise(db: GymDb, sessionId: string, slot: number, exercise: number) {
  await db.transaction('rw', db.meta, async () => {
    const swaps = { ...(await readSwaps(db, sessionId)), [slot]: exercise }
    await db.meta.put({ key: swapsKey(sessionId), value: JSON.stringify(swaps) })
  })
}
