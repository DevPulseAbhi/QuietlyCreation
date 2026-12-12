import { useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { useAuth, getAuthErrorMessage } from '../../contexts/AuthContext'
import {
  AdminBookings,
  AdminCustomers,
  AdminGallery,
  AdminOverview,
  AdminReviews,
  AdminServices,
  AdminSettings,
} from './AdminDashboardSections'

const adminSections = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/bookings', label: 'Bookings' },
  { to: '/admin/services', label: 'Services' },
  { to: '/admin/gallery', label: 'Gallery' },
  { to: '/admin/reviews', label: 'Reviews' },
  { to: '/admin/customers', label: 'Customers' },
  { to: '/admin/settings', label: 'Business settings' },
]

export function AdminPage() {
  const { currentUser, logout } = useAuth()
  const [logoutError, setLogoutError] = useState<string | null>(null)

  async function handleLogout() {
    setLogoutError(null)
    try {
      await logout()
    } catch (error) {
      setLogoutError(getAuthErrorMessage(error, 'Unable to sign out.'))
    }
  }

  return (
    <main className="min-h-screen bg-ivory">
      <header className="border-b border-espresso/10 bg-soft-white">
        <div className="mx-auto flex min-h-20 max-w-[90rem] flex-col items-start justify-between gap-3 px-5 py-3 sm:flex-row sm:items-center sm:px-8 lg:px-12">
          <Link to="/admin" className="font-heading text-xl text-espresso sm:text-2xl">Quietly Creation Admin</Link>
          <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:justify-end">
            {currentUser ? (
              <span className="hidden max-w-[32rem] truncate text-right text-[10px] text-espresso/50 lg:block" title={currentUser.uid}>
                Signed-in UID: {currentUser.uid}
              </span>
            ) : null}
            <Link to="/" className="text-xs font-semibold text-espresso/70 hover:text-muted-rose">View website</Link>
            <button type="button" onClick={() => void handleLogout()} className="rounded-full border border-espresso/20 px-4 py-2 text-xs font-semibold text-espresso transition hover:bg-ivory">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[90rem] gap-6 px-5 py-6 sm:px-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10 lg:px-12 lg:py-10">
        <aside className="min-w-0">
          <nav aria-label="Admin dashboard sections" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:sticky lg:top-8 lg:flex lg:flex-col">
            {adminSections.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `min-w-0 rounded-xl px-3 py-3 text-left text-xs font-semibold transition sm:px-4 lg:rounded-2xl ${
                    isActive ? 'bg-espresso text-soft-white shadow-soft' : 'bg-soft-white text-espresso/70 hover:bg-beige/60'
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          {logoutError ? <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-xs leading-5 text-red-900">{logoutError}</p> : null}
        </aside>

        <section className="min-w-0" aria-label="Admin dashboard content">
          <Routes>
            <Route index element={<AdminOverview />} />
            <Route path="bookings" element={<AdminBookings />} />
            <Route path="services" element={<AdminServices />} />
            <Route path="gallery" element={<AdminGallery />} />
            <Route path="reviews" element={<AdminReviews />} />
            <Route path="customers" element={<AdminCustomers />} />
            <Route path="settings" element={<AdminSettings />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </section>
      </div>
    </main>
  )
}
