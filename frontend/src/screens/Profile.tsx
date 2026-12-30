import { useLiveQuery } from 'dexie-react-hooks'
import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'

import { ErrorMessage } from '../components/ErrorMessage'
import { Field } from '../components/Field'
import { trainingHistory } from '../db/queries'
import { api, ApiError } from '../lib/api'
import { oneDecimal } from '../lib/body'
import { useApp } from '../lib/context'
import { localDate } from '../lib/dates'
import { formatDecimal } from '../lib/decimal'
import { ACTIVITY_LEVELS, SEXES } from '../lib/labels'
import { ageOn, type Athlete } from '../lib/nutrition'
import { totals } from '../lib/progress'
import { useAction, useRemote } from '../lib/remote'
import {
  back,
  card,
  header,
  heading,
  primary,
  quiet,
  secondary,
  segment,
  segments,
  title,
} from '../lib/styles'
import { readTheme, saveTheme, type ThemeChoice, useTone } from '../lib/theme'

const row = 'flex min-h-12.5 w-full items-center justify-between gap-3 text-left'
const ROWS = 'flex flex-col rounded-[22px] bg-surface px-4.5 pt-4 pb-2 *:not-first:not-last:border-b *:border-line'

export function Profile() {
  const { account, db, leave } = useApp()
  const me = useRemote<Athlete>('me/')
  const [message, setMessage] = useState<string>()
  const done = useLiveQuery(async () => totals(await trainingHistory(db)), [db])
  useTone(undefined)
  if (!done) return null

  return (
    <main className="mx-auto max-w-md animate-enter">
      <header className={header}>
        <div className="flex items-center justify-between gap-4">
          <Link to="/" className={`${back} text-onfield!`}>
            ‹ Hoje
          </Link>
          <p className="min-w-0 truncate text-[15px]">{account.email}</p>
        </div>
        {done.workouts ? (
          <>
            <h1 className="num text-[26px] leading-tight font-bold tracking-[-0.02em] text-title">
              <span className="block text-[132px] leading-[0.86] tracking-[-0.055em]">
                {done.workouts}
              </span>{' '}
              <span className="mt-3 block">{done.workouts === 1 ? 'treino feito' : 'treinos feitos'}</span>
            </h1>
            <dl className="num grid grid-cols-3 gap-3">
              {[
                [done.sets, done.sets === 1 ? 'série' : 'séries'],
                [
                  `${formatDecimal(done.tonnes < 10 ? oneDecimal(done.tonnes) : Math.round(done.tonnes))} t`,
                  'levantadas',
                ],
                [done.weeks, done.weeks === 1 ? 'semana ativa' : 'semanas ativas'],
              ].map(([value, name]) => (
                <div key={name} className="flex flex-col-reverse justify-end">
                  <dt className="text-[15px]">{name}</dt>
                  <dd className="text-3xl leading-tight font-bold tracking-[-0.02em]">{value}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <>
            <h1 className={`${title} text-title`}>Falta o primeiro disco.</h1>
            <p>Acaba um treino e os teus números aparecem aqui.</p>
          </>
        )}
      </header>

      <div className="flex flex-col gap-5 px-6 pt-5.5 pb-8">
        <section className={ROWS}>
          <div className="flex items-center justify-between">
            <h2 className={heading}>Os teus dados</h2>
            <Link to="/perfil/dados" className={`${quiet} flex items-center`}>
              Editar
            </Link>
          </div>
          {me.data ? (
            <Details me={me.data} />
          ) : (
            <ErrorMessage error={me.error} onRetry={me.retry} />
          )}
        </section>
        <Appearance />
        <section className={ROWS}>
          <h2 className={heading}>Conta</h2>
          <Help />
          <ChangePassword />
          <Export />
        </section>
        <div className="flex flex-col gap-1.5">
          <button type="button" onClick={async () => setMessage(await leave())} className={secondary}>
            Sair
          </button>
          {message && (
            <p role="alert" className="text-sm text-alert">
              {message}
            </p>
          )}
          <DeleteAccount />
        </div>
      </div>
    </main>
  )
}

function Details({ me }: { me: Athlete }) {
  const [today] = useState(() => localDate(new Date()))
  const rows = [
    ['Sexo', SEXES[me.sex]],
    ['Idade', me.birth_date && `${ageOn(me.birth_date, today)} anos`],
    ['Altura', me.height_cm && `${me.height_cm} cm`],
    ['Atividade', ACTIVITY_LEVELS[me.activity_level]],
  ]
  return (
    <dl className="*:not-last:border-b *:border-line">
      {rows.map(([name, value]) => (
        <div key={name} className={row}>
          <dt className="text-soft">{name}</dt>
          <dd className={value ? 'font-bold' : 'text-soft'}>{value || 'Por preencher'}</dd>
        </div>
      ))}
    </dl>
  )
}

function Chevron() {
  return (
    <span aria-hidden="true" className="text-2xl leading-none text-soft group-open:rotate-90">
      ›
    </span>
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
    <details className="group">
      <summary className={`${row} cursor-pointer`}>
        Como usar a app
        <Chevron />
      </summary>
      <dl className="mt-1 mb-4 flex flex-col gap-3">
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
      <legend className={`${heading} mb-2`}>Aspeto</legend>
      <div className={segments}>
        {THEMES.map(([value, text]) => (
          <button
            key={value}
            type="button"
            aria-pressed={choice === value}
            onClick={() => {
              saveTheme(value)
              setChoice(value)
            }}
            className={segment}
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
    <>
      <button type="button" disabled={busy} onClick={download} className={row}>
        Exportar os meus dados
        <Chevron />
      </button>
      {error !== undefined && <ErrorMessage error={error} />}
      <a href="/api/v1/me/export/photos/" download className={row}>
        Exportar as minhas fotos
        <Chevron />
      </a>
    </>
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
        <button type="button" onClick={() => setOpen(true)} className={row}>
          Mudar a palavra-passe
          <Chevron />
        </button>
        {saved && <p role="status">Palavra-passe mudada. Os outros aparelhos têm de voltar a entrar.</p>}
      </>
    )
  }
  return (
    <form onSubmit={submit} aria-label="Mudar a palavra-passe" className="flex flex-col gap-3 py-4">
      <h3 className="font-bold">Mudar a palavra-passe</h3>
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
        hint="8 caracteres ou mais."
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
