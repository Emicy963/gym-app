import { useLiveQuery } from 'dexie-react-hooks'
import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'

import { ErrorMessage } from '../components/ErrorMessage'
import { Field } from '../components/Field'
import { SelectField } from '../components/SelectField'
import { nutritionStatus } from '../db/queries'
import { api, ApiError } from '../lib/api'
import { oneDecimal } from '../lib/body'
import { useApp } from '../lib/context'
import { localDate } from '../lib/dates'
import { formatDecimal } from '../lib/decimal'
import { ACTIVITY_LEVELS, SEXES } from '../lib/labels'
import { type Athlete, bmi } from '../lib/nutrition'
import { useAction, useRemote } from '../lib/remote'
import { back, card, page, primary, quiet, secondary, title } from '../lib/styles'
import { readTheme, saveTheme, type ThemeChoice } from '../lib/theme'

const UNSET: [string, string] = ['', 'Por preencher']

export function Profile() {
  const { account, leave } = useApp()
  const me = useRemote<Athlete>('me/')
  const [message, setMessage] = useState<string>()

  return (
    <main className={page}>
      <header className="flex flex-col">
        <Link to="/" className={back}>
          ‹ Hoje
        </Link>
        <h1 className={title}>Perfil</h1>
        <p className="text-[15px] text-soft">{account.email}</p>
      </header>
      {me.data ? <Details me={me.data} /> : <ErrorMessage error={me.error} onRetry={me.retry} />}
      <Appearance />
      <Help />
      <Export />
      <ChangePassword />
      <button type="button" onClick={async () => setMessage(await leave())} className={secondary}>
        Sair
      </button>
      {message && (
        <p role="alert" className="text-sm text-alert">
          {message}
        </p>
      )}
      <DeleteAccount />
    </main>
  )
}

const HELP: [string, string][] = [
  ['Escolhe um plano', 'Em Plano, pela experiência, pelos dias e pelo foco. Podes mudar tudo em Editar.'],
  ['Regista o treino', 'Em Hoje, toca em Começar treino. Confirma cada série no botão grande; funciona sem rede.'],
  ['Segue a carga sugerida', 'Quando chegas ao topo das reps em todas as séries, a app diz-te para subir.'],
  ['Vê a evolução', 'Em Progresso estão as cargas, os recordes e as séries por músculo.'],
  ['Pesa-te', 'Em Corpo, 3 vezes por semana chegam. Com bulking ou cutting, a app ajusta as calorias.'],
  ['Instala a app', 'No iPhone, no Safari: Partilhar, Adicionar ao ecrã principal. No Android, no Chrome: menu, Instalar app.'],
]

