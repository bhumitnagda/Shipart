import { STATUS_LABELS, formatTime, type Checkpoint } from '../lib/eth'
import { Copyable } from './ui'

export default function Timeline({ history }: { history: Checkpoint[] }) {
  return (
    <ol className="timeline">
      {history.map((c, i) => (
        <li key={i} className={`step s${c.status}`}>
          <div className="dot" />
          <div className="stack-sm" style={{ gap: 2 }}>
            <div className="step-title">{STATUS_LABELS[c.status]}</div>
            {c.note && c.note !== STATUS_LABELS[c.status] && <div className="step-note">{c.note}</div>}
            <div className="step-meta">
              <span>{formatTime(c.timestamp)}</span>
              <Copyable value={c.actor} />
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}
