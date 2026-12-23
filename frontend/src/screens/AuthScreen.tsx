import { type FormEvent, useState } from 'react'

import { Field } from '../components/Field'
import type { Account } from '../lib/account'
import { api, ApiError, type FieldErrors } from '../lib/api'

type Props = { email?: string; onDone: (account: Account) => void; onCancel?: () => void }

export function AuthScreen({ email = '', onDone, onCancel }: Props) {
  const [isNew, setIsNew] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const body = {
      email: form.get('email'),
      password: form.get('password'),
      consent: form.get('consent') === 'on',
    }
    setBusy(true)
    setErrors({})
    try {
      onDone(await api<Account>('POST', isNew ? 'auth/register/' : 'auth/login/', { body }))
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
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-5 py-8">
      <h1 className="num text-4xl font-bold uppercase">{isNew ? 'Criar conta' : 'Entrar'}</h1>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          defaultValue={email}
          required
          errors={errors.email}
        />
        <Field
          label="Palavra-passe"
          name="password"
          type="password"
          autoComplete={isNew ? 'new-password' : 'current-password'}
          minLength={isNew ? 8 : undefined}
          required
          errors={errors.password}
        />
        {isNew && (
          <label className="flex items-start gap-3 py-2 text-sm">
            <input type="checkbox" name="consent" required className="size-6 shrink-0 accent-accent" />
            <span>
              Autorizo o tratamento dos meus dados de treino, corporais e de nutrição para usar a
              app. Posso exportá-los ou eliminar a conta quando quiser.
            </span>
          </label>
        )}
        {(errors.detail ?? errors.consent) && (
          <p role="alert" className="text-sm text-accent">
            {(errors.detail ?? errors.consent).join(' ')}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="min-h-13 rounded-lg bg-accent font-semibold text-ground disabled:opacity-60"
        >
          {isNew ? 'Criar conta' : 'Entrar'}
        </button>
      </form>
      <button
        type="button"
        onClick={() => {
          setIsNew(!isNew)
          setErrors({})
        }}
        className="min-h-11 text-sm text-muted underline"
      >
        {isNew ? 'Já tenho conta' : 'Ainda não tenho conta'}
      </button>
      {onCancel && (
        <button type="button" onClick={onCancel} className="min-h-11 text-sm text-muted underline">
          Continuar sem sincronizar
        </button>
      )}
    </main>
  )
}
