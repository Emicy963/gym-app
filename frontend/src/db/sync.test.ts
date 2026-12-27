import 'fake-indexeddb/auto'

import Dexie from 'dexie'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { GymDb, MEASURES, type Measures, type PlannedExercise, type Program, type SetType } from './db'
import { bodyHistory, exerciseHistory, nutritionStatus, sameRange } from './queries'
import {
  addSession,
  addSet,
  addTarget,
  deleteSession,
  deleteSet,
  endPhase,
  nextTimestamp,
  removeRow,
  saveMetrics,
  startPhase,
  updateSet,
} from './records'
import { fromServer, pull, push, startSync, type SyncStatus } from './sync'

type Item = Record<string, unknown> & { id: string; client_updated_at: string }

/** Servidor em memória com as mesmas regras do backend. */
class FakeServer {
  sessions = new Map<string, Item>()
  sets = new Map<string, Item>()
  metrics = new Map<string, Item>()
  phases = new Map<string, Item>()
  targets = new Map<string, Item>()
  mode: 'ok' | 'offline' | 'expired' | 'down' = 'ok'
  posts = 0
  duringPost: () => Promise<unknown> = async () => undefined

  fetch = async (url: string, init: RequestInit) => {
    if (this.mode === 'offline') throw new TypeError('Failed to fetch')
    if (this.mode === 'expired') return Response.json({}, { status: 401 })
    if (this.mode === 'down') return new Response('Bad gateway', { status: 502 })
    if (!url.includes('/sync/')) return Response.json([])
    if (init.method === 'GET') {
      return Response.json({
        cursor: '2026-12-01T19:00:00+01:00',
        sessions: [...this.sessions.values()],
        sets: [...this.sets.values()],
        metrics: [...this.metrics.values()],
        phases: [...this.phases.values()],
        targets: [...this.targets.values()],
      })
    }
    this.posts++
    const body = JSON.parse(init.body as string) as Record<
      'sessions' | 'sets' | 'metrics' | 'phases' | 'targets',
      Item[]
    >
    await this.duringPost()
    return Response.json({
      sessions: body.sessions.map((item) => this.upsert(this.sessions, item)),
      metrics: body.metrics.map((item) => this.upsert(this.metrics, item)),
      phases: body.phases.map((item) => this.upsert(this.phases, item)),
      targets: body.targets.map((item) =>
        this.phases.has(item.phase as string)
          ? this.upsert(this.targets, item)
          : { id: item.id, status: 'rejected', errors: { phase: ['desconhecida'] } },
      ),
      sets: body.sets.map((item) =>
        this.sessions.has(item.session as string) && (item.reps as number) >= 0
          ? this.upsert(this.sets, item)
          : { id: item.id, status: 'rejected', errors: { reps: ['inválido'] } },
      ),
    })
  }

  upsert(table: Map<string, Item>, item: Item) {
    const current = table.get(item.id)
    if (current && Date.parse(current.client_updated_at) > Date.parse(item.client_updated_at))
      return { id: item.id, status: 'stale', current }
    table.set(item.id, item)
    return { id: item.id, status: 'applied' }
  }
}

let server: FakeServer
let db: GymDb
let userId = 0

const SESSION = {
  training_day: null,
  name: 'Pull',
  date: '2026-12-01',
  started_at: '2026-12-01T18:00:00.000Z',
  ended_at: null,
}
const SET = {
  exercise: 1,
  set_number: 1,
  load_kg: 47.5,
  reps: 10,
  rir: 2,
  set_type: 'work' as SetType,
  performed_at: '2026-12-01T18:05:00.000Z',
}

beforeEach(() => {
  server = new FakeServer()
  db = new GymDb(++userId)
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => server.fetch(url, init))
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal(
    'document',
    Object.assign(new EventTarget(), { cookie: 'csrftoken=abc', visibilityState: 'visible' }),
  )
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})

afterEach(async () => {
  vi.useRealTimers()
  await db.delete()
})

async function workout() {
  const session = await addSession(db, SESSION)
  return { session, set: await addSet(db, { ...SET, session }) }
}

test('envia sessões e séries e deixa de as considerar por enviar', async () => {
  const { session, set } = await workout()
  expect(await db.countUnsynced()).toBe(2)
  await push(db, userId)
  expect(server.sessions.has(session) && server.sets.has(set)).toBe(true)
  expect(await db.countUnsynced()).toBe(0)
  expect(server.sets.get(set)).not.toHaveProperty('sync')
})

