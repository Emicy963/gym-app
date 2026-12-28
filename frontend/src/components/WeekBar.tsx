import type { Program } from '../db/db'
import { plateLetters } from '../lib/days'
import { TONES } from '../lib/tones'

type Props = {
  program: Program
  done: Set<number>
  /** O dia em destaque, ainda por fazer. */
  today?: number
  /** O disco que acabou de entrar: espera pelos outros e entra por fim. */
  added?: number
  onField?: boolean
}

/** A semana é uma barra: cada treino feito põe nela o disco desse dia. */
export function WeekBar({ program, done, today, added, onField }: Props) {
  const letters = plateLetters(program.days.map((day) => day.name))
  const many = program.days.length > 7
  return (
    <div
      role="img"
      aria-label={`${done.size} de ${program.days.length} treinos feitos esta semana`}
      className={`relative -mx-6 flex h-28 items-center gap-[5px] overflow-hidden px-6 text-xl font-bold ${onField ? 'text-onfield' : 'text-ink'}`}
    >
      <div className="absolute inset-x-0 h-2.5 bg-current" />
      <div className="relative mr-1 h-10 w-3.5 shrink-0 rounded-[4px] bg-current" />
      {program.days.map((day, i) => {
        const shape = 'relative flex max-w-13 min-w-0 flex-1 items-center justify-center rounded-lg'
        return done.has(day.id) ? (
          <div
            key={day.id}
            data-plate={i % TONES}
            className={`${shape} h-full animate-plate border-2 border-rim bg-hue text-onhue`}
            style={{ animationDelay: `${day.id === added ? 700 : i * 70}ms` }}
          >
            {!many && letters[i]}
          </div>
        ) : (
          <div
            key={day.id}
            className={`${shape} border-current ${onField ? 'bg-field' : 'bg-ground'} ${day.id === today ? 'h-full border-3' : 'h-3/4 border-2 border-dashed'}`}
          >
            {!many && letters[i]}
          </div>
        )
      })}
      {/* A ponta da barra, que nunca fica tapada. */}
      <div className="w-6 shrink-0" />
    </div>
  )
}
