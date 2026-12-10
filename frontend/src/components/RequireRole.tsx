import type { ReactNode } from 'react'
import { useWallet } from '../lib/wallet'
import type { RoleName } from '../lib/eth'

export default function RequireRole({ role, children }: { role: RoleName; children: ReactNode }) {
  const { account, roles, connect, connecting } = useWallet()

  if (!account) {
    return (
      <div className="card center">
        <h2>Connect your wallet</h2>
        <p className="muted">This dashboard is for {role.toLowerCase()} accounts.</p>
        <button onClick={connect} disabled={connecting}>
          {connecting ? 'Connecting…' : 'Connect MetaMask'}
        </button>
      </div>
    )
  }
  if (!roles.includes(role)) {
    return (
      <div className="card center">
        <h2>Access denied</h2>
        <p className="muted">
          The connected wallet does not have the <b>{role}</b> role. Ask the admin to grant it, or switch accounts in
          MetaMask.
        </p>
      </div>
    )
  }
  return <>{children}</>
}
