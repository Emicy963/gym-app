import type { Measure, SetType } from '../db/db'

export const MUSCLES: Record<string, string> = {
  chest: 'Peito',
  back: 'Costas',
  traps: 'Trapézio',
  front_delts: 'Deltoide anterior',
  side_delts: 'Deltoide lateral',
  rear_delts: 'Deltoide posterior',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  forearms: 'Antebraços',
  abs: 'Abdominais',
  quads: 'Quadríceps',
  hamstrings: 'Posteriores',
  glutes: 'Glúteos',
  calves: 'Gémeos',
}

export const EQUIPMENT: Record<string, string> = {
  barbell: 'Barra',
  dumbbell: 'Halteres',
  machine: 'Máquina',
  cable: 'Polia',
  smith: 'Smith',
  bodyweight: 'Peso corporal',
  other: 'Outro',
}

export const SEXES: Record<string, string> = { male: 'Masculino', female: 'Feminino' }

export const ACTIVITY_LEVELS: Record<string, string> = {
  sedentary: 'Sedentário',
  light: 'Ligeiro',
  moderate: 'Moderado',
  high: 'Elevado',
  very_high: 'Muito elevado',
}

export const SET_TYPES: Record<SetType, { name: string; short: string; help: string }> = {
  warmup: {
    name: 'Aquecimento',
    short: 'Aquec.',
    help: 'Carga leve, para preparar músculos e articulações. Não conta.',
  },
  feeder: {
    name: 'Preparatória',
    short: 'Prep.',
    help: 'Feeder set: poucas reps, a subir até à carga de trabalho. Não conta.',
  },
  work: {
    name: 'Série de trabalho',
    short: 'Série',
    help: 'A série a sério, perto da falha. É a que conta para a progressão.',
  },
}

export const MEASURE_NAMES: Record<Measure, string> = {
  weight_kg: 'Peso',
  waist_cm: 'Cintura',
  chest_cm: 'Peito',
  shoulders_cm: 'Ombros',
  arm_right_cm: 'Braço dir.',
  arm_left_cm: 'Braço esq.',
  forearm_right_cm: 'Antebraço dir.',
  forearm_left_cm: 'Antebraço esq.',
  thigh_right_cm: 'Coxa dir.',
  thigh_left_cm: 'Coxa esq.',
  calf_right_cm: 'Panturrilha dir.',
  calf_left_cm: 'Panturrilha esq.',
}

export const POSES: Record<string, string> = { front: 'Frente', side: 'Lado', back: 'Costas' }

export const STRATEGIES: Record<string, string> = {
  double: 'Dupla progressão',
  linear: 'Progressão linear',
  top_set: 'Top set + back-off',
}

export const ACTIONS = { up: 'Sobe a carga', hold: 'Mantém a carga', down: 'Baixa a carga' }

export const WEEKDAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
