/** Quem usa este telemóvel. Guardado localmente para a app abrir sem rede. */
export interface Account {
  id: number
  email: string
}

const KEY = 'account'

export function readAccount(): Account | null {
  const saved = localStorage.getItem(KEY)
  return saved ? (JSON.parse(saved) as Account) : null
}

export function saveAccount(account: Account | null) {
  if (account) localStorage.setItem(KEY, JSON.stringify({ id: account.id, email: account.email }))
  else localStorage.removeItem(KEY)
}

/** Outra janela entrou ou saiu: os cookies são partilhados, por isso esta tem de acompanhar. */
export function onAccountChangedElsewhere(callback: () => void) {
  const listener = (event: StorageEvent) => {
    if (event.key === KEY) callback()
  }
  window.addEventListener('storage', listener)
  return () => window.removeEventListener('storage', listener)
}
