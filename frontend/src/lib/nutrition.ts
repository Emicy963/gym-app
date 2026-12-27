import type { Macros, NutritionTarget, Phase, PhaseKind, TargetReason } from '../db/db'
import { MIN_WEIGHINGS, weekAverage, type Weighing, weekOf } from './body'
import { addDays } from './dates'

/** O que a app sabe do atleta, tal como vem de `me/`. */
export interface Athlete {
  sex: string
  birth_date: string | null
  height_cm: number | null
  activity_level: string
}

/** Quanto se gasta num dia, em relação ao repouso. */
const ACTIVITY: Record<string, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  high: 1.725,
  very_high: 1.9,
}

export const ADULT = 18
const STEP = 150
const FAT_SHARE = 0.25
/** A primeira semana fica de fora: a água que o corpo ganha ou perde enganava a comparação. */
const FIRST_REVIEW = 21
const REVIEW = 14

/** `rate`: quanto o peso deve mudar por semana, em % do peso. */
const KINDS: Record<
  PhaseKind,
  { change: number; protein: number; rate: (weight: number) => [number, number] }
> = {
  // Na construção o alvo é em kg, igual para todos.
  bulk: { change: 1.1, protein: 1.8, rate: (kg) => [25 / kg, 40 / kg] },
  cut: { change: 0.8, protein: 2.2, rate: () => [-1, -0.5] },
  maintenance: { change: 1, protein: 1.8, rate: () => [-0.25, 0.25] },
}

const roundTo = (step: number, value: number) => Math.round(value / step) * step

export function ageOn(birth: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birth.slice(0, 4))
  return today.slice(5) < birth.slice(5) ? years - 1 : years
}

/** Mifflin-St Jeor: o que o corpo gasta em repouso num dia. */
export function restingKcal(sex: string, weight: number, height: number, age: number): number {
  return Math.round(10 * weight + 6.25 * height - 5 * age + (sex === 'male' ? 5 : -161))
}

/** O que falta no perfil para calcular. O nível de atividade só faz falta sem `maintenance`. */
export function missingFields(athlete: Athlete, maintenance?: number): string[] {
  return [
    ...(athlete.sex ? [] : ['sexo']),
    ...(athlete.birth_date ? [] : ['data de nascimento']),
    ...(athlete.height_cm ? [] : ['altura']),
    ...(athlete.activity_level || maintenance ? [] : ['nível de atividade']),
  ]
}

/** Os hidratos levam as calorias que a proteína e a gordura deixam. */
export const carbsFor = (kcal: number, protein: number, fat: number) =>
  roundTo(5, (kcal - 4 * protein - 9 * fat) / 4)

/** Metas para começar uma fase. O perfil tem de estar completo (`missingFields`). */
export function planPhase(
  kind: PhaseKind,
  athlete: Athlete,
  weight: number,
  today: string,
  /** As calorias que mantêm o peso, se o atleta já as souber. */
  maintenance?: number,
): Macros & Pick<Phase, 'rate_min' | 'rate_max' | 'resting_kcal'> {
  const { change, protein, rate } = KINDS[kind]
  const resting_kcal = restingKcal(
    athlete.sex,
    weight,
    athlete.height_cm!,
    ageOn(athlete.birth_date!, today),
  )
  const spent = maintenance ?? resting_kcal * ACTIVITY[athlete.activity_level]
  const kcal = Math.max(roundTo(50, spent * change), Math.ceil(resting_kcal / 50) * 50)
  const protein_g = roundTo(5, weight * protein)
  const fat_g = roundTo(5, (kcal * FAT_SHARE) / 9)
  const [rate_min, rate_max] = rate(weight).map((value) => Number(value.toFixed(2)))
  return {
    kcal,
    protein_g,
    fat_g,
    carbs_g: Math.max(0, carbsFor(kcal, protein_g, fat_g)),
    rate_min,
    rate_max,
    resting_kcal,
  }
}

/** Uma mudança de calorias, à mão ou por revisão, precisa de 2 semanas para se ver no peso. */
export function nextReview(phase: Phase, last: NutritionTarget): string {
  const first = addDays(phase.start_date, FIRST_REVIEW)
  const next = addDays(last.date, REVIEW)
  return next > first ? next : first
}

export interface Pace {
  weight: number
  /** kg por semana, entre as médias de 7 dias de hoje e de há 14 dias. */
  change: number
}

/** null se faltarem pesagens numa das duas semanas. */
export function paceOn(weighings: Weighing[], today: string): Pace | null {
  const weight = weekAverage(weighings, today)
  const before = weekAverage(weighings, addDays(today, -REVIEW))
  return weight === null || before === null ? null : { weight, change: (weight - before) / 2 }
}

/** As pesagens que há em cada uma das duas semanas comparadas, e quantas são precisas. */
export const weighingsFor = (weighings: Weighing[], today: string) => ({
  now: weekOf(weighings, today).length,
  before: weekOf(weighings, addDays(today, -REVIEW)).length,
  needed: MIN_WEIGHINGS,
})

/** O que propor numa revisão. Só mudam os hidratos: a proteína e a gordura ficam. */
export function review(
  phase: Phase,
  current: Macros,
  pace: Pace,
): Macros & { reason: TargetReason } {
  const { kcal, protein_g, fat_g, carbs_g } = current
  const same = { kcal, protein_g, fat_g, carbs_g }
  const percent = Number(((pace.change / pace.weight) * 100).toFixed(2))
  if (percent >= phase.rate_min && percent <= phase.rate_max) return { ...same, reason: 'on_pace' }
  const below = percent < phase.rate_min
  const next = kcal + (below ? STEP : -STEP)
  const carbs = carbsFor(next, protein_g, fat_g)
  if (!below && (next < phase.resting_kcal || carbs < 0)) return { ...same, reason: 'floor' }
  return { ...same, kcal: next, carbs_g: Math.max(0, carbs), reason: below ? 'below' : 'above' }
}

export const bmi = (weight: number, height: number) => weight / (height / 100) ** 2
