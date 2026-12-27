/** Rascunho do editor de programas: tudo em texto, até ser validado ao guardar. */
import type { PlannedExercise, Program } from '../db/db'
import { formatDecimal, parseDecimal } from './decimal'
import { DEFAULT_BACKOFF } from './progression'
import { parseInteger } from './workout'

/** Os mesmos limites do servidor. */
export const MAX_DAYS = 14
export const MAX_EXERCISES = 30

export interface DraftExercise {
  key: string
  exercise: number
  sets: string
  rep_min: string
  rep_max: string
  target_rir: string
  target_rir_last: string
  rest_seconds: string
  load_increment: string
  progression_strategy: string
  backoff_percent: string
  notes: string
}

export interface DraftDay {
  key: string
  id?: number
  name: string
  weekday: number | null
  exercises: DraftExercise[]
}

export interface Draft {
  name: string
  description: string
  days: DraftDay[]
}

/** Mensagens por `name`, `<dia>.name` ou `<exercício>.<campo>`. */
export type DraftErrors = Record<string, string>

const newKey = () => crypto.randomUUID() as string

export const newDay = (): DraftDay => ({ key: newKey(), name: '', weekday: null, exercises: [] })

export const newExercise = (exercise: number): DraftExercise => ({
  key: newKey(),
  exercise,
  sets: '3',
  rep_min: '8',
  rep_max: '12',
  target_rir: '2',
  target_rir_last: '',
  rest_seconds: '120',
  load_increment: '2,5',
  progression_strategy: 'double',
  backoff_percent: String(DEFAULT_BACKOFF),
  notes: '',
})

export function toDraft(program: Program): Draft {
  return {
    name: program.name,
    description: program.description,
    days: program.days.map((day) => ({
      key: newKey(),
      id: day.id,
      name: day.name,
      weekday: day.weekday,
      exercises: day.exercises.map((planned) => ({
        key: newKey(),
        exercise: planned.exercise,
        sets: String(planned.sets),
        rep_min: String(planned.rep_min),
        rep_max: String(planned.rep_max),
        target_rir: String(planned.target_rir),
        target_rir_last: planned.target_rir_last === null ? '' : String(planned.target_rir_last),
        rest_seconds: String(planned.rest_seconds),
        load_increment: formatDecimal(Number(planned.load_increment)),
        progression_strategy: planned.progression_strategy,
        backoff_percent: String(planned.progression_params?.backoff_percent ?? DEFAULT_BACKOFF),
        notes: planned.notes ?? '',
      })),
    })),
  }
}

export function fromDraft(draft: Draft) {
  const errors: DraftErrors = {}

  function text(key: string, value: string): string {
    if (!value.trim()) errors[key] = 'Escreve um nome.'
    return value.trim()
  }

  function planned(item: DraftExercise): PlannedExercise {
    const integer = (field: Exclude<keyof DraftExercise, 'exercise'>, min: number, max: number) => {
      const value = parseInteger(item[field], max)
      if (value === null || value < min) errors[`${item.key}.${field}`] = `Entre ${min} e ${max}.`
      return value ?? min
    }
    const rep_min = integer('rep_min', 1, 100)
    const rep_max = integer('rep_max', 1, 100)
    if (!errors[`${item.key}.rep_min`] && !errors[`${item.key}.rep_max`] && rep_min > rep_max)
      errors[`${item.key}.rep_max`] = 'Abaixo das reps mínimas.'
    const increment = parseDecimal(item.load_increment)
    if (increment === null || increment < 0.25 || increment > 99)
      errors[`${item.key}.load_increment`] = 'Entre 0,25 e 99.'
    return {
      exercise: item.exercise,
      sets: integer('sets', 1, 20),
      rep_min,
      rep_max,
      target_rir: integer('target_rir', 0, 10),
      target_rir_last: item.target_rir_last.trim() ? integer('target_rir_last', 0, 10) : null,
      rest_seconds: integer('rest_seconds', 0, 900),
      load_increment: (increment ?? 0).toFixed(2),
      progression_strategy: item.progression_strategy,
      progression_params:
        item.progression_strategy === 'top_set'
          ? { backoff_percent: integer('backoff_percent', 10, 15) }
          : {},
      notes: item.notes.trim(),
    }
  }

  const program = {
    name: text('name', draft.name),
    description: draft.description.trim(),
    days: draft.days.map((day) => ({
      // Sem o id, o servidor criaria um dia novo e desligava-o dos treinos já feitos.
      ...(day.id !== undefined && { id: day.id }),
      name: text(`${day.key}.name`, day.name),
      weekday: day.weekday,
      exercises: day.exercises.map(planned),
    })),
  }
  return { program, errors }
}

export type ProgramInput = ReturnType<typeof fromDraft>['program']

/** Troca o elemento com o vizinho de cima (-1) ou de baixo (1). */
export function move<T>(list: T[], index: number, by: -1 | 1): T[] {
  const target = index + by
  if (target < 0 || target >= list.length) return list
  const moved = [...list]
  moved[index] = list[target]
  moved[target] = list[index]
  return moved
}
