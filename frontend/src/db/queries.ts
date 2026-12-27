import Dexie from 'dexie'

import { suggestNext } from '../lib/progression'
import {
  type BodyMetric,
  type GymDb,
  MEASURES,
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
