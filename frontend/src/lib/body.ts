import type { BodyMetric, Measure } from '../db/db'
import { addDays } from './dates'
import { parseDecimal } from './decimal'

export type Weighing = { date: string; value: number }

/** Só os dias em que esta medida foi feita. */
export const valuesOf = (days: BodyMetric[], measure: Measure) =>
  days.flatMap(({ id, date, [measure]: value }) => (value === null ? [] : [{ id, date, value }]))

/** Com menos pesagens, um dia isolado pesava demais na média. */
export const MIN_WEIGHINGS = 3

/** As pesagens dos 7 dias que acabam em `date`. */
export function weekOf(weighings: Weighing[], date: string): Weighing[] {
  const from = addDays(date, -6)
  return weighings.filter((w) => w.date >= from && w.date <= date)
}

/** Média das pesagens nos 7 dias que acabam em `date`, ou null se forem poucas. */
export function weekAverage(weighings: Weighing[], date: string): number | null {
  const week = weekOf(weighings, date)
  if (week.length < MIN_WEIGHINGS) return null
  return week.reduce((sum, w) => sum + w.value, 0) / week.length
}

export const oneDecimal = (value: number) => Math.round(value * 10) / 10

/** Diferença com sinal: +0,3 ou −0,3. */
export function signed(value: number, decimals = 1): string {
  const rounded = Number(value.toFixed(decimals))
  const text = String(Math.abs(rounded)).replace('.', ',')
  return rounded === 0 ? '0' : `${rounded > 0 ? '+' : '−'}${text}`
}

/** Os mesmos limites do servidor. Vazio é null; undefined é inválido. */
export function parseMeasure(measure: Measure, text: string): number | null | undefined {
  if (!text.trim()) return null
  const value = parseDecimal(text)
  const [min, max, scale] = measure === 'weight_kg' ? [20, 400, 100] : [10, 300, 10]
  if (value === null || value < min || value > max) return undefined
  return Math.round(value * scale) / scale
}
