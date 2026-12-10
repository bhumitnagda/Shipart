import deployment from '../contracts/SupplyChain.json'

export const CONTRACT_ADDRESS: string = deployment.address
export const CHAIN_ID: number = deployment.chainId
export const ABI = deployment.abi

/** JSON-RPC endpoint for read-only calls; proxied to the Hardhat node by Vite. */
export const RPC_URL: string = import.meta.env.VITE_RPC_URL || `${window.location.origin}/rpc`

export const PINATA_JWT: string = import.meta.env.VITE_PINATA_JWT || ''
export const IPFS_GATEWAY: string = import.meta.env.VITE_IPFS_GATEWAY || 'https://gateway.pinata.cloud/ipfs/'

/** Base URL encoded into QR codes, so a phone camera opens the verify page. */
export const PUBLIC_URL: string = (import.meta.env.VITE_PUBLIC_URL || window.location.origin).replace(/\/$/, '')

export function verifyUrl(id: bigint | number | string): string {
  return `${PUBLIC_URL}/verify?c=${CONTRACT_ADDRESS}&id=${id}`
}
