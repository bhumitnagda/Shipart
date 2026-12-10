import { NavLink, Outlet } from 'react-router-dom'
import { useWallet } from '../lib/wallet'
import { shortAddr, type RoleName } from '../lib/eth'
import { CHAIN_ID } from '../lib/config'
import { BusyButton } from './ui'

const STAFF_LINKS: { to: string; label: string; role: RoleName }[] = [
  { to: '/admin', label: 'Admin', role: 'ADMIN' },
  { to: '/manufacturer', label: 'Manufacture', role: 'MANUFACTURER' },
  { to: '/distributor', label: 'Distribute', role: 'DISTRIBUTOR' },
  { to: '/retailer', label: 'Retail', role: 'RETAILER' },
]

const NETWORK_NAME = CHAIN_ID === 31337 ? 'Localhost' : `Chain ${CHAIN_ID}`

export default function Layout() {
  const { account, roles, connect, connecting, error } = useWallet()

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/" className="brand" end>
            <span className="brand-mark">◆</span>
            Shipart
          </NavLink>

          <nav className="nav">
            <NavLink to="/scan">Scan</NavLink>
            <NavLink to="/verify">Verify</NavLink>
            {STAFF_LINKS.filter((l) => roles.includes(l.role)).map((l) => (
              <NavLink key={l.to} to={l.to}>
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="topbar-wallet">
            {account ? (
              <div className="wallet-pill" title={`${account} on ${NETWORK_NAME} (${CHAIN_ID})`}>
                <span className="net-dot" />
                <span className="wallet-net">{NETWORK_NAME}</span>
                <span className="wallet-addr">{shortAddr(account)}</span>
              </div>
            ) : (
              <BusyButton onClick={connect} busy={connecting} busyText="Connecting">
                Connect wallet
              </BusyButton>
            )}
          </div>
        </div>
      </header>

      {error && (
        <div className="container" style={{ paddingBottom: 0 }}>
          <div className="alert error">{error}</div>
        </div>
      )}

      <main className="container">
        <Outlet />
      </main>

      <footer className="footer">Shipart · decentralized supply-chain provenance</footer>
    </div>
  )
}
