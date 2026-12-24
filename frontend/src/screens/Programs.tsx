import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'

import { ErrorMessage } from '../components/ErrorMessage'
import { activateProgram, cloneTemplate } from '../db/catalog'
import type { Program } from '../db/db'
import { useApp } from '../lib/context'
import { WEEKDAYS } from '../lib/labels'
import { useAction, useRemote } from '../lib/remote'
import { card, page, primary, secondary, title } from '../lib/styles'

export function Programs() {
  const { db } = useApp()
  const { run, busy, error } = useAction()
  const templates = useRemote<Program[]>('templates/')
  const data = useLiveQuery(async () => {
    const [programs, exercises] = await Promise.all([db.programs.toArray(), db.exercises.toArray()])
    return { programs, names: new Map(exercises.map((e) => [e.id, e.name])) }
  }, [db])
  if (!data) return null

  const { names } = data
  const programs = data.programs.toSorted(
    (a, b) => Number(b.is_active) - Number(a.is_active) || a.name.localeCompare(b.name, 'pt'),
  )

  return (
    <main className={page}>
      <h1 className={title}>Programas</h1>
      <ErrorMessage error={error} />

      {programs.map((program) => (
        <section key={program.id} aria-label={program.name} className={card}>
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-lg font-semibold">{program.name}</h2>
            {program.is_active && <span className="shrink-0 text-sm text-accent">Ativo</span>}
          </div>
          <Days program={program} names={names} />
          <div className="flex gap-2.5">
            <Link to={`/programas/${program.id}`} className={`${secondary} flex-1`}>
              Editar
            </Link>
            {!program.is_active && (
              <button
                type="button"
                disabled={busy}
                onClick={() => run(() => activateProgram(db, program.id))}
                className={`${secondary} flex-1`}
              >
                Ativar
              </button>
            )}
          </div>
        </section>
      ))}

      <Link to="/programas/novo" className={programs.length ? secondary : primary}>
        Criar programa
      </Link>

      <h2 className="num mt-3 text-2xl font-bold uppercase">Templates</h2>
      <ErrorMessage error={templates.error} onRetry={templates.retry} />
      {templates.data?.map((template) => (
        <section key={template.id} aria-label={`Template ${template.name}`} className={card}>
          <h3 className="text-lg font-semibold">{template.name}</h3>
          <p className="text-sm text-soft">{template.description}</p>
          <Days program={template} names={names} />
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              await run(() => cloneTemplate(db, template.id))
              // O programa novo, ou o erro, aparece no topo.
              window.scrollTo(0, 0)
            }}
            className={secondary}
          >
            Usar este template
          </button>
        </section>
      ))}
    </main>
  )
}

function Days({ program, names }: { program: Program; names: Map<number, string> }) {
  if (!program.days.length) return <p className="text-sm text-muted">Ainda sem dias de treino.</p>
  return (
    <details>
      <summary className="min-h-11 cursor-pointer py-3 text-sm text-muted">
        {program.days.map((day) => day.name).join(', ')}
      </summary>
      <ul className="flex flex-col gap-4 pt-2">
        {program.days.map((day) => (
          <li key={day.id}>
            <p className="font-semibold">
              {day.name}
              {day.weekday !== null && (
                <span className="font-normal text-muted"> · {WEEKDAYS[day.weekday]}</span>
              )}
            </p>
            <ul className="text-sm text-soft">
              {day.exercises.map((planned, i) => (
                <li key={i} className="flex justify-between gap-3 py-1">
                  <span>{names.get(planned.exercise) ?? 'Exercício removido'}</span>
                  <span className="num shrink-0 text-base">
                    {planned.sets} × {planned.rep_min}–{planned.rep_max}
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </details>
  )
}
