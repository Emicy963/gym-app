import type { Session, SetLog } from '../db/db'
import type { Performance } from '../db/queries'
import { mondayOf } from './dates'
import { oneRepMax } from './progression'

const topLoad = (sets: SetLog[]) => Math.max(...sets.map((set) => set.load_kg))

/** A série mais pesada; com a mesma carga, a de mais reps. undefined se foi tudo sem carga. */
export const heaviest = (sets: SetLog[]) =>
  sets
    .filter((set) => set.load_kg > 0)
    .toSorted((a, b) => b.load_kg - a.load_kg || b.reps - a.reps)
    .at(0)

export interface LoadProgress {
  exercise: number
  /** A carga mais alta de cada treino, da mais antiga para a mais recente. */
  points: { id: string; date: string; value: number }[]
  gain: number
}

/** O caminho das cargas desde `from`, por exercício. O que mais subiu primeiro. */
export function loadProgress(groups: Map<number, Performance[]>, from: string): LoadProgress[] {
  return [...groups]
    .map(([exercise, history]) => {
      const points = history
        .filter(({ session }) => session.date >= from)
        .map(({ session, sets }) => ({ id: session.id, date: session.date, value: topLoad(sets) }))
        .reverse()
      return { exercise, points, gain: points.length ? points.at(-1)!.value - points[0].value : 0 }
    })
    .filter(({ points }) => points.length > 1 && points.some((point) => point.value > 0))
    .toSorted((a, b) => b.gain - a.gain || b.points.length - a.points.length)
}

/** A carga mais alta de sempre dos exercícios mais treinados. */
export const records = (groups: Map<number, Performance[]>, count: number) =>
  [...groups]
    .toSorted((a, b) => b[1].length - a[1].length)
    .map(([exercise, history]) => ({
      exercise,
      load: Math.max(...history.map(({ sets }) => topLoad(sets))),
    }))
    .filter(({ load }) => load > 0)
    .slice(0, count)

/** Tudo o que já se treinou, para o topo do perfil. */
export function totals(history: Performance[]) {
  const sets = history.flatMap((each) => each.sets)
  return {
    workouts: history.length,
    sets: sets.length,
    tonnes: sets.reduce((sum, set) => sum + set.load_kg * set.reps, 0) / 1000,
    weeks: new Set(history.map(({ session }) => mondayOf(new Date(`${session.date}T12:00`)))).size,
  }
}

export interface Summary {
  minutes: number
  /** Exercícios com uma carga acima da do treino anterior. */
  raised: number
  /** A série que bateu o melhor 1RM estimado. */
  best?: SetLog
}

/** O resumo de um treino. `groups` tem todo o histórico por exercício, com este treino incluído. */
export function summarize(session: Session, groups: Map<number, Performance[]>): Summary {
  let raised = 0
  let best: { set: SetLog; gain: number } | undefined
  for (const history of groups.values()) {
    const index = history.findIndex((each) => each.session.id === session.id)
    // Na primeira vez não há nada para bater.
    const before = history.slice(index + 1)
    if (index < 0 || !before.length) continue
    const own = history[index].sets
    if (topLoad(own) > topLoad(before[0].sets)) raised++
    const record = Math.max(0, ...before.map((each) => oneRepMax(each.sets) ?? 0))
    for (const set of own) {
      const gain = record && (oneRepMax([set]) ?? 0) / record - 1
      if (gain > (best?.gain ?? 0)) best = { set, gain }
    }
  }
  const ended = session.ended_at ?? session.started_at
  return {
    minutes: Math.round((Date.parse(ended) - Date.parse(session.started_at)) / 60_000),
    raised,
    best: best?.set,
  }
}
