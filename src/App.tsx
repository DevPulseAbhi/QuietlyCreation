import { Route, Routes } from 'react-router-dom'
import { SiteLayout } from './components/layout/SiteLayout'
import { HomePage } from './pages/public/HomePage'
import { ContentPage } from './pages/public/ContentPage'
import { ServicesPage } from './pages/public/ServicesPage'
import { ContactPage } from './pages/public/ContactPage'
import { GalleryPage } from './pages/public/GalleryPage'
import { BookingPage } from './pages/public/BookingPage'
import { AccountPage } from './pages/customer/AccountPage'
import { AdminPage } from './pages/admin/AdminPage'
import { NotFoundPage } from './pages/public/NotFoundPage'
import { useSmoothScroll } from './hooks/useSmoothScroll'
import { LoginPage } from './pages/auth/LoginPage'
import { SignUpPage } from './pages/auth/SignUpPage'
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { GuestRoute } from './components/auth/GuestRoute'
import { AdminRoute } from './components/auth/AdminRoute'

export default function App() {
  useSmoothScroll()

  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<HomePage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="gallery" element={<GalleryPage />} />
        <Route path="about" element={<ContentPage title="About Quietly Creation" eyebrow="Our Story" />} />
        <Route path="reviews" element={<ContentPage title="Client Reviews" eyebrow="Kind Words" />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="booking" element={
          <ProtectedRoute>
            <BookingPage />
          </ProtectedRoute>
        } />
        <Route path="login" element={<GuestRoute><LoginPage /></GuestRoute>} />
        <Route path="register" element={<GuestRoute><SignUpPage /></GuestRoute>} />
        <Route path="forgot-password" element={<GuestRoute><ForgotPasswordPage /></GuestRoute>} />
        <Route path="account/preview" element={<AccountPage preview />} />
        <Route path="account/*" element={
          <ProtectedRoute>
            <AccountPage />
          </ProtectedRoute>
        } />
      </Route>
      <Route path="admin/*" element={<AdminRoute><AdminPage /></AdminRoute>} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
