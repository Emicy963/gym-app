import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router'

import { ErrorMessage } from '../components/ErrorMessage'
import { SelectField } from '../components/SelectField'
import { Tip } from '../components/Tip'
import { activateProgram, cloneTemplate } from '../db/catalog'
import type { Program } from '../db/db'
import { useApp } from '../lib/context'
import { splitName } from '../lib/days'
import { FOCUSES, LEVELS, WEEKDAYS } from '../lib/labels'
import { useAction, useRemote } from '../lib/remote'
import { card, heading, page, primary, secondary, title } from '../lib/styles'
import { TONES } from '../lib/tones'
import { countSets } from '../lib/workout'

type Template = Program & { level: string; focus: string }
type Names = Map<number, string>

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
  const active = data.programs.find((program) => program.is_active)
  const others = data.programs
    .filter((program) => program !== active)
    .toSorted((a, b) => a.name.localeCompare(b.name, 'pt'))

  return (
    <main className={page}>
      {active ? (
        <section aria-label={active.name} className="flex flex-col gap-4">
          <header>
            {/* Em título, um separador no início da linha lia-se mal. */}
            <h1 className={title}>{active.name.replace(/ [·—] /g, ', ')}</h1>
            <p className="mt-2 text-[17px] text-soft">Plano ativo</p>
          </header>
          <ErrorMessage error={error} />
          <Tip step={3}>
            Plano escolhido. Agora toca em <strong>Hoje</strong>, no menu em baixo.
          </Tip>
          <Days program={active} names={names} />
          <Link to={`/programas/${active.id}`} className={secondary}>
            Editar
          </Link>
        </section>
      ) : (
        <header>
          <h1 className={title}>Plano</h1>
          <p className="mt-2 text-lg text-soft">Escolhe um pronto, em baixo, ou cria o teu.</p>
          <ErrorMessage error={error} />
        </header>
      )}

      {others.length > 0 && (
        <section aria-labelledby="others" className="flex flex-col gap-3">
          <h2 id="others" className={heading}>
            Os teus outros planos
          </h2>
          {others.map((program) => (
            <section key={program.id} aria-label={program.name} className={card}>
              <h3 className="text-xl leading-tight font-bold">{program.name}</h3>
              <DaysSummary program={program} names={names} />
              <div className="grid grid-cols-2 gap-2.5">
                <Link to={`/programas/${program.id}`} className={secondary}>
                  Editar
                </Link>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => activateProgram(db, program.id))}
                  className={secondary}
                >
                  Ativar
                </button>
              </div>
            </section>
          ))}
        </section>
      )}

      <section aria-labelledby="find" className="flex flex-col gap-3">
        <h2 id="find" className={heading}>
          Encontrar {active ? 'outro plano' : 'um plano'}
        </h2>
        <ErrorMessage error={templates.error} onRetry={templates.retry} />
        {!templates.data && !templates.error && (
          <p role="status" className="text-soft">
            A carregar os planos. Na primeira vez pode demorar um minuto.
          </p>
        )}
        {!active && templates.data && (
          <Tip step={2} points="down">
            Diz a tua experiência e os dias que tens. Depois toca em <strong>Ver planos</strong> e,
            no que gostares, em <strong>Usar este plano</strong>.
          </Tip>
        )}
        {templates.data && (
          <Templates
            templates={templates.data}
            names={names}
            busy={busy}
            onUse={async (id) => {
              await run(() => cloneTemplate(db, id))
              // O programa novo, ou o erro, aparece no topo.
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          />
        )}
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <Link to="/programas/novo" className={secondary}>
          Criar plano
        </Link>
        <Link to="/exercicios" className={secondary}>
          Exercícios
        </Link>
      </div>
    </main>
  )
}