test('sem rede, nada se perde e o reenvio não duplica', async () => {
  await workout()
  server.mode = 'offline'
  await expect(push(db, userId)).rejects.toThrow()
  expect(await db.countUnsynced()).toBe(2)

  // O servidor grava, mas a resposta perde-se.
  server.mode = 'ok'
  server.duringPost = async () => {
    server.duringPost = async () => undefined
    throw new TypeError('ligação perdida')
  }
  await expect(push(db, userId)).rejects.toThrow()
  await push(db, userId)
  expect(server.sets.size).toBe(1)
  expect(await db.countUnsynced()).toBe(0)
})

test('uma alteração feita durante o envio não se perde', async () => {
  const { set } = await workout()
  server.duringPost = async () => {
    server.duringPost = async () => undefined
    await updateSet(db, set, { reps: 12 })
  }
  await push(db, userId)
  expect(server.sets.get(set)?.reps).toBe(12)
  expect((await db.sets.get(set))?.sync).toBe('synced')
  expect(server.posts).toBe(2)
})

test('uma versão mais recente no servidor substitui a local', async () => {
  const { set } = await workout()
  await push(db, userId)
  const remote = { ...server.sets.get(set)!, reps: 6, client_updated_at: '2999-01-01T00:00:00Z' }
  server.sets.set(set, remote)
  await updateSet(db, set, { reps: 12 })
  await push(db, userId)
  expect(await db.sets.get(set)).toMatchObject({ reps: 6, sync: 'synced' })
})

test('uma série recusada fica visível, não trava as outras e pode ser corrigida', async () => {
  const { session, set } = await workout()
  const bad = await addSet(db, { ...SET, session, reps: -1 })
  await push(db, userId)
  expect((await db.sets.get(set))?.sync).toBe('synced')
  expect(await db.sets.get(bad)).toMatchObject({ sync: 'rejected', errors: { reps: ['inválido'] } })
  expect(await db.countUnsynced()).toBe(1)
  await updateSet(db, bad, { reps: 8 })
  await push(db, userId)
  expect(await db.countUnsynced()).toBe(0)
})

test('receber nunca substitui o que está por enviar ou foi recusado', async () => {
  const { session, set } = await workout()
  await push(db, userId)
  await updateSet(db, set, { reps: 12 })
  await pull(db, userId)
  expect((await db.sets.get(set))?.reps).toBe(12)

  server.sessions.set('outra', { ...server.sessions.get(session)!, id: 'outra' })
  await pull(db, userId)
  expect((await db.sessions.get('outra'))?.sync).toBe('synced')
  expect((await db.meta.get('cursor'))?.value).toBe('2026-12-01T19:00:00+01:00')
})

test('normaliza fuso e carga vindos do servidor', () => {
  const row = fromServer({ performed_at: '2026-12-01T19:05:00+01:00', load_kg: '47.50' })
  expect(row).toMatchObject({ performed_at: '2026-12-01T18:05:00.000Z', load_kg: 47.5 })
})

test('apagar é marcar, e apagar a sessão apaga as suas séries', async () => {
  const { session, set } = await workout()
  await deleteSet(db, set)
  const other = await addSet(db, { ...SET, session })
  await deleteSession(db, session)
  await push(db, userId)
  expect(server.sessions.get(session)?.deleted_at).toBeTruthy()
  expect(server.sets.get(set)?.deleted_at).toBeTruthy()
  expect(server.sets.get(other)?.deleted_at).toBeTruthy()
})

test('o carimbo cresce mesmo que o relógio recue', () => {
  expect(nextTimestamp('2999-01-01T00:00:00.000Z')).toBe('2999-01-01T00:00:00.001Z')
})

test('mais de 500 itens seguem em vários lotes', async () => {
  const session = await addSession(db, SESSION)
  await Promise.all(Array.from({ length: 600 }, () => addSet(db, { ...SET, session })))
  await push(db, userId)
  expect(server.posts).toBe(2)
  expect(server.sets.size).toBe(600)
})

test('startSync envia sozinho, avisa da sessão expirada e recupera ao voltar a rede', async () => {
  let status: SyncStatus = 'idle'
  const sync = startSync(db, userId, (next) => (status = next))
  try {
    await vi.waitFor(() => expect(status).toBe('idle'))
    await workout()
    await vi.waitFor(async () => expect(await db.countUnsynced()).toBe(0))

    server.mode = 'expired'
    await workout()
    await vi.waitFor(() => expect(status).toBe('expired'))
    expect(await db.countUnsynced()).toBe(2)

    server.mode = 'down'
    void sync.syncNow()
    await vi.waitFor(() => expect(status).toBe('offline'))
    server.mode = 'ok'
    window.dispatchEvent(new Event('online'))
    await vi.waitFor(async () => expect(await db.countUnsynced()).toBe(0))
    expect(server.sets.size).toBe(2)
  } finally {
    sync.stop()
  }
})

