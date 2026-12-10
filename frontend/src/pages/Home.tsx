import { Link } from 'react-router-dom'
import { useWallet } from '../lib/wallet'

export default function Home() {
  const { account, roles, connect, connecting } = useWallet()

  return (
    <div className="stack">
      <section className="hero">
        <h1>Know where it came from. Know it’s real.</h1>
        <p>
          Shipart records every hand-off of a product — manufacturer, distributor, retailer — on a blockchain. Scan
          the QR code on any package to see its full history and check that it is genuine.
        </p>
        <div className="row">
          <Link className="button" to="/scan">
            Scan a product
          </Link>
          <Link className="button secondary" to="/verify">
            Enter product ID
          </Link>
        </div>
      </section>

      <section className="grid3">
        <div className="card">
          <h3>1 · Register</h3>
          <p className="muted">
            The manufacturer uploads product details to IPFS and registers the item on-chain. A QR label and a secret
            scratch-off code are generated.
          </p>
        </div>
        <div className="card">
          <h3>2 · Track</h3>
          <p className="muted">
            Custody passes manufacturer → distributor → retailer. Each step is signed by the current owner and recorded
            permanently.
          </p>
        </div>
        <div className="card">
          <h3>3 · Verify</h3>
          <p className="muted">
            At checkout the retailer enters the scratch-off code to mark the item sold. Any copied QR code then shows
            the item as already sold.
          </p>
        </div>
      </section>

      <section className="card">
        <h2>Staff access</h2>
        {!account ? (
          <>
            <p className="muted">Manufacturers, distributors and retailers sign in with MetaMask.</p>
            <button onClick={connect} disabled={connecting}>
              {connecting ? 'Connecting…' : 'Connect MetaMask'}
            </button>
          </>
        ) : roles.length === 0 ? (
          <p className="muted">This wallet has no supply-chain role. Ask the admin to grant one.</p>
        ) : (
          <div className="row">
            {roles.includes('ADMIN') && <Link className="button secondary" to="/admin">Admin dashboard</Link>}
            {roles.includes('MANUFACTURER') && <Link className="button secondary" to="/manufacturer">Manufacturer dashboard</Link>}
            {roles.includes('DISTRIBUTOR') && <Link className="button secondary" to="/distributor">Distributor dashboard</Link>}
            {roles.includes('RETAILER') && <Link className="button secondary" to="/retailer">Retailer dashboard</Link>}
          </div>
        )}
      </section>
    </div>
  )
}
