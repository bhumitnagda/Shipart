import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Signer } from 'ethers'
import { connectWallet, errorMessage, getRoles, type RoleName } from './eth'

interface WalletState {
  account: string | null
  signer: Signer | null
  roles: RoleName[]
  connecting: boolean
  error: string | null
  connect: () => Promise<void>
  refreshRoles: () => Promise<void>
}

const WalletContext = createContext<WalletState | null>(null)

export function WalletProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<string | null>(null)
  const [signer, setSigner] = useState<Signer | null>(null)
  const [roles, setRoles] = useState<RoleName[]>([])
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const connect = useCallback(async () => {
    setConnecting(true)
    setError(null)
    try {
      const { signer, account } = await connectWallet()
      setSigner(signer)
      setAccount(account)
      setRoles(await getRoles(account))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setConnecting(false)
    }
  }, [])

  const refreshRoles = useCallback(async () => {
    if (account) setRoles(await getRoles(account))
  }, [account])

  // Re-connect when the user switches account in MetaMask.
  useEffect(() => {
    const eth = window.ethereum
    if (!eth?.on || !account) return
    const onChange = () => void connect()
    eth.on('accountsChanged', onChange)
    eth.on('chainChanged', onChange)
    return () => {
      eth.removeListener?.('accountsChanged', onChange)
      eth.removeListener?.('chainChanged', onChange)
    }
  }, [account, connect])

  return (
    <WalletContext.Provider value={{ account, signer, roles, connecting, error, connect, refreshRoles }}>
      {children}
    </WalletContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useWallet(): WalletState {
  const ctx = useContext(WalletContext)
  if (!ctx) throw new Error('useWallet must be used inside WalletProvider')
  return ctx
}
