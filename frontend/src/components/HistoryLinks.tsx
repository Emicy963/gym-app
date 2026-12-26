import { Link } from 'react-router'

import { secondary } from '../lib/styles'

const VIEWS = [
  ['treinos', 'Treinos'],
  ['musculos', 'Músculos'],
  ['exercicios', 'Exercícios'],
]

/** As três formas de ver o histórico. No próprio ecrã, trocar não acumula passos para voltar. */
export function HistoryLinks({ current }: { current?: string }) {
  return (
    <nav aria-label="Ver histórico por">
      <ul className="grid grid-cols-3 gap-2">
        {VIEWS.map(([view, text]) => (
          <li key={view}>
            <Link
              to={`/historico?ver=${view}`}
              replace={current !== undefined}
              aria-current={current === view ? 'page' : undefined}
              className={`${secondary} px-2 text-sm aria-[current=page]:border-accent aria-[current=page]:text-accent`}
            >
              {text}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
