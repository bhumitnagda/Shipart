import { IPFS_GATEWAY, PINATA_JWT } from './config'

export interface ProductMetadata {
  name: string
  batch: string
  mfgDate: string
  description?: string
  image?: string // ipfs://<cid>
  certificate?: string // ipfs://<cid>
}

export const pinataEnabled = Boolean(PINATA_JWT)

async function pinata(path: string, body: BodyInit, json = false): Promise<string> {
  const res = await fetch(`https://api.pinata.cloud/pinning/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${PINATA_JWT}`, ...(json ? { 'Content-Type': 'application/json' } : {}) },
    body,
  })
  if (!res.ok) throw new Error(`Pinata upload failed (${res.status}): ${await res.text()}`)
  return (await res.json()).IpfsHash as string
}

export async function uploadFile(file: File): Promise<string> {
  const form = new FormData()
  form.append('file', file)
  form.append('pinataMetadata', JSON.stringify({ name: `shipart-${file.name}` }))
  return pinata('pinFileToIPFS', form)
}

export async function uploadJSON(data: ProductMetadata): Promise<string> {
  return pinata('pinJSONToIPFS', JSON.stringify({ pinataContent: data, pinataMetadata: { name: `shipart-${data.batch}` } }), true)
}

/** Offline demo mode: metadata travels on-chain as a data URI instead of an IPFS CID. */
export function toDataUri(data: ProductMetadata): string {
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  return 'data:application/json;base64,' + btoa(String.fromCharCode(...bytes))
}

export function gatewayUrl(ref: string): string {
  if (ref.startsWith('ipfs://')) return IPFS_GATEWAY + ref.slice(7)
  if (ref.startsWith('data:') || ref.startsWith('http')) return ref
  return IPFS_GATEWAY + ref
}

const cache = new Map<string, Promise<ProductMetadata | null>>()

/** Resolves metadata from an IPFS CID or a data URI. Returns null if unreachable. */
export function fetchMetadata(ref: string): Promise<ProductMetadata | null> {
  if (!cache.has(ref)) {
    cache.set(
      ref,
      (async () => {
        try {
          if (ref.startsWith('data:application/json;base64,')) {
            const bin = atob(ref.split(',')[1])
            return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))))
          }
          const res = await fetch(gatewayUrl(ref), { signal: AbortSignal.timeout(8000) })
          return res.ok ? await res.json() : null
        } catch {
          return null
        }
      })(),
    )
  }
  return cache.get(ref)!
}
