import { NavLink, Outlet } from 'react-router-dom'
import { useWallet } from '../lib/wallet'
import { shortAddr, type RoleName } from '../lib/eth'

const STAFF_LINKS: { to: string; label: string; role: RoleName }[] = [
  { to: '/admin', label: 'Admin', role: 'ADMIN' },
  { to: '/manufacturer', label: 'Manufacturer', role: 'MANUFACTURER' },
  { to: '/distributor', label: 'Distributor', role: 'DISTRIBUTOR' },
  { to: '/retailer', label: 'Retailer', role: 'RETAILER' },
]

export default function Layout() {
  const { account, roles, connect, connecting, error } = useWallet()

  return (
    <div className="app">
      <header className="topbar">
        <NavLink to="/" className="brand">
          <span className="brand-mark">◆</span> Shipart
        </NavLink>
        <nav>
          <NavLink to="/scan">Scan</NavLink>
          <NavLink to="/verify">Verify</NavLink>
          {STAFF_LINKS.filter((l) => roles.includes(l.role)).map((l) => (
            <NavLink key={l.to} to={l.to}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="wallet">
          {account ? (
            <span className="pill" title={account}>
              {shortAddr(account)}
              {roles.length > 0 && <small> · {roles.map((r) => r.toLowerCase()).join(', ')}</small>}
            </span>
          ) : (
            <button onClick={connect} disabled={connecting}>
              {connecting ? 'Connecting…' : 'Connect wallet'}
            </button>
          )}
        </div>
      </header>
      {error && <div className="alert error container">{error}</div>}
      <main className="container">
        <Outlet />
      </main>
      <footer className="footer">Shipart · decentralized supply-chain provenance</footer>
    </div>
  )
}
