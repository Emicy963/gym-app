import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'

import { GymDb } from '../db/db'
import { startSync, type SyncStatus } from '../db/sync'
import type { Account } from '../lib/account'
import { api, ApiError } from '../lib/api'
import { AuthScreen } from './AuthScreen'

const STATUS_TEXT: Record<SyncStatus, string> = {
  idle: 'Sincronizado',
  syncing: 'A sincronizar',
  offline: 'Sem ligação ao servidor',
  expired: 'A sessão expirou. Entra de novo para enviar os treinos.',
  error: 'Erro ao sincronizar',
}

type Props = { account: Account; onAccount: (account: Account | null) => void }

export function Home({ account, onAccount }: Props) {
  const [db] = useState(() => new GymDb(account.id))
  const [status, setStatus] = useState<SyncStatus>('syncing')
  const [askingLogin, setAskingLogin] = useState(false)
  const [message, setMessage] = useState('')
  const sync = useRef<ReturnType<typeof startSync>>(null)
  const unsynced = useLiveQuery(() => db.countUnsynced(), [db]) ?? 0
  const program = useLiveQuery(() => db.programs.filter((p) => p.is_active).first(), [db])

  useEffect(() => {
    // Pede ao browser que não apague os dados locais quando faltar espaço.
    void navigator.storage?.persist?.()
    const running = startSync(db, account.id, setStatus)
    sync.current = running
    return running.stop
  }, [db, account.id])

  async function leave() {
    const pending = await db.countUnsynced()
    if (
      pending &&
      !confirm(
        `Há ${pending} registos por enviar. Ficam guardados neste telemóvel até voltares a entrar com esta conta. Sair?`,
      )
    )
      return
    try {
      await api('POST', 'auth/logout/')
    } catch (error) {
      // 401: a sessão já tinha acabado no servidor.
      if (!(error instanceof ApiError && error.status === 401)) {
        setMessage('Precisas de rede para sair em segurança.')
        return
      }
    }
    sync.current?.stop()
    if (!(await db.countUnsynced())) await db.delete()
    onAccount(null)
  }

  if (askingLogin) {
    return (
      <AuthScreen
        email={account.email}
        onCancel={() => setAskingLogin(false)}
        onDone={(next) => {
          setAskingLogin(false)
          if (next.id === account.id) void sync.current?.syncNow()
          else onAccount(next)
        }}
      />
    )
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-5 py-8">
      <h1 className="num text-4xl font-bold uppercase">Hoje</h1>
      <p>{program ? program.name : 'Ainda não tens um programa ativo.'}</p>
      <section
        aria-label="Sincronização"
        className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4"
      >
        <p role="status">{STATUS_TEXT[status]}</p>
        {unsynced > 0 && <p className="text-sm text-muted">Por enviar: {unsynced}</p>}
        <button
          type="button"
          onClick={() => (status === 'expired' ? setAskingLogin(true) : void sync.current?.syncNow())}
          className="min-h-11 rounded-lg border border-line font-semibold"
        >
          {status === 'expired' ? 'Entrar de novo' : 'Sincronizar agora'}
        </button>
      </section>
      <button type="button" onClick={leave} className="min-h-11 text-sm text-muted underline">
        Sair de {account.email}
      </button>
      {message && <p role="alert">{message}</p>}
    </main>
  )
}
