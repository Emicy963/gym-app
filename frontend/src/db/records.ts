/** Única via de escrita local de sessões e séries: marca sempre o que falta enviar. */
import type { GymDb, Session, SetLog } from './db'

type Managed = 'id' | 'client_updated_at' | 'deleted_at' | 'sync' | 'errors'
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

const touch = (row: Session | SetLog) => ({
  client_updated_at: nextTimestamp(row.client_updated_at),
  sync: 'dirty' as const,
  errors: undefined,
})
