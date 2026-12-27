import { useLiveQuery } from 'dexie-react-hooks'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router'

import { ErrorMessage } from '../components/ErrorMessage'
import { ExercisePicker } from '../components/ExercisePicker'
import { Field } from '../components/Field'
import { SelectField } from '../components/SelectField'
import { deleteProgram, saveProgram } from '../db/catalog'
import type { Program } from '../db/db'
import { useApp } from '../lib/context'
import { STRATEGIES, WEEKDAYS } from '../lib/labels'
import {
  type Draft,
  type DraftDay,
  type DraftErrors,
  type DraftExercise,
  fromDraft,
  MAX_DAYS,
  MAX_EXERCISES,
  move,
  newDay,
  newExercise,
  toDraft,
} from '../lib/program'
import { useAction, useRemote } from '../lib/remote'
import { card, page, primary, quiet, secondary, title } from '../lib/styles'

export function ProgramEditor() {
  const { programId } = useParams()
  // Lê do servidor e não da base local: guardar por cima de uma cópia antiga perdia alterações.
  const { data, error, retry } = useRemote<Program>(programId ? `programs/${programId}/` : null)

  if (!programId) return <Editor />
  if (data) return <Editor key={data.id} program={data} />
  return (
    <main className={page}>
      <Link to="/programas" className="inline-flex min-h-11 items-center text-sm text-soft">
        ‹ Programas
      </Link>
      {error ? <ErrorMessage error={error} onRetry={retry} /> : <p role="status">A abrir…</p>}
    </main>
  )
}

