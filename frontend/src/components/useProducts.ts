import { useCallback, useEffect, useState } from 'react'
import { errorMessage, getAllProducts, type Product } from '../lib/eth'
import { fetchMetadata, type ProductMetadata } from '../lib/ipfs'

export interface ProductRow extends Product {
  meta: ProductMetadata | null
}

/** Loads every product (fine for a demo-sized chain) with its metadata. */
export function useProducts(filter?: (p: Product) => boolean) {
  const [products, setProducts] = useState<ProductRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const all = await getAllProducts()
      const rows = await Promise.all(all.map(async (p) => ({ ...p, meta: await fetchMetadata(p.metadataCID) })))
      setProducts(rows.reverse())
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  return { products: filter ? products.filter(filter) : products, loading, error, reload }
}
