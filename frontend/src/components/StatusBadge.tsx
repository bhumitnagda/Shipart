import { STATUS_LABELS, Status } from '../lib/eth'

const CLASS: Record<Status, string> = {
  [Status.Manufactured]: 'badge s0',
  [Status.WithDistributor]: 'badge s1',
  [Status.WithRetailer]: 'badge s2',
  [Status.Sold]: 'badge s3',
}

export default function StatusBadge({ status }: { status: Status }) {
  return <span className={CLASS[status]}>{STATUS_LABELS[status]}</span>
}