function Editor({ program }: { program?: Program }) {
  const { db } = useApp()
  const navigate = useNavigate()
  const { run, busy, error } = useAction()
  const [original] = useState<Draft>(() =>
    program ? toDraft(program) : { name: '', description: '', days: [newDay()] },
  )
  const [draft, setDraft] = useState(original)
  const [errors, setErrors] = useState<DraftErrors>({})
  const [open, setOpen] = useState<string>()
  const [picking, setPicking] = useState<{ day: string; item?: DraftExercise }>()
  const exercises = useLiveQuery(() => db.exercises.toArray(), [db]) ?? []
  const leaving = useRef(false)
  const changed = draft !== original

  useBlocker(() => changed && !leaving.current && !confirm('Sair sem guardar as alterações?'))
  useEffect(() => {
    if (!changed) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [changed])

  const setDays = (days: DraftDay[]) => setDraft({ ...draft, days })
  const setDay = (key: string, changes: Partial<DraftDay>) =>
    setDays(draft.days.map((day) => (day.key === key ? { ...day, ...changes } : day)))
  const setItem = (day: DraftDay, key: string, changes: Partial<DraftExercise>) =>
    setDay(day.key, {
      exercises: day.exercises.map((item) => (item.key === key ? { ...item, ...changes } : item)),
    })

  async function leave() {
    leaving.current = true
    await navigate('/programas', { replace: true })
  }

  async function save() {
    const { program: body, errors: found } = fromDraft(draft)
    setErrors(found)
    if (Object.keys(found).length) return
    if (await run(() => saveProgram(db, program?.id, body))) await leave()
  }

  async function remove(id: number) {
    if (!confirm('Apagar este programa? Os treinos já registados ficam no histórico.')) return
    if (await run(() => deleteProgram(db, id))) await leave()
  }

  function pick(exercise: number) {
    const day = draft.days.find((each) => each.key === picking?.day)
    if (day && picking?.item) setItem(day, picking.item.key, { exercise, notes: '' })
    else if (day) {
      const added = newExercise(exercise)
      setDay(day.key, { exercises: [...day.exercises, added] })
      setOpen(added.key)
    }
    setPicking(undefined)
  }

  const message = (key: string) => (errors[key] ? [errors[key]] : undefined)
  const nameOf = (exercise: number) =>
    exercises.find((each) => each.id === exercise)?.name ?? 'Exercício removido'

  return (
    <main className={page}>
      <header className="flex flex-col">
        <Link to="/programas" className="inline-flex min-h-11 items-center text-sm text-soft">
          ‹ Programas
        </Link>
        <h1 className={title}>{program ? 'Editar programa' : 'Novo programa'}</h1>
      </header>

      <Field
        label="Nome do programa"
        value={draft.name}
        maxLength={100}
        onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        errors={message('name')}
      />
      <Field
        label="Descrição (opcional)"
        value={draft.description}
        maxLength={1000}
        onChange={(event) => setDraft({ ...draft, description: event.target.value })}
      />

      {draft.days.map((day, dayIndex) => (
        <section key={day.key} aria-label={day.name || `Dia ${dayIndex + 1}`} className={card}>
          <div className="grid grid-cols-2 items-start gap-3">
            <Field
              label="Nome do dia"
              value={day.name}
              maxLength={50}
              onChange={(event) => setDay(day.key, { name: event.target.value })}
              errors={message(`${day.key}.name`)}
            />
            <SelectField
              label="Dia da semana"
              value={day.weekday ?? ''}
              onChange={({ target }) =>
                setDay(day.key, { weekday: target.value === '' ? null : Number(target.value) })
              }
              options={[['', 'Livre'], ...WEEKDAYS.map((d, i): [string, string] => [String(i), d])]}
            />
          </div>

          <ul className="divide-y divide-line">
            {day.exercises.map((item, index) => {
              const hasErrors = Object.keys(errors).some((key) => key.startsWith(`${item.key}.`))
              const expanded = open === item.key || hasErrors
              return (
                <li key={item.key} className="flex flex-col gap-3 py-1">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setOpen(open === item.key ? undefined : item.key)}
                    className="flex min-h-12 items-center justify-between gap-3 text-left"
                  >
                    <span>{nameOf(item.exercise)}</span>
                    <span className="num shrink-0 text-lg font-semibold text-soft">
                      {item.sets} × {item.rep_min}–{item.rep_max}
                    </span>
                  </button>
                  {expanded && (
                    <PlannedFields
                      item={item}
                      errors={(field) => message(`${item.key}.${field}`)}
                      onChange={(changes) => setItem(day, item.key, changes)}
                      onSwap={() => setPicking({ day: day.key, item })}
                      onRemove={() =>
                        setDay(day.key, {
                          exercises: day.exercises.filter((each) => each.key !== item.key),
                        })
                      }
                      position={
                        <MoveButtons
                          of={nameOf(item.exercise)}
                          index={index}
                          count={day.exercises.length}
                          onMove={(by) =>
                            setDay(day.key, { exercises: move(day.exercises, index, by) })
                          }
                        />
                      }
                    />
                  )}
                </li>
              )
            })}
          </ul>

          <button
            type="button"
            disabled={day.exercises.length >= MAX_EXERCISES}
            onClick={() => setPicking({ day: day.key })}
            className={secondary}
          >
            + Exercício
          </button>
          <div className="flex items-center justify-between gap-2.5">
            <MoveButtons
              of={day.name || `dia ${dayIndex + 1}`}
              index={dayIndex}
              count={draft.days.length}
              onMove={(by) => setDays(move(draft.days, dayIndex, by))}
            />
            <button
              type="button"
              onClick={() => {
                if (!day.exercises.length || confirm(`Remover ${day.name || 'este dia'}?`))
                  setDays(draft.days.filter((each) => each.key !== day.key))
              }}
              className={quiet}
            >
              Remover dia
            </button>
          </div>
        </section>
      ))}

      <button
        type="button"
        disabled={draft.days.length >= MAX_DAYS}
        onClick={() => setDays([...draft.days, newDay()])}
        className={secondary}
      >
        + Dia de treino
      </button>

      {program && (
        <button type="button" disabled={busy} onClick={() => remove(program.id)} className={quiet}>
          Apagar programa
        </button>
      )}

      <div className="sticky bottom-0 -mx-5 -mb-8 flex flex-col gap-2 border-t border-line bg-ground px-5 py-3">
        {Object.keys(errors).length > 0 && (
          <p role="alert" className="text-sm text-accent">
            Corrige os campos assinalados.
          </p>
        )}
        <ErrorMessage error={error} />
        <button type="button" disabled={busy} onClick={save} className={primary}>
          Guardar programa
        </button>
      </div>

      {picking && (
        <ExercisePicker
          title={picking.item ? 'Trocar exercício' : 'Adicionar exercício'}
          exercises={exercises}
          current={exercises.find((each) => each.id === picking.item?.exercise)}
          onPick={pick}
          onClose={() => setPicking(undefined)}
        />
      )}
    </main>
  )
}

