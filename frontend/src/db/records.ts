/** Única via de escrita local do que se sincroniza: marca sempre o que falta enviar. */
import { addDays } from '../lib/dates'
import type { GymDb, Measures, NutritionTarget, Phase, Session, SetLog, Synced } from './db'

type Managed = keyof Synced
export type NewSession = Omit<Session, Managed>
export type NewSet = Omit<SetLog, Managed>

/** Cresce sempre, mesmo que o relógio recue: senão a correção pareceria mais antiga. */
export function nextTimestamp(previous?: string): string {
  const floor = previous ? Date.parse(previous) + 1 : 0
  return new Date(Math.max(Date.now(), floor)).toISOString()
}

const fresh = () => ({
  id: crypto.randomUUID() as string,
  client_updated_at: nextTimestamp(),
  deleted_at: null,
  sync: 'dirty' as const,
})

export async function addSession(db: GymDb, data: NewSession): Promise<string> {
  return db.sessions.add({ ...data, ...fresh() })
}

export async function addSet(db: GymDb, data: NewSet): Promise<string> {
  return db.sets.add({ ...data, ...fresh() })
}

export async function updateSession(db: GymDb, id: string, changes: Partial<NewSession>) {
  await db.sessions.where({ id }).modify((row) => {
    Object.assign(row, changes, touch(row))
  })
}

export async function updateSet(db: GymDb, id: string, changes: Partial<NewSet>) {
  await db.sets.where({ id }).modify((row) => {
    Object.assign(row, changes, touch(row))
  })
}

export async function deleteSet(db: GymDb, id: string) {
  await db.sets.where({ id }).modify((row) => {
    Object.assign(row, touch(row), { deleted_at: new Date().toISOString() })
  })
}

/** Tira a linha `index` e recua o número das seguintes, para não ficar um buraco. */
export async function removeRow(db: GymDb, rows: (SetLog | undefined)[], index: number) {
  await db.transaction('rw', db.sets, async () => {
    const removed = rows[index]
    if (removed) await deleteSet(db, removed.id)
    for (const [i, log] of rows.entries()) {
      if (i > index && log && log.set_number !== i) await updateSet(db, log.id, { set_number: i })
    }
  })
}

export async function deleteSession(db: GymDb, id: string) {
  await db.transaction('rw', db.sessions, db.sets, async () => {
    const deleted_at = new Date().toISOString()
    await db.sessions.where({ id }).modify((row) => {
      Object.assign(row, touch(row), { deleted_at })
    })
    await db.sets.where({ session: id }).modify((row) => {
      if (!row.deleted_at) Object.assign(row, touch(row), { deleted_at })
    })
  })
}

/** Guarda o que foi medido num dia. Sem nenhum valor, apaga o registo. */
export async function saveMetrics(db: GymDb, date: string, values: Measures) {
  await db.transaction('rw', db.metrics, async () => {
    const [first, ...repeated] = (await db.metrics.where({ date }).toArray()).filter(
      (row) => !row.deleted_at,
    )
    const empty = Object.values(values).every((value) => value === null)
    if (!first) {
      if (!empty) await db.metrics.add({ ...values, date, ...fresh() })
      return
    }
    // Dois dispositivos sem rede podem ter criado o mesmo dia: fica só um.
    const extra = empty ? [first, ...repeated] : repeated
    const deleted_at = new Date().toISOString()
    for (const row of extra) await db.metrics.put({ ...row, ...touch(row), deleted_at })
    if (!empty) await db.metrics.put({ ...first, ...values, ...touch(first) })
  })
}

export type NewPhase = Omit<Phase, Managed>
export type NewTarget = Omit<NutritionTarget, Managed | 'phase'>

/** Começa uma fase. A anterior acaba na véspera; uma que tenha começado no mesmo dia sai. */
export async function startPhase(db: GymDb, phase: NewPhase, target: NewTarget) {
  await db.transaction('rw', db.phases, db.targets, async () => {
    await endPhase(db, addDays(phase.start_date, -1))
    const id = await db.phases.add({ ...phase, ...fresh() })
    await addTarget(db, id, target)
  })
}

/** Nenhuma fase passa do dia `last`. As que só começariam depois apagam-se, com as metas. */
export async function endPhase(db: GymDb, last: string) {
  await db.transaction('rw', db.phases, db.targets, async () => {
    const deleted_at = new Date().toISOString()
    for (const phase of await db.phases.filter((row) => !row.deleted_at).toArray()) {
      if (phase.start_date > last) {
        await db.phases.put({ ...phase, ...touch(phase), deleted_at })
        await db.targets.where({ phase: phase.id }).modify((row) => {
          Object.assign(row, touch(row), { deleted_at })
        })
      } else if (!phase.end_date || phase.end_date > last) {
        await db.phases.put({ ...phase, ...touch(phase), end_date: last })
      }
    }
  })
}

export async function addTarget(db: GymDb, phase: string, target: NewTarget) {
  await db.targets.add({ ...target, phase, ...fresh() })
}

const touch = (row: Synced) => ({
  client_updated_at: nextTimestamp(row.client_updated_at),
  sync: 'dirty' as const,
  errors: undefined,
})
