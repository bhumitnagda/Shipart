import { Link } from 'react-router-dom'
import { useWallet } from '../lib/wallet'
import { BusyButton } from '../components/ui'

const STEPS = [
  {
    n: '01',
    title: 'Register',
    body: 'The manufacturer pins product details to IPFS and registers the item on-chain. A QR label and a secret scratch-off code are generated.',
  },
  {
    n: '02',
    title: 'Track',
    body: 'Custody moves manufacturer → distributor → retailer. Each hand-off is signed by the current owner and recorded permanently.',
  },
  {
    n: '03',
    title: 'Verify',
    body: 'At checkout the retailer enters the scratch-off code to mark the item sold. A copied QR code then shows the item as already sold.',
  },
]

export default function Home() {
  const { account, roles, connect, connecting } = useWallet()

  return (
    <div className="stack" style={{ gap: 'var(--space-6)' }}>
      <section className="hero">
        <span className="eyebrow">Supply-chain provenance</span>
        <h1>
          Know where it came from. <span className="accent">Know it’s real.</span>
        </h1>
        <p>
          Every hand-off of a product is recorded on a blockchain. Scan the QR code on any package to see its full
          journey and check that it is genuine — no wallet needed.
        </p>
        <div className="row">
          <Link className="button lg" to="/scan">
            Scan a product
          </Link>
          <Link className="button secondary lg" to="/verify">
            Enter product ID
          </Link>
        </div>
      </section>

      <section className="grid3">
        {STEPS.map((s) => (
          <div className="card hoverable" key={s.n}>
            <div className="feature-icon">{s.n}</div>
            <h3>{s.title}</h3>
            <p className="muted small">{s.body}</p>
          </div>
        ))}
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Staff access</h2>
            <p className="muted small">Manufacturers, distributors and retailers sign in with MetaMask.</p>
          </div>
          {!account && (
            <BusyButton onClick={connect} busy={connecting} busyText="Waiting for MetaMask…">
              Connect MetaMask
            </BusyButton>
          )}
        </div>
        {account &&
          (roles.length === 0 ? (
            <div className="alert info">This wallet has no supply-chain role. Ask the admin to grant one.</div>
          ) : (
            <div className="row">
              {roles.includes('ADMIN') && <Link className="button secondary" to="/admin">Admin dashboard</Link>}
              {roles.includes('MANUFACTURER') && <Link className="button secondary" to="/manufacturer">Manufacturer dashboard</Link>}
              {roles.includes('DISTRIBUTOR') && <Link className="button secondary" to="/distributor">Distributor dashboard</Link>}
              {roles.includes('RETAILER') && <Link className="button secondary" to="/retailer">Retailer dashboard</Link>}
            </div>
          ))}
      </section>
    </div>
  )
}
