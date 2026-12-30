import { useLiveQuery } from 'dexie-react-hooks'
import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'

import { ErrorMessage } from '../components/ErrorMessage'
import { Field } from '../components/Field'
import { nutritionStatus } from '../db/queries'
import { api, ApiError } from '../lib/api'
import { oneDecimal } from '../lib/body'
import { useApp } from '../lib/context'
import { localDate } from '../lib/dates'
import { formatDecimal } from '../lib/decimal'
import { ACTIVITY_HINTS, ACTIVITY_LEVELS, SEXES } from '../lib/labels'
import { type Athlete, bmi } from '../lib/nutrition'
import { useAction, useRemote } from '../lib/remote'
import { back, header, primary, segment, segments, title } from '../lib/styles'
import { useTone } from '../lib/theme'

export function ProfileDetails() {
  const me = useRemote<Athlete>('me/')
  useTone(undefined)
  return (
    <main className="mx-auto max-w-md animate-enter">
      <header className={header}>
        <Link to="/perfil" className={`${back} -mb-1 text-onfield!`}>
          ‹ Perfil
        </Link>
        <h1 className={`${title} text-title`}>Os teus dados</h1>
        <p>Servem para calcular as calorias e a proteína. Não mudam uma fase já começada.</p>
      </header>
      <div className="px-6 pt-5.5 pb-8">
        {me.data ? <Form me={me.data} /> : <ErrorMessage error={me.error} onRetry={me.retry} />}
      </div>
    </main>
  )
}

const legend = 'mb-1.5 text-[15px] text-soft'

function Form({ me }: { me: Athlete }) {
  const { run, busy, error } = useAction()
  const [saved, setSaved] = useState(false)
  const errors = error instanceof ApiError && error.status === 400 ? error.fields : {}

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const body = {
      sex: form.get('sex') ?? '',
      birth_date: form.get('birth_date') || null,
      height_cm: form.get('height_cm') || null,
      activity_level: form.get('activity_level') ?? '',
    }
    setSaved(await run(() => api('PATCH', 'me/', { body })))
  }

  return (
    <form onSubmit={submit} onChange={() => setSaved(false)} className="flex flex-col gap-4.5">
      <fieldset>
        <legend className={legend}>Sexo</legend>
        <div className={segments}>
          {Object.entries(SEXES).map(([value, name]) => (
            <label key={value} className={`${segment} relative`}>
              <input
                type="radio"
                name="sex"
                value={value}
                defaultChecked={me.sex === value}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-[1.4fr_1fr] gap-3">
        <Field
          label="Data de nascimento"
          name="birth_date"
          type="date"
          defaultValue={me.birth_date ?? ''}
          errors={errors.birth_date}
        />
        <Field
          label="Altura (cm)"
          name="height_cm"
          inputMode="numeric"
          autoComplete="off"
          defaultValue={me.height_cm ?? ''}
          errors={errors.height_cm}
        />
      </div>
      <fieldset>
        <legend className={legend}>Nível de atividade</legend>
        <div className="rounded-[22px] bg-surface px-4.5 py-1 *:not-last:border-b *:border-line">
          {Object.entries(ACTIVITY_LEVELS).map(([value, name]) => (
            <label key={value} className="flex min-h-15.5 items-center gap-3.5 py-2">
              {/* A opção é um disco: cheio, está escolhido. */}
              <input
                type="radio"
                name="activity_level"
                value={value}
                defaultChecked={me.activity_level === value}
                className="h-9.5 w-4.5 shrink-0 cursor-pointer appearance-none rounded-[5px] border-2 border-ink checked:bg-ink"
              />
              <span>
                <span className="block leading-tight font-bold">{name}</span>
                <span className="text-[15px] text-soft">{ACTIVITY_HINTS[value]}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {!Object.keys(errors).length && <ErrorMessage error={error} />}
      <button type="submit" disabled={busy} className={primary}>
        Guardar
      </button>
      {saved && <p role="status">Dados guardados.</p>}
      {me.height_cm && <Bmi height={me.height_cm} />}
    </form>
  )
}

function Bmi({ height }: { height: number }) {
  const { db } = useApp()
  const weight = useLiveQuery(
    async () => (await nutritionStatus(db, localDate(new Date()))).weight,
    [db],
  )
  if (!weight) return null
  return (
    <p className="text-[15px] text-soft">
      IMC: {formatDecimal(oneDecimal(bmi(weight, height)))}. Só informativo: não distingue músculo de
      gordura.
    </p>
  )
}
