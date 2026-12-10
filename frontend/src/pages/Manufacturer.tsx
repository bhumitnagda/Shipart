import { useState } from 'react'
import type { ContractTransactionReceipt } from 'ethers'
import RequireRole from '../components/RequireRole'
import Inventory from '../components/Inventory'
import ProductLabel from '../components/ProductLabel'
import { BusyButton, PageHead } from '../components/ui'
import { useWallet } from '../lib/wallet'
import { errorMessage, generateSecret, hashSecret, writeContract } from '../lib/eth'
import { pinataEnabled, toDataUri, uploadFile, uploadJSON, type ProductMetadata } from '../lib/ipfs'

export default function Manufacturer() {
  return (
    <RequireRole role="MANUFACTURER">
      <ManufacturerPanel />
    </RequireRole>
  )
}

interface Registered {
  id: bigint
  name: string
  batch: string
  secret: string
}

function ManufacturerPanel() {
  const { signer } = useWallet()
  const [name, setName] = useState('')
  const [batch, setBatch] = useState('')
  const [mfgDate, setMfgDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [description, setDescription] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [certificate, setCertificate] = useState<File | null>(null)
  const [step, setStep] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [registered, setRegistered] = useState<Registered | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!signer) return
    setError(null)
    setRegistered(null)
    try {
      const meta: ProductMetadata = { name, batch, mfgDate, description }
      let ref: string
      if (pinataEnabled) {
        if (image) {
          setStep('Uploading image to IPFS…')
          meta.image = 'ipfs://' + (await uploadFile(image))
        }
        if (certificate) {
          setStep('Uploading certificate to IPFS…')
          meta.certificate = 'ipfs://' + (await uploadFile(certificate))
        }
        setStep('Pinning metadata to IPFS…')
        ref = await uploadJSON(meta)
      } else {
        ref = toDataUri(meta)
      }

      const secret = generateSecret()
      setStep('Confirm the transaction in MetaMask…')
      const sc = writeContract(signer)
      const tx = await sc.registerProduct(ref, hashSecret(secret))
      setStep('Waiting for confirmation…')
      const receipt = (await tx.wait()) as ContractTransactionReceipt
      const log = receipt.logs.map((l) => sc.interface.parseLog(l)).find((l) => l?.name === 'ProductRegistered')
      if (!log) throw new Error('Registered, but the ProductRegistered event was not found.')

      setRegistered({ id: log.args.id as bigint, name, batch, secret })
      setName('')
      setBatch('')
      setDescription('')
      setImage(null)
      setCertificate(null)
      setReloadKey((k) => k + 1)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setStep(null)
    }
  }

  return (
    <div className="stack">
      <PageHead eyebrow="Manufacturer" title="Register & ship products" />
      <div className="grid2">
        <section className="card">
          <div>
            <h2>Register a product</h2>
            <p className="muted small">Details go to IPFS; only the CID and the scratch-off hash go on-chain.</p>
          </div>
          {!pinataEnabled && (
            <div className="alert info">
              Offline demo mode: no Pinata key is set, so metadata is stored on-chain and file uploads are skipped. Add{' '}
              <code>VITE_PINATA_JWT</code> to <code>.env.local</code> to use IPFS.
            </div>
          )}
          <form className="form" onSubmit={submit}>
            <label>
              Product name
              <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Organic Basmati Rice 5kg" />
            </label>
            <div className="form-grid">
              <label>
                Batch number
                <input className="mono-input" value={batch} onChange={(e) => setBatch(e.target.value)} required placeholder="e.g. BR-2026-0412" />
              </label>
              <label>
                Manufacturing date
                <input type="date" value={mfgDate} onChange={(e) => setMfgDate(e.target.value)} required />
              </label>
            </div>
            <label>
              Description
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
            </label>
            <div className="form-grid">
              <label>
                Product image
                <input type="file" accept="image/*" disabled={!pinataEnabled} onChange={(e) => setImage(e.target.files?.[0] ?? null)} />
              </label>
              <label>
                Certificate (PDF)
                <input type="file" accept="application/pdf" disabled={!pinataEnabled} onChange={(e) => setCertificate(e.target.files?.[0] ?? null)} />
              </label>
            </div>
            <BusyButton className="lg block" busy={Boolean(step)} busyText={step}>
              Register product
            </BusyButton>
          </form>
          {error && <div className="alert error">{error}</div>}
        </section>

        <section className="card">
          <div>
            <h2>Label</h2>
            <p className="muted small">Print it and attach it to the package.</p>
          </div>
          {registered ? (
            <>
              <div className="alert success">Product #{String(registered.id)} registered on-chain.</div>
              <ProductLabel {...registered} />
            </>
          ) : (
            <div className="placeholder">
              <div>
                <div className="qr-ghost" />
                After registering, the QR label and scratch-off code appear here.
              </div>
            </div>
          )}
        </section>
      </div>

      <Inventory nextRole="DISTRIBUTOR" reloadKey={reloadKey} />
    </div>
  )
}
