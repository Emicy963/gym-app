import type { Exercise, Program, Session, TrainingDay } from '../db/db'
import { addDays } from './dates'
import { MUSCLES } from './labels'
import { TONES } from './tones'

/** "Lower A (quadríceps)" e "Pernas · posteriores": o que importa em grande, o resto por baixo. */
export function splitName(name: string): [string, string] {
  const match = name.match(/^(.*?)\s*(?:\((.+)\)|·\s*(.+))$/)
  return match?.[1] ? [match[1], match[2] ?? match[3]] : [name, '']
}

/** O maior tamanho em que cabe a palavra mais comprida, em px num ecrã de 390. */
export function titleSize(name: string): number {
  const longest = Math.max(...name.split(/\s+/).map((word) => word.length))
  return Math.min(name.length > 9 ? 64 : 104, Math.floor(342 / (0.56 * longest)))
}

/** Cor do disco: a posição do dia no programa. undefined num treino de outro programa apagado. */
export function toneOf(programs: Program[], day: number | null): number | undefined {
  for (const program of programs) {
    const index = program.days.findIndex((each) => each.id === day)
    if (index >= 0) return index % TONES
  }
}

/** Uma letra por disco. Se seriam todas iguais ("Full Body A", "B", "C"), usa a última palavra. */
export function plateLetters(names: string[]): string[] {
  const short = names.map((name) => splitName(name)[0].trim())
  const pick = (words: (name: string) => string | undefined) =>
    short.map((name, i) => (words(name)?.[0] ?? String(i + 1)).toUpperCase())
  const first = pick((name) => name)
  return names.length > 1 && new Set(first).size === 1 ? pick((name) => name.split(/\s+/).at(-1)) : first
}

/** Os dias do programa que já têm um treino terminado nesta semana. */
export function doneInWeek(program: Program, sessions: Session[], monday: string): Set<number> {
  const until = addDays(monday, 7)
  const trained = new Set(
    sessions.filter((s) => s.ended_at && s.date >= monday && s.date < until).map((s) => s.training_day),
  )
  return new Set(program.days.filter((day) => trained.has(day.id)).map((day) => day.id))
}

/** O próximo dia por fazer a seguir a `weekday`, dando a volta à semana. */
export function nextDay(program: Program, done: Set<number>, weekday: number): TrainingDay | undefined {
  const left = program.days.filter((day) => !done.has(day.id))
  const distance = (day: TrainingDay) =>
    day.weekday === null ? 7 : (day.weekday - weekday + 6) % 7
  return left.toSorted((a, b) => distance(a) - distance(b))[0]
}

const LIST = new Intl.ListFormat('pt', { type: 'conjunction' })

/** Os 3 músculos com mais séries: "Peito, tríceps e deltoide lateral." */
export function musclesText(day: TrainingDay, exercises: Map<number, Exercise>): string {
  const sets = new Map<string, number>()
  for (const planned of day.exercises) {
    const muscle = exercises.get(planned.exercise)?.primary_muscle
    if (muscle) sets.set(muscle, (sets.get(muscle) ?? 0) + planned.sets)
  }
  const top = [...sets].toSorted((a, b) => b[1] - a[1]).slice(0, 3)
  const text = LIST.format(top.map(([muscle]) => MUSCLES[muscle].toLowerCase()))
  return text && `${text[0].toUpperCase()}${text.slice(1)}.`
}
