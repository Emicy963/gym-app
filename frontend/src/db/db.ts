import Dexie, { type Table } from 'dexie'

/** dirty = por enviar; rejected = o servidor recusou, com o motivo em `errors`. */
export type SyncState = 'synced' | 'dirty' | 'rejected'

/** Só as de trabalho (`work`) contam para a progressão, o volume e o 1RM. */
export type SetType = 'warmup' | 'feeder' | 'work'

export interface Synced {
  id: string
  client_updated_at: string
  deleted_at: string | null
  sync: SyncState
  errors?: unknown
}

export interface Session extends Synced {
  training_day: number | null
  name: string
  date: string
  started_at: string
  ended_at: string | null
}

export interface SetLog extends Synced {
  session: string
  exercise: number
  set_number: number
  load_kg: number
  reps: number
  rir: number | null
  set_type: SetType
  performed_at: string
}

export const MEASURES = [
  'weight_kg',
  'waist_cm',
  'chest_cm',
  'shoulders_cm',
  'arm_right_cm',
  'arm_left_cm',
  'forearm_right_cm',
  'forearm_left_cm',
  'thigh_right_cm',
  'thigh_left_cm',
  'calf_right_cm',
  'calf_left_cm',
] as const
export type Measure = (typeof MEASURES)[number]
export type Measures = Record<Measure, number | null>

/** O que foi medido num dia; null no que não se mediu. */
export interface BodyMetric extends Synced, Measures {
  date: string
}

export type PhaseKind = 'bulk' | 'cut' | 'maintenance'

export interface Phase extends Synced {
  kind: PhaseKind
  start_date: string
  /** Último dia, combinado ou não. */
  end_date: string | null
  /** Em % do peso por semana. */
  rate_min: number
  rate_max: number
  resting_kcal: number
}

export interface Macros {
  kcal: number
  protein_g: number
  fat_g: number
  carbs_g: number
}

export type TargetReason =
  | 'start'
  | 'manual'
  | 'on_pace'
  | 'below'
  | 'above'
  | 'not_followed'
  | 'floor'

/** Uma linha por decisão: nunca se altera, para o histórico dizer o que mudou e porquê. */
export interface NutritionTarget extends Synced, Macros {
  phase: string
  date: string
  reason: TargetReason
  accepted: boolean
  weekly_change_kg: number | null
}

export interface Exercise {
  id: number
  name: string
  primary_muscle: string
  secondary_muscles: string[]
  equipment: string
  is_archived: boolean
  is_global: boolean
}

export interface PlannedExercise {
  exercise: number
  sets: number
  rep_min: number
  rep_max: number
  target_rir: number
  target_rir_last: number | null
  rest_seconds: number
  load_increment: string
  progression_strategy: string
  /** Falta nos programas guardados neste aparelho antes da fase 2. */
  progression_params?: { backoff_percent?: number }
  /** Falta nos programas guardados neste aparelho antes de haver notas. */
  notes?: string
}

export interface TrainingDay {
  id: number
  weekday: number | null
  name: string
  exercises: PlannedExercise[]
}

export interface Program {
  id: number
  name: string
  description: string
  is_active: boolean
  days: TrainingDay[]
}

/** Uma base por utilizador: num telemóvel partilhado, os dados nunca se misturam. */
export class GymDb extends Dexie {
  sessions!: Table<Session, string>
  sets!: Table<SetLog, string>
  metrics!: Table<BodyMetric, string>
  phases!: Table<Phase, string>
  targets!: Table<NutritionTarget, string>
  exercises!: Table<Exercise, number>
  programs!: Table<Program, number>
  meta!: Table<{ key: string; value: string }, string>

  constructor(userId: number) {
    super(`gym-${userId}`)
    this.version(1).stores({
      sessions: 'id, sync, started_at',
      sets: 'id, sync, session, [exercise+performed_at]',
      exercises: 'id',
      programs: 'id',
      meta: 'key',
    })
    // A versão 1 só distinguia aquecimentos.
    this.version(2).upgrade((tx) =>
      tx.table('sets').toCollection().modify((set) => {
        set.set_type = set.is_warmup ? 'warmup' : 'work'
        delete set.is_warmup
      }),
    )
    // Sem cursor, volta a pedir tudo: a versão 2 deitava fora as medições que recebia.
    this.version(3)
      .stores({ metrics: 'id, sync, date' })
      .upgrade((tx) => tx.table('meta').delete('cursor'))
    this.version(4)
      .stores({ phases: 'id, sync', targets: 'id, sync, phase' })
      .upgrade((tx) => tx.table('meta').delete('cursor'))
  }

  /**
   * As tabelas que se sincronizam, com o nome que têm no protocolo. Os pais primeiro: o servidor
   * recusa séries sem sessão e metas sem fase.
   */
  get synced() {
    return [this.sessions, this.sets, this.metrics, this.phases, this.targets] as unknown as Table<Synced, string>[]
  }

  /** Quantos itens ainda não estão no servidor. */
  async countUnsynced(): Promise<number> {
    const counts = await Promise.all(
      this.synced.map((table) => table.where('sync').notEqual('synced').count()),
    )
    return counts.reduce((sum, count) => sum + count, 0)
  }
}
