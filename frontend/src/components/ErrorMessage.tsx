import { ApiError, errorMessage } from '../lib/api'
import { useApp } from '../lib/context'
import { quiet } from '../lib/styles'

type Props = { error: unknown; onRetry?: () => void }

export function ErrorMessage({ error, onRetry }: Props) {
  const { login } = useApp()
  if (!error) return null
  return (
    <div role="alert" className="flex flex-col items-start text-sm">
      <p className="text-accent">{errorMessage(error)}</p>
      {error instanceof ApiError && error.status === 401 && (
        <button type="button" onClick={login} className={quiet}>
          Entrar de novo
        </button>
      )}
      {onRetry && (
        <button type="button" onClick={onRetry} className={quiet}>
          Tentar de novo
        </button>
      )}
    </div>
  )
}
