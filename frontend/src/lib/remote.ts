import { useEffect, useState } from 'react'

import { api } from './api'
import { useApp } from './context'

/** Lê da API. Só para o que não está na base local: templates, perfil e o programa a editar. */
export function useRemote<T>(path: string | null) {
  const [state, setState] = useState<{ data?: T; error?: unknown }>({})
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!path) return
    let current = true
    api<T>('GET', path).then(
      (data) => current && setState({ data }),
      (error: unknown) => current && setState({ error }),
    )
    return () => {
      current = false
    }
  }, [path, attempt])

  return { ...state, retry: () => setAttempt((n) => n + 1) }
}

/** Alterações que exigem rede: estado do botão, erro, e sincronização no fim. */
export function useAction() {
  const { syncNow } = useApp()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>()

  async function run(action: () => Promise<unknown>): Promise<boolean> {
    setBusy(true)
    setError(undefined)
    try {
      await action()
      // Corrige a base local se uma sincronização antiga ainda vinha a caminho.
      syncNow()
      return true
    } catch (caught) {
      setError(caught)
      return false
    } finally {
      setBusy(false)
    }
  }

  return { run, busy, error }
}
