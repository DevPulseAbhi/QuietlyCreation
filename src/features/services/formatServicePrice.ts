import type { ServicePrice } from './types'

export function formatServicePrice(price: ServicePrice | null) {
  if (!price) {
    return null
  }

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: price.currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(price.amount)
}
