import { QRCodeSVG } from 'qrcode.react'
import { verifyUrl } from '../lib/config'
import { Copyable } from './ui'

interface Props {
  id: bigint | number
  name: string
  batch: string
  secret?: string
}

/** Printable product label: QR to the public verify page, plus the hidden scratch-off code. */
export default function ProductLabel({ id, name, batch, secret }: Props) {
  const url = verifyUrl(id)
  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <div className="label printable">
        <div className="label-qr">
          <QRCodeSVG value={url} size={156} level="M" marginSize={1} />
        </div>
        <div className="label-info">
          <div className="label-brand">◆ SHIPART VERIFIED</div>
          <div className="label-name">{name}</div>
          <div className="label-meta">Batch {batch}</div>
          <div className="label-meta">ID #{String(id)}</div>
          {secret && (
            <div className="scratch">
              <span>Scratch-off code</span>
              <code>{secret}</code>
            </div>
          )}
        </div>
      </div>

      {secret && (
        <div className="secret-box no-print">
          <div>
            <div className="k">Scratch-off code · shown once</div>
            <div className="hint">Print it under a scratch-off sticker inside the package.</div>
          </div>
          <Copyable value={secret} truncate={false} />
        </div>
      )}

      <div className="label-actions no-print">
        <button onClick={() => window.print()}>Print label</button>
        <a className="button secondary" href={url} target="_blank" rel="noreferrer">
          Open verify page
        </a>
      </div>
    </div>
  )
}
