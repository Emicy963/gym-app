import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'

import { GymDb } from '../db/db'
import { startSync, type SyncStatus } from '../db/sync'
import type { Account } from '../lib/account'
import { api, ApiError } from '../lib/api'
import { AppContext, type AppContextValue } from '../lib/context'
import { AuthScreen } from './AuthScreen'
import { Today } from './Today'
import { Workout } from './Workout'

type Props = { account: Account; onAccount: (account: Account | null) => void }

export function SignedIn({ account, onAccount }: Props) {
  const [db] = useState(() => new GymDb(account.id))
  const [status, setStatus] = useState<SyncStatus>('syncing')
  const [askingLogin, setAskingLogin] = useState(false)
  const sync = useRef<ReturnType<typeof startSync>>(null)

  useEffect(() => {
    // Pede ao browser que não apague os dados locais quando faltar espaço.
    void navigator.storage?.persist?.()
    const running = startSync(db, account.id, setStatus)
    sync.current = running
    return running.stop
  }, [db, account.id])

  const leave = useCallback(async () => {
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
      if (!(error instanceof ApiError && error.status === 401))
        return 'Precisas de rede para sair em segurança.'
    }
    sync.current?.stop()
    if (!(await db.countUnsynced())) await db.delete()
    onAccount(null)
  }, [db, onAccount])

  const context = useMemo<AppContextValue>(
    () => ({
      account,
      db,
      status,
      syncNow: () => void sync.current?.syncNow(),
      login: () => setAskingLogin(true),
      leave,
    }),
    [account, db, status, leave],
  )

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
    <AppContext value={context}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/treino/:sessionId" element={<Workout />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppContext>
  )
}
