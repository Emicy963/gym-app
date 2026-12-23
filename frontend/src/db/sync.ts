/** Lado do cliente do protocolo descrito em backend/training/sync.py. */
import { liveQuery, type Table } from 'dexie'

import { api, ApiError, isUnreachable } from '../lib/api'
import type { Exercise, GymDb, Program, Session, SetLog } from './db'

const MAX_ITEMS = 500
const RETRY_MS = 30_000

type Row = Session | SetLog
type Result =
  | { status: 'applied' }
  | { status: 'stale'; current: Record<string, unknown> }
  | { status: 'rejected'; errors: unknown }

const DATE_FIELDS = ['client_updated_at', 'deleted_at', 'started_at', 'ended_at', 'performed_at']

/** O servidor responde com o fuso de Luanda e a carga em texto; cá dentro é UTC e número. */
export function fromServer<T extends Row>(item: Record<string, unknown>): T {
  const row: Record<string, unknown> = { ...item, sync: 'synced' }
  for (const field of DATE_FIELDS) {
    if (typeof row[field] === 'string') row[field] = new Date(row[field]).toISOString()
  }
  if ('load_kg' in row) row.load_kg = Number(row.load_kg)
  return row as unknown as T
}

function toServer({ sync: _sync, errors: _errors, ...item }: Row) {
  return item
}

export async function push(db: GymDb, userId: number): Promise<void> {
  for (;;) {
    // As sessões vão primeiro: o servidor recusa séries de uma sessão que não conhece.
    const sessions = await db.sessions.where({ sync: 'dirty' }).limit(MAX_ITEMS).toArray()
    const room = MAX_ITEMS - sessions.length
    const sets = room ? await db.sets.where({ sync: 'dirty' }).limit(room).toArray() : []
    if (!sessions.length && !sets.length) return

    const results = await api<{ sessions: Result[]; sets: Result[] }>('POST', 'sync/', {
      userId,
      body: { sessions: sessions.map(toServer), sets: sets.map(toServer) },
    })
    await db.transaction('rw', db.sessions, db.sets, async () => {
      await settle(db.sessions, sessions, results.sessions)
      await settle(db.sets, sets, results.sets)
    })
  }
}

async function settle<T extends Row>(table: Table<T, string>, sent: T[], results: Result[]) {
  for (const [index, item] of sent.entries()) {
    const local = await table.get(item.id)
    // Mudou enquanto o pedido ia a caminho: continua por enviar.
    if (!local || local.client_updated_at !== item.client_updated_at) continue
    const result = results[index]
    if (result.status === 'stale') await table.put(fromServer<T>(result.current))
    else if (result.status === 'applied') await table.put({ ...local, sync: 'synced' })
    else await table.put({ ...local, sync: 'rejected', errors: result.errors })
  }
}

export async function pull(db: GymDb, userId: number): Promise<void> {
  const cursor = (await db.meta.get('cursor'))?.value
  const query = cursor ? `?${new URLSearchParams({ since: cursor })}` : ''
  type Pulled = Record<'sessions' | 'sets', Record<string, unknown>[]> & { cursor: string }
  const data = await api<Pulled>('GET', `sync/${query}`, { userId })
  await db.transaction('rw', db.sessions, db.sets, db.meta, async () => {
    await merge(db.sessions, data.sessions.map(fromServer<Session>))
    await merge(db.sets, data.sets.map(fromServer<SetLog>))
    await db.meta.put({ key: 'cursor', value: data.cursor })
  })

  const [exercises, programs] = await Promise.all([
    api<Exercise[]>('GET', 'exercises/', { userId }),
    api<Program[]>('GET', 'programs/', { userId }),
  ])
  await db.transaction('rw', db.exercises, db.programs, async () => {
    await db.exercises.clear()
    await db.exercises.bulkPut(exercises)
    await db.programs.clear()
    await db.programs.bulkPut(programs)
  })
}

/** Nunca substitui o que ainda não foi aceite pelo servidor. */
async function merge<T extends Row>(table: Table<T, string>, rows: T[]) {
  const locals = await table.bulkGet(rows.map((row) => row.id))
  await table.bulkPut(rows.filter((_, i) => (locals[i]?.sync ?? 'synced') === 'synced'))
}

/** Dá outra oportunidade aos recusados (por exemplo, depois de atualizar a app). */
async function requeueRejected(db: GymDb) {
  await db.sessions.where({ sync: 'rejected' }).modify({ sync: 'dirty' })
  await db.sets.where({ sync: 'rejected' }).modify({ sync: 'dirty' })
}

/** expired = é preciso voltar a entrar; os dados locais ficam à espera. */
export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'expired' | 'error'

export function startSync(db: GymDb, userId: number, onStatus: (status: SyncStatus) => void) {
  let running = false
  let queued: 'push' | 'full' | null = null
  let stopped = false
  let retry: ReturnType<typeof setTimeout> | undefined

  async function run(kind: 'push' | 'full'): Promise<void> {
    if (stopped) return
    if (running) {
      queued = queued === 'full' ? 'full' : kind
      return
    }
    running = true
    clearTimeout(retry)
    onStatus('syncing')
    let status: SyncStatus = 'idle'
    try {
      await push(db, userId)
      if (kind === 'full') await pull(db, userId)
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) status = 'expired'
      else status = isUnreachable(error) ? 'offline' : 'error'
      console.warn('Sincronização falhou', error)
    }
    running = false
    if (stopped) return
    onStatus(status)
    const next = queued
    queued = null
    if (status === 'idle' && next) await run(next)
    // Uma rede sem internet não dispara `online`, por isso também se tenta por tempo.
    else if (status === 'offline') retry = setTimeout(() => void run('full'), RETRY_MS)
  }

  const full = () => void run('full')
  const onVisible = () => {
    if (document.visibilityState === 'visible') full()
  }
  window.addEventListener('online', full)
  document.addEventListener('visibilitychange', onVisible)
  const pending = liveQuery(async () => {
    const sessions = await db.sessions.where({ sync: 'dirty' }).count()
    return sessions + (await db.sets.where({ sync: 'dirty' }).count())
  }).subscribe({
    next: (count) => {
      if (count) void run('push')
    },
  })
  const syncNow = () => requeueRejected(db).then(() => run('full'))
  void syncNow()

  return {
    syncNow,
    stop() {
      stopped = true
      clearTimeout(retry)
      pending.unsubscribe()
      window.removeEventListener('online', full)
      document.removeEventListener('visibilitychange', onVisible)
    },
  }
}
