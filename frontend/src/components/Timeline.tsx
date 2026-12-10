import { STATUS_LABELS, formatTime, shortAddr, type Checkpoint } from '../lib/eth'

export default function Timeline({ history }: { history: Checkpoint[] }) {
  return (
    <ol className="timeline">
      {history.map((c, i) => (
        <li key={i} className={`step s${c.status}`}>
          <div className="dot" />
          <div>
            <div className="step-title">{STATUS_LABELS[c.status]}</div>
            {c.note && <div>{c.note}</div>}
            <div className="muted small">
              {formatTime(c.timestamp)} · <span title={c.actor}>{shortAddr(c.actor)}</span>
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}
