import RequireRole from '../components/RequireRole'
import Inventory from '../components/Inventory'
import { PageHead } from '../components/ui'

export function Distributor() {
  return (
    <RequireRole role="DISTRIBUTOR">
      <div className="stack">
        <PageHead eyebrow="Distributor" title="Forward to retailers">
          Products shipped to you by manufacturers. Send each one on to a retailer.
        </PageHead>
        <Inventory nextRole="RETAILER" />
      </div>
    </RequireRole>
  )
}

export function Retailer() {
  return (
    <RequireRole role="RETAILER">
      <div className="stack">
        <PageHead eyebrow="Retailer" title="Sell to customers">
          At checkout, scratch the code inside the package and enter it to mark the item sold.
        </PageHead>
        <Inventory canSell />
      </div>
    </RequireRole>
  )
}
