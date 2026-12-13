import useSWR from 'swr'
import type { Product } from '../types/api'

async function fetchCatalog(url: string): Promise<Product[]> {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Unable to load the product catalog.')

  const payload = await response.json()
  const products = payload?.data ?? payload
  if (!Array.isArray(products)) throw new Error('The product catalog response was invalid.')
  return products
}

export function useCatalogProducts(fallbackData?: Product[]) {
  const { data, error, isLoading } = useSWR<Product[]>('/api/products', fetchCatalog, {
    fallbackData,
    revalidateOnFocus: false,
  })

  return {
    products: data ?? [],
    error,
    isLoading: isLoading && !fallbackData?.length,
  }
}
