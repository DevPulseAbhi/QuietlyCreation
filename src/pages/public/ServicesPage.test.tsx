import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { ServicesPage } from './ServicesPage'

describe('customer services page', () => {
  it('renders the local service catalog instead of waiting for Firestore publishing', () => {
    const markup = renderToString(
      <MemoryRouter>
        <ServicesPage />
      </MemoryRouter>,
    )

    expect(markup).toContain('Nail Art')
    expect(markup).toContain('Nail Extension')
    expect(markup).toContain('Mehandi')
    expect(markup).toContain('Facial')
    expect(markup).toContain('₹1,500')
    expect(markup).toContain('₹1,000')
    expect(markup).toContain('₹100')
    expect(markup).not.toContain('No services are currently published.')
    expect(markup).toContain('/booking?serviceId=nail-art')
    expect(markup).toContain('md:grid-cols-2')
    expect(markup).toContain('lg:grid-cols-4')
  })
})
