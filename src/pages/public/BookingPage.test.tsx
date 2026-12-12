import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../../contexts/AuthContext'
import { BookingReview } from '../../components/booking/BookingReview'
import { createEmptyBookingDraft } from '../../features/booking/types'
import { bookingServices } from '../../data/services'
import { BookingPage } from './BookingPage'

describe('customer booking page service menu', () => {
  it('waits for published Firestore services instead of showing an invented local catalog', () => {
    const markup = renderToString(
      <AuthProvider>
        <MemoryRouter initialEntries={['/booking']}>
          <BookingPage />
        </MemoryRouter>
      </AuthProvider>,
    )

    expect(markup).toContain('Loading service updates')
    expect(markup).not.toContain('Nail Art')
    expect(markup).not.toContain('Nail Extension')
  })

  it('shows the selected catalog service and price in the booking review', () => {
    const service = bookingServices[0]
    const markup = renderToString(
      <BookingReview
        draft={createEmptyBookingDraft(service.id)}
        service={service}
        onPaymentMethodChange={vi.fn()}
      />,
    )

    expect(markup).toContain('Nail Art')
    expect(markup).toContain('₹1,500')
    expect(markup).toContain('Pay Now')
    expect(markup).toContain('Coming Soon')
    expect(markup).toContain('Pay After Service')
    expect(markup).toMatch(/type="radio"[^>]*checked=""[^>]*value="pay_after_service"/)
    expect(markup).toMatch(/type="radio"[^>]*disabled=""/)
    expect(markup).toContain('grid gap-3 sm:grid-cols-2')
  })
})
