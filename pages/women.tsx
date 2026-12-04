import { NextPage } from 'next'
import CatalogGrid from '../components/CatalogGrid'
import { useCatalogProducts } from '../lib/useCatalogProducts'

const Women: NextPage = () => {
  const { products, error, isLoading } = useCatalogProducts()
  const items = products.filter((product) => product.gender === 'women' || product.gender === 'unisex')
  return (
    <div>
      <h1 className="text-3xl font-semibold mb-6">Women</h1>
      <CatalogGrid products={items} error={error} isLoading={isLoading} />
    </div>
  )
}

export default Women