test('o histórico ignora aquecimentos, preparatórias, apagadas, a própria sessão e as futuras', async () => {
  const at = (day: number) => `2026-12-0${day}T18:00:00.000Z`
  const add = async (day: number, changes: Partial<typeof SET> = {}) => {
    const session = await addSession(db, { ...SESSION, started_at: at(day) })
    await addSet(db, { ...SET, session, performed_at: at(day), ...changes })
    return session
  }
  await add(1, { reps: 8 })
  const second = await add(2, { reps: 9 })
  await addSet(db, { ...SET, session: second, set_number: 2, reps: 7, performed_at: at(2) })
  await addSet(db, { ...SET, session: second, set_type: 'warmup', performed_at: at(2) })
  await add(3, { set_type: 'feeder' })
  await deleteSession(db, await add(4))
  await add(5, { exercise: 2 })
  const current = await add(6)
  await add(7)
  const history = await exerciseHistory(db, 1, await db.sessions.get(current))
  expect(history.map(({ sets }) => sets.map((set) => set.reps))).toEqual([[9, 7], [8]])
  expect(await exerciseHistory(db, 99)).toEqual([])
  expect(await exerciseHistory(db, 1)).toHaveLength(4)
})

test('só se comparam os dias com a mesma faixa de reps', async () => {
  const plan = (rep_min: number, rep_max: number) =>
    ({ exercise: 1, rep_min, rep_max }) as PlannedExercise
  const programs = [
    { days: [{ id: 1, exercises: [plan(6, 8)] }, { id: 2, exercises: [plan(12, 15)] }] },
  ] as Program[]
  for (const training_day of [1, 2, 3, null]) {
    const session = await addSession(db, { ...SESSION, training_day })
    await addSet(db, { ...SET, session })
  }
  const same = sameRange(await exerciseHistory(db, 1), programs, 1, plan(6, 8))
  // O dia 3 já não existe em nenhum programa: conta, por não se saber a faixa.
  expect(same.map(({ session }) => session.training_day).toSorted()).toEqual([1, 3, null])
})

test('remover uma linha apaga a série e renumera as seguintes', async () => {
  const session = await addSession(db, SESSION)
  for (const set_number of [1, 2, 4]) await addSet(db, { ...SET, session, set_number, reps: set_number })
  const logs = await db.sets.orderBy('[exercise+performed_at]').toArray()
  const byNumber = (n: number) => logs.find((log) => log.set_number === n)
  await removeRow(db, [byNumber(1), byNumber(2), undefined, byNumber(4)], 1)
  const left = (await db.sets.toArray()).filter((log) => !log.deleted_at)
  expect(left.map((log) => [log.reps, log.set_number]).toSorted()).toEqual([
    [1, 1],
    [4, 3],
  ])
})

const measured = (values: Partial<Measures>) =>
  ({ ...Object.fromEntries(MEASURES.map((measure) => [measure, null])), ...values }) as Measures

test('uma medição por dia: corrige, envia-se e, vazia, apaga-se', async () => {
  await saveMetrics(db, '2026-12-01', measured({ weight_kg: 82.4 }))
  await push(db, userId)
  await saveMetrics(db, '2026-12-01', measured({ weight_kg: 82, waist_cm: 81.5 }))
  expect(await db.countUnsynced()).toBe(1)
  await push(db, userId)
  expect([...server.metrics.values()]).toMatchObject([{ weight_kg: 82, waist_cm: 81.5 }])

  await saveMetrics(db, '2026-12-01', measured({}))
  await saveMetrics(db, '2026-12-02', measured({}))
  await push(db, userId)
  expect(server.metrics.size).toBe(1)
  expect([...server.metrics.values()][0].deleted_at).toBeTruthy()
  expect(await bodyHistory(db)).toEqual([])
})

