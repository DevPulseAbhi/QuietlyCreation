import { renderToString } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../../contexts/AuthContext'
import { AdminPage } from './AdminPage'

describe('admin dashboard responsive navigation', () => {
  it('keeps every section visible in a mobile grid instead of a horizontal scroller', () => {
    const markup = renderToString(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route path="/admin/*" element={<AdminPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    )

    expect(markup).toContain('grid grid-cols-2 gap-2 sm:grid-cols-3 lg:sticky')
    expect(markup).not.toContain('overflow-x-auto')
    for (const section of ['Overview', 'Bookings', 'Services', 'Gallery', 'Customers', 'Business settings']) {
      expect(markup).toContain(section)
    }
  })
})
