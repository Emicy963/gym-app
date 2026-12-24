import { createContext, useContext } from 'react'

import type { GymDb } from '../db/db'
import type { SyncStatus } from '../db/sync'
import type { Account } from './account'

export interface AppContextValue {
  account: Account
  db: GymDb
  status: SyncStatus
  syncNow: () => void
  login: () => void
  /** Devolve a mensagem a mostrar se não foi possível sair. */
  leave: () => Promise<string | undefined>
  /** Apaga os dados deste telemóvel e volta ao ecrã de entrada. */
  forget: () => Promise<void>
}

export const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const value = useContext(AppContext)
  if (!value) throw new Error('useApp fora do AppContext')
  return value
}
