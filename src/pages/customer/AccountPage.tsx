import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  CircleUserRound,
  Clock3,
  LogOut,
  Settings2,
  Sparkles,
} from 'lucide-react'
import { useAuth, getAuthErrorMessage } from '../../contexts/AuthContext'
import { useCustomerDataService } from '../../contexts/CustomerDataContext'
import type { CustomerBooking, CustomerProfile } from '../../features/customer/types'
import { Container } from '../../components/common/Container'
import { Button } from '../../components/common/Button'
import { CustomerBookingCard } from '../../components/customer/CustomerBookingCard'
import { submitCustomerReview, subscribeCustomerReviews, type CustomerReview } from '../../features/reviews/reviewService'

type AccountPageProps = {
  preview?: boolean
}

type ProfileDraft = {
  fullName: string
  phoneNumber: string
}

function formatCreatedDate(date: string | null | undefined) {
  if (!date) {
    return 'Not available'
  }
  const parsed = new Date(date)
  return Number.isNaN(parsed.getTime())
    ? 'Not available'
    : parsed.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}

function DashboardNav({ preview }: { preview: boolean }) {
  return (
    <nav aria-label="Customer dashboard" className="rounded-2xl border border-espresso/10 bg-soft-white p-3">
      <a href="#overview" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-espresso transition hover:bg-ivory">
        <Sparkles size={16} aria-hidden="true" /> Overview
      </a>
      <a href="#upcoming" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-espresso/70 transition hover:bg-ivory hover:text-espresso">
        <CalendarDays size={16} aria-hidden="true" /> Upcoming appointments
      </a>
      <a href="#previous" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-espresso/70 transition hover:bg-ivory hover:text-espresso">
        <Clock3 size={16} aria-hidden="true" /> Previous appointments
      </a>
      <a href="#profile" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-espresso/70 transition hover:bg-ivory hover:text-espresso">
        <CircleUserRound size={16} aria-hidden="true" /> My profile
      </a>
      <a href="#settings" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-espresso/70 transition hover:bg-ivory hover:text-espresso">
        <Settings2 size={16} aria-hidden="true" /> Account settings
      </a>
      {preview ? (
        <p className="mt-3 border-t border-espresso/10 px-4 pt-4 text-[11px] leading-5 text-espresso/50">
          This is a layout preview. It contains no customer account or appointment data.
        </p>
      ) : null}
    </nav>
  )
}

