import type { Measure } from '../db/db'
import { addDays } from './dates'
import { parseDecimal } from './decimal'

type Weighing = { date: string; value: number }

/** Com menos pesagens, um dia isolado pesava demais na média. */
export const MIN_WEIGHINGS = 3

/** Média das pesagens nos 7 dias que acabam em `date`, ou null se forem poucas. */
export function weekAverage(weighings: Weighing[], date: string): number | null {
  const from = addDays(date, -6)
  const values = weighings.filter((w) => w.date >= from && w.date <= date).map((w) => w.value)
  if (values.length < MIN_WEIGHINGS) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

export const oneDecimal = (value: number) => Math.round(value * 10) / 10

/** Diferença com sinal: +0,3 ou −0,3. */
export function signed(value: number): string {
  const rounded = oneDecimal(value)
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
