import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react'

/** Small inline spinner that inherits the text colour. */
export function Spinner() {
  return <span className="spinner" aria-hidden="true" />
}

/** Button that shows a spinner and swaps its label while `busy`. */
export function BusyButton({
  busy,
  busyText,
  children,
  className = '',
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean; busyText?: ReactNode }) {
  return (
    <button {...rest} className={`${className} ${busy ? 'busy' : ''}`.trim()} disabled={disabled || busy} aria-busy={busy}>
      {busy && <Spinner />}
      {busy && busyText ? busyText : children}
    </button>
  )
}

export function truncateMiddle(value: string, head = 6, tail = 4): string {
  return value.length > head + tail + 1 ? `${value.slice(0, head)}…${value.slice(-tail)}` : value
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    // Clipboard API needs a secure context; fall back for plain-HTTP LAN demos.
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
}

/** Monospace value (address, CID, code) with optional truncation and a one-click copy button. */
export function Copyable({ value, truncate = true, head, tail }: { value: string; truncate?: boolean; head?: number; tail?: number }) {
  const [copied, setCopied] = useState(false)
  return (
    <span className="copyable">
      <code title={value}>{truncate ? truncateMiddle(value, head, tail) : value}</code>
      <button
        type="button"
        className={`copy-btn ${copied ? 'copied' : ''}`}
        aria-label={copied ? 'Copied' : 'Copy to clipboard'}
        title={copied ? 'Copied' : 'Copy'}
        onClick={async () => {
          await copyText(value)
          setCopied(true)
          setTimeout(() => setCopied(false), 1200)
        }}
      >
        {copied ? <IconCheck /> : <IconCopy />}
      </button>
    </span>
  )
}

export function PageHead({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      {children && <p className="muted">{children}</p>}
    </div>
  )
}

export function Skeleton({ variant = 'line' }: { variant?: 'title' | 'line' | 'short' | 'block' }) {
  return <div className={`skeleton ${variant}`} />
}

export function CardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="card" aria-busy="true" aria-label="Loading">
      <Skeleton variant="title" />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} variant={i === lines - 1 ? 'short' : 'line'} />
      ))}
    </div>
  )
}

const svg = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export function IconCopy() {
  return (
    <svg {...svg}>
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15V5a2 2 0 0 1 2-2h10" />
    </svg>
  )
}

export function IconCheck() {
  return (
    <svg {...svg} strokeWidth={2.5}>
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  )
}

export function IconX() {
  return (
    <svg {...svg} strokeWidth={2.5}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

export function IconAlert() {
  return (
    <svg {...svg} strokeWidth={2.5}>
      <path d="M12 7v6M12 17h.01" />
    </svg>
  )
}