function AppointmentSection({
  id,
  title,
  bookings,
  isPreview,
  isLoading,
  isConfigured,
  loadError,
  onRequestCancellation,
  reviews = [],
  onSubmitReview,
}: {
  id: string
  title: string
  bookings: CustomerBooking[] | null
  isPreview: boolean
  isLoading: boolean
  isConfigured: boolean
  loadError: string | null
  onRequestCancellation?: (bookingId: string, reason: string) => Promise<void>
  reviews?: CustomerReview[]
  onSubmitReview?: (bookingId: string, rating: number, title: string, text: string, files: File[]) => Promise<void>
}) {
  let message: string | null = null
  if (isPreview) {
    message = 'Personal appointments are not shown in this public layout preview.'
  } else if (!isConfigured) {
    message = 'Booking records will appear here after the customer-data service is connected.'
  } else if (isLoading) {
    message = 'Loading your appointments…'
  } else if (loadError) {
    message = loadError
  } else if (bookings?.length === 0) {
    message = 'There are no appointments to show here yet.'
  } else if (bookings === null) {
    message = 'Your appointment records could not be loaded.'
  }

  return (
    <section id={id} className="scroll-mt-28">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-rose">Your visits</p>
          <h2 className="mt-2 font-heading text-3xl text-espresso">{title}</h2>
        </div>
        {!isPreview && isConfigured ? (
          <Link to="/booking" className="hidden items-center gap-2 text-xs font-semibold text-muted-rose hover:underline sm:inline-flex">
            Request an appointment <ArrowRight size={14} aria-hidden="true" />
          </Link>
        ) : null}
      </div>
      {message ? (
        <div className="rounded-2xl border border-espresso/10 bg-soft-white px-6 py-8 text-sm leading-6 text-espresso/65">
          {message}
          {!isPreview && isConfigured && !isLoading && !loadError && bookings?.length === 0 ? (
            <p className="mt-3">
              <Link to="/services" className="font-semibold text-muted-rose hover:underline">Explore the service menu</Link>
            </p>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          {bookings?.map((booking) => (
            <CustomerBookingCard
              key={booking.id}
              booking={booking}
              onRequestCancellation={onRequestCancellation}
              review={reviews.find((review) => review.bookingId === booking.id)}
              onSubmitReview={onSubmitReview}
            />
          ))}
        </div>
      )}
    </section>
  )
}

export function AccountPage({ preview = false }: AccountPageProps) {
  const navigate = useNavigate()
  const {
    currentUser,
    userProfile,
    logout,
    updateProfile: saveProfile,
    isConfigured,
    error: authError,
  } = useAuth()
  const customerService = useCustomerDataService()
  const [bookings, setBookings] = useState<CustomerBooking[] | null>(null)
  const [bookingsOwnerId, setBookingsOwnerId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [bookingsLoadError, setBookingsLoadError] = useState<string | null>(null)
  const [customerReviews, setCustomerReviews] = useState<CustomerReview[]>([])
  const [reviewsOwnerId, setReviewsOwnerId] = useState<string | null>(null)
  const [reviewsLoadError, setReviewsLoadError] = useState<string | null>(null)
  const [draft, setDraft] = useState<ProfileDraft>({ fullName: '', phoneNumber: '' })
  const [profileError, setProfileError] = useState<string | null>(null)
  const [profileNotice, setProfileNotice] = useState<string | null>(null)
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)
  const accountProfile = useMemo<CustomerProfile | null>(() => {
    if (userProfile && currentUser && userProfile.uid === currentUser.uid) {
      return userProfile
    }
    if (!currentUser) {
      return null
    }
    return {
      uid: currentUser.uid,
      fullName: currentUser.fullName,
      email: currentUser.email,
      phoneNumber: currentUser.phoneNumber,
      photoURL: currentUser.photoURL,
      role: 'customer',
      createdAt: currentUser.createdAt,
      updatedAt: null,
    }
  }, [currentUser, userProfile])

  useEffect(() => {
    if (preview || !currentUser || !customerService) {
      setBookings(null)
      setBookingsOwnerId(null)
      setIsLoading(false)
      setBookingsLoadError(null)
      return
    }

    let active = true
    setBookings(null)
    setBookingsOwnerId(currentUser.uid)
    setIsLoading(true)
    setBookingsLoadError(null)

    customerService.listBookings(currentUser.uid).then((customerBookings) => {
      if (active) {
        setBookings(customerBookings)
        setIsLoading(false)
      }
    }).catch((bookingError: unknown) => {
      if (active) {
        setBookings(null)
        setBookingsLoadError(getAuthErrorMessage(bookingError, 'Appointment records are temporarily unavailable.'))
        setIsLoading(false)
      }
    })

    return () => {
      active = false
    }
  }, [preview, currentUser, customerService])

  useEffect(() => {
    if (preview || !currentUser) {
      setCustomerReviews([])
      setReviewsOwnerId(null)
      setReviewsLoadError(null)
      return
    }
    setCustomerReviews([])
    setReviewsOwnerId(currentUser.uid)
    setReviewsLoadError(null)
    return subscribeCustomerReviews(currentUser.uid, setCustomerReviews, (error) => setReviewsLoadError(error.message))
  }, [preview, currentUser])

  useEffect(() => {
    setDraft({
      fullName: accountProfile?.fullName ?? '',
      phoneNumber: accountProfile?.phoneNumber ?? '',
    })
  }, [accountProfile?.uid, accountProfile?.fullName, accountProfile?.phoneNumber])

  const localToday = new Date()
  localToday.setMinutes(localToday.getMinutes() - localToday.getTimezoneOffset())
  const today = localToday.toISOString().slice(0, 10)
  const currentBookings = currentUser && bookingsOwnerId === currentUser.uid ? bookings : null
  const scheduledDate = (booking: CustomerBooking) => booking.confirmedDate ?? booking.appointmentDate
  const upcomingBookings = currentBookings?.filter((booking) =>
    (booking.status === 'pending' || booking.status === 'confirmed' || booking.status === 'in_progress')
      && scheduledDate(booking) >= today,
  ) ?? []
  const previousBookings = currentBookings?.filter((booking) =>
    booking.status === 'completed'
      || booking.status === 'cancelled'
      || booking.status === 'rejected'
      || scheduledDate(booking) < today,
  ) ?? []

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setProfileError(null)
    setProfileNotice(null)
    if (draft.fullName.trim().length < 2) {
      setProfileError('Enter your name (at least 2 characters).')
      return
    }
    if (!currentUser || !customerService) {
      setProfileError('Profile updates are not connected yet.')
      return
    }

    setIsSavingProfile(true)
    try {
      await saveProfile({
        fullName: draft.fullName.trim(),
        phoneNumber: draft.phoneNumber.trim(),
      })
      setProfileNotice('Your profile has been updated.')
    } catch (updateError) {
      setProfileError(getAuthErrorMessage(updateError, 'Unable to update your profile. Please try again.'))
    } finally {
      setIsSavingProfile(false)
    }
  }

  async function handleCancellationRequest(bookingId: string, reason: string) {
    if (!currentUser || !customerService) {
      throw new Error('Cancellation requests are not connected yet.')
    }
    await customerService.requestCancellation(currentUser.uid, bookingId, reason)
  }

  async function handleSubmitReview(bookingId: string, rating: number, title: string, text: string, files: File[]) {
    if (!currentUser || preview) throw new Error('Sign in to submit a review.')
    await submitCustomerReview({ bookingId, rating, title, text, files })
  }

  async function handleSignOut() {
    setSignOutError(null)
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (error) {
      setSignOutError(getAuthErrorMessage(error, 'Unable to sign out. Please try again.'))
    }
  }

  const readOnlyProfile = preview || !customerService || !currentUser

  return (
    <section className="min-h-[65vh] bg-ivory py-12 sm:py-16">
      <Container>
        <div id="overview" className="scroll-mt-28">
          <div className="flex flex-col justify-between gap-6 border-b border-espresso/10 pb-8 sm:flex-row sm:items-end">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-rose">
                {preview ? 'Dashboard preview' : 'Customer account'}
              </p>
              <h1 className="mt-3 font-heading text-4xl text-espresso sm:text-5xl">
                {preview ? 'Your account, thoughtfully.' : `Welcome${accountProfile?.fullName ? `, ${accountProfile.fullName.split(' ')[0]}` : ''}.`}
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-espresso/65">
                {preview
                  ? 'Explore the customer dashboard layout. It contains no personal account or booking information.'
                  : 'A quiet place to manage your details and keep track of your home visits.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {!preview ? (
                <Button type="button" variant="secondary" onClick={handleSignOut} className="gap-2">
                  <LogOut size={15} aria-hidden="true" /> Sign out
                </Button>
              ) : (
                <Link to="/login" className="inline-flex min-h-12 items-center justify-center rounded-full bg-espresso px-6 py-3 text-sm font-semibold text-soft-white transition hover:bg-muted-rose">
                  Sign in
                </Link>
              )}
              <Link to="/booking" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-muted-rose px-6 py-3 text-sm font-semibold text-soft-white transition hover:bg-espresso">
                Request a booking <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
          {authError && !preview && currentUser && !userProfile
            ? <p role="status" className="mt-5 rounded-xl border border-amber-900/15 bg-amber-50 px-4 py-3 text-sm text-amber-950">{authError}</p>
            : null}
          {signOutError ? <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-900">{signOutError}</p> : null}
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[250px_minmax(0,1fr)]">
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <DashboardNav preview={preview} />
          </aside>

          <div className="min-w-0 space-y-12">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-espresso p-6 text-soft-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-rose">Upcoming visits</p>
                <p className="mt-3 font-heading text-4xl">{preview || !customerService || isLoading ? '—' : upcomingBookings.length}</p>
                <p className="mt-2 text-xs text-soft-white/60">{preview ? 'Preview only' : customerService ? 'Based on connected booking data' : 'Booking data not connected'}</p>
              </div>
              <div className="rounded-2xl border border-espresso/10 bg-soft-white p-6">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-rose">Profile since</p>
                <p className="mt-3 font-heading text-3xl text-espresso">{preview ? '—' : formatCreatedDate(accountProfile?.createdAt)}</p>
                <p className="mt-2 text-xs text-espresso/55">{preview ? 'No profile data shown' : accountProfile?.email || 'Email not available'}</p>
              </div>
            </div>

            <AppointmentSection
              id="upcoming"
              title="Upcoming appointments"
              bookings={currentBookings === null ? null : upcomingBookings}
              isPreview={preview}
              isLoading={isLoading}
              isConfigured={Boolean(customerService)}
              loadError={bookingsLoadError}
              onRequestCancellation={preview ? undefined : handleCancellationRequest}
              reviews={currentUser && reviewsOwnerId === currentUser.uid ? customerReviews : []}
              onSubmitReview={preview ? undefined : handleSubmitReview}
            />

            <AppointmentSection
              id="previous"
              title="Previous appointments"
              bookings={currentBookings === null ? null : previousBookings}
              isPreview={preview}
              isLoading={isLoading}
              isConfigured={Boolean(customerService)}
              loadError={bookingsLoadError}
              reviews={currentUser && reviewsOwnerId === currentUser.uid ? customerReviews : []}
              onSubmitReview={preview ? undefined : handleSubmitReview}
            />
            {reviewsLoadError ? <p role="alert" className="-mt-8 text-sm text-red-900">Review status could not be loaded: {reviewsLoadError}</p> : null}

            <section id="profile" className="scroll-mt-28">
              <div className="mb-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-rose">Your details</p>
                <h2 className="mt-2 font-heading text-3xl text-espresso">My profile</h2>
              </div>
              <div className="rounded-2xl border border-espresso/10 bg-soft-white p-6 sm:p-8">
                <div className="flex items-center gap-4 border-b border-espresso/10 pb-6">
                  {accountProfile?.photoURL && !preview ? (
                    <img src={accountProfile.photoURL} alt="" className="h-16 w-16 rounded-full object-cover" />
                  ) : (
                    <div className="grid h-16 w-16 place-items-center rounded-full bg-beige text-muted-rose">
                      <CircleUserRound size={30} aria-hidden="true" />
                    </div>
                  )}
                  <div>
                    <p className="font-heading text-2xl text-espresso">{preview ? 'Customer profile' : accountProfile?.fullName || 'Name not provided'}</p>
                    <p className="mt-1 text-xs text-espresso/55">{preview ? 'Profile image placeholder' : `Member since ${formatCreatedDate(accountProfile?.createdAt)}`}</p>
                  </div>
                </div>
                <form onSubmit={handleSaveProfile} className="mt-6 grid gap-5 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-espresso">
                    Full name
                    <input
                      type="text"
                      autoComplete="name"
                      value={preview ? '' : draft.fullName}
                      placeholder={preview ? 'Shown after sign in' : 'Your full name'}
                      readOnly={readOnlyProfile}
                      onChange={(event) => {
                        const fullName = event.currentTarget.value
                        setDraft((current) => ({ ...current, fullName }))
                      }}
                      className="mt-2 min-h-12 w-full rounded-xl border border-espresso/15 bg-ivory/50 px-4 text-sm font-normal text-espresso outline-none focus:border-muted-rose focus:ring-2 focus:ring-muted-rose/15 read-only:cursor-default"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-espresso">
                    Email address
                    <input
                      type="email"
                      value={preview ? '' : accountProfile?.email ?? ''}
                      placeholder={preview ? 'Shown after sign in' : 'Email not available'}
                      readOnly
                      className="mt-2 min-h-12 w-full rounded-xl border border-espresso/15 bg-ivory/50 px-4 text-sm font-normal text-espresso outline-none"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-espresso">
                    Phone number
                    <input
                      type="tel"
                      autoComplete="tel"
                      value={preview ? '' : draft.phoneNumber}
                      placeholder={preview ? 'Shown after sign in' : 'Add a phone number'}
                      readOnly={readOnlyProfile}
                      onChange={(event) => {
                        const phoneNumber = event.currentTarget.value
                        setDraft((current) => ({ ...current, phoneNumber }))
                      }}
                      className="mt-2 min-h-12 w-full rounded-xl border border-espresso/15 bg-ivory/50 px-4 text-sm font-normal text-espresso outline-none focus:border-muted-rose focus:ring-2 focus:ring-muted-rose/15 read-only:cursor-default"
                    />
                  </label>
                  <div className="flex items-end">
                    <Button type="submit" disabled={readOnlyProfile || isSavingProfile} className="w-full disabled:cursor-not-allowed disabled:opacity-50">
                      {isSavingProfile ? 'Saving…' : 'Save profile'}
                    </Button>
                  </div>
                  {profileError ? <p role="alert" className="text-sm text-red-900 sm:col-span-2">{profileError}</p> : null}
                  {profileNotice ? <p role="status" className="text-sm text-emerald-900 sm:col-span-2">{profileNotice}</p> : null}
                  {readOnlyProfile ? (
                    <p className="text-xs leading-5 text-espresso/50 sm:col-span-2">
                      Profile editing requires the customer-data service. Your information is not stored by this preview.
                    </p>
                  ) : null}
                </form>
              </div>
            </section>

            <section id="settings" className="scroll-mt-28">
              <div className="mb-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-rose">Preferences</p>
                <h2 className="mt-2 font-heading text-3xl text-espresso">Account settings</h2>
              </div>
              <div className="flex flex-col justify-between gap-5 rounded-2xl border border-espresso/10 bg-soft-white p-6 sm:flex-row sm:items-center sm:p-8">
                <div>
                  <h3 className="font-semibold text-espresso">Account access</h3>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-espresso/60">
                    {preview
                      ? 'Sign-in, password management and account changes will be available after Firebase Authentication is connected.'
                      : 'Password and sign-in preferences are managed by the configured authentication provider.'}
                  </p>
                </div>
                {!preview ? (
                  <Button type="button" variant="secondary" onClick={handleSignOut} className="shrink-0 gap-2">
                    <LogOut size={15} aria-hidden="true" /> Sign out
                  </Button>
                ) : (
                  <Link to="/login" className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-espresso/20 px-5 py-2 text-xs font-semibold text-espresso transition hover:bg-ivory">
                    Go to sign in
                  </Link>
                )}
              </div>
            </section>
          </div>
        </div>
      </Container>
    </section>
  )
}
