import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Html5QrcodeScanner, Html5QrcodeScanType } from 'html5-qrcode'

const SCANNER_ID = 'qr-reader'

/** Turns a scanned QR payload into a /verify route; accepts our URL or a bare product ID. */
function toVerifyPath(text: string): string | null {
  const trimmed = text.trim()
  if (/^\d+$/.test(trimmed)) return `/verify?id=${trimmed}`
  try {
    const url = new URL(trimmed)
    const id = url.searchParams.get('id')
    if (!id) return null
    const c = url.searchParams.get('c')
    return `/verify?id=${encodeURIComponent(id)}${c ? `&c=${encodeURIComponent(c)}` : ''}`
  } catch {
    return null
  }
}

export default function Scan() {
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)
  const secure = window.isSecureContext

  useEffect(() => {
    if (started.current) return
    started.current = true
    const scanner = new Html5QrcodeScanner(
      SCANNER_ID,
      {
        fps: 10,
        qrbox: { width: 240, height: 240 },
        rememberLastUsedCamera: true,
        supportedScanTypes: [Html5QrcodeScanType.SCAN_TYPE_CAMERA, Html5QrcodeScanType.SCAN_TYPE_FILE],
      },
      false,
    )
    scanner.render(
      (text) => {
        const path = toVerifyPath(text)
        if (path) {
          scanner.clear().catch(() => {})
          navigate(path)
        } else {
          setError('That QR code is not a Shipart product code.')
        }
      },
      () => {},
    )
    return () => {
      scanner.clear().catch(() => {})
      started.current = false
    }
  }, [navigate])

  return (
    <div className="stack narrow">
      <div className="page-head">
        <span className="eyebrow">Public verification</span>
        <h1>Scan a product</h1>
        <p className="muted">Point your camera at the QR code on the package, or upload a photo of it.</p>
      </div>
      {!secure && (
        <div className="alert info">
          Camera access needs HTTPS. Open this site over https:// (see README), or use “Scan an Image File”.
        </div>
      )}
      <div className="viewfinder">
        <div id={SCANNER_ID} className="scanner" />
      </div>
      {error && <div className="alert error">{error}</div>}
      <Link to="/verify" className="button secondary block lg">
        Enter product ID instead
      </Link>
    </div>
  )
}
