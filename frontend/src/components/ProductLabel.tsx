import { QRCodeSVG } from 'qrcode.react'
import { verifyUrl } from '../lib/config'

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
    <div className="label-wrap">
      <div className="label printable">
        <div className="label-qr">
          <QRCodeSVG value={url} size={168} level="M" marginSize={2} />
        </div>
        <div className="label-info">
          <div className="label-brand">◆ Shipart verified</div>
          <div className="label-name">{name}</div>
          <div className="muted">Batch {batch}</div>
          <div className="muted">Product #{String(id)}</div>
          {secret && (
            <div className="scratch">
              <span>Scratch-off code</span>
              <code>{secret}</code>
            </div>
          )}
        </div>
      </div>
      <div className="row no-print">
        <button onClick={() => window.print()}>Print label</button>
        <a className="button secondary" href={url} target="_blank" rel="noreferrer">
          Open verify page
        </a>
      </div>
      {secret && (
        <p className="hint no-print">
          The scratch-off code is shown only once. Print it under a scratch-off sticker inside the packaging; the
          retailer needs it to mark the item sold.
        </p>
      )}
    </div>
  )
}
