import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'

import { Layout } from '../components/Layout'
import { GymDb } from '../db/db'
import { startSync, type SyncStatus } from '../db/sync'
import type { Account } from '../lib/account'
import { api, ApiError } from '../lib/api'
import { AppContext, type AppContextValue } from '../lib/context'
import { AuthScreen } from './AuthScreen'
import { Body } from './Body'
import { ExerciseForm } from './ExerciseForm'
import { ExerciseHistory } from './ExerciseHistory'
import { Exercises } from './Exercises'
import { Finished } from './Finished'
import { History } from './History'
import { Phase } from './Phase'
import { Photos } from './Photos'
import { Profile } from './Profile'
import { ProfileDetails } from './ProfileDetails'
import { Share } from './Share'
import { ProgramEditor } from './ProgramEditor'
import { Programs } from './Programs'
import { Today } from './Today'
import { Workout } from './Workout'

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Today /> },
      { path: '/historico', element: <History /> },
      { path: '/programas', element: <Programs /> },
      { path: '/corpo', element: <Body /> },
      { path: '/exercicios', element: <Exercises /> },
      { path: '/perfil', element: <Profile /> },
      { path: '/perfil/dados', element: <ProfileDetails /> },
    ],
  },
  { path: '/corpo/fase', element: <Phase /> },
  { path: '/corpo/fotos', element: <Photos /> },
  { path: '/treino/:sessionId', element: <Workout /> },
  { path: '/treino/:sessionId/feito', element: <Finished /> },
  { path: '/treino/:sessionId/partilhar', element: <Share /> },
  { path: '/programas/novo', element: <ProgramEditor /> },
  { path: '/programas/:programId', element: <ProgramEditor /> },
  { path: '/exercicios/novo', element: <ExerciseForm /> },
  { path: '/exercicios/:exerciseId', element: <ExerciseForm /> },
  { path: '/exercicios/:exerciseId/historico', element: <ExerciseHistory /> },
  { path: '*', element: <Navigate to="/" replace /> },
])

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

  const signOut = useCallback(async () => {
    sync.current?.stop()
    await router.navigate('/', { replace: true })
    onAccount(null)
  }, [onAccount])

  const forget = useCallback(async () => {
    sync.current?.stop()
    await db.delete()
    await signOut()
  }, [db, signOut])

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
    if (await db.countUnsynced()) await signOut()
    else await forget()
  }, [db, signOut, forget])

  const context = useMemo<AppContextValue>(
    () => ({
      account,
      db,
      status,
      syncNow: () => void sync.current?.syncNow(),
      login: () => setAskingLogin(true),
      leave,
      forget,
    }),
    [account, db, status, leave, forget],
  )

  return (
    <>
      {askingLogin && (
        <AuthScreen
          email={account.email}
          onCancel={() => setAskingLogin(false)}
          onDone={(next) => {
            setAskingLogin(false)
            if (next.id === account.id) void sync.current?.syncNow()
            else onAccount(next)
          }}
        />
      )}
      {/* Escondido e não desmontado: um programa a meio da edição não se pode perder. */}
      <div hidden={askingLogin}>
        <AppContext value={context}>
          <RouterProvider router={router} />
        </AppContext>
      </div>
    </>
  )
}
