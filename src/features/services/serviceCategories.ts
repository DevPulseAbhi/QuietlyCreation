export const serviceCategories = [
  { id: 'nail-studio', name: 'Nail Studio' },
  { id: 'skin-glow', name: 'Skin & Glow' },
  { id: 'makeup-moments', name: 'Makeup Moments' },
  { id: 'mehndi-art', name: 'Mehndi Art' },
  { id: 'hair-styling', name: 'Hair Styling' },
  { id: 'smooth-touch', name: 'Smooth Touch' },
  { id: 'beauty-essentials', name: 'Beauty Essentials' },
] as const

export type ServiceCategoryId = typeof serviceCategories[number]['id']

const legacyCategoryMap: Record<string, ServiceCategoryId> = {
  'beauty-services': 'beauty-essentials',
  nail: 'nail-studio',
  nails: 'nail-studio',
  manicure: 'nail-studio',
  'nail-studio': 'nail-studio',
  'nail-art': 'nail-studio',
  skin: 'skin-glow',
  skincare: 'skin-glow',
  facial: 'skin-glow',
  'skin-glow': 'skin-glow',
  makeup: 'makeup-moments',
  'makeup-moments': 'makeup-moments',
  mehndi: 'mehndi-art',
  mehandi: 'mehndi-art',
  'mehndi-art': 'mehndi-art',
  hair: 'hair-styling',
  'hair-styling': 'hair-styling',
  waxing: 'smooth-touch',
  threading: 'smooth-touch',
  'smooth-touch': 'smooth-touch',
  beauty: 'beauty-essentials',
  'beauty-essentials': 'beauty-essentials',
}

export function resolveServiceCategory(categoryId: string, categoryName?: string) {
  const normalizedId = categoryId.trim().toLowerCase()
  const byId = serviceCategories.find((category) => category.id === normalizedId)
  if (byId) return byId

  const normalizedName = categoryName?.trim().toLowerCase()
  const byName = serviceCategories.find((category) => category.name.toLowerCase() === normalizedName)
  if (byName) return byName

  const legacyId = legacyCategoryMap[normalizedId]
  if (legacyId) return serviceCategories.find((category) => category.id === legacyId)!

  const legacyName = normalizedName ? legacyCategoryMap[normalizedName.replace(/\s*&\s*/g, '-').replace(/\s+/g, '-')] : undefined
  if (legacyName) return serviceCategories.find((category) => category.id === legacyName)!

  return serviceCategories.find((category) => category.id === 'beauty-essentials')!
}