const FIELDS = [
  ['sets', 'Séries', 'numeric'],
  ['rep_min', 'Reps mín.', 'numeric'],
  ['rep_max', 'Reps máx.', 'numeric'],
  ['target_rir', 'RIR', 'numeric'],
  ['target_rir_last', 'RIR última', 'numeric'],
  ['rest_seconds', 'Descanso (s)', 'numeric'],
  ['load_increment', 'Subir (kg)', 'decimal'],
] as const

type FieldsProps = {
  item: DraftExercise
  errors: (field: string) => string[] | undefined
  onChange: (changes: Partial<DraftExercise>) => void
  onSwap: () => void
  onRemove: () => void
  position: ReactNode
}

function PlannedFields({ item, errors, onChange, onSwap, onRemove, position }: FieldsProps) {
  return (
    <div className="flex flex-col gap-3 pb-3">
      <div className="grid grid-cols-3 items-start gap-3 *:min-w-0">
        {FIELDS.map(([field, label, inputMode]) => (
          <Field
            key={field}
            label={label}
            inputMode={inputMode}
            autoComplete="off"
            placeholder={field === 'target_rir_last' ? item.target_rir : undefined}
            value={item[field]}
            onFocus={(event) => event.target.select()}
            onChange={(event) => onChange({ [field]: event.target.value })}
            errors={errors(field)}
          />
        ))}
      </div>
      <SelectField
        label="Método de progressão"
        value={item.progression_strategy}
        onChange={(event) => onChange({ progression_strategy: event.target.value })}
        options={Object.entries(STRATEGIES)}
      />
      {item.progression_strategy === 'top_set' && (
        <Field
          label="Baixar nas séries seguintes (%), de 10 a 15"
          inputMode="numeric"
          autoComplete="off"
          value={item.backoff_percent}
          onFocus={(event) => event.target.select()}
          onChange={(event) => onChange({ backoff_percent: event.target.value })}
          errors={errors('backoff_percent')}
        />
      )}
      <Field
        label="Nota"
        autoComplete="off"
        maxLength={200}
        value={item.notes}
        onChange={(event) => onChange({ notes: event.target.value })}
      />
      <div className="flex items-center justify-between gap-2.5">
        {position}
        <button type="button" onClick={onSwap} className={quiet}>
          Trocar
        </button>
        <button type="button" onClick={onRemove} className={quiet}>
          Remover
        </button>
      </div>
    </div>
  )
}

type MoveProps = { of: string; index: number; count: number; onMove: (by: -1 | 1) => void }

function MoveButtons({ of, index, count, onMove }: MoveProps) {
  return (
    <div className="flex gap-2">
      <button
        type="button"
        aria-label={`Subir ${of}`}
        disabled={index === 0}
        onClick={() => onMove(-1)}
        className={`${secondary} min-w-11`}
      >
        ↑
      </button>
      <button
        type="button"
        aria-label={`Descer ${of}`}
        disabled={index === count - 1}
        onClick={() => onMove(1)}
        className={`${secondary} min-w-11`}
      >
        ↓
      </button>
    </div>
  )
}
