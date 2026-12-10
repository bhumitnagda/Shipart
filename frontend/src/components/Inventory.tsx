import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useWallet } from '../lib/wallet'
import { Status, errorMessage, getRoleHolders, normalizeSecret, shortAddr, writeContract, type RoleName } from '../lib/eth'
import StatusBadge from './StatusBadge'
import { useProducts, type ProductRow } from './useProducts'

interface Props {
  /** Role that receives custody next; omit for the retailer, who sells instead. */
  nextRole?: Extract<RoleName, 'DISTRIBUTOR' | 'RETAILER'>
  canSell?: boolean
  reloadKey?: number
}

/** Products currently owned by the connected wallet, with transfer / sell actions. */
export default function Inventory({ nextRole, canSell, reloadKey }: Props) {
  const { account } = useWallet()
  const { products, loading, error, reload } = useProducts(
    (p) => p.currentOwner.toLowerCase() === account?.toLowerCase() && p.status !== Status.Sold,
  )
  const [holders, setHolders] = useState<string[]>([])

  useEffect(() => {
    if (nextRole) getRoleHolders(nextRole).then(setHolders).catch(() => setHolders([]))
  }, [nextRole])

  useEffect(() => {
    if (reloadKey) void reload()
  }, [reloadKey, reload])

  return (
    <section className="card">
      <div className="row between">
        <h2>My inventory</h2>
        <button className="secondary" onClick={reload} disabled={loading}>
          Refresh
        </button>
      </div>
      {error && <div className="alert error">{error}</div>}
      {loading ? (
        <p className="muted">Loading…</p>
      ) : products.length === 0 ? (
        <p className="muted">No products in your custody.</p>
      ) : (
        <div className="list">
          {products.map((p) => (
            <InventoryRow key={String(p.id)} product={p} nextRole={nextRole} holders={holders} canSell={canSell} onDone={reload} />
          ))}
        </div>
      )}
    </section>
  )
}

function InventoryRow({
  product,
  nextRole,
  holders,
  canSell,
  onDone,
}: {
  product: ProductRow
  nextRole?: RoleName
  holders: string[]
  canSell?: boolean
  onDone: () => void
}) {
  const { signer } = useWallet()
  const [to, setTo] = useState('')
  const [note, setNote] = useState('')
  const [secret, setSecret] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    if (!to && holders.length) setTo(holders[0])
  }, [holders, to])

  async function run(action: () => Promise<{ wait: () => Promise<unknown> }>, success: string) {
    setBusy(true)
    setMsg(null)
    try {
      const tx = await action()
      await tx.wait()
      setMsg({ ok: true, text: success })
      setTimeout(onDone, 800)
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  const sc = signer ? writeContract(signer) : null
  const canTransfer = nextRole && product.status !== Status.WithRetailer

  return (
    <div className="item">
      <div className="item-head">
        <div>
          <Link to={`/verify?id=${product.id}`} className="item-title">
            #{String(product.id)} · {product.meta?.name ?? 'Unnamed product'}
          </Link>
          <div className="muted small">Batch {product.meta?.batch ?? '—'}</div>
        </div>
        <StatusBadge status={product.status} />
      </div>

      {canTransfer && sc && (
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault()
            void run(() => sc.transferCustody(product.id, to, note), `Transferred to ${shortAddr(to)}.`)
          }}
        >
          <label>
            Send to {nextRole?.toLowerCase()}
            <input list={`holders-${product.id}`} value={to} onChange={(e) => setTo(e.target.value)} placeholder="0x…" required />
            <datalist id={`holders-${product.id}`}>
              {holders.map((h) => (
                <option key={h} value={h} />
              ))}
            </datalist>
          </label>
          <label>
            Note / location
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Mumbai warehouse" />
          </label>
          <button disabled={busy}>{busy ? 'Sending…' : 'Transfer custody'}</button>
        </form>
      )}

      {canSell && sc && product.status === Status.WithRetailer && (
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault()
            void run(() => sc.sellProduct(product.id, normalizeSecret(secret)), 'Marked as sold. Copies of this QR will now show as already sold.')
          }}
        >
          <label>
            Scratch-off code from the package
            <input value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX" required />
          </label>
          <button disabled={busy}>{busy ? 'Confirming…' : 'Sell to customer'}</button>
        </form>
      )}

      {msg && <div className={`alert ${msg.ok ? 'success' : 'error'}`}>{msg.text}</div>}
    </div>
  )
}
