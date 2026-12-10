import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Timeline from '../components/Timeline'
import StatusBadge from '../components/StatusBadge'
import { BusyButton, CardSkeleton, Copyable, IconAlert, IconCheck, IconX } from '../components/ui'
import { CONTRACT_ADDRESS } from '../lib/config'
import {
  Status,
  errorMessage,
  formatTime,
  getHistory,
  getProduct,
  normalizeSecret,
  readContract,
  shortAddr,
  type Checkpoint,
  type Product,
} from '../lib/eth'
import { fetchMetadata, gatewayUrl, type ProductMetadata } from '../lib/ipfs'

type Result =
  | { kind: 'not-found' }
  | { kind: 'wrong-contract'; contract: string }
  | { kind: 'found'; product: Product; history: Checkpoint[]; meta: ProductMetadata | null }

export default function Verify() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const idParam = params.get('id') ?? ''
  const contractParam = params.get('c')
  const [input, setInput] = useState(idParam)
  const [result, setResult] = useState<Result | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setInput(idParam)
    setResult(null)
    setError(null)
    if (!idParam) return
    if (contractParam && contractParam.toLowerCase() !== CONTRACT_ADDRESS.toLowerCase()) {
      setResult({ kind: 'wrong-contract', contract: contractParam })
      return
    }
    if (!/^\d+$/.test(idParam)) {
      setResult({ kind: 'not-found' })
      return
    }
    let cancelled = false
    setLoading(true)
    ;(async () => {
      try {
        const v = await readContract.verify(BigInt(idParam))
        if (!v.found) {
          if (!cancelled) setResult({ kind: 'not-found' })
          return
        }
        const [product, history] = await Promise.all([getProduct(BigInt(idParam)), getHistory(BigInt(idParam))])
        const meta = await fetchMetadata(product.metadataCID)
        if (!cancelled) setResult({ kind: 'found', product, history, meta })
      } catch (e) {
        if (!cancelled) setError(`Could not reach the blockchain node. ${errorMessage(e)}`)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [idParam, contractParam])

  return (
    <div className="stack narrow">
      <div className="page-head">
        <span className="eyebrow">Public verification</span>
        <h1>Verify a product</h1>
      </div>

      <form
        className="card inline-form"
        onSubmit={(e) => {
          e.preventDefault()
          navigate(`/verify?id=${encodeURIComponent(input.trim())}`)
        }}
      >
        <label>
          Product ID
          <input className="mono-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="e.g. 1" inputMode="numeric" required />
        </label>
        <BusyButton busy={loading} busyText="Checking…">
          Verify
        </BusyButton>
      </form>

      {loading && (
        <>
          <div className="skeleton block" style={{ height: 96, borderRadius: 16 }} />
          <CardSkeleton lines={4} />
        </>
      )}
      {error && <div className="alert error">{error}</div>}

      {result?.kind === 'not-found' && (
        <Verdict tone="bad" label="Invalid" title="Not a registered product">
          No product with ID “{idParam}” exists on the Shipart ledger. This item is likely counterfeit.
        </Verdict>
      )}

      {result?.kind === 'wrong-contract' && (
        <Verdict tone="bad" label="Invalid" title="Unrecognised QR code">
          This code points to contract {shortAddr(result.contract)}, not the official Shipart registry. Treat the item as
          counterfeit.
        </Verdict>
      )}

      {result?.kind === 'found' && <ProductResult {...result} />}
    </div>
  )
}

function Verdict({ tone, label, title, children }: { tone: 'good' | 'warn' | 'bad'; label: string; title: string; children: ReactNode }) {
  return (
    <div className={`verdict ${tone}`} role="status">
      <div className="verdict-icon">{tone === 'good' ? <IconCheck /> : tone === 'warn' ? <IconAlert /> : <IconX />}</div>
      <div>
        <div className="verdict-label">{label}</div>
        <h2>{title}</h2>
        <p>{children}</p>
      </div>
    </div>
  )
}

function ProductResult({ product, history, meta }: { product: Product; history: Checkpoint[]; meta: ProductMetadata | null }) {
  const sold = product.status === Status.Sold
  return (
    <>
      {sold ? (
        <Verdict tone="warn" label="Authentic · already sold" title="Genuine product — already sold">
          This item was sold to a customer on {formatTime(product.soldAt)}. If you bought it just now, it is yours. If it
          is still on a shelf or offered as new, the QR code has been copied — it is counterfeit.
        </Verdict>
      ) : (
        <Verdict tone="good" label="Verified · authentic" title="Genuine product">
          Registered by the manufacturer and currently in the supply chain.
        </Verdict>
      )}

      <section className="card fade-in">
        <div className="product">
          {meta?.image && <img src={gatewayUrl(meta.image)} alt={meta.name} className="product-img" />}
          <div className="stack-sm">
            <div className="row between">
              <h2>{meta?.name ?? `Product #${product.id}`}</h2>
              <StatusBadge status={product.status} />
            </div>
            {meta ? (
              <dl className="facts">
                <dt>Product ID</dt>
                <dd className="mono">#{String(product.id)}</dd>
                <dt>Batch</dt>
                <dd className="mono">{meta.batch}</dd>
                <dt>Manufactured</dt>
                <dd>{meta.mfgDate}</dd>
                <dt>Manufacturer</dt>
                <dd>
                  <Copyable value={product.manufacturer} />
                </dd>
                {meta.description && (
                  <>
                    <dt>Description</dt>
                    <dd>{meta.description}</dd>
                  </>
                )}
                {meta.certificate && (
                  <>
                    <dt>Certificate</dt>
                    <dd>
                      <a href={gatewayUrl(meta.certificate)} target="_blank" rel="noreferrer">
                        View PDF ↗
                      </a>
                    </dd>
                  </>
                )}
                {!product.metadataCID.startsWith('data:') && (
                  <>
                    <dt>IPFS CID</dt>
                    <dd>
                      <Copyable value={product.metadataCID} head={8} tail={6} />
                    </dd>
                  </>
                )}
              </dl>
            ) : (
              <div className="alert info">
                Product details could not be loaded from IPFS.
                <Copyable value={product.metadataCID} head={8} tail={6} />
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="card fade-in">
        <div className="card-head">
          <h3>Journey</h3>
          <span className="count">{history.length} steps</span>
        </div>
        <Timeline history={history} />
      </section>

      <SecretCheck id={product.id} />
    </>
  )
}

/** Free (read-only) check that a scratch-off code belongs to this product. */
function SecretCheck({ id }: { id: bigint }) {
  const [code, setCode] = useState('')
  const [answer, setAnswer] = useState<boolean | null>(null)
  const [checking, setChecking] = useState(false)

  return (
    <section className="card fade-in">
      <div>
        <h3>Check your scratch-off code</h3>
        <p className="muted small">
          Bought this item? The code inside the package proves it is the original. Checking is free and records nothing.
        </p>
      </div>
      <form
        className="inline-form"
        onSubmit={async (e) => {
          e.preventDefault()
          setChecking(true)
          try {
            setAnswer(await readContract.checkSecret(id, normalizeSecret(code)))
          } finally {
            setChecking(false)
          }
        }}
      >
        <label>
          Code
          <input
            className="mono-input"
            value={code}
            onChange={(e) => {
              setCode(e.target.value)
              setAnswer(null)
            }}
            placeholder="XXXX-XXXX-XXXX-XXXX"
            autoComplete="off"
            required
          />
        </label>
        <BusyButton className="secondary" busy={checking} busyText="Checking…">
          Check
        </BusyButton>
      </form>
      {answer === true && <div className="alert success">The code matches this product.</div>}
      {answer === false && <div className="alert error">The code does not match. This package may be counterfeit.</div>}
    </section>
  )
}
