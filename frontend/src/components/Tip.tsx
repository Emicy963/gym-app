import { useLiveQuery } from 'dexie-react-hooks'
import type { ReactNode } from 'react'

import { useApp } from '../lib/context'
import { quiet } from '../lib/styles'

/** Escolher plano, encontrar um, começar, registar e terminar. */
const STEPS = 5
const OFF = 'tutorial'

const ARROWS = {
  up: '-top-1.5 left-1/2 -translate-x-1/2',
  corner: '-top-1.5 right-7',
  down: '-bottom-1.5 left-1/2 -translate-x-1/2',
}

type Props = {
  /** Sem passo, é a despedida, já com o primeiro treino feito. */
  step?: 1 | 2 | 3 | 4 | 5
  /** Onde está o botão de que se fala, se estiver mesmo ao lado. */
  points?: keyof typeof ARROWS
  children: ReactNode
}

/** Um passo do tutorial, encostado ao botão a tocar. Acaba sozinho com o primeiro treino. */
export function Tip({ step, points, children }: Props) {
  const { db } = useApp()
  const visible = useLiveQuery(async () => {
    // Num telemóvel novo, só depois de receber tudo se sabe se a pessoa já treinou.
    if ((await db.meta.get(OFF)) || !(await db.meta.get('cursor'))) return false
    const done = await db.sessions.filter((s) => !s.deleted_at && Boolean(s.ended_at)).count()
    return done === (step ? 0 : 1)
  }, [db, step])
  if (!visible) return null
  return (
    <aside
      aria-label="Tutorial"
      className="relative animate-enter rounded-2xl bg-surface px-4 pt-3 pb-1 text-ink"
    >
      {points && (
        <span
          aria-hidden="true"
          className={`absolute size-4 rotate-45 bg-surface ${ARROWS[points]}`}
        />
      )}
      <p className="leading-snug">{children}</p>
      <div className="flex items-center justify-between gap-4 text-[15px]">
        <span className="num text-soft">
          {step ? `Passo ${step} de ${STEPS}` : 'Fim do tutorial'}
        </span>
        <button
          type="button"
          onClick={() => db.meta.put({ key: OFF, value: 'off' })}
          className={quiet}
        >
          {step ? 'Saltar tutorial' : 'Percebi'}
        </button>
      </div>
    </aside>
  )
}
