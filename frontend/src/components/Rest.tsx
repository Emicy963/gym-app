import { useState } from 'react'

import { clock } from '../lib/dates'

type Props = {
  elapsed: number
  total: number
  /** O que vem a seguir: "série 2" e "82,5 kg, 9 reps". */
  next: string
  detail: string
  onMore: () => void
  onSkip: () => void
  onHide: () => void
}

/** O descanso enche o ecrã com a cor do dia, que desce com o tempo: vê-se do outro lado da sala. */
export function Rest({ elapsed, total, next, detail, onMore, onSkip, onHide }: Props) {
  const [opened] = useState(elapsed)
  const left = clock(Math.max(0, total - elapsed))
  const face = (more: string, skip: string) => (
    <div className="mx-auto flex h-full max-w-md flex-col px-6 pt-3.5 pb-6">
      <div className="flex min-h-11 items-center justify-between text-[17px] font-medium">
        <span>Descansa</span>
        <span className="underline underline-offset-4">Ver o treino</span>
      </div>
      <p className="num mt-auto text-[min(160px,41vw)] leading-[0.86] font-bold tracking-[-0.06em]">
        {left}
      </p>
      <p className="mt-5 mb-auto text-[22px] leading-snug">
        A seguir, {next}
        <strong className="num block">{detail}</strong>
      </p>
      <div className="grid grid-cols-2 gap-3 text-xl font-bold">
        <span className={`flex h-16 items-center justify-center rounded-2xl ${more}`}>+30 s</span>
        <span className={`flex h-16 items-center justify-center rounded-2xl ${skip}`}>Saltar</span>
      </div>
    </div>
  )

  return (
    <section aria-label="Descanso" className="fixed inset-0 z-20 select-none">
      {/* As duas camadas dizem o mesmo; só mudam as cores, na linha onde o tempo vai. */}
      <div className="absolute inset-0 bg-ground text-mark">
        {face('bg-step', 'bg-mark text-onmark')}
      </div>
      <div aria-hidden="true" className={`absolute inset-0 ${opened < 2 ? 'animate-flood' : ''}`}>
        <div
          className="absolute inset-0 bg-hue text-onhue transition-[clip-path] duration-1000 ease-linear"
          style={{ clipPath: `inset(${((elapsed / total) * 100).toFixed(2)}% 0 0 0)` }}
        >
          {face('bg-onhue/13', 'bg-onhue text-hue')}
        </div>
      </div>
      <div className="absolute inset-0 mx-auto max-w-md">
        <button
          type="button"
          aria-label="Ver o treino"
          onClick={onHide}
          className="absolute top-3.5 right-6 h-11 w-28 rounded-lg"
        />
        <button
          type="button"
          aria-label="Mais 30 segundos"
          onClick={onMore}
          className="absolute bottom-6 left-6 h-16 w-[calc(50%-30px)] rounded-2xl"
        />
        <button
          type="button"
          aria-label="Saltar descanso"
          onClick={onSkip}
          className="absolute right-6 bottom-6 h-16 w-[calc(50%-30px)] rounded-2xl"
        />
      </div>
    </section>
  )
}
