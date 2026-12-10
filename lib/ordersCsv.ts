import type { AdminOrder } from './adminApi'

const HEADERS = [
  'Order number',
  'Created at',
  'Status',
  'Customer name',
  'Customer email',
  'Customer phone',
  'Delivery address',
  'City',
  'State',
  'Items',
  'Subtotal (NGN)',
  'Delivery fee (NGN)',
  'Discount (NGN)',
  'Coupon code',
  'Total (NGN)',
  'Tracking number',
]

export function csvCell(value: unknown): string {
  let text = String(value ?? '')
  if (/^[\u0000-\u0020]*[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

function nairaFromKobo(value: number): string {
  return (Number(value || 0) / 100).toFixed(2)
}

export function serializeOrdersCsv(orders: AdminOrder[]): string {
  const rows = orders.map((order) => [
    order.orderNumber || order.id,
    order.createdAt,
    order.status,
    [order.customerFirstName, order.customerLastName].filter(Boolean).join(' '),
    order.customerEmail,
    order.customerPhone,
    order.deliveryAddress,
    order.deliveryCity,
    order.deliveryState,
    (order.items || [])
      .map((item) => `${item.quantity} x ${item.productName}${item.variantDescription ? ` (${item.variantDescription})` : ''}`)
      .join('; '),
    nairaFromKobo(order.subtotalKobo),
    nairaFromKobo(order.deliveryFeeKobo),
    nairaFromKobo(order.discountKobo),
    order.couponCode,
    nairaFromKobo(order.totalKobo),
    order.trackingNumber,
  ])

  return [HEADERS, ...rows]
    .map((row) => row.map(csvCell).join(','))
    .join('\r\n')
}
