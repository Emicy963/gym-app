import type { SetLog } from '../db/db'
import type { Performance } from '../db/queries'

/** Separa as séries de cada sessão por músculo, exercício, etc. Mantém a ordem das sessões. */
export function groupHistory<K>(
  history: Performance[],
  keyOf: (set: SetLog) => K | undefined,
): Map<K, Performance[]> {
  const groups = new Map<K, Performance[]>()
  for (const { session, sets } of history) {
    for (const set of sets) {
      const key = keyOf(set)
      if (key === undefined) continue
      const group = groups.get(key) ?? []
      groups.set(key, group)
      const last = group.at(-1)
      if (last?.session === session) last.sets.push(set)
      else group.push({ session, sets: [set] })
    }
  }
  return groups
}
