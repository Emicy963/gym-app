import type { Macros, Phase } from '../db/db'
import type { NutritionStatus } from '../db/queries'
import { signed } from '../lib/body'
import { shortDate } from '../lib/dates'

export function MacroList({ target }: { target: Macros }) {
  return (
    <>
      <p className="num text-4xl font-semibold">{target.kcal} kcal</p>
      <dl className="grid grid-cols-3 gap-3">
        {(
          [
            ['Proteína', target.protein_g],
            ['Gordura', target.fat_g],
            ['Hidratos', target.carbs_g],
          ] as const
        ).map(([name, grams]) => (
          <div key={name} className="flex flex-col">
            <dt className="text-sm text-muted">{name}</dt>
            <dd className="num text-xl font-semibold">{grams} g</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

/** O ritmo do peso ao lado do alvo da fase, e quando é a próxima revisão. */
export function PaceText({ status, phase }: { status: NutritionStatus; phase: Phase }) {
  const { weight, pace, due, reviewOn } = status
  return (
    <div className="text-sm text-muted">
      {weight !== null && (
        <p>
          Alvo: {signed((phase.rate_min * weight) / 100, 2)} a{' '}
          {signed((phase.rate_max * weight) / 100, 2)} kg por semana
        </p>
      )}
      {pace && <p>Nas últimas 2 semanas: {signed(pace.change, 2)} kg por semana</p>}
      {!due && reviewOn && <p>Próxima revisão: {shortDate(reviewOn)}</p>}
    </div>
  )
}
