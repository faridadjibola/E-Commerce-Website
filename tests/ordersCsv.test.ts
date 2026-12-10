import { describe, expect, it } from 'vitest'
import { csvCell, serializeOrdersCsv } from '../lib/ordersCsv'
import type { AdminOrder } from '../lib/adminApi'

const sampleOrder: AdminOrder = {
  id: 'order-1',
  orderNumber: 'TW-1001',
  status: 'paid',
  customerFirstName: 'Ada',
  customerLastName: 'Lovelace',
  customerEmail: 'ada@example.com',
  customerPhone: '+2348012345678',
  deliveryAddress: '12 Market Road',
  deliveryCity: 'Lagos',
  deliveryState: 'Lagos',
  subtotalKobo: 2500000,
  deliveryFeeKobo: 200000,
  discountKobo: 0,
  totalKobo: 2700000,
  createdAt: '2026-12-10T12:00:00.000Z',
  items: [{
    id: 'item-1',
    productName: 'Leather belt',
    quantity: 1,
    priceKoboPerUnit: 2500000,
    totalKobo: 2500000,
  }],
}

describe('orders CSV export', () => {
  it('quotes values and escapes embedded quotes', () => {
    expect(csvCell('Market "Road"')).toBe('"Market ""Road"""')
  })

  it('prefixes formula-like cell values to prevent spreadsheet execution', () => {
    expect(csvCell('=HYPERLINK("https://example.com")')).toBe('"\'=HYPERLINK(""https://example.com"")"')
    expect(csvCell('+2348012345678')).toBe("\"'+2348012345678\"")
  })

  it('exports order details with naira values and line items', () => {
    const csv = serializeOrdersCsv([sampleOrder])

    expect(csv).toContain('"TW-1001"')
    expect(csv).toContain('"1 x Leather belt"')
    expect(csv).toContain('"25000.00"')
    expect(csv).toContain('"27000.00"')
  })
})
