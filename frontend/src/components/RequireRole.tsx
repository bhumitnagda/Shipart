import type { ReactNode } from 'react'
import { useWallet } from '../lib/wallet'
import type { RoleName } from '../lib/eth'
import { BusyButton, Copyable, IconX } from './ui'

export default function RequireRole({ role, children }: { role: RoleName; children: ReactNode }) {
  const { account, roles, connect, connecting } = useWallet()

  if (!account) {
    return (
      <div className="card center fade-in narrow">
        <span className="brand-mark" style={{ width: 44, height: 44, fontSize: 18 }}>◆</span>
        <h2>Connect your wallet</h2>
        <p className="muted">The {role.toLowerCase()} dashboard signs transactions with MetaMask.</p>
        <BusyButton className="lg" onClick={connect} busy={connecting} busyText="Waiting for MetaMask…">
          Connect MetaMask
        </BusyButton>
      </div>
    )
  }
  if (!roles.includes(role)) {
    return (
      <div className="card center fade-in narrow">
        <div className="verdict-icon" style={{ background: 'var(--err-soft)', color: 'var(--err)' }}>
          <IconX />
        </div>
        <h2>No {role.toLowerCase()} access</h2>
        <p className="muted">
          This wallet does not hold the <b>{role}</b> role. Ask the admin to grant it, or switch accounts in MetaMask.
        </p>
        <Copyable value={account} />
      </div>
    )
  }
  return <>{children}</>
}
