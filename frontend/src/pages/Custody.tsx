import RequireRole from '../components/RequireRole'
import Inventory from '../components/Inventory'

export function Distributor() {
  return (
    <RequireRole role="DISTRIBUTOR">
      <p className="muted">Products shipped to you by manufacturers. Forward each one to a retailer.</p>
      <Inventory nextRole="RETAILER" />
    </RequireRole>
  )
}

export function Retailer() {
  return (
    <RequireRole role="RETAILER">
      <p className="muted">
        Products on your shelves. At checkout, scratch the code inside the package and enter it to mark the item sold.
      </p>
      <Inventory canSell />
    </RequireRole>
  )
}
