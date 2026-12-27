import type { Exercise, Program } from '../db/db'
import type { Performance } from '../db/queries'
import { addDays } from './dates'

/** Séries feitas na semana que começa em `monday`. */
export const setsInWeek = (history: Performance[], monday: string): number =>
  history
    .filter(({ session }) => session.date >= monday && session.date < addDays(monday, 7))
    .reduce((sum, { sets }) => sum + sets.length, 0)

/** As últimas semanas, da mais antiga para a atual. */
export const lastWeeks = (history: Performance[], monday: string, count: number) =>
  Array.from({ length: count }, (_, i) => {
    const start = addDays(monday, (i + 1 - count) * 7)
    return { monday: start, sets: setsInWeek(history, start) }
  })

/** Séries que o programa pede por semana, só para o músculo primário de cada exercício. */
export function plannedByMuscle(
  program: Program | undefined,
  exercises: Map<number, Exercise>,
): Map<string, number> {
  const planned = new Map<string, number>()
  for (const { exercise, sets } of program?.days.flatMap((day) => day.exercises) ?? []) {
    const muscle = exercises.get(exercise)?.primary_muscle
    if (muscle) planned.set(muscle, (planned.get(muscle) ?? 0) + sets)
  }
  return planned
}
