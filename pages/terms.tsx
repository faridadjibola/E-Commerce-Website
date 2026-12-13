import type { NextPage } from 'next'
import PageMeta from '../components/PageMeta'

const Terms: NextPage = () => (
  <div className="max-w-3xl mx-auto space-y-4">
    <PageMeta title="Terms & Conditions" description="Read the terms for shopping, payments, deliveries, and returns at Tochiwears." canonicalPath="/terms" />
    <h1 className="text-3xl font-semibold">Terms & Conditions</h1>
    <p className="text-gray-700">
      By shopping with Tochiwears, you agree to provide accurate information for your order, adhere to payment terms, and accept our delivery and return policies.
    </p>
    <p className="text-gray-700">
      We reserve the right to update these terms at any time, and continued use of the store implies agreement with the latest version.
    </p>
  </div>
)

export default Terms
