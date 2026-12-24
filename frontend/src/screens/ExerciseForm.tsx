import { useLiveQuery } from 'dexie-react-hooks'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'

import { ErrorMessage } from '../components/ErrorMessage'
import { Field } from '../components/Field'
import { SelectField } from '../components/SelectField'
import { saveExercise, setArchived } from '../db/catalog'
import { ApiError } from '../lib/api'
import { useApp } from '../lib/context'
import { EQUIPMENT, MUSCLES } from '../lib/labels'
import { useAction } from '../lib/remote'
import { page, primary, quiet, title } from '../lib/styles'

export function ExerciseForm() {
  const { db } = useApp()
  const navigate = useNavigate()
  const { run, busy, error } = useAction()
  const id = Number(useParams().exerciseId) || undefined
  const saved = useLiveQuery(async () => (id && (await db.exercises.get(id))) || null, [db, id])

  if (saved === undefined) return null
  // O catálogo global não se edita aqui.
  if (id && (!saved || saved.is_global)) return <Navigate to="/exercicios" replace />

  const nameErrors = error instanceof ApiError ? error.fields.name : undefined

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const primary_muscle = String(form.get('primary_muscle'))
    const body = {
      name: String(form.get('name')).trim(),
      primary_muscle,
      secondary_muscles: form
        .getAll('secondary_muscles')
        .map(String)
        .filter((muscle) => muscle !== primary_muscle),
      equipment: String(form.get('equipment')),
    }
    if (await run(() => saveExercise(db, id, body))) await navigate('/exercicios')
  }

  async function archive(exercise: number) {
    if (!confirm('Arquivar este exercício? O histórico mantém-se e podes restaurá-lo.')) return
    if (await run(() => setArchived(db, exercise, true))) await navigate('/exercicios')
  }

  return (
    <main className={page}>
      <header className="flex flex-col">
        <Link to="/exercicios" className="inline-flex min-h-11 items-center text-sm text-soft">
          ‹ Exercícios
        </Link>
        <h1 className={title}>{id ? 'Editar exercício' : 'Novo exercício'}</h1>
      </header>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field
          label="Nome"
          name="name"
          required
          maxLength={100}
          defaultValue={saved?.name}
          errors={nameErrors}
        />
        <SelectField
          label="Músculo principal"
          name="primary_muscle"
          defaultValue={saved?.primary_muscle}
          options={Object.entries(MUSCLES)}
        />
        <SelectField
          label="Equipamento"
          name="equipment"
          defaultValue={saved?.equipment}
          options={Object.entries(EQUIPMENT)}
        />
        <fieldset>
          <legend className="text-sm text-muted">Músculos secundários (opcional)</legend>
          <div className="grid grid-cols-2 gap-x-3">
            {Object.entries(MUSCLES).map(([value, text]) => (
              <label key={value} className="flex min-h-11 items-center gap-2.5 text-sm">
                <input
                  type="checkbox"
                  name="secondary_muscles"
                  value={value}
                  defaultChecked={saved?.secondary_muscles.includes(value)}
                  className="size-5 shrink-0 accent-accent"
                />
                {text}
              </label>
            ))}
          </div>
        </fieldset>
        {!nameErrors && <ErrorMessage error={error} />}
        <button type="submit" disabled={busy} className={primary}>
          Guardar exercício
        </button>
      </form>
      {id && (
        <button type="button" disabled={busy} onClick={() => archive(id)} className={quiet}>
          Arquivar exercício
        </button>
      )}
    </main>
  )
}