function Help() {
  return (
    <details className={card}>
      <summary className="flex min-h-11 cursor-pointer items-center text-[22px] leading-tight font-bold">
        Como usar a app
      </summary>
      <dl className="mt-3 flex flex-col gap-3">
        {HELP.map(([name, text]) => (
          <div key={name}>
            <dt className="font-bold">{name}</dt>
            <dd className="text-soft">{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

function Details({ me }: { me: Athlete }) {
  const { run, busy, error } = useAction()
  const [saved, setSaved] = useState(false)
  const errors = error instanceof ApiError && error.status === 400 ? error.fields : {}

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const body = {
      sex: form.get('sex'),
      birth_date: form.get('birth_date') || null,
      height_cm: form.get('height_cm') || null,
      activity_level: form.get('activity_level'),
    }
    setSaved(await run(() => api('PATCH', 'me/', { body })))
  }

  return (
    <form onSubmit={submit} onChange={() => setSaved(false)} className="flex flex-col gap-4">
      <p className="text-[15px] text-soft">
        Serve para calcular as calorias e a proteína de cada fase. Mudá-lo não altera uma fase já
        começada.
      </p>
      <SelectField
        label="Sexo"
        name="sex"
        defaultValue={me.sex}
        options={[UNSET, ...Object.entries(SEXES)]}
      />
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
      <SelectField
        label="Nível de atividade"
        name="activity_level"
        defaultValue={me.activity_level}
        options={[UNSET, ...Object.entries(ACTIVITY_LEVELS)]}
      />
      {!Object.keys(errors).length && <ErrorMessage error={error} />}
      <button type="submit" disabled={busy} className={primary}>
        Guardar perfil
      </button>
      {saved && <p role="status">Perfil guardado.</p>}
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

const THEMES: [ThemeChoice, string][] = [
  ['auto', 'Automático'],
  ['light', 'Claro'],
  ['dark', 'Escuro'],
]

/** Fica neste telemóvel: cada aparelho pode ter o seu. */
function Appearance() {
  const [choice, setChoice] = useState(readTheme)
  return (
    <fieldset>
      <legend className="mb-1.5 text-[15px] text-soft">Aspeto</legend>
      <div className="grid grid-cols-3 gap-1.5 rounded-[20px] bg-surface p-1.5">
        {THEMES.map(([value, text]) => (
          <button
            key={value}
            type="button"
            aria-pressed={choice === value}
            onClick={() => {
              saveTheme(value)
              setChoice(value)
            }}
            className="press min-h-12 rounded-2xl font-bold text-soft aria-pressed:bg-ink aria-pressed:text-ground"
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function Export() {
  const { db } = useApp()
  const { run, busy, error } = useAction()

  async function download() {
    const pending = await db.countUnsynced()
    if (
      pending &&
      !confirm(`Há ${pending} registos por enviar que não vão no ficheiro. Exportar mesmo assim?`)
    )
      return
    await run(async () => {
      const data = await api('GET', 'me/export/')
      const file = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = `os-meus-dados-${localDate(new Date())}.json`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    })
  }

  return (
    <section aria-label="Os meus dados" className={card}>
      <p className="text-[15px] text-soft">
        Descarrega uma cópia da conta, dos planos, dos exercícios, de todos os treinos, das
        medidas, das fases e das metas. As fotos vão num ficheiro à parte.
      </p>
      <button type="button" disabled={busy} onClick={download} className={secondary}>
        Exportar os meus dados
      </button>
      <a href="/api/v1/me/export/photos/" download className={secondary}>
        Exportar as minhas fotos
      </a>
      <ErrorMessage error={error} />
    </section>
  )
}

function ChangePassword() {
  const { run, busy, error } = useAction()
  const [open, setOpen] = useState(false)
  const [saved, setSaved] = useState(false)
  const errors = error instanceof ApiError && error.status === 400 ? error.fields : {}

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget))
    if (!(await run(() => api('POST', 'me/password/', { body })))) return
    setOpen(false)
    setSaved(true)
  }

  if (!open) {
    return (
      <>
        <button type="button" onClick={() => setOpen(true)} className={secondary}>
          Mudar a palavra-passe
        </button>
        {saved && <p role="status">Palavra-passe mudada. Os outros aparelhos têm de voltar a entrar.</p>}
      </>
    )
  }
  return (
    <form onSubmit={submit} aria-label="Mudar a palavra-passe" className={card}>
      <h2 className="text-[22px] leading-tight font-bold">Mudar a palavra-passe</h2>
      <Field
        label="Palavra-passe atual"
        name="current"
        type="password"
        autoComplete="current-password"
        required
        errors={errors.current}
      />
      <Field
        label="Palavra-passe nova"
        name="new"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
        errors={errors.new}
      />
      {!Object.keys(errors).length && <ErrorMessage error={error} />}
      <button type="submit" disabled={busy} className={primary}>
        Guardar palavra-passe
      </button>
      <button type="button" onClick={() => setOpen(false)} className={quiet}>
        Cancelar
      </button>
    </form>
  )
}

function DeleteAccount() {
  const { forget } = useApp()
  const { run, busy, error } = useAction()
  const [open, setOpen] = useState(false)
  const passwordErrors = error instanceof ApiError ? error.fields.password : undefined

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const password = new FormData(event.currentTarget).get('password')
    if (!confirm('Eliminar a conta e todos os dados? Não é possível recuperá-los.')) return
    if (await run(() => api('DELETE', 'me/', { body: { password } }))) await forget()
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={quiet}>
        Eliminar conta
      </button>
    )
  }
  return (
    <form onSubmit={submit} className={card}>
      <h2 className="text-[22px] leading-tight font-bold">Eliminar conta</h2>
      <p className="text-[15px] text-soft">
        Apaga a conta e todos os treinos, planos, exercícios, medidas, fases e fotos, no
        servidor e neste telemóvel.
      </p>
      <Field
        label="Palavra-passe"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        errors={passwordErrors}
      />
      {!passwordErrors && <ErrorMessage error={error} />}
      <button type="submit" disabled={busy} className={secondary}>
        Eliminar definitivamente
      </button>
      <button type="button" onClick={() => setOpen(false)} className={quiet}>
        Cancelar
      </button>
    </form>
  )
}
