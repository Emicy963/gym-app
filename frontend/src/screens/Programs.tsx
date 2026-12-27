import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router'

import { ErrorMessage } from '../components/ErrorMessage'
import { SelectField } from '../components/SelectField'
import { activateProgram, cloneTemplate } from '../db/catalog'
import type { Program } from '../db/db'
import { useApp } from '../lib/context'
import { FOCUSES, LEVELS, WEEKDAYS } from '../lib/labels'
import { useAction, useRemote } from '../lib/remote'
import { card, page, primary, secondary, title } from '../lib/styles'

type Template = Program & { level: string; focus: string }

export function Programs() {
  const { db } = useApp()
  const { run, busy, error } = useAction()
  const templates = useRemote<Template[]>('templates/')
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
      {templates.data && (
        <Templates
          templates={templates.data}
          names={names}
          busy={busy}
          onUse={async (id) => {
            await run(() => cloneTemplate(db, id))
            // O programa novo, ou o erro, aparece no topo.
            window.scrollTo(0, 0)
          }}
        />
      )}
    </main>
  )
}

type TemplatesProps = {
  templates: Template[]
  names: Map<number, string>
  busy: boolean
  onUse: (id: number) => void
}

const ANY: [string, string] = ['', 'Tanto faz']
const PAGE = 10

/** Quem ainda não tem divisão de treino encontra a sua pela experiência, pelos dias e pelo foco. */
function Templates({ templates, names, busy, onUse }: TemplatesProps) {
  const [level, setLevel] = useState('')
  const [days, setDays] = useState('')
  const [focus, setFocus] = useState('')
  const [shown, setShown] = useState(PAGE)
  const order = Object.keys(LEVELS)
  const counts = [...new Set(templates.map((each) => each.days.length))].toSorted((a, b) => a - b)
  const found = templates
    .filter(
      (each) =>
        (!level || each.level === level) &&
        (!focus || each.focus === focus) &&
        (!days || each.days.length === Number(days)),
    )
    .toSorted(
      (a, b) =>
        order.indexOf(a.level) - order.indexOf(b.level) || a.days.length - b.days.length,
    )

  return (
    <>
      <section aria-label="Encontrar um template" className={card}>
        <div className="grid grid-cols-2 gap-3">
          <SelectField
            label="Experiência"
            value={level}
            onChange={(event) => setLevel(event.target.value)}
            options={[ANY, ...Object.entries(LEVELS)]}
          />
          <SelectField
            label="Dias por semana"
            value={days}
            onChange={(event) => setDays(event.target.value)}
            options={[ANY, ...counts.map((n): [string, string] => [String(n), `${n} dias`])]}
          />
        </div>
        <SelectField
          label="Foco"
          value={focus}
          onChange={(event) => setFocus(event.target.value)}
          options={[ANY, ...Object.entries(FOCUSES)]}
        />
        <p className="text-sm text-muted">
          {found.length
            ? `${found.length} de ${templates.length} templates. Treinas há menos de 6 meses? Escolhe Iniciante.`
            : 'Nenhum junta estas escolhas. Experimenta outro foco ou outros dias.'}
        </p>
      </section>
      {found.slice(0, shown).map((template) => (
        <section key={template.id} aria-label={`Template ${template.name}`} className={card}>
          <h3 className="text-lg font-semibold">{template.name}</h3>
          <p className="text-sm text-muted">
            {[LEVELS[template.level], FOCUSES[template.focus]].filter(Boolean).join(' · ')}
          </p>
          <p className="text-sm text-soft">{template.description}</p>
          <Days program={template} names={names} />
          <button
            type="button"
            disabled={busy}
            onClick={() => onUse(template.id)}
            className={secondary}
          >
            Usar este template
          </button>
        </section>
      ))}
      {found.length > shown && (
        <button type="button" onClick={() => setShown(shown + PAGE)} className={secondary}>
          Mostrar mais
        </button>
      )}
    </>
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