type TemplatesProps = {
  templates: Template[]
  names: Names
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
  const [shown, setShown] = useState(0)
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
      <p className="text-[15px] text-soft">
        {found.length
          ? 'Treinas há menos de 6 meses? Escolhe Iniciante. Podes mudar tudo depois.'
          : 'Nenhum junta estas escolhas. Experimenta outro foco ou outros dias.'}
      </p>
      {found.slice(0, shown).map((template) => (
        <section
          key={template.id}
          aria-label={`Template ${template.name}`}
          className={`${card} animate-enter`}
        >
          <div>
            <h3 className="text-xl leading-tight font-bold">{template.name}</h3>
            <p className="text-[15px] text-soft">{FOCUSES[template.focus]}</p>
          </div>
          <p>{template.description}</p>
          <DaysSummary program={template} names={names} />
          <button
            type="button"
            disabled={busy}
            onClick={() => onUse(template.id)}
            className={secondary}
          >
            Usar este plano
          </button>
        </section>
      ))}
      {found.length > shown && (
        <button
          type="button"
          onClick={() => setShown(shown + PAGE)}
          className={shown ? secondary : primary}
        >
          {shown ? 'Mostrar mais' : `Ver ${found.length === 1 ? '1 plano' : `${found.length} planos`}`}
        </button>
      )}
    </>
  )
}

/** Os dias com o disco de cada um. Tocar num dia mostra os exercícios. */
function Days({ program, names }: { program: Program; names: Names }) {
  if (!program.days.length) return <p className="text-soft">Ainda sem dias de treino.</p>
  return (
    <ul>
      {program.days.map((day, i) => {
        const [name, rest] = splitName(day.name)
        const sets = countSets(day.exercises.reduce((sum, each) => sum + each.sets, 0))
        return (
          <li key={day.id}>
            <details>
              <summary className="press flex min-h-17 cursor-pointer list-none items-center gap-4 [&::-webkit-details-marker]:hidden">
                <span
                  aria-hidden="true"
                  data-plate={i % TONES}
                  className="h-13.5 w-5.5 shrink-0 rounded-md border-2 border-rim bg-hue"
                />
                <span className="flex-1">
                  <strong className="block text-[21px] leading-tight">{name}</strong>
                  <span className="text-[15px] text-soft">
                    {rest ? `${rest}, ` : ''}
                    {day.exercises.length} exercícios, {sets}
                  </span>
                </span>
                <span className="shrink-0 text-soft">
                  {day.weekday !== null && WEEKDAYS[day.weekday]}
                </span>
              </summary>
              <DayExercises day={day} names={names} />
            </details>
          </li>
        )
      })}
    </ul>
  )
}

/** Num plano que ainda não é o teu, basta uma linha até a abrires. */
function DaysSummary({ program, names }: { program: Program; names: Names }) {
  if (!program.days.length) return <p className="text-soft">Ainda sem dias de treino.</p>
  return (
    <details>
      <summary className="min-h-11 cursor-pointer py-2.5 text-[15px] text-soft">
        {program.days.map((day) => day.name).join(', ')}
      </summary>
      <ul className="flex flex-col gap-4 pt-2">
        {program.days.map((day) => (
          <li key={day.id}>
            <p className="font-bold">
              {day.name}
              {day.weekday !== null && (
                <span className="font-normal text-soft">, {WEEKDAYS[day.weekday].toLowerCase()}</span>
              )}
            </p>
            <DayExercises day={day} names={names} />
          </li>
        ))}
      </ul>
    </details>
  )
}

function DayExercises({ day, names }: { day: Program['days'][number]; names: Names }) {
  return (
    <ul className="animate-enter pb-3">
      {day.exercises.map((planned, i) => (
        <li key={i} className="flex justify-between gap-3 py-1">
          <span>{names.get(planned.exercise) ?? 'Exercício removido'}</span>
          <span className="num shrink-0 font-bold">
            {planned.sets} × {planned.rep_min}–{planned.rep_max}
          </span>
        </li>
      ))}
    </ul>
  )
}
