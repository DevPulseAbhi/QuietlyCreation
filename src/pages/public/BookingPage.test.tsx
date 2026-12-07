import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../../contexts/AuthContext'
import { BookingReview } from '../../components/booking/BookingReview'
import { createEmptyBookingDraft } from '../../features/booking/types'
import { bookingServices } from '../../data/services'
import { BookingPage } from './BookingPage'

describe('customer booking page service menu', () => {
  it('renders all four catalog services and prices without Firebase service documents', () => {
    const markup = renderToString(
      <AuthProvider>
        <MemoryRouter initialEntries={['/booking']}>
          <BookingPage />
        </MemoryRouter>
      </AuthProvider>,
    )

    expect(markup).toContain('Nail Art')
    expect(markup).toContain('Nail Extension')
    expect(markup).toContain('Mehandi')
    expect(markup).toContain('Facial')
    expect(markup).toContain('₹1,500')
    expect(markup).toContain('₹1,000')
    expect(markup).toContain('₹100')
    expect(markup).not.toContain('No services are available to book yet.')
    expect(markup.match(/aria-pressed="false"/g) ?? []).toHaveLength(4)
    expect(markup).toContain('grid-cols-1')
    expect(markup).toContain('md:grid-cols-2')
    expect(markup).toContain('lg:grid-cols-4')
  })

  it('shows the selected catalog service and price in the booking review', () => {
    const service = bookingServices[0]
    const markup = renderToString(
      <BookingReview
        draft={createEmptyBookingDraft(service.id)}
        service={service}
      />,
    )

    expect(markup).toContain('Nail Art')
    expect(markup).toContain('₹1,500')
  })
})
