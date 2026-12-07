import type { ServiceCatalogItem } from '../features/services/types'

export type BookingCatalogService = ServiceCatalogItem & {
  coverImageURL: string
}

export const bookingServices: BookingCatalogService[] = [
  {
    id: 'nail-art',
    categoryId: 'beauty-services',
    categoryName: 'Beauty Services',
    name: 'Nail Art',
    description: 'Creative nail art and personalized designs.',
    durationMinutes: null,
    price: { amount: 1500, currency: 'INR' },
    coverImageURL: '/assets/gallery/pexels-jaki-kari-jelevi-2156985586-35491156.jpg',
    isPlaceholder: false,
  },
  {
    id: 'nail-extension',
    categoryId: 'beauty-services',
    categoryName: 'Beauty Services',
    name: 'Nail Extension',
    description: 'Elegant nail extensions to complement your style.',
    durationMinutes: null,
    price: { amount: 1000, currency: 'INR' },
    coverImageURL: '/assets/gallery/chelson-tamares-vtQHwU4F13s-unsplash.jpg',
    isPlaceholder: false,
  },
  {
    id: 'mehandi',
    categoryId: 'beauty-services',
    categoryName: 'Beauty Services',
    name: 'Mehandi',
    description: 'Beautiful traditional mehndi designs.',
    durationMinutes: null,
    price: { amount: 100, currency: 'INR' },
    coverImageURL: '/assets/services/mehandi.jpg',
    isPlaceholder: false,
  },
  {
    id: 'facial',
    categoryId: 'beauty-services',
    categoryName: 'Beauty Services',
    name: 'Facial',
    description: 'A refreshing facial beauty treatment.',
    durationMinutes: null,
    price: { amount: 1000, currency: 'INR' },
    coverImageURL: '/assets/services/facial.jpg',
    isPlaceholder: false,
  },
]
