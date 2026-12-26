import type { ReactNode } from 'react'

import { formatDecimal } from '../lib/decimal'
import { ACTIONS } from '../lib/labels'
import type { Suggestion } from '../lib/progression'

type Props = { suggestion: Suggestion | null | undefined; children: ReactNode }

/** O que fazer hoje e porquê. Sem sugestão, mostra só a última sessão (`children`). */
export function SuggestionCard({ suggestion, children }: Props) {
  return (
    <section
      aria-label="Sugestão"
      className={`flex flex-col gap-1.5 rounded-xl border bg-surface p-3.5 text-sm ${suggestion?.action === 'up' ? 'border-accent' : 'border-line'}`}
    >
      {suggestion && (
        <>
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-base font-semibold">
              {suggestion.load ? ACTIONS[suggestion.action] : 'Mais repetições'}
            </span>
            {suggestion.load > 0 && (
              <span className="num shrink-0 text-2xl font-semibold">
                {formatDecimal(suggestion.load)} kg
              </span>
            )}
          </p>
          <p className="text-soft">{suggestion.reason}</p>
          {suggestion.stalled && (
            <p className="text-target">
              As reps desceram em 2 sessões seguidas com esta carga. Revê o descanso, o sono e a
              alimentação antes de mudares o treino.
            </p>
          )}
        </>
      )}
      <p className={suggestion ? 'text-muted' : ''}>{children}</p>
    </section>
  )
}
