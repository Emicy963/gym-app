import { formatDecimal } from '../lib/decimal'
import { BAR_KG, platesFor } from '../lib/plates'

/** Largura em px e altura em % de cada disco. */
const SIZES: Record<number, [number, number]> = {
  25: [30, 100],
  20: [26, 100],
  15: [24, 88],
  10: [22, 75],
  5: [18, 60],
  2.5: [14, 47],
  1.25: [12, 38],
}

/** O que pôr de cada lado da barra, para não fazer contas entre séries. */
export function LoadBar({ load }: { load: number | null }) {
  const plates = load === null ? null : platesFor(load)
  if (!plates) return null
  return (
    <div className="relative -ml-6 flex h-28 items-center gap-3 [@media(max-height:700px)]:hidden">
      <div aria-hidden="true" className="relative flex h-full min-w-0 flex-1 items-center gap-1">
        <div className="absolute inset-x-0 h-3 bg-onfield" />
        <div className="relative mr-1 ml-[30%] h-10 w-3.5 shrink-0 rounded-[4px] bg-onfield" />
        {plates.map((plate, i) => (
          <div
            // Só entra o disco que é novo nesta posição.
            key={`${i} ${plate}`}
            className="relative min-w-1.5 animate-plate rounded-[5px] bg-title"
            style={{ width: SIZES[plate][0], height: `${SIZES[plate][1]}%` }}
          />
        ))}
      </div>
      <p className="max-w-36 shrink-0 text-right leading-snug">
        <span className="block text-[15px]">Barra de {BAR_KG}, de cada lado</span>
        <strong className="num text-xl">
          {plates.length ? plates.map(formatDecimal).join(' + ') : 'nada'}
        </strong>
      </p>
    </div>
  )
}
