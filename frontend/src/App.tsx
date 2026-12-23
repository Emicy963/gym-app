import { useEffect, useState } from 'react'

import {
  type Account,
  onAccountChangedElsewhere,
  readAccount,
  saveAccount,
} from './lib/account'
import { AuthScreen } from './screens/AuthScreen'
import { Home } from './screens/Home'

export default function App() {
  const [account, setAccount] = useState(readAccount)

  useEffect(() => onAccountChangedElsewhere(() => setAccount(readAccount())), [])

  function change(next: Account | null) {
    saveAccount(next)
    setAccount(next)
  }

  if (!account) return <AuthScreen onDone={change} />
  return <Home key={account.id} account={account} onAccount={change} />
}
