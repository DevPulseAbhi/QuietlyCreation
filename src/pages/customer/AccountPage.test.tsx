// Runtime validation coverage for: protected customer dashboard access
// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { Simulate } from 'react-dom/test-utils'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../../contexts/AuthContext'
import { CustomerDataProvider } from '../../contexts/CustomerDataContext'
import { ProtectedRoute } from '../../components/auth/ProtectedRoute'
import type { AuthService, AuthUser } from '../../features/auth/types'
import type { CustomerDataService, CustomerProfile } from '../../features/customer/types'
import { AccountPage } from './AccountPage'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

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

  it('updates both profile fields and saves their latest values', async () => {
    const user: AuthUser = {
      uid: 'customer-123',
      email: 'customer@example.com',
      fullName: 'Sample Customer',
      phoneNumber: '8194018002',
      photoURL: null,
      createdAt: '2025-01-01T00:00:00.000Z',
    }
    const profile: CustomerProfile = {
      ...user,
      role: 'customer',
      updatedAt: null,
    }
    const authService: AuthService = {
      subscribe(onUser) {
        onUser(user)
        return () => {}
      },
      register: vi.fn(async () => user),
      login: vi.fn(async () => user),
      loginWithGoogle: vi.fn(async () => user),
      resetPassword: vi.fn(async () => {}),
      logout: vi.fn(async () => {}),
    }
    const updateProfile = vi.fn(async (_customerId, changes) => ({ ...profile, ...changes }))
    const customerService: CustomerDataService = {
      getProfile: vi.fn(async () => profile),
      listBookings: vi.fn(async () => []),
      updateProfile,
      requestCancellation: vi.fn(async () => {}),
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)

    try {
      await act(async () => {
        root.render(
          <MemoryRouter>
            <CustomerDataProvider service={customerService}>
              <AuthProvider service={authService}>
                <AccountPage />
              </AuthProvider>
            </CustomerDataProvider>
          </MemoryRouter>,
        )
        await Promise.resolve()
        await Promise.resolve()
      })

      const nameInput = container.querySelector<HTMLInputElement>('input[autocomplete="name"]')
      const phoneInput = container.querySelector<HTMLInputElement>('input[autocomplete="tel"]')
      expect(nameInput).not.toBeNull()
      expect(phoneInput).not.toBeNull()

      await act(async () => {
        const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
        if (!setValue) {
          throw new Error('HTML input value setter is unavailable.')
        }
        setValue.call(nameInput, 'Updated Customer')
        setValue.call(phoneInput, '9876543210')
        Simulate.change(nameInput!)
        Simulate.change(phoneInput!)
        await Promise.resolve()
      })

      expect(nameInput!.value).toBe('Updated Customer')
      expect(phoneInput!.value).toBe('9876543210')

      await act(async () => {
        container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
        await new Promise((resolve) => setTimeout(resolve, 0))
      })

      expect(updateProfile).toHaveBeenCalledWith('customer-123', {
        fullName: 'Updated Customer',
        phoneNumber: '9876543210',
      })
      expect(container.textContent).toContain('Your profile has been updated.')
    } finally {
      await act(async () => root.unmount())
      container.remove()
    }
  })
})
