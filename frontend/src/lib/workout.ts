import type { PlannedExercise, SetLog } from '../db/db'
import { formatDecimal, parseDecimal } from './decimal'

export interface WorkoutItem {
  exercise: number
  /** Posição no plano, para trocar o exercício; null se foi feito fora do plano. */
  slot: number | null
  plan: PlannedExercise | null
}

/** O plano do dia, com as trocas feitas, seguido do que foi registado fora dele. */
export function workoutItems(
  planned: PlannedExercise[],
  swaps: Record<number, number>,
  logs: SetLog[],
): WorkoutItem[] {
  const items: WorkoutItem[] = []
  for (const [slot, plan] of planned.entries()) {
    const exercise = swaps[slot] ?? plan.exercise
    const repeated = items.find((item) => item.exercise === exercise)
    // As séries guardam só o exercício: repetido no dia, junta-se num único ecrã.
    if (repeated?.plan) repeated.plan = { ...repeated.plan, sets: repeated.plan.sets + plan.sets }
    else items.push({ exercise, slot, plan })
  }
  for (const { exercise } of logs) {
    if (!items.some((item) => item.exercise === exercise))
      items.push({ exercise, slot: null, plan: null })
  }
  return items
}

/** Uma linha por série. Se dois dispositivos criaram a mesma série, mostram-se ambas. */
export function toRows(logs: SetLog[], minimum: number): (SetLog | undefined)[] {
  const rows: (SetLog | undefined)[] = Array.from({ length: minimum })
  const ordered = logs.toSorted(
    (a, b) => a.set_number - b.set_number || a.performed_at.localeCompare(b.performed_at),
  )
  for (const log of ordered) {
    let index = log.set_number - 1
    while (rows[index]) index++
    rows[index] = log
  }
  return Array.from(rows)
}

/** Segue as cargas propostas, exceto se a de hoje já for outra. */
export function defaultLoad(
  index: number,
  rows: (SetLog | undefined)[],
  proposed: number[],
): number | undefined {
  const previous = rows.slice(0, index).findLast(Boolean)
  const asProposed = !previous || previous.load_kg === proposed[rows.indexOf(previous)]
  if (asProposed && index < proposed.length) return proposed[index]
  return previous?.load_kg ?? proposed.at(-1)
}

export const countSets = (count: number) => (count === 1 ? '1 série' : `${count} séries`)

export function describeSets(sets: SetLog[]): string {
  const [first] = sets
  if (sets.every((set) => set.load_kg === first.load_kg))
    return `${formatDecimal(first.load_kg)} kg × ${sets.map((set) => set.reps).join(', ')}`
  return sets.map((set) => `${formatDecimal(set.load_kg)} × ${set.reps}`).join(' · ')
}

const FORGOTTEN_MS = 60 * 60_000

/** O fim do treino. Um treino esquecido aberto acaba, no máximo, 1 hora depois da última série. */
export function endTime(logs: SetLog[], now: number): string {
  const last = Math.max(...logs.map((log) => Date.parse(log.performed_at)))
  return new Date(Math.min(now, last + FORGOTTEN_MS)).toISOString()
}

/** Os mesmos limites do servidor, para nada ser recusado depois do treino. */
export const PARSERS = {
  load_kg(text: string): number | null {
    const value = parseDecimal(text)
    return value === null || value >= 10_000 ? null : Math.round(value * 100) / 100
  },
  reps: (text: string) => parseInteger(text, 1000),
  rir: (text: string) => parseInteger(text, 10),
}

export function parseInteger(text: string, max: number): number | null {
  const value = text.trim()
  return /^\d+$/.test(value) && Number(value) <= max ? Number(value) : null
}

/** As reps que vêm preenchidas: as da última vez com esta carga, ou o mínimo do plano. */
export function defaultReps(
  index: number,
  load: number | undefined,
  rows: (SetLog | undefined)[],
  last: SetLog[],
  plan: PlannedExercise | null,
): number | undefined {
  if (last[index]?.load_kg === load && load !== undefined) return last[index].reps
  const previous = rows.slice(0, index).findLast(Boolean)
  if (previous?.load_kg === load && previous) return previous.reps
  return plan?.rep_min
}
