import { NextPage } from 'next'
import CatalogGrid from '../components/CatalogGrid'
import { useCatalogProducts } from '../lib/useCatalogProducts'
import PageMeta from '../components/PageMeta'

const Men: NextPage = () => {
  const { products, error, isLoading } = useCatalogProducts()
  const items = products.filter((product) => product.gender === 'men' || product.gender === 'unisex')
  return (
    <div>
      <PageMeta title="Men's Accessories" description="Shop Tochiwears men's belts, watches, jewelry, and glasses, with delivery across Nigeria." canonicalPath="/men" />
      <h1 className="text-3xl font-semibold mb-6">Men</h1>
      <CatalogGrid products={items} error={error} isLoading={isLoading} />
    </div>
  )
}

export default Men
