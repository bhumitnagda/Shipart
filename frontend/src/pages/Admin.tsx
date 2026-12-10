import { useCallback, useEffect, useState } from 'react'
import { isAddress } from 'ethers'
import RequireRole from '../components/RequireRole'
import { BusyButton, Copyable, PageHead, Skeleton } from '../components/ui'
import { useWallet } from '../lib/wallet'
import { ROLES, errorMessage, getRoleHolders, writeContract, type RoleName } from '../lib/eth'

const MANAGED: RoleName[] = ['MANUFACTURER', 'DISTRIBUTOR', 'RETAILER']

export default function Admin() {
  return (
    <RequireRole role="ADMIN">
      <AdminPanel />
    </RequireRole>
  )
}

function AdminPanel() {
  const { signer, refreshRoles } = useWallet()
  const [holders, setHolders] = useState<Record<string, string[]>>({})
  const [address, setAddress] = useState('')
  const [role, setRole] = useState<RoleName>('MANUFACTURER')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    const entries = await Promise.all(MANAGED.map(async (r) => [r, await getRoleHolders(r)] as const))
    setHolders(Object.fromEntries(entries))
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function change(grant: boolean, target = address, targetRole = role) {
    if (!signer) return
    if (!isAddress(target)) {
      setMsg({ ok: false, text: 'Enter a valid wallet address.' })
      return
    }
    setBusy(true)
    setMsg(null)
    try {
      const sc = writeContract(signer)
      const tx = grant ? await sc.grantRole(ROLES[targetRole], target) : await sc.revokeRole(ROLES[targetRole], target)
      await tx.wait()
      setMsg({ ok: true, text: `${grant ? 'Granted' : 'Revoked'} ${targetRole} ${grant ? 'to' : 'from'} ${target}.` })
      await Promise.all([load(), refreshRoles()])
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <PageHead eyebrow="Admin" title="Roles & access" />
      <section className="card">
        <div>
          <h2>Grant a role</h2>
          <p className="muted small">Only wallets holding a role can register, ship or sell products.</p>
        </div>
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault()
            void change(true)
          }}
        >
          <label>
            Wallet address
            <input className="mono-input" value={address} onChange={(e) => setAddress(e.target.value.trim())} placeholder="0x…" autoComplete="off" required />
          </label>
          <label>
            Role
            <select value={role} onChange={(e) => setRole(e.target.value as RoleName)}>
              {MANAGED.map((r) => (
                <option key={r} value={r}>
                  {r.toLowerCase()}
                </option>
              ))}
            </select>
          </label>
          <BusyButton busy={busy} busyText="Confirming…">
            Grant role
          </BusyButton>
        </form>
        {msg && <div className={`alert ${msg.ok ? 'success' : 'error'}`}>{msg.text}</div>}
      </section>

      <section className="grid3">
        {MANAGED.map((r) => (
          <div className="card hoverable" key={r}>
            <div className="card-head">
              <h3>{r.charAt(0) + r.slice(1).toLowerCase()}s</h3>
              {holders[r] && <span className="count">{holders[r].length}</span>}
            </div>
            {!holders[r] ? (
              <div className="stack-sm">
                <Skeleton />
                <Skeleton variant="short" />
              </div>
            ) : holders[r].length === 0 ? (
              <p className="faint small">None yet.</p>
            ) : (
              <ul className="addr-list">
                {holders[r].map((h) => (
                  <li key={h}>
                    <Copyable value={h} head={8} tail={6} />
                    <button className="danger-ghost" disabled={busy} onClick={() => change(false, h, r)}>
                      Revoke
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </section>
    </div>
  )
}
