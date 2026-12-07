// Runtime validation coverage for: protected customer dashboard access
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../../contexts/AuthContext'
import { CustomerDataProvider } from '../../contexts/CustomerDataContext'
import { ProtectedRoute } from '../../components/auth/ProtectedRoute'
import { AccountPage } from './AccountPage'

describe('customer account access', () => {
  it('does not expose the protected dashboard while authentication is unconfigured', () => {
    const markup = renderToString(
      <AuthProvider>
        <MemoryRouter initialEntries={['/account']}>
          <ProtectedRoute>
            <p>Private customer dashboard</p>
          </ProtectedRoute>
        </MemoryRouter>
      </AuthProvider>,
    )

    expect(markup).toContain('Authentication isn’t connected yet.')
    expect(markup).toContain('You are not signed in.')
    expect(markup).not.toContain('Private customer dashboard')
  })

  it('labels the public dashboard preview and does not show customer records', () => {
    const markup = renderToString(
      <MemoryRouter>
        <AuthProvider>
          <CustomerDataProvider>
            <AccountPage preview />
          </CustomerDataProvider>
        </AuthProvider>
      </MemoryRouter>,
    )

    expect(markup).toContain('Dashboard preview')
    expect(markup).toContain('This is a layout preview.')
    expect(markup).toContain('Personal appointments are not shown in this public layout preview.')
  })
})
