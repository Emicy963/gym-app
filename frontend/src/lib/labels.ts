import type { Measure, PhaseKind, SetType, TargetReason } from '../db/db'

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
  calves: 'Panturrilhas',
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

export const ACTIVITY_HINTS: Record<string, string> = {
  sedentary: 'Sentado quase todo o dia, sem treinar.',
  light: 'Treino 1 a 3 dias por semana.',
  moderate: 'Treino 3 a 5 dias por semana.',
  high: 'Treino 6 ou 7 dias por semana.',
  very_high: 'Treino diário e trabalho físico.',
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

export const PHASES: Record<PhaseKind, string> = {
  bulk: 'Bulking',
  cut: 'Cutting',
  maintenance: 'Manutenção',
}

export const PHASE_HINTS: Record<PhaseKind, string> = {
  bulk: 'Ganhar músculo. Comes cerca de 10% acima do que gastas.',
  cut: 'Perder gordura. Comes cerca de 20% abaixo do que gastas, com mais proteína.',
  maintenance: 'Ficar no mesmo peso. Comes o que gastas.',
}

const OFF_PACE: Record<PhaseKind, Record<'below' | 'above', string>> = {
  bulk: {
    below: 'O peso subiu menos do que o alvo',
    above: 'O peso subiu mais do que o alvo',
  },
  cut: {
    below: 'O peso desceu mais do que o alvo',
    above: 'O peso desceu menos do que o alvo',
  },
  maintenance: { below: 'O peso desceu', above: 'O peso subiu' },
}

/** O motivo de uma meta, nas palavras da fase. */
export function reasonText(kind: PhaseKind, reason: TargetReason): string {
  if (reason === 'below' || reason === 'above') return OFF_PACE[kind][reason]
  return {
    start: 'Início da fase',
    manual: 'Alterada por ti',
    on_pace: 'O peso está no ritmo certo',
    not_followed: 'Calorias não cumpridas',
    floor: 'Descer mais ficava abaixo do que gastas em repouso',
  }[reason]
}

export const STRATEGIES: Record<string, string> = {
  double: 'Dupla progressão',
  linear: 'Progressão linear',
  top_set: 'Top set + back-off',
}

export const ACTIONS = { up: 'Sobe a carga', hold: 'Mantém a carga', down: 'Baixa a carga' }

export const LEVELS: Record<string, string> = {
  beginner: 'Iniciante',
  intermediate: 'Intermédio',
  advanced: 'Avançado',
}

export const FOCUSES: Record<string, string> = {
  balanced: 'Corpo equilibrado',
  glutes: 'Glúteos e pernas',
  v_taper: 'Shape em V (Classic)',
  upper: 'Tronco e braços',
  strength: 'Força e hipertrofia',
  low_volume: 'Baixo volume',
  home: 'Em casa, com halteres',
  special: 'Braços ou pernas em atraso',
}

export const WEEKDAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
