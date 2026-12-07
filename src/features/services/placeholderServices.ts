import type { ServiceCatalogItem } from './types'

export const placeholderServices: ServiceCatalogItem[] = [1, 2, 3].map((number) => ({
  id: `preview-service-${number}`,
  categoryId: `preview-category-${number}`,
  categoryName: `Category ${number} — to be confirmed`,
  name: `Service name ${number} — to be confirmed`,
  description: 'Temporary catalogue content. Confirmed service details will replace this placeholder.',
  durationMinutes: null,
  price: null,
  isPlaceholder: true,
}))
