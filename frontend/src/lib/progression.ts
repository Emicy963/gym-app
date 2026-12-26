/** Motor de progressão. Corre no telemóvel, porque a sugestão tem de aparecer sem rede. */
import type { PlannedExercise, SetLog } from '../db/db'
import { formatDecimal } from './decimal'

type Performed = Pick<SetLog, 'load_kg' | 'reps'>
/** Séries de trabalho de cada sessão, da mais recente para a mais antiga. */
type History = Performed[][]

export interface Suggestion {
  action: 'up' | 'hold' | 'down'
  /** Carga de trabalho, ou da top set. */
  load: number
  reason: string
  /** As reps desceram em 2 sessões seguidas com a mesma carga. */
  stalled: boolean
}

type Decision = Omit<Suggestion, 'stalled'>
type Strategy = (history: History, plan: PlannedExercise) => Suggestion

export const DEFAULT_BACKOFF = 10

/** Acima disto, um incremento é grande demais para subir logo que se chega ao topo da faixa. */
const BIG_JUMP = 0.1
const EXTRA_REPS = 2

const round = (kg: number) => Math.round(kg * 100) / 100
const kg = (load: number) => `${formatDecimal(load)} kg`
const totalReps = (sets: Performed[]) => sets.reduce((sum, set) => sum + set.reps, 0)

/** A carga mais usada na sessão; em caso de empate, a mais alta. */
export function workingLoad(sets: Performed[]): number {
  const uses = (load: number) => sets.filter((set) => set.load_kg === load).length
  return sets
    .map((set) => set.load_kg)
    .reduce((best, load) => (uses(load) - uses(best) || load - best) > 0 ? load : best)
}

/** Desce cerca de `share`, em passos do incremento, para dar uma carga que exista no ginásio. */
function lower(load: number, share: number, step: number): number {
  const steps = Math.max(1, Math.round((load * share) / step))
  return Math.max(0, round(load - steps * step))
}

function isStalled(history: History): boolean {
  if (history.length < 3) return false
  const recent = history.slice(0, 3)
  const [load, ...others] = recent.map(workingLoad)
  if (others.some((other) => other !== load)) return false
  // Compara as mesmas séries: ter feito menos uma não é perder força.
  const shared = Math.min(...recent.map((sets) => sets.length))
  const [now, before, earlier] = recent.map((sets) => totalReps(sets.slice(0, shared)))
  return now < before && before < earlier
}

const withStall =
  (decide: (history: History, plan: PlannedExercise) => Decision): Strategy =>
  (history, plan) => ({ ...decide(history, plan), stalled: isStalled(history) })

/** O que todos os métodos respondem do mesmo modo, ou null se é o método que decide. */
function common(sets: Performed[], load: number, plan: PlannedExercise): Decision | null {
  const hold = (reason: string): Decision => ({ action: 'hold', load, reason })
  if (load === 0)
    return hold('Sem carga, progride nas repetições: tenta fazer mais do que na última sessão.')
  if (sets.length < plan.sets) return hold(`Fizeste ${sets.length} de ${plan.sets} séries.`)
  if (sets.some((set) => set.load_kg < load))
    return hold('Nem todas as séries foram com esta carga. Usa-a em todas antes de subir.')
  return null
}

const failedIn = (sets: Performed[] | undefined, load: number, plan: PlannedExercise) =>
  sets !== undefined &&
  workingLoad(sets) === load &&
  sets.some((set) => set.reps < plan.rep_min)

const double = withStall(([sets, previous], plan) => {
  const load = workingLoad(sets)
  const step = Number(plan.load_increment)
  const where = plan.sets === 1 ? 'na série principal' : 'em todas as séries'

  if (load > 0 && failedIn(sets, load, plan)) {
    const all = sets.every((set) => set.reps < plan.rep_min)
    if ((all || failedIn(previous, load, plan)) && load > step)
      return {
        action: 'down',
        load: round(load - step),
        reason: all
          ? `Ficaste abaixo das ${plan.rep_min} reps ${where}.`
          : `Ficaste abaixo das ${plan.rep_min} reps em 2 sessões seguidas.`,
      }
    return {
      action: 'hold',
      load,
      reason: `Houve séries abaixo das ${plan.rep_min} reps. Tenta outra vez com a mesma carga.`,
    }
  }

  const shared = common(sets, load, plan)
  if (shared) return shared

  const next = round(load + step)
  const reached = (reps: number) => sets.every((set) => set.reps >= reps)
  if (!reached(plan.rep_max))
    return {
      action: 'hold',
      load,
      reason: `Tenta fazer mais repetições. Sobes quando chegares às ${plan.rep_max} ${where}.`,
    }
  if (step / load > BIG_JUMP && !reached(plan.rep_max + EXTRA_REPS))
    return {
      action: 'hold',
      load,
      reason: `O salto para ${kg(next)} é grande. Chega primeiro às ${plan.rep_max + EXTRA_REPS} reps ${where}.`,
    }
  return {
    action: 'up',
    load: next,
    reason: `Chegaste ao topo da faixa ${where}. É normal fazeres menos repetições hoje.`,
  }
})

const linear = withStall(([sets, previous], plan) => {
  const load = workingLoad(sets)
  const step = Number(plan.load_increment)

  if (load > 0 && failedIn(sets, load, plan)) {
    if (failedIn(previous, load, plan) && load > step)
      return {
        action: 'down',
        load: lower(load, 0.1, step),
        reason: `Falhaste as ${plan.rep_min} reps em 2 sessões seguidas. Recua cerca de 10% e volta a subir.`,
      }
    return {
      action: 'hold',
      load,
      reason: `Falhaste as ${plan.rep_min} reps. Se voltar a acontecer, baixas cerca de 10%.`,
    }
  }
  return (
    common(sets, load, plan) ?? {
      action: 'up',
      load: round(load + step),
      reason: 'Completaste todas as séries.',
    }
  )
})

/** A top set é a mais pesada. Com cargas iguais, a que teve mais reps. */
const topSet = (sets: Performed[]) =>
  sets.reduce((top, set) => ((set.load_kg - top.load_kg || set.reps - top.reps) > 0 ? set : top))

/** Um método novo é uma função nova aqui, e o seu nome em `PROGRESSION_STRATEGIES` no servidor. */
const METHODS: Record<string, Strategy> = {
  double,
  linear,
  top_set: (history, plan) =>
    double(
      history.map((sets) => [topSet(sets)]),
      { ...plan, sets: 1 },
    ),
}

export function suggestNext(history: History, plan: PlannedExercise): Suggestion | null {
  if (!history.length) return null
  return (METHODS[plan.progression_strategy] ?? double)(history, plan)
}

/** A carga de cada série do plano, dada a de trabalho (ou a da top set). */
export function plannedLoads(plan: PlannedExercise, load: number): number[] {
  const percent = plan.progression_params?.backoff_percent ?? DEFAULT_BACKOFF
  const others =
    plan.progression_strategy === 'top_set' && load > 0
      ? lower(load, percent / 100, Number(plan.load_increment))
      : load
  return Array.from({ length: plan.sets }, (_, index) => (index ? others : load))
}

/** 1RM estimado (Epley) da melhor série. Acima de 12 reps a fórmula deixa de ser fiável. */
export function oneRepMax(sets: Performed[]): number | null {
  const estimates = sets
    .filter((set) => set.load_kg > 0 && set.reps >= 1 && set.reps <= 12)
    .map((set) => (set.reps === 1 ? set.load_kg : set.load_kg * (1 + set.reps / 30)))
  return estimates.length ? Math.round(Math.max(...estimates) * 10) / 10 : null
}
