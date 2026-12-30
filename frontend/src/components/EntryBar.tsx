/** Violeta, azul, laranja e verde: a lima não se via sobre o fundo lima. */
const PLATES = [0, 1, 5, 3]

type Props = {
  /** O nome de cada disco, e se já está na barra. */
  plates: [name: string, on: boolean][]
  /** Nomes ao alto, para discos compridos. */
  upright?: boolean
  className: string
}

/** A barra dos ecrãs de entrada, onde ainda não há plano nem semana. É só imagem. */
export function EntryBar({ plates, upright, className }: Props) {
  return (
    <div
      aria-hidden="true"
      className={`relative -mx-6 overflow-hidden text-2xl font-bold tracking-[-0.02em] ${className}`}
    >
      {/* Absoluta, para os discos medirem a altura que o ecrã lhes dá. */}
      <div className="absolute inset-0 flex items-center gap-1.5 px-6">
        <div className="absolute inset-x-0 h-3 bg-current" />
        <div className="relative mr-1 h-11.5 w-3.75 shrink-0 rounded-[4px] bg-current" />
        {plates.map(([name, on], i) => (
          <div
            key={`${i}${on}`}
            data-plate={PLATES[i]}
            className={`relative flex flex-1 items-center justify-center rounded-[10px] border-2 ${upright ? 'max-w-13' : 'max-w-16'} ${on ? 'h-full animate-plate border-rim bg-hue text-onhue' : 'h-3/4 border-dashed border-current bg-field'}`}
            style={{ animationDelay: `${i * 70}ms` }}
          >
            <span className={upright ? 'rotate-180 [writing-mode:vertical-rl]' : undefined}>
              {name}
            </span>
          </div>
        ))}
        <div className="w-6 shrink-0" />
      </div>
    </div>
  )
}
