import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router'

import { DrawingThumb } from '../components/Drawing'
import { ErrorMessage } from '../components/ErrorMessage'
import { SelectField } from '../components/SelectField'
import { setArchived } from '../db/catalog'
import type { Exercise } from '../db/db'
import { useApp } from '../lib/context'
import { EQUIPMENT, MUSCLES } from '../lib/labels'
import { useAction } from '../lib/remote'
import { back, input, page, quiet, secondary, title } from '../lib/styles'
import { matches } from '../lib/text'

export function Exercises() {
  const { db } = useApp()
  const { run, busy, error } = useAction()
  const [search, setSearch] = useState('')
  const [muscle, setMuscle] = useState('')
  const exercises = useLiveQuery(() => db.exercises.toArray(), [db])
  if (!exercises) return null

  const found = exercises
    .filter((e) => matches(e.name, search) && (!muscle || e.primary_muscle === muscle))
    .toSorted((a, b) => a.name.localeCompare(b.name, 'pt'))
  const available = found.filter((e) => !e.is_archived)
  const archived = found.filter((e) => e.is_archived && !e.is_global)

  return (
    <main className={page}>
      <header className="flex flex-col">
        <Link to="/programas" className={back}>
          ‹ Plano
        </Link>
        <h1 className={title}>Exercícios</h1>
      </header>
      <Link to="/exercicios/novo" className={secondary}>
        Criar exercício
      </Link>
      <input
        type="search"
        aria-label="Procurar exercício"
        placeholder="Procurar"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className={input}
      />
      <SelectField
        label="Músculo"
        value={muscle}
        onChange={(event) => setMuscle(event.target.value)}
        options={[['', 'Todos'], ...Object.entries(MUSCLES)]}
      />

      <ul className="divide-y divide-line">
        {available.map((exercise) => (
          <li key={exercise.id} className="flex min-h-14 items-center justify-between gap-3 py-2">
            <Description exercise={exercise} />
            <DrawingThumb exercise={exercise} />
            {!exercise.is_global && (
              <Link
                to={`/exercicios/${exercise.id}`}
                aria-label={`Editar ${exercise.name}`}
                className="inline-flex min-h-11 shrink-0 items-center font-bold underline underline-offset-4"
              >
                Editar
              </Link>
            )}
          </li>
        ))}
      </ul>
      {!available.length && <p className="text-soft">Nenhum exercício encontrado.</p>}

      {archived.length > 0 && (
        <section aria-labelledby="archived">
          <h2 id="archived" className="text-[22px] leading-tight font-bold">
            Arquivados
          </h2>
          <ErrorMessage error={error} />
          <ul className="divide-y divide-line">
            {archived.map((exercise) => (
              <li key={exercise.id} className="flex min-h-14 items-center justify-between gap-3">
                <Description exercise={exercise} />
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Restaurar ${exercise.name}`}
                  onClick={() => run(() => setArchived(db, exercise.id, false))}
                  className={quiet}
                >
                  Restaurar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}

function Description({ exercise }: { exercise: Exercise }) {
  return (
    <Link to={`/exercicios/${exercise.id}/historico`} className="flex min-h-11 flex-1 flex-col">
      <span>{exercise.name}</span>
      <span className="text-[15px] text-soft">
        {MUSCLES[exercise.primary_muscle]}, {EQUIPMENT[exercise.equipment]}
      </span>
    </Link>
  )
}
