import { shortDate } from '../lib/dates'

type Props = { label: string; weeks: { monday: string; sets: number }[] }

/** Séries por semana. Cada barra tem o seu valor escrito. */
export function WeekBars({ label, weeks }: Props) {
  const top = Math.max(1, ...weeks.map((week) => week.sets))
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-[15px] text-soft">{label}</figcaption>
      <ol className="grid h-36 auto-cols-fr grid-flow-col gap-2">
        {weeks.map(({ monday, sets }) => (
          <li key={monday} className="flex min-w-0 flex-col items-center gap-1">
            <div className="flex w-full flex-1 flex-col items-center justify-end">
              <span className="num text-base font-bold">{sets}</span>
              <div
                aria-hidden="true"
                className="w-5 origin-bottom rounded-[5px] bg-mark"
                style={{ height: `${(sets / top) * 78}%` }}
              />
            </div>
            <span className="w-full border-t border-line pt-1 text-center text-sm text-soft">
              {shortDate(monday)}
            </span>
          </li>
        ))}
      </ol>
    </figure>
  )
}
