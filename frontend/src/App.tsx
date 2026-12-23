import { useCallback, useEffect, useState } from 'react'

import {
  type Account,
  onAccountChangedElsewhere,
  readAccount,
  saveAccount,
} from './lib/account'
import { AuthScreen } from './screens/AuthScreen'
import { SignedIn } from './screens/SignedIn'

export default function App() {
  const [account, setAccount] = useState(readAccount)

  useEffect(() => onAccountChangedElsewhere(() => setAccount(readAccount())), [])

  const change = useCallback((next: Account | null) => {
    saveAccount(next)
    setAccount(next)
  }, [])

  if (!account) return <AuthScreen onDone={change} />
  return <SignedIn key={account.id} account={account} onAccount={change} />
}
