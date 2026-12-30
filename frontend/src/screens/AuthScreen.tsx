import { type FormEvent, useState } from 'react'

import { EntryBar } from '../components/EntryBar'
import { Field } from '../components/Field'
import { Logo } from '../components/Logo'
import type { Account } from '../lib/account'
import { api, ApiError, type FieldErrors } from '../lib/api'
import { act, back, header, primary, quiet, title } from '../lib/styles'
import { useTone } from '../lib/theme'

type Props = { email?: string; onDone: (account: Account) => void; onCancel?: () => void }

type Step = 'welcome' | 'login' | 'register' | 'ask' | 'code'
const STEPS: Record<Exclude<Step, 'welcome'>, { path: string; name: string; button: string }> = {
  login: { path: 'auth/login/', name: 'De volta à barra.', button: 'Entrar' },
  register: { path: 'auth/register/', name: 'Criar conta', button: 'Criar conta' },
  ask: { path: 'auth/reset/', name: 'Recuperar conta', button: 'Enviar código' },
  code: { path: 'auth/reset/confirm/', name: 'Código enviado', button: 'Guardar e entrar' },
}

const LEFT = ['Barra pronta. Podes entrar.', 'Falta um disco.', 'Faltam dois discos.', 'Faltam três discos.']

export function AuthScreen({ email: known = '', onDone, onCancel }: Props) {
  const [step, setStep] = useState<Step>(known ? 'login' : 'welcome')
  const [email, setEmail] = useState(known)
  const [password, setPassword] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})

  useTone(undefined)

  function go(next: Step) {
    setStep(next)
    setPassword('')
    setErrors({})
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (step === 'welcome') return
    const form = new FormData(event.currentTarget)
    const body = {
      email,
      code: form.get('code') ?? undefined,
      password: password || undefined,
      consent: consent,
    }
    setBusy(true)
    setErrors({})
    try {
      const account = await api<Account>('POST', STEPS[step].path, { body })
      if (step === 'ask') {
        go('code')
        setBusy(false)
      } else onDone(account)
    } catch (error) {
      setErrors(
        error instanceof ApiError && error.status < 500
          ? error.fields
          : { detail: ['Sem ligação ao servidor. Verifica a rede e tenta de novo.'] },
      )
      setBusy(false)
    }
  }

  if (step === 'welcome') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md animate-enter flex-col bg-field px-6 pt-6.5 pb-4 text-onfield">
        <Logo />
        <h1 className="mt-6.5 text-[clamp(38px,13.8vw,54px)] leading-[0.98] font-bold tracking-[-0.04em] text-title short:mt-5 short:text-[42px]">
          Cada treino põe um disco na barra.
        </h1>
        <p className="mt-3.5 mb-5 text-lg leading-snug">
          Segue o teu plano, regista cada série e sabe quando subir a carga.
        </p>
        <EntryBar
          upright
          className="min-h-40 flex-1 short:min-h-32"
          plates={[
            ['Push', true],
            ['Pull', true],
            ['Pernas', true],
            ['Superior', true],
            ['Hoje', false],
          ]}
        />
        <div className="mt-6 flex flex-col gap-2.5">
          <button type="button" onClick={() => go('register')} className={act}>
            Criar conta
          </button>
          <button
            type="button"
            onClick={() => go('login')}
            className="press min-h-13.5 rounded-2xl border-2 border-current text-lg font-bold"
          >
            Já tenho conta
          </button>
          <p className="flex items-center justify-center gap-1.5 text-[15px]">
            Só com convite.
            <a
              href="/conhece"
              className="flex min-h-11 items-center font-bold underline underline-offset-4"
            >
              Pedir convite
            </a>
          </p>
        </div>
      </main>
    )
  }

  const plates = [/^\S+@\S+\.\S+$/.test(email), password.length >= 8, consent]
  const left = plates.filter((on) => !on).length
  const recovering = step === 'ask' || step === 'code'
  const [backText, goBack] = recovering
    ? ['Entrar', () => go('login')]
    : onCancel && step === 'login'
      ? ['Continuar sem sincronizar', onCancel]
      : onCancel
        ? ['Entrar', () => go('login')]
        : ['Voltar', () => go('welcome')]

  return (
    <main className="mx-auto flex min-h-dvh max-w-md animate-enter flex-col">
      <header className={header}>
        <button type="button" onClick={goBack} className={`${back} -mb-1 text-onfield!`}>
          ‹ {backText}
        </button>
        <h1 className={`${title} max-w-[6em] text-title short:max-w-none`}>{STEPS[step].name}</h1>
        {step === 'login' && (
          <EntryBar
            className="h-36 short:h-20"
            plates={[
              ['', true],
              ['', true],
              ['', true],
            ]}
          />
        )}
        {step === 'register' && (
          <>
            <EntryBar className="h-26" plates={plates.map((on, i) => [String(i + 1), on])} />
            <p role="status" className="font-semibold">
              {LEFT[left]}
            </p>
          </>
        )}
        {step === 'ask' && <p>Enviamos-te um código por email para mudares a palavra-passe.</p>}
        {step === 'code' && (
          <p role="status">
            Se {email} tiver conta, o código chega em poucos minutos. Vê também o spam. Vale 15
            minutos.
          </p>
        )}
      </header>
      <form onSubmit={submit} className="flex flex-1 flex-col gap-4 px-6 pt-5.5 pb-4">
        {step === 'code' ? (
          <Field
            key="code"
            label="Código de 6 algarismos"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            errors={errors.code}
          />
        ) : (
          <Field
            key="email"
            label={step === 'register' ? 'Email do convite' : 'Email'}
            name="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            errors={errors.email}
          />
        )}
        {step !== 'ask' && (
          <Field
            key={step}
            label={step === 'code' ? 'Palavra-passe nova' : 'Palavra-passe'}
            hint={step === 'login' ? undefined : '8 caracteres ou mais.'}
            name="password"
            type="password"
            autoComplete={step === 'login' ? 'current-password' : 'new-password'}
            minLength={step === 'login' ? undefined : 8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            errors={errors.password}
          />
        )}
        {step === 'register' && (
          <label className="flex items-start gap-3.5 text-[15px]">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              required
              className="size-6.5 shrink-0 accent-mark"
            />
            <span>
              Autorizo o tratamento dos meus dados de treino, corporais e de nutrição para usar a
              app. Os emails da conta são enviados pelo Brevo. Posso exportar os dados ou eliminar a
              conta quando quiser.
            </span>
          </label>
        )}
        {(errors.detail ?? errors.consent) && (
          <p role="alert" className="text-sm text-alert">
            {(errors.detail ?? errors.consent).join(' ')}
          </p>
        )}
        {step === 'login' && (
          <button type="button" onClick={() => go('ask')} className={`${quiet} self-start text-[15px]`}>
            Esqueci-me da palavra-passe
          </button>
        )}
        <div className="mt-auto flex flex-col gap-1.5 pt-2">
          <button type="submit" disabled={busy} className={primary}>
            {STEPS[step].button}
          </button>
          {step === 'code' && (
            <button type="button" onClick={() => go('ask')} className={quiet}>
              Pedir outro código
            </button>
          )}
          {!recovering && (
            <button
              type="button"
              onClick={() => go(step === 'login' ? 'register' : 'login')}
              className={quiet}
            >
              {step === 'login' ? 'Ainda não tenho conta' : 'Já tenho conta'}
            </button>
          )}
        </div>
      </form>
    </main>
  )
}
