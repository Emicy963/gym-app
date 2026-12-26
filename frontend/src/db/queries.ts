import Dexie from 'dexie'

import type { GymDb, SetLog } from './db'

/** Séries de trabalho da última sessão em que este exercício foi feito, antes de `before`. */
export async function lastPerformance(
  db: GymDb,
  exercise: number,
  sessionId: string,
  before: string,
): Promise<SetLog[]> {
  const counts = (set: SetLog) =>
    !set.deleted_at && set.set_type === 'work' && set.session !== sessionId
  const latest = await db.sets
    .where('[exercise+performed_at]')
    .between([exercise, Dexie.minKey], [exercise, before])
    .reverse()
    .filter(counts)
    .first()
  if (!latest) return []
  const sets = await db.sets.where({ session: latest.session }).toArray()
  return sets
    .filter((set) => counts(set) && set.exercise === exercise)
    .toSorted((a, b) => a.set_number - b.set_number)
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
