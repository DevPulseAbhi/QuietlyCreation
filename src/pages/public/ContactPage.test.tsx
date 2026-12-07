import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { ContactPage } from './ContactPage'

describe('contact page', () => {
  it('renders the supplied contact details and explains the home-visit service without exposing a private address', () => {
    const markup = renderToString(
      <MemoryRouter>
        <ContactPage />
      </MemoryRouter>,
    )

    expect(markup).toContain('Srishti Deshwal')
    expect(markup).toContain('href="tel:8194018002"')
    expect(markup).toContain('href="mailto:srishtideshwal99@gmail.com"')
    expect(markup).toContain('There is no public studio address or walk-in location.')
    expect(markup).not.toContain('House No. 230')
    expect(markup).not.toContain('google.com/maps/dir/')
    expect(markup).toContain('Message sending is not connected yet.')
    expect(markup).toContain('disabled=""')
  })
})
