import { BrowserProvider, Contract, JsonRpcProvider, keccak256, toUtf8Bytes, type Signer } from 'ethers'
import { ABI, CHAIN_ID, CONTRACT_ADDRESS, RPC_URL } from './config'

export const ROLES = {
  ADMIN: '0x0000000000000000000000000000000000000000000000000000000000000000',
  MANUFACTURER: keccak256(toUtf8Bytes('MANUFACTURER_ROLE')),
  DISTRIBUTOR: keccak256(toUtf8Bytes('DISTRIBUTOR_ROLE')),
  RETAILER: keccak256(toUtf8Bytes('RETAILER_ROLE')),
} as const

export type RoleName = keyof typeof ROLES

export const STATUS_LABELS = ['Manufactured', 'With Distributor', 'With Retailer', 'Sold'] as const
export const Status = {
  Manufactured: 0,
  WithDistributor: 1,
  WithRetailer: 2,
  Sold: 3,
} as const
export type Status = (typeof Status)[keyof typeof Status]

export interface Product {
  id: bigint
  manufacturer: string
  currentOwner: string
  status: Status
  metadataCID: string
  secretHash: string
  createdAt: bigint
  soldAt: bigint
}

export interface Checkpoint {
  actor: string
  status: Status
  timestamp: bigint
  note: string
}

/** Read-only provider: works without MetaMask (used by the public verify page). */
export const readProvider = new JsonRpcProvider(RPC_URL, CHAIN_ID, { staticNetwork: true })
export const readContract = new Contract(CONTRACT_ADDRESS, ABI, readProvider)

export function writeContract(signer: Signer) {
  return new Contract(CONTRACT_ADDRESS, ABI, signer)
}

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>
      on?: (event: string, cb: (...args: unknown[]) => void) => void
      removeListener?: (event: string, cb: (...args: unknown[]) => void) => void
    }
  }
}

/** Connects MetaMask and makes sure it is on the Hardhat chain. */
export async function connectWallet(): Promise<{ signer: Signer; account: string }> {
  if (!window.ethereum) throw new Error('MetaMask not found. Install it to use the staff dashboards.')
  const hexChainId = '0x' + CHAIN_ID.toString(16)
  try {
    await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hexChainId }] })
  } catch (e) {
    if ((e as { code?: number }).code === 4902) {
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: hexChainId,
            chainName: 'Hardhat Local',
            nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
            rpcUrls: ['http://127.0.0.1:8545'],
          },
        ],
      })
    } else {
      throw e
    }
  }
  const provider = new BrowserProvider(window.ethereum)
  const signer = await provider.getSigner()
  return { signer, account: await signer.getAddress() }
}

export async function getRoles(account: string): Promise<RoleName[]> {
  const names = Object.keys(ROLES) as RoleName[]
  const checks = await Promise.all(names.map((n) => readContract.hasRole(ROLES[n], account) as Promise<boolean>))
  return names.filter((_, i) => checks[i])
}

/** Lists current holders of a role from RoleGranted/RoleRevoked events. */
export async function getRoleHolders(role: RoleName): Promise<string[]> {
  const granted = await readContract.queryFilter(readContract.filters.RoleGranted(ROLES[role]), 0)
  const candidates = [...new Set(granted.map((ev) => ('args' in ev ? (ev.args[1] as string) : '')).filter(Boolean))]
  const still = await Promise.all(candidates.map((a) => readContract.hasRole(ROLES[role], a) as Promise<boolean>))
  return candidates.filter((_, i) => still[i])
}

export async function getProductCount(): Promise<number> {
  return Number(await readContract.productCount())
}

export async function getProduct(id: bigint | number): Promise<Product> {
  const p = await readContract.getProduct(id)
  return {
    id: p.id,
    manufacturer: p.manufacturer,
    currentOwner: p.currentOwner,
    status: Number(p.status) as Status,
    metadataCID: p.metadataCID,
    secretHash: p.secretHash,
    createdAt: p.createdAt,
    soldAt: p.soldAt,
  }
}

export async function getHistory(id: bigint | number): Promise<Checkpoint[]> {
  const h = await readContract.getHistory(id)
  return h.map((c: Checkpoint) => ({ actor: c.actor, status: Number(c.status) as Status, timestamp: c.timestamp, note: c.note }))
}

export async function getAllProducts(): Promise<Product[]> {
  const count = await getProductCount()
  return Promise.all(Array.from({ length: count }, (_, i) => getProduct(i + 1)))
}

/** Random scratch-off code like "7F3A-91C2-0BDE-44A1" (64 bits of entropy). */
export function generateSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()
  return hex.match(/.{4}/g)!.join('-')
}

export function hashSecret(secret: string): string {
  return keccak256(toUtf8Bytes(secret.trim().toUpperCase()))
}

export function normalizeSecret(secret: string): string {
  return secret.trim().toUpperCase()
}

const FRIENDLY_ERRORS: Record<string, string> = {
  NotOwner: 'Your wallet is not the current owner of this product.',
  InvalidNextRole: 'The receiving address does not have the next role in the chain.',
  BadSecret: 'The scratch-off code is wrong.',
  AlreadySold: 'This product has already been sold.',
  InvalidStatus: 'This action is not allowed at the product’s current stage.',
  ProductNotFound: 'No product with that ID exists.',
  EmptyCID: 'Metadata is missing.',
  AccessControlUnauthorizedAccount: 'Your wallet does not have the role needed for this action.',
}

/** Finds ABI-encoded revert data wherever the wallet/provider tucked it. */
function findRevertData(value: unknown, depth = 0): string | null {
  if (depth > 5 || value == null) return null
  if (typeof value === 'string') return /^0x[0-9a-fA-F]{8}/.test(value) ? value : null
  if (typeof value !== 'object') return null
  for (const key of ['data', 'error', 'info', 'payload', 'cause']) {
    const found = findRevertData((value as Record<string, unknown>)[key], depth + 1)
    if (found) return found
  }
  return null
}

export function errorMessage(e: unknown): string {
  const err = e as { revert?: { name?: string }; shortMessage?: string; message?: string; code?: string | number; info?: { error?: { message?: string } } }
  if (err.code === 'ACTION_REJECTED' || err.code === 4001) return 'Transaction rejected in MetaMask.'
  if (err.revert?.name && FRIENDLY_ERRORS[err.revert.name]) return FRIENDLY_ERRORS[err.revert.name]
  const data = findRevertData(e)
  if (data) {
    try {
      const parsed = readContract.interface.parseError(data)
      if (parsed && FRIENDLY_ERRORS[parsed.name]) return FRIENDLY_ERRORS[parsed.name]
    } catch {
      /* not one of our errors */
    }
  }
  for (const [name, msg] of Object.entries(FRIENDLY_ERRORS)) {
    if (err.message?.includes(name)) return msg
  }
  return err.shortMessage || err.info?.error?.message || err.message || String(e)
}

export function shortAddr(a: string): string {
  return a ? `${a.slice(0, 6)}…${a.slice(-4)}` : ''
}

export function formatTime(ts: bigint | number): string {
  return new Date(Number(ts) * 1000).toLocaleString()
}
