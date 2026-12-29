import { type FormEvent, useState } from 'react'

import { Field } from '../components/Field'
import { Logo } from '../components/Logo'
import type { Account } from '../lib/account'
import { api, ApiError, type FieldErrors } from '../lib/api'
import { primary, title } from '../lib/styles'

type Props = { email?: string; onDone: (account: Account) => void; onCancel?: () => void }

type Step = 'login' | 'register' | 'ask' | 'code'
const STEPS: Record<Step, { path: string; name: string; button: string }> = {
  login: { path: 'auth/login/', name: 'Entrar', button: 'Entrar' },
  register: { path: 'auth/register/', name: 'Criar conta', button: 'Criar conta' },
  ask: { path: 'auth/reset/', name: 'Recuperar conta', button: 'Enviar código' },
  code: { path: 'auth/reset/confirm/', name: 'Código enviado', button: 'Guardar e entrar' },
}

export function AuthScreen({ email: known = '', onDone, onCancel }: Props) {
  const [step, setStep] = useState<Step>('login')
  const [email, setEmail] = useState(known)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})

  function go(next: Step) {
    setStep(next)
    setErrors({})
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const body = {
      email,
      code: form.get('code') ?? undefined,
      password: form.get('password') ?? undefined,
      consent: form.get('consent') === 'on',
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

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm animate-enter flex-col justify-center gap-6 px-6 py-8">
      <Logo />
      <h1 className={title}>{STEPS[step].name}</h1>
      {step === 'ask' && <p>Enviamos-te um código por email para mudares a palavra-passe.</p>}
      {step === 'code' && (
        <p role="status">
          Se {email} tiver conta, o código chega em poucos minutos. Vê também o spam. Vale 15
          minutos.
        </p>
      )}
      <form onSubmit={submit} className="flex flex-col gap-4">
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
            label="Email"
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
            name="password"
            type="password"
            autoComplete={step === 'login' ? 'current-password' : 'new-password'}
            minLength={step === 'login' ? undefined : 8}
            required
            errors={errors.password}
          />
        )}
        {step === 'register' && (
          <label className="flex items-start gap-3 py-2 text-sm">
            <input type="checkbox" name="consent" required className="size-6 shrink-0 accent-mark" />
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
        <button
          type="submit"
          disabled={busy}
          className={primary}
        >
          {STEPS[step].button}
        </button>
      </form>
      {step === 'login' && (
        <button type="button" onClick={() => go('ask')} className="min-h-11 text-[15px] text-soft underline">
          Esqueci-me da palavra-passe
        </button>
      )}
      {step === 'code' && (
        <button type="button" onClick={() => go('ask')} className="min-h-11 text-[15px] text-soft underline">
          Pedir outro código
        </button>
      )}
      <button
        type="button"
        onClick={() => go(step === 'login' ? 'register' : 'login')}
        className="min-h-11 text-[15px] text-soft underline"
      >
        {step === 'login'
          ? 'Ainda não tenho conta'
          : step === 'register'
            ? 'Já tenho conta'
            : 'Voltar a entrar'}
      </button>
      {onCancel && (
        <button type="button" onClick={onCancel} className="min-h-11 text-[15px] text-soft underline">
          Continuar sem sincronizar
        </button>
      )}
    </main>
  )
}