test('o mesmo dia medido em dois aparelhos junta-se, e guardar deixa só um', async () => {
  const other = { deleted_at: null, date: '2026-12-01' }
  const [old, recent] = ['2026-12-01T07:00:00Z', '2026-12-01T08:00:00Z']
  server.metrics.set('b', { ...other, ...measured({ weight_kg: 82 }), id: 'b', client_updated_at: recent })
  server.metrics.set('a', {
    ...other,
    ...measured({ weight_kg: 83, arm_left_cm: 40 }),
    id: 'a',
    client_updated_at: old,
  })
  await pull(db, userId)
  expect(await bodyHistory(db)).toMatchObject([{ weight_kg: 82, arm_left_cm: 40 }])
  await saveMetrics(db, '2026-12-01', measured({ weight_kg: 82, arm_left_cm: 40 }))
  expect((await db.metrics.toArray()).filter((row) => !row.deleted_at)).toHaveLength(1)
  expect(await bodyHistory(db)).toMatchObject([{ weight_kg: 82, arm_left_cm: 40 }])
})

const PHASE = {
  kind: 'cut' as const,
  end_date: null,
  rate_min: -1,
  rate_max: -0.5,
  resting_kcal: 1850,
}
const TARGET = {
  kcal: 2300,
  protein_g: 185,
  fat_g: 65,
  carbs_g: 245,
  reason: 'start' as const,
  accepted: true,
  weekly_change_kg: null,
}
const start = (date: string) =>
  startPhase(db, { ...PHASE, start_date: date }, { ...TARGET, date })

test('uma fase nova acaba a anterior na véspera, e uma do mesmo dia substitui-a', async () => {
  await start('2026-12-01')
  await start('2026-12-20')
  await start('2026-12-20')
  const phases = (await db.phases.toArray()).filter((row) => !row.deleted_at)
  expect(phases.map((row) => [row.start_date, row.end_date]).toSorted()).toEqual([
    ['2026-12-01', '2026-12-19'],
    ['2026-12-20', null],
  ])
  const status = await nutritionStatus(db, '2026-12-20')
  expect(status.history).toHaveLength(2)
  expect(status.earliestStart).toBe('2026-12-02')
  await push(db, userId)
  expect(await db.countUnsynced()).toBe(0)
  expect(server.targets.size).toBe(3)

  await endPhase(db, '2026-12-24')
  expect((await nutritionStatus(db, '2026-12-25')).phase).toBeUndefined()
  expect((await nutritionStatus(db, '2026-12-25')).history).toHaveLength(2)
})

test('uma proposta recusada não muda a meta, mas adia a revisão', async () => {
  await start('2026-12-01')
  const { phase, reviewOn } = await nutritionStatus(db, '2026-12-22')
  expect(reviewOn).toBe('2026-12-22')
  const refused = { ...TARGET, kcal: 2150, reason: 'above' as const, accepted: false }
  await addTarget(db, phase!.id, { ...refused, date: '2026-12-22' })
  expect(await nutritionStatus(db, '2026-12-22')).toMatchObject({
    target: { kcal: 2300 },
    due: false,
    reviewOn: '2027-01-05',
  })
})

test('ao atualizar a app, volta a receber tudo e mantém o que estava por enviar', async () => {
  const old = new Dexie('gym-9998')
  old.version(2).stores({
    sessions: 'id, sync, started_at',
    sets: 'id, sync, session, [exercise+performed_at]',
    exercises: 'id',
    programs: 'id',
    meta: 'key',
  })
  await old.table('meta').add({ key: 'cursor', value: 'x' })
  await old.table('sets').add({ ...SET, id: 'a', sync: 'dirty' })
  old.close()
  const upgraded = new GymDb(9998)
  expect(await upgraded.meta.get('cursor')).toBeUndefined()
  expect(await upgraded.countUnsynced()).toBe(1)
  upgraded.close()
})

test('as séries guardadas pela versão anterior mantêm o tipo', async () => {
  const old = new Dexie('gym-9999')
  old.version(1).stores({
    sessions: 'id, sync, started_at',
    sets: 'id, sync, session, [exercise+performed_at]',
    exercises: 'id',
    programs: 'id',
    meta: 'key',
  })
  const { set_type: _type, ...set } = SET
  await old.table('sets').bulkAdd([
    { ...set, id: 'a', sync: 'dirty', is_warmup: true },
    { ...set, id: 'b', sync: 'dirty', is_warmup: false },
  ])
  old.close()
  const upgraded = new GymDb(9999)
  expect((await upgraded.sets.toArray()).map((s) => [s.set_type, 'is_warmup' in s])).toEqual([
    ['warmup', false],
    ['work', false],
  ])
  upgraded.close()
})
