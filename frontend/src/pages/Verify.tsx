import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Timeline from '../components/Timeline'
import StatusBadge from '../components/StatusBadge'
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
      <form
        className="card inline-form"
        onSubmit={(e) => {
          e.preventDefault()
          navigate(`/verify?id=${encodeURIComponent(input.trim())}`)
        }}
      >
        <label>
          Product ID
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="e.g. 1" inputMode="numeric" required />
        </label>
        <button>Verify</button>
      </form>

      {loading && <p className="muted center">Checking the ledger…</p>}
      {error && <div className="alert error">{error}</div>}

      {result?.kind === 'not-found' && (
        <div className="verdict bad">
          <div className="verdict-icon">✕</div>
          <div>
            <h2>Not a registered product</h2>
            <p>No product with ID “{idParam}” exists on the Shipart ledger. This item is likely counterfeit.</p>
          </div>
        </div>
      )}

      {result?.kind === 'wrong-contract' && (
        <div className="verdict bad">
          <div className="verdict-icon">✕</div>
          <div>
            <h2>Unrecognised QR code</h2>
            <p>
              This code points to contract {shortAddr(result.contract)}, not the official Shipart registry. Treat the
              item as counterfeit.
            </p>
          </div>
        </div>
      )}

      {result?.kind === 'found' && <ProductResult {...result} />}
    </div>
  )
}

function ProductResult({ product, history, meta }: { product: Product; history: Checkpoint[]; meta: ProductMetadata | null }) {
  const sold = product.status === Status.Sold
  return (
    <>
      {sold ? (
        <div className="verdict warn">
          <div className="verdict-icon">!</div>
          <div>
            <h2>Genuine product — already sold</h2>
            <p>
              This item was sold to a customer on {formatTime(product.soldAt)}. If you bought it just now, it is yours.
              If it is still on a shelf or offered as new, the QR code has been copied — it is counterfeit.
            </p>
          </div>
        </div>
      ) : (
        <div className="verdict good">
          <div className="verdict-icon">✓</div>
          <div>
            <h2>Genuine product</h2>
            <p>Registered by the manufacturer and currently in the supply chain.</p>
          </div>
        </div>
      )}

      <section className="card">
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
                <dd>#{String(product.id)}</dd>
                <dt>Batch</dt>
                <dd>{meta.batch}</dd>
                <dt>Manufactured</dt>
                <dd>{meta.mfgDate}</dd>
                <dt>Manufacturer</dt>
                <dd title={product.manufacturer}>{shortAddr(product.manufacturer)}</dd>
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
                        View PDF
                      </a>
                    </dd>
                  </>
                )}
              </dl>
            ) : (
              <p className="muted">Product details could not be loaded from IPFS (CID {product.metadataCID.slice(0, 20)}…).</p>
            )}
          </div>
        </div>
      </section>

      <section className="card">
        <h3>Journey</h3>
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

  return (
    <section className="card">
      <h3>Check your scratch-off code</h3>
      <p className="muted small">Bought this item? The code inside the package proves it is the original. Checking is free and records nothing.</p>
      <form
        className="inline-form"
        onSubmit={async (e) => {
          e.preventDefault()
          setAnswer(await readContract.checkSecret(id, normalizeSecret(code)))
        }}
      >
        <label>
          Code
          <input value={code} onChange={(e) => { setCode(e.target.value); setAnswer(null) }} placeholder="XXXX-XXXX-XXXX-XXXX" required />
        </label>
        <button className="secondary">Check</button>
      </form>
      {answer === true && <div className="alert success">The code matches this product.</div>}
      {answer === false && <div className="alert error">The code does not match. This package may be counterfeit.</div>}
    </section>
  )
}
