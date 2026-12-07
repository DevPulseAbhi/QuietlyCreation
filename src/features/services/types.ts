export type ServicePrice = {
  amount: number
  currency: string
}

export type ServiceCatalogItem = {
  id: string
  categoryId: string
  categoryName: string
  name: string
  description: string
  durationMinutes: number | null
  price: ServicePrice | null
  isPlaceholder: boolean
}
