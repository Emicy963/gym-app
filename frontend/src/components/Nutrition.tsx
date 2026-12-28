import type { Macros, Phase } from '../db/db'
import type { NutritionStatus } from '../db/queries'
import { signed } from '../lib/body'
import { shortDate } from '../lib/dates'

export function MacroList({ target }: { target: Macros }) {
  return (
    <>
      <p className="num text-[44px] leading-none font-bold tracking-tight">{target.kcal} kcal</p>
      {/* A largura de cada parte é o seu peso nas calorias. */}
      <dl className="flex gap-1.5">
        {(
          [
            ['Hidratos', target.carbs_g, 4, 2],
            ['Proteína', target.protein_g, 4, 0],
            ['Gordura', target.fat_g, 9, 1],
          ] as const
        ).map(([name, grams, kcal, plate]) => (
          <div key={name} className="flex min-w-17 flex-col-reverse" style={{ flexGrow: grams * kcal, flexBasis: 0 }}>
            <dt className="text-[15px] text-soft">{name}</dt>
            <dd className="num text-[22px] leading-tight font-bold">
              <span
                aria-hidden="true"
                data-plate={plate}
                className="mb-2 block h-4.5 origin-left animate-grow rounded-[5px] border-2 border-rim bg-hue"
              />
              {grams} g
            </dd>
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
    <div className="text-[15px] text-soft">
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
