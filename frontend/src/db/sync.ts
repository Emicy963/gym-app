/** Lado do cliente do protocolo descrito em backend/training/sync.py. */
import { liveQuery, type Table } from 'dexie'

import { api, ApiError, isUnreachable } from '../lib/api'
import { type Exercise, type GymDb, MEASURES, type Program, type Synced } from './db'

const MAX_ITEMS = 500
const RETRY_MS = 30_000

type Result =
  | { status: 'applied' }
  | { status: 'stale'; current: Record<string, unknown> }
  | { status: 'rejected'; errors: unknown }

const DATE_FIELDS = ['client_updated_at', 'deleted_at', 'started_at', 'ended_at', 'performed_at']
const NUMBER_FIELDS = ['load_kg', ...MEASURES, 'rate_min', 'rate_max', 'weekly_change_kg']

/** O servidor responde com o fuso de Luanda e os decimais em texto; cá dentro é UTC e número. */
export function fromServer<T extends Synced>(item: Record<string, unknown>): T {
  const row: Record<string, unknown> = { ...item, sync: 'synced' }
  for (const field of DATE_FIELDS) {
    if (typeof row[field] === 'string') row[field] = new Date(row[field]).toISOString()
  }
  for (const field of NUMBER_FIELDS) {
    if (typeof row[field] === 'string') row[field] = Number(row[field])
  }
  return row as unknown as T
}

function toServer({ sync: _sync, errors: _errors, ...item }: Synced) {
  return item
}

export async function push(db: GymDb, userId: number): Promise<void> {
  for (;;) {
    const batch: Record<string, Synced[]> = {}
    let room = MAX_ITEMS
    for (const table of db.synced) {
      batch[table.name] = await table.where({ sync: 'dirty' }).limit(room).toArray()
      room -= batch[table.name].length
    }
    if (room === MAX_ITEMS) return

    const results = await api<Record<string, Result[]>>('POST', 'sync/', {
      userId,
      body: Object.fromEntries(
        Object.entries(batch).map(([name, rows]) => [name, rows.map(toServer)]),
      ),
    })
    await db.transaction('rw', db.synced, async () => {
      for (const table of db.synced) await settle(table, batch[table.name], results[table.name])
    })
  }
}

async function settle(table: Table<Synced, string>, sent: Synced[], results: Result[]) {
  for (const [index, item] of sent.entries()) {
    const local = await table.get(item.id)
    // Mudou enquanto o pedido ia a caminho: continua por enviar.
    if (!local || local.client_updated_at !== item.client_updated_at) continue
    const result = results[index]
    if (result.status === 'stale') await table.put(fromServer(result.current))
    else if (result.status === 'applied') await table.put({ ...local, sync: 'synced' })
    else await table.put({ ...local, sync: 'rejected', errors: result.errors })
  }
}

export async function pull(db: GymDb, userId: number): Promise<void> {
  const cursor = (await db.meta.get('cursor'))?.value
  const query = cursor ? `?${new URLSearchParams({ since: cursor })}` : ''
  type Items = Record<string, unknown>[]
  const { cursor: next, ...changed } = await api<{ cursor: string } & Record<string, unknown>>(
    'GET',
    `sync/${query}`,
    { userId },
  )
  await db.transaction('rw', [...db.synced, db.meta], async () => {
    for (const table of db.synced) {
      await merge(table, (changed[table.name] as Items).map(fromServer<Synced>))
    }
    await db.meta.put({ key: 'cursor', value: next })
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
async function merge(table: Table<Synced, string>, rows: Synced[]) {
  const locals = await table.bulkGet(rows.map((row) => row.id))
  await table.bulkPut(rows.filter((_, i) => (locals[i]?.sync ?? 'synced') === 'synced'))
}

/** Dá outra oportunidade aos recusados (por exemplo, depois de atualizar a app). */
async function requeueRejected(db: GymDb) {
  for (const table of db.synced) await table.where({ sync: 'rejected' }).modify({ sync: 'dirty' })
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
    let count = 0
    for (const table of db.synced) count += await table.where({ sync: 'dirty' }).count()
    return count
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
