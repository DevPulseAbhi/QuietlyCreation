import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { getBlob, ref } from 'firebase/storage'
import { Check, Clock3, Home, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { useAdminResource } from '../../hooks/useAdminResource'
import {
  saveBusinessSettings,
  subscribeAdminBookings,
  subscribeAdminCustomers,
  subscribeAdminServices,
  subscribeAdminSettings,
  recordAdminOfflinePayment,
  updateAdminBookingStatus,
  type AdminBooking,
  type AdminBookingAction,
  type AdminCustomer,
  type AdminService,
  type BusinessSettings,
} from '../../features/admin/adminDataService'
import {
  deleteGalleryItem,
  saveGalleryItem,
  subscribeAdminGallery,
  type AdminGalleryItem,
  type GalleryInput,
} from '../../features/admin/adminGalleryService'
import {
  createService,
  deleteService,
  updateService,
} from '../../features/services/serviceManagementService'
import type { ServiceInput } from '../../features/services/serviceSchema'
import { resolveServiceCategory, serviceCategories } from '../../features/services/serviceCategories'
import { formatServicePrice } from '../../features/services/formatServicePrice'
import { firebaseStorage } from '../../lib/firebase'
import {
  deleteCustomerReview,
  getReviewImageUrl,
  setReviewModerationStatus,
  subscribeAdminReviews,
  type CustomerReview,
} from '../../features/reviews/reviewService'

const inputClassName = 'w-full rounded-xl border border-espresso/15 bg-soft-white px-4 py-3 text-sm text-espresso outline-none transition placeholder:text-espresso/40 focus:border-muted-rose focus:ring-2 focus:ring-muted-rose/20'

function AdminBookingReferenceImage({ path }: { path: string }) {
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!firebaseStorage || !/^booking-references\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]{20}\/reference$/.test(path)) {
      setError(true)
      return
    }
    let active = true
    let objectUrl: string | null = null
    void getBlob(ref(firebaseStorage, path)).then((blob) => {
      if (!active) return
      objectUrl = URL.createObjectURL(blob)
      setImageUrl(objectUrl)
    }).catch(() => {
      if (active) setError(true)
    })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [path])

  if (error) {
    return <p className="mt-4 text-xs text-espresso/55">Reference image is unavailable to load.</p>
  }
  if (!imageUrl) {
    return <p role="status" className="mt-4 text-xs text-espresso/55">Loading customer reference imageâ€¦</p>
  }
  return <img src={imageUrl} alt="Customer booking reference" className="mt-4 max-h-72 max-w-full rounded-xl border border-espresso/10 object-contain" />
}

const bookingStatusStyle: Record<AdminBooking['status'], string> = {
  pending: 'bg-amber-100 text-amber-900',
  confirmed: 'bg-emerald-100 text-emerald-900',
  in_progress: 'bg-blue-100 text-blue-900',
  completed: 'bg-espresso/10 text-espresso',
  cancelled: 'bg-rose/30 text-espresso',
  rejected: 'bg-red-100 text-red-900',
}

function SectionTitle({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <header className="mb-8">
      <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-rose">{eyebrow}</p>
      <h1 className="mt-2 font-heading text-4xl text-espresso sm:text-5xl">{title}</h1>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-espresso/65">{description}</p>
    </header>
  )
}

function ResourceState({ loading, error, empty }: { loading: boolean; error: string | null; empty?: string }) {
  if (loading) {
    return <p role="status" className="rounded-2xl bg-soft-white p-6 text-sm text-espresso/65">Loading live Firebase dataâ€¦</p>
  }
  if (error) {
    return <p role="alert" className="rounded-2xl border border-red-800/20 bg-red-50 p-5 text-sm leading-6 text-red-900">{error}</p>
  }
  if (empty) {
    return <p className="rounded-2xl border border-espresso/10 bg-soft-white p-8 text-center text-sm leading-7 text-espresso/65">{empty}</p>
  }
  return null
}

function StatusBadge({ status }: { status: AdminBooking['status'] }) {
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${bookingStatusStyle[status]}`}>
      {status}
    </span>
  )
}

function BookingSummary({ booking }: { booking: AdminBooking }) {
  const price = booking.servicePriceSnapshot
    ? formatServicePrice(booking.servicePriceSnapshot)
    : 'Price was not recorded with this legacy booking'
  return (
    <div className="grid gap-3 text-sm sm:grid-cols-2">
      <p><span className="text-espresso/50">Customer:</span> <strong className="font-semibold">{booking.customerName}</strong></p>
      <p><span className="text-espresso/50">Service:</span> <strong className="font-semibold">{booking.servicesSnapshot?.map((service) => service.serviceName).join(' + ') || booking.serviceName}</strong></p>
      <p><span className="text-espresso/50">Preferred date:</span> {booking.appointmentDate}</p>
      <p><span className="text-espresso/50">Preferred time:</span> {booking.preferredTime}</p>
      <p className="sm:col-span-2">
        <span className="text-espresso/50">Booking price snapshot:</span>{' '}
        {price}
      </p>
    </div>
  )
}

export function AdminOverview() {
  const bookingsResource = useAdminResource(subscribeAdminBookings)
  const servicesResource = useAdminResource(subscribeAdminServices)
  const bookings = bookingsResource.data ?? []
  const services = servicesResource.data ?? []
  const counts = {
    total: bookings.length,
    pending: bookings.filter((booking) => booking.status === 'pending').length,
    confirmed: bookings.filter((booking) => booking.status === 'confirmed').length,
    inProgress: bookings.filter((booking) => booking.status === 'in_progress').length,
    completed: bookings.filter((booking) => booking.status === 'completed').length,
  }
  const recent = bookings.slice(0, 5)

  return (
    <div>
      <SectionTitle
        eyebrow="Home visits at a glance"
        title="Dashboard overview"
        description="Live booking and service information from your Firebase project."
      />
      {bookingsResource.error ? <ResourceState loading={false} error={bookingsResource.error} /> : null}
      {bookingsResource.loading ? <ResourceState loading error={null} /> : null}
      {!bookingsResource.loading && !bookingsResource.error ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[
            ['Total bookings', counts.total],
            ['Pending requests', counts.pending],
            ['Confirmed', counts.confirmed],
            ['In progress', counts.inProgress],
            ['Completed', counts.completed],
          ].map(([label, count]) => (
            <article key={label} className="rounded-2xl border border-espresso/10 bg-soft-white p-5 shadow-soft">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-espresso/55">{label}</p>
              <p className="mt-3 font-heading text-4xl text-espresso">{count}</p>
            </article>
          ))}
        </div>
      ) : null}

      <div className="mt-8 grid gap-6 xl:grid-cols-[1.4fr_.8fr]">
        <section className="rounded-2xl border border-espresso/10 bg-soft-white p-5 sm:p-7">
          <h2 className="font-heading text-2xl text-espresso">Recent booking requests</h2>
          {bookingsResource.loading || bookingsResource.error ? null : recent.length === 0 ? (
            <p className="mt-5 text-sm text-espresso/60">No booking requests have been received yet.</p>
          ) : (
            <div className="mt-5 divide-y divide-espresso/10">
              {recent.map((booking) => (
                <div key={booking.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
                  <div>
                    <p className="font-semibold text-espresso">{booking.customerName} Â· {booking.serviceName}</p>
                    <p className="mt-1 text-xs text-espresso/55">{booking.appointmentDate} at {booking.preferredTime}</p>
                  </div>
                  <StatusBadge status={booking.status} />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-espresso/10 bg-soft-white p-5 sm:p-7">
          <h2 className="font-heading text-2xl text-espresso">Service overview</h2>
          {servicesResource.loading || servicesResource.error ? (
            <ResourceState loading={servicesResource.loading} error={servicesResource.error} />
          ) : (
            <>
              <p className="mt-3 text-sm text-espresso/60">
                {services.length} service{services.length === 1 ? '' : 's'} Â· {services.filter((service) => service.isPublished).length} published
              </p>
              {services.length ? (
                <ul className="mt-4 space-y-3">
                  {services.slice(0, 6).map((service) => (
                    <li key={service.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate font-medium text-espresso">{service.name}</span>
                      <span className={`shrink-0 text-xs ${service.isPublished ? 'text-emerald-800' : 'text-espresso/50'}`}>
                        {service.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-4 text-sm text-espresso/60">No service documents found.</p>}
            </>
          )}
        </section>
      </div>
    </div>
  )
}

function isWithinAdminHours(
  date: string,
  time: string,
  settings?: BusinessSettings,
  durationMinutes: number | null = null,
) {
  if (!settings || settings.unavailableDates.includes(date)) {
    return false
  }
  const weekday = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][
    new Date(`${date}T00:00:00.000Z`).getUTCDay()
  ]
  const hours = settings.businessHours[weekday]
  const match = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/.exec(hours ?? '')
  if (!match) {
    return false
  }
  const start = Number(match[1]) * 60 + Number(match[2])
  const end = Number(match[3]) * 60 + Number(match[4])
  const requested = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time)
  const requestedMinutes = requested ? Number(requested[1]) * 60 + Number(requested[2]) : -1
  return Boolean(requested && end > start
    && requestedMinutes >= start
    && requestedMinutes < end
    && (durationMinutes === null || requestedMinutes + durationMinutes <= end))
}

function isInConfiguredServiceArea(booking: AdminBooking, settings?: BusinessSettings) {
  const address = booking.homeVisitAddress
  return Boolean(address && settings?.serviceAreas.some((area) =>
    area.locality.trim().toLowerCase() === address.locality.toLowerCase()
    && area.city.trim().toLowerCase() === address.city.toLowerCase()
    && area.pincodes.includes(address.pincode),
  ))
}

function AdminBookingActions({
  booking,
  settings,
}: {
  booking: AdminBooking
  settings?: BusinessSettings
}) {
  const [confirmedDate, setConfirmedDate] = useState(booking.confirmedDate ?? booking.appointmentDate)
  const [confirmedTime, setConfirmedTime] = useState(booking.confirmedTime ?? booking.preferredTime)
  const [reason, setReason] = useState('')
  const [paymentAmount, setPaymentAmount] = useState(
    booking.servicePriceSnapshot ? String(booking.servicePriceSnapshot.amount) : '',
  )
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Cash'>('UPI')
  const [paymentReference, setPaymentReference] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const areaNeedsReview = !isInConfiguredServiceArea(booking, settings)
  const scheduleNeedsReview = !isWithinAdminHours(
    confirmedDate,
    confirmedTime,
    settings,
    booking.durationMinutesSnapshot,
  )

  async function performAction(
    action: AdminBookingAction,
    details: Parameters<typeof updateAdminBookingStatus>[2] = {},
  ) {
    setWorking(true)
    setError(null)
    setNotice(null)
    try {
      await updateAdminBookingStatus(booking.id, action, details)
      setReason('')
      setNotice(`Booking ${booking.id} updated. The live record will refresh shortly.`)
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Unable to update the booking.')
    } finally {
      setWorking(false)
    }
  }

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setWorking(true)
    setError(null)
    setNotice(null)
    try {
      await recordAdminOfflinePayment({
        bookingId: booking.id,
        action: 'record_payment',
        amount: Number(paymentAmount),
        method: paymentMethod,
        ...(paymentReference.trim() ? { reference: paymentReference.trim() } : {}),
      })
      setNotice('Offline payment recorded from the admin account.')
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : 'Unable to record the payment.')
    } finally {
      setWorking(false)
    }
  }

  async function refundPayment() {
    if (!window.confirm('Mark the full recorded payment as refunded?')) {
      return
    }
    setWorking(true)
    setError(null)
    setNotice(null)
    try {
      await recordAdminOfflinePayment({ bookingId: booking.id, action: 'record_refund' })
      setNotice('The payment record is marked refunded.')
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : 'Unable to record the refund.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="mt-5 space-y-4 border-t border-espresso/10 pt-5">
      {error ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-900">{error}</p> : null}
      {notice ? <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p> : null}

      {booking.status === 'pending' ? (
        <div className="space-y-4">
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void performAction('confirm', {
                confirmedDate,
                confirmedTime,
                manualAreaReviewed: !areaNeedsReview || event.currentTarget.elements.namedItem('manual-area-reviewed') instanceof HTMLInputElement
                  && (event.currentTarget.elements.namedItem('manual-area-reviewed') as HTMLInputElement).checked,
                manualScheduleReviewed: !scheduleNeedsReview || event.currentTarget.elements.namedItem('manual-schedule-reviewed') instanceof HTMLInputElement
                  && (event.currentTarget.elements.namedItem('manual-schedule-reviewed') as HTMLInputElement).checked,
              })
            }}
            className="rounded-xl bg-ivory/70 p-4"
          >
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-espresso">
              <Clock3 size={15} aria-hidden="true" /> Confirmed visit details
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold">Confirmed date<input type="date" required value={confirmedDate} onChange={(event) => setConfirmedDate(event.currentTarget.value)} className={`${inputClassName} mt-2`} /></label>
              <label className="text-xs font-semibold">Confirmed time<input type="time" required value={confirmedTime} onChange={(event) => setConfirmedTime(event.currentTarget.value)} className={`${inputClassName} mt-2`} /></label>
            </div>
            {areaNeedsReview ? (
              <label className="mt-4 flex items-start gap-2 text-xs leading-5 text-amber-950">
                <input name="manual-area-reviewed" type="checkbox" className="mt-1 accent-[#A87968]" />
                I have manually verified that this home-visit address can be served.
              </label>
            ) : null}
            {scheduleNeedsReview ? (
              <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-amber-950">
                <input name="manual-schedule-reviewed" type="checkbox" className="mt-1 accent-[#A87968]" />
                I have manually reviewed the date and time because it is outside configured hours, on an unavailable date, or no schedule is configured.
              </label>
            ) : null}
            <Button type="submit" disabled={working} className="mt-4 min-h-10 gap-2 px-4 py-2 text-xs disabled:opacity-60">
              <Check size={14} aria-hidden="true" /> {working ? 'Savingâ€¦' : 'Confirm home visit'}
            </Button>
          </form>

          <form onSubmit={(event) => {
            event.preventDefault()
            void performAction('reject', { reason })
          }} className="grid gap-3 rounded-xl border border-red-800/10 p-4 sm:grid-cols-[1fr_auto]">
            <label className="text-xs font-semibold text-espresso">
              Rejection reason
              <input value={reason} onChange={(event) => setReason(event.currentTarget.value)} minLength={5} maxLength={300} required className={`${inputClassName} mt-2`} />
            </label>
            <Button type="submit" variant="secondary" disabled={working} className="self-end min-h-10 gap-2 px-4 py-2 text-xs">
              <X size={14} aria-hidden="true" /> Reject request
            </Button>
          </form>
        </div>
      ) : null}

      {booking.status === 'confirmed' ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={working} onClick={() => void performAction('in_progress')} className="min-h-10 gap-2 px-4 py-2 text-xs">
            <Clock3 size={14} aria-hidden="true" /> Start visit
          </Button>
        </div>
      ) : null}

      {booking.status === 'in_progress' ? (
        <Button type="button" disabled={working} onClick={() => void performAction('complete')} className="min-h-10 gap-2 px-4 py-2 text-xs">
          <Check size={14} aria-hidden="true" /> Mark visit completed
        </Button>
      ) : null}

      {booking.status === 'confirmed' ? (
        <form onSubmit={(event) => {
          event.preventDefault()
          void performAction('cancel', { reason })
        }} className="grid gap-3 rounded-xl border border-red-800/10 p-4 sm:grid-cols-[1fr_auto]">
          <label className="text-xs font-semibold text-espresso">
            Cancellation reason
            <input value={reason} onChange={(event) => setReason(event.currentTarget.value)} minLength={5} maxLength={300} required className={`${inputClassName} mt-2`} />
          </label>
          <Button type="submit" variant="secondary" disabled={working} className="self-end min-h-10 px-4 py-2 text-xs text-red-900">
            Cancel confirmed visit
          </Button>
        </form>
      ) : null}

      <section className="rounded-xl border border-espresso/10 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-espresso">Offline payment</p>
            <div className="mt-1 text-xs text-espresso/60">
              <p>
                Status: {booking.paymentStatus}
                {booking.paymentAmount == null ? '' : ` Â· â‚¹${booking.paymentAmount.toLocaleString('en-IN')}`}
                {booking.paymentMethod ? ` Â· ${booking.paymentMethod}` : ''}
                {booking.paymentRecordedAt ? ` Â· ${booking.paymentRecordedAt.toDate().toLocaleString()}` : ''}
              </p>
              {booking.paymentReference ? <p className="mt-1 break-all">Reference: {booking.paymentReference}</p> : null}
            </div>
          </div>
          {booking.paymentStatus === 'paid' ? (
            <Button type="button" variant="secondary" disabled={working} onClick={() => void refundPayment()} className="min-h-10 px-4 py-2 text-xs">
              Record full refund
            </Button>
          ) : null}
        </div>
        {booking.paymentStatus === 'unpaid'
          && booking.servicePriceSnapshot
          && ['confirmed', 'in_progress', 'completed'].includes(booking.status) ? (
          <form onSubmit={(event) => void submitPayment(event)} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold">Amount received (INR)<input type="number" min="0.01" step="0.01" required value={paymentAmount} onChange={(event) => setPaymentAmount(event.currentTarget.value)} className={`${inputClassName} mt-2`} /></label>
            <label className="text-xs font-semibold">Method<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.currentTarget.value as 'UPI' | 'Cash')} className={`${inputClassName} mt-2`}><option value="UPI">UPI</option><option value="Cash">Cash</option></select></label>
            <label className="text-xs font-semibold sm:col-span-2">Payment reference (optional)<input maxLength={120} value={paymentReference} onChange={(event) => setPaymentReference(event.currentTarget.value)} className={`${inputClassName} mt-2`} /></label>
            <Button type="submit" disabled={working} className="min-h-10 justify-self-start px-4 py-2 text-xs">
              {working ? 'Savingâ€¦' : 'Record payment received'}
            </Button>
          </form>
        ) : null}
      </section>
    </div>
  )
}

export function AdminBookings() {
  const bookingsResource = useAdminResource(subscribeAdminBookings)
  const settingsResource = useAdminResource(subscribeAdminSettings)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('')
  const bookings = bookingsResource.data ?? []
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return bookings.filter((booking) => {
      const matchesStatus = statusFilter === 'all' || booking.status === statusFilter
      const matchesDate = !dateFilter || booking.appointmentDate === dateFilter || booking.confirmedDate === dateFilter
      const searchable = `${booking.id} ${booking.customerName} ${booking.customerEmail} ${booking.customerPhone} ${booking.serviceName} ${booking.appointmentDate} ${booking.homeVisitAddress?.locality ?? ''}`.toLowerCase()
      return matchesStatus && matchesDate && (!term || searchable.includes(term))
    })
  }, [bookings, search, statusFilter, dateFilter])

  return (
    <div>
      <SectionTitle
        eyebrow="Home-visit requests"
        title="Booking management"
        description="Customer-selected dates and times remain preferences until you confirm them. Confirmations use a server-side transaction to prevent overlapping visits."
      />
      <div className="mb-5 grid gap-3 md:grid-cols-[1fr_12rem_12rem]">
        <label className="relative block">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-espresso/40" aria-hidden="true" />
          <input value={search} onChange={(event) => setSearch(event.currentTarget.value)} className={`${inputClassName} pl-10`} placeholder="Search reference, customer, localityâ€¦" aria-label="Search bookings" />
        </label>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.currentTarget.value)} className={inputClassName} aria-label="Filter bookings by status">
          <option value="all">All statuses</option>
          {['pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'rejected'].map((status) => <option key={status} value={status}>{status.replace('_', ' ')}</option>)}
        </select>
        <label className="sr-only" htmlFor="booking-date-filter">Filter by preferred or confirmed date</label>
        <input id="booking-date-filter" type="date" value={dateFilter} onChange={(event) => setDateFilter(event.currentTarget.value)} className={inputClassName} aria-label="Filter bookings by date" />
      </div>
      {bookingsResource.loading || bookingsResource.error ? (
        <ResourceState loading={bookingsResource.loading} error={bookingsResource.error} />
      ) : filtered.length === 0 ? (
        <ResourceState loading={false} error={null} empty={bookings.length ? 'No booking requests match your search.' : 'No booking requests have been received yet.'} />
      ) : (
        <div className="space-y-4">
          {filtered.map((booking) => (
            <article key={booking.id} className="rounded-2xl border border-espresso/10 bg-soft-white p-5 shadow-soft sm:p-6">
              <header className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-rose">Booking reference {booking.id}</p>
                  <h2 className="mt-1 font-heading text-2xl text-espresso">{booking.customerName}</h2>
                  <p className="mt-1 text-xs text-espresso/50">
                    Submitted {booking.createdAt ? booking.createdAt.toDate().toLocaleString() : 'date not recorded'}
                  </p>
                </div>
                <StatusBadge status={booking.status} />
              </header>

              <div className="mt-5">
                <BookingSummary booking={booking} />
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs">
                  <a className="font-semibold text-muted-rose hover:underline" href={`mailto:${booking.customerEmail}`}>{booking.customerEmail}</a>
                  <a className="font-semibold text-muted-rose hover:underline" href={`tel:${booking.customerPhone}`}>{booking.customerPhone}</a>
                </div>
                {booking.homeVisitAddress ? (
                  <div className="mt-4 rounded-xl bg-ivory/70 p-4 text-sm leading-6 text-espresso/75">
                    <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-espresso"><Home size={15} aria-hidden="true" /> Home-visit address</p>
                    <address className="mt-2 whitespace-pre-line not-italic">
                      {[booking.homeVisitAddress.addressLine, booking.homeVisitAddress.locality,
                        `${booking.homeVisitAddress.city} ${booking.homeVisitAddress.pincode}`,
                        booking.homeVisitAddress.landmark ? `Landmark: ${booking.homeVisitAddress.landmark}` : '']
                        .filter(Boolean)
                        .join('\n')}
                    </address>
                  </div>
                ) : (
                  <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
                    This legacy request has no home-visit address and cannot be confirmed until the customer provides one.
                  </p>
                )}
                {booking.confirmedDate && booking.confirmedTime ? (
                  <p className="mt-3 text-sm font-semibold text-emerald-900">
                    Confirmed visit: {booking.confirmedDate} at {booking.confirmedTime}{booking.confirmedEndTime ? `â€“${booking.confirmedEndTime}` : ''}
                    {booking.confirmedEndTime ? '' : ' Â· duration not configured; day is reserved exclusively'}
                  </p>
                ) : null}
                {booking.specialInstructions ? <p className="mt-4 text-sm leading-6 text-espresso/70"><strong>Instructions:</strong> {booking.specialInstructions}</p> : null}
                {booking.referenceImagePath ? <AdminBookingReferenceImage path={booking.referenceImagePath} /> : null}
                {booking.cancellationRequest?.status === 'requested' ? (
                  <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">
                    <strong>Customer cancellation request:</strong> {booking.cancellationRequest.reason}
                  </p>
                ) : null}
                {booking.rejectionReason ? <p className="mt-3 text-sm text-red-900"><strong>Rejection reason:</strong> {booking.rejectionReason}</p> : null}
                {booking.cancellationReason ? <p className="mt-3 text-sm text-red-900"><strong>Cancellation reason:</strong> {booking.cancellationReason}</p> : null}
                <details className="mt-4 border-t border-espresso/10 pt-4">
                  <summary className="cursor-pointer text-xs font-semibold text-espresso/65">Status history ({booking.statusHistory.length})</summary>
                  {booking.statusHistory.length ? (
                    <ol className="mt-3 space-y-2 text-xs leading-5 text-espresso/65">
                      {booking.statusHistory.map((entry, index) => (
                        <li key={`${entry.status}-${entry.changedAt.toMillis()}-${index}`}>
                          {entry.status.replace('_', ' ')} Â· {entry.changedAt.toDate().toLocaleString()} Â· {entry.actorRole} {entry.changedBy}
                          {entry.reason ? ` Â· ${entry.reason}` : ''}
                        </li>
                      ))}
                    </ol>
                  ) : <p className="mt-3 text-xs text-espresso/55">No status history was recorded for this legacy booking.</p>}
                </details>
              </div>
              {booking.cancellationRequest?.status === 'requested' && booking.status === 'pending' ? (
                <p className="mt-4 rounded-xl border border-amber-900/15 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
                  Resolve the customer's cancellation request before accepting this booking.
                </p>
              ) : null}
              <AdminBookingActions booking={booking} settings={settingsResource.data ?? undefined} />
            </article>
          ))}
        </div>
      )}
      {settingsResource.error ? <p role="alert" className="mt-4 text-sm text-red-900">{settingsResource.error}</p> : null}
    </div>
  )
}

type ServiceFormState = {
  categoryId: string
  categoryName: string
  name: string
  description: string
  price: string
  durationMinutes: string
  coverImageURL: string
  isPublished: boolean
  sortOrder: string
}

function blankServiceForm(sortOrder = 0): ServiceFormState {
  const defaultCategory = serviceCategories[0]
  return {
    categoryId: defaultCategory.id,
    categoryName: defaultCategory.name,
    name: '',
    description: '',
    price: '',
    durationMinutes: '',
    coverImageURL: '',
    isPublished: false,
    sortOrder: String(sortOrder),
  }
}

function serviceFormFromRecord(service: AdminService): ServiceFormState {
  const category = resolveServiceCategory(service.categoryId, service.categoryName)
  return {
    categoryId: category.id,
    categoryName: category.name,
    name: service.name,
    description: service.description,
    price: service.price ? String(service.price.amount) : '',
    durationMinutes: service.durationMinutes === null ? '' : String(service.durationMinutes),
    coverImageURL: service.coverImageURL ?? '',
    isPublished: service.isPublished,
    sortOrder: String(service.sortOrder),
  }
}

function serviceInputFromForm(form: ServiceFormState): ServiceInput {
  return {
    categoryId: form.categoryId,
    categoryName: form.categoryName,
    name: form.name,
    description: form.description,
    price: form.price.trim() ? { amount: Number(form.price), currency: 'INR' } : null,
    durationMinutes: form.durationMinutes.trim() ? Number(form.durationMinutes) : null,
    coverImageURL: form.coverImageURL.trim() || null,
    isPublished: form.isPublished,
    sortOrder: Number(form.sortOrder),
  }
}

export function AdminServices() {
  const resource = useAdminResource(subscribeAdminServices)
  const services = resource.data ?? []
  const [form, setForm] = useState(() => blankServiceForm())
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  function startEditing(service: AdminService) {
    setEditingId(service.id)
    setForm(serviceFormFromRecord(service))
    setError(null)
    setNotice(null)
  }

  function resetForm() {
    setEditingId(null)
    setForm(blankServiceForm(services.length))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const input = serviceInputFromForm(form)
      if (editingId) {
        await updateService(editingId, input)
        setNotice('Service updated.')
      } else {
        await createService(input)
        setNotice('Service created.')
      }
      resetForm()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to save the service.')
    } finally {
      setSaving(false)
    }
  }

  async function togglePublished(service: AdminService) {
    setError(null)
    setNotice(null)
    try {
      await updateService(service.id, { ...service, isPublished: !service.isPublished })
      setNotice(`${service.name} ${service.isPublished ? 'unpublished' : 'published'}.`)
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Unable to update publication.')
    }
  }

  async function handleDelete(service: AdminService) {
    if (!window.confirm(`Delete "${service.name}"? Existing booking records will remain unchanged.`)) {
      return
    }
    setError(null)
    setNotice(null)
    try {
      await deleteService(service.id)
      if (editingId === service.id) resetForm()
      setNotice(`${service.name} deleted. Existing bookings were preserved.`)
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete the service.')
    }
  }

  return (
    <div>
      <SectionTitle
        eyebrow="Customer-facing menu"
        title="Service management"
        description="Manage published Firestore services and assign each offering to a customer menu category."
      />
      {error ? <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-900">{error}</p> : null}
      {notice ? <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">{notice}</p> : null}
      <section className="mb-8 rounded-2xl border border-espresso/10 bg-soft-white p-5 sm:p-7">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-heading text-2xl text-espresso">{editingId ? 'Edit service' : 'Add a service'}</h2>
          {editingId ? <Button type="button" variant="ghost" onClick={resetForm} className="min-h-10 px-3 py-2 text-xs">Cancel edit</Button> : null}
        </div>
        <form onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold">Service name<input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
          <label className="text-xs font-semibold">Category<select required value={form.categoryId} onChange={(event) => {
            const category = serviceCategories.find((option) => option.id === event.currentTarget.value)
            if (category) setForm({ ...form, categoryId: category.id, categoryName: category.name })
          }} className={`${inputClassName} mt-2`}>
            {serviceCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select></label>
          <label className="text-xs font-semibold">Price (INR)<input type="number" min="0" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
          <label className="text-xs font-semibold">Duration in minutes (optional)<input type="number" min="1" max="1440" step="1" value={form.durationMinutes} onChange={(event) => setForm({ ...form, durationMinutes: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
          <label className="text-xs font-semibold">Display order<input type="number" min="0" step="1" value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
          <label className="text-xs font-semibold sm:col-span-2">Description<textarea required maxLength={2000} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
          <label className="text-xs font-semibold sm:col-span-2">Image URL or local asset path (optional)<input maxLength={2048} value={form.coverImageURL} onChange={(event) => setForm({ ...form, coverImageURL: event.currentTarget.value })} className={`${inputClassName} mt-2`} placeholder="https://â€¦ or /assets/â€¦" /></label>
          <label className="flex items-center gap-3 text-sm font-medium sm:col-span-2">
            <input type="checkbox" checked={form.isPublished} onChange={(event) => setForm({ ...form, isPublished: event.currentTarget.checked })} className="h-4 w-4 accent-[#A87968]" />
            Publish immediately
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={saving} className="gap-2 disabled:opacity-60">
              {editingId ? <Pencil size={15} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
              {saving ? 'Savingâ€¦' : editingId ? 'Save changes' : 'Create service'}
            </Button>
          </div>
        </form>
      </section>

      <ResourceState loading={resource.loading} error={resource.error} />
      {!resource.loading && !resource.error ? services.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-espresso/20 bg-soft-white p-8 text-center">
          <h3 className="font-heading text-2xl text-espresso">Your service menu is ready to set up</h3>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-espresso/65">
            Create a service above, then publish it to make it available on the customer menu. Existing booking records are not changed.
          </p>
        </section>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {services.map((service) => (
            <article key={service.id} className="flex flex-col gap-4 rounded-2xl border border-espresso/10 bg-soft-white p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-heading text-2xl text-espresso">{service.name}</h3>
                  <span className={`rounded-full px-2.5 py-1 text-[9px] font-bold uppercase ${service.isPublished ? 'bg-emerald-100 text-emerald-900' : 'bg-ivory text-espresso/60'}`}>
                    {service.isPublished ? 'Published' : 'Draft'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-espresso/50">{service.categoryName} Â· ID: {service.id}</p>
                <p className="mt-3 line-clamp-2 text-sm leading-6 text-espresso/70">{service.description}</p>
                <p className="mt-2 text-sm font-semibold text-espresso">
                  {formatServicePrice(service.price) ?? 'Price not set'}
                  {service.durationMinutes ? ` Â· ${service.durationMinutes} min` : ' Â· Duration not set'}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button type="button" variant="secondary" onClick={() => startEditing(service)} className="min-h-10 px-4 py-2 text-xs">Edit</Button>
                <Button type="button" variant="secondary" onClick={() => void togglePublished(service)} className="min-h-10 px-4 py-2 text-xs">{service.isPublished ? 'Unpublish' : 'Publish'}</Button>
                <Button type="button" variant="ghost" onClick={() => void handleDelete(service)} className="min-h-10 px-3 py-2 text-red-900"><Trash2 size={16} aria-label="Delete service" /></Button>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </div>
  )
}

type GalleryFormState = {
  title: string
  description: string
  altText: string
  categoryId: string
  status: GalleryInput['status']
  isFeatured: boolean
  sortOrder: string
}

function blankGalleryForm(sortOrder = 0): GalleryFormState {
  return { title: '', description: '', altText: '', categoryId: '', status: 'draft', isFeatured: false, sortOrder: String(sortOrder) }
}

function galleryFormFromItem(item: AdminGalleryItem): GalleryFormState {
  return {
    title: item.title,
    description: item.description,
    altText: item.altText,
    categoryId: item.categoryId,
    status: item.status,
    isFeatured: item.isFeatured,
    sortOrder: String(item.sortOrder),
  }
}

function galleryInputFromForm(form: GalleryFormState): GalleryInput {
  return {
    title: form.title,
    description: form.description,
    altText: form.altText,
    categoryId: form.categoryId,
    status: form.status,
    isFeatured: form.isFeatured,
    sortOrder: Number(form.sortOrder),
  }
}

export function AdminGallery() {
  const resource = useAdminResource(subscribeAdminGallery)
  const items = resource.data ?? []
  const [form, setForm] = useState(() => blankGalleryForm())
  const [editingId, setEditingId] = useState<string | null>(null)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  function resetForm() {
    setForm(blankGalleryForm(items.length))
    setEditingId(null)
    setImageFile(null)
  }

  function editItem(item: AdminGalleryItem) {
    setForm(galleryFormFromItem(item))
    setEditingId(item.id)
    setImageFile(null)
    setError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      await saveGalleryItem(galleryInputFromForm(form), imageFile, editingId ?? undefined)
      setNotice(editingId ? 'Gallery item updated.' : 'Gallery item uploaded.')
      resetForm()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to save the gallery item.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(item: AdminGalleryItem) {
    if (!window.confirm(`Delete "${item.title}" and its stored image?`)) return
    setError(null)
    setNotice(null)
    try {
      await deleteGalleryItem(item.id)
      if (editingId === item.id) resetForm()
      setNotice('Gallery item deleted.')
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete the gallery item.')
    }
  }

  return (
    <div>
      <SectionTitle
        eyebrow="Service imagery"
        title="Gallery management"
        description="Images are uploaded to Firebase Storage. Only approved Firestore entries appear in the public gallery."
      />
      {error ? <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-900">{error}</p> : null}
      {notice ? <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">{notice}</p> : null}
      <section className="mb-8 rounded-2xl border border-espresso/10 bg-soft-white p-5 sm:p-7">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-heading text-2xl text-espresso">{editingId ? 'Edit gallery item' : 'Upload gallery image'}</h2>
          {editingId ? <Button type="button" variant="ghost" onClick={resetForm} className="min-h-10 px-3 py-2 text-xs">Cancel edit</Button> : null}
        </div>
        <form onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold">Title<input required maxLength={120} value={form.title} onChange={(event) => setForm({ ...form, title: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
          <label className="text-xs font-semibold">Category ID<input required maxLength={80} value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
          <label className="text-xs font-semibold sm:col-span-2">Description<textarea maxLength={2000} rows={2} value={form.description} onChange={(event) => setForm({ ...form, description: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
          <label className="text-xs font-semibold sm:col-span-2">Image alt text<input required maxLength={300} value={form.altText} onChange={(event) => setForm({ ...form, altText: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
          <label className="text-xs font-semibold">Publication status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.currentTarget.value as GalleryInput['status'] })} className={`${inputClassName} mt-2`}><option value="draft">Draft</option><option value="approved">Published</option><option value="rejected">Rejected</option></select></label>
          <label className="text-xs font-semibold">Display order<input type="number" min="0" step="1" value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
          <label className="text-xs font-semibold sm:col-span-2">Image file {editingId ? '(optional; leave empty to keep current image)' : ''}
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setImageFile(event.currentTarget.files?.[0] ?? null)} className={`${inputClassName} mt-2 file:mr-3 file:rounded-full file:border-0 file:bg-beige file:px-4 file:py-2`} />
          </label>
          <label className="flex items-center gap-3 text-sm font-medium sm:col-span-2"><input type="checkbox" checked={form.isFeatured} onChange={(event) => setForm({ ...form, isFeatured: event.currentTarget.checked })} className="h-4 w-4 accent-[#A87968]" />Feature this image</label>
          <div className="sm:col-span-2"><Button type="submit" disabled={saving} className="gap-2">{saving ? 'Savingâ€¦' : editingId ? 'Save changes' : 'Upload image'}</Button></div>
        </form>
      </section>

      <ResourceState loading={resource.loading} error={resource.error} />
      {!resource.loading && !resource.error ? items.length === 0 ? (
        <ResourceState loading={false} error={null} empty="No gallery items are stored yet." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <article key={item.id} className="overflow-hidden rounded-2xl border border-espresso/10 bg-soft-white shadow-soft">
              <img src={item.imageURL} alt={item.altText} className="aspect-[4/3] w-full object-cover" />
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div><h3 className="font-heading text-2xl text-espresso">{item.title}</h3><p className="mt-1 text-xs text-espresso/50">{item.categoryId} Â· {item.status}</p></div>
                  {item.isFeatured ? <span className="rounded-full bg-beige/60 px-3 py-1 text-[9px] font-bold uppercase tracking-[.12em]">Featured</span> : null}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button type="button" variant="secondary" onClick={() => editItem(item)} className="min-h-10 px-4 py-2 text-xs">Edit</Button>
                  <Button type="button" variant="ghost" onClick={() => void handleDelete(item)} className="min-h-10 px-3 py-2 text-red-900"><Trash2 size={16} aria-label="Delete gallery item" /></Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export function AdminCustomers() {
  const customersResource = useAdminResource(subscribeAdminCustomers)
  const bookingsResource = useAdminResource(subscribeAdminBookings)
  const [search, setSearch] = useState('')
  const customers = customersResource.data ?? []
  const bookings = bookingsResource.data ?? []
  const filtered = customers.filter((customer) =>
    `${customer.fullName ?? ''} ${customer.email} ${customer.phoneNumber ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()),
  )

  return (
    <div>
      <SectionTitle
        eyebrow="Customer accounts"
        title="Customer management"
        description="Read-only customer profiles and booking history. Admin access does not change customer roles or claims."
      />
      <label className="relative mb-5 block">
        <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-espresso/40" aria-hidden="true" />
        <input value={search} onChange={(event) => setSearch(event.currentTarget.value)} className={`${inputClassName} pl-10`} placeholder="Search customersâ€¦" aria-label="Search customers" />
      </label>
      {customersResource.loading || customersResource.error ? (
        <ResourceState loading={customersResource.loading} error={customersResource.error} />
      ) : filtered.length === 0 ? (
        <ResourceState loading={false} error={null} empty={customers.length ? 'No customers match your search.' : 'No customer profiles were found.'} />
      ) : (
        <div className="space-y-4">
          {filtered.map((customer) => {
            const history = bookings.filter((booking) => booking.customerId === customer.uid)
            return (
              <details key={customer.uid} className="rounded-2xl border border-espresso/10 bg-soft-white p-5">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3">
                  <span><strong className="font-heading text-2xl text-espresso">{customer.fullName || 'Name not provided'}</strong><span className="mt-1 block text-sm text-espresso/65">{customer.email}</span></span>
                  <span className="text-xs text-espresso/55">{history.length} booking{history.length === 1 ? '' : 's'}</span>
                </summary>
                <div className="mt-5 grid gap-3 border-t border-espresso/10 pt-4 text-sm sm:grid-cols-2">
                  <p><span className="text-espresso/50">Phone:</span> {customer.phoneNumber || 'Not provided'}</p>
                  <p><span className="text-espresso/50">Created:</span> {customer.createdAt ? new Date(customer.createdAt).toLocaleDateString() : 'Not available'}</p>
                  <p className="break-all sm:col-span-2"><span className="text-espresso/50">Firebase UID:</span> {customer.uid}</p>
                </div>
                <h3 className="mt-5 font-semibold text-espresso">Booking history</h3>
                {history.length ? (
                  <ul className="mt-2 divide-y divide-espresso/10">
                    {history.map((booking) => (
                      <li key={booking.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                        <span>{booking.serviceName} Â· {booking.appointmentDate} at {booking.preferredTime}</span>
                        <StatusBadge status={booking.status} />
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-2 text-sm text-espresso/55">No booking records for this customer.</p>}
              </details>
            )
          })}
        </div>
      )}
      {bookingsResource.error ? <p role="alert" className="mt-4 text-sm text-red-900">{bookingsResource.error}</p> : null}
    </div>
  )
}

const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

function parseServiceAreaLines(value: string): BusinessSettings['serviceAreas'] {
  return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const [locality = '', city = '', pincodes = '', ...extra] = line.split('|')
    if (extra.length > 0) {
      throw new Error('Use one service-area entry per line: Locality | City | Pincode, Pincode.')
    }
    return {
      locality: locality.trim(),
      city: city.trim(),
      pincodes: pincodes.split(',').map((pincode) => pincode.trim()).filter(Boolean),
    }
  })
}

export function AdminSettings() {
  const resource = useAdminResource(subscribeAdminSettings)
  const [form, setForm] = useState<BusinessSettings>({
    displayName: 'Quietly Creation',
    contactPerson: '',
    phone: '',
    email: '',
    whatsapp: '',
    contactAddress: '',
    socialLinks: {},
    address: '',
    businessHours: {},
    availableTimes: [],
    unavailableDates: [],
    unavailableTimes: [],
    travelBufferMinutes: 180,
    serviceAreas: [],
    isBookingOpen: true,
  })
  const [unavailableDatesText, setUnavailableDatesText] = useState('')
  const [unavailableTimesText, setUnavailableTimesText] = useState('')
  const [serviceAreaText, setServiceAreaText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (resource.data) {
      setForm(resource.data)
      setUnavailableDatesText(resource.data.unavailableDates.join(', '))
      setUnavailableTimesText(resource.data.unavailableTimes.join(', '))
      setServiceAreaText(resource.data.serviceAreas
        .map((area) => `${area.locality} | ${area.city} | ${area.pincodes.join(', ')}`)
        .join('\n'))
    }
  }, [resource.data])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      await saveBusinessSettings({
        ...form,
        unavailableDates: unavailableDatesText.split(',').map((date) => date.trim()).filter(Boolean),
        unavailableTimes: unavailableTimesText.split(',').map((time) => time.trim()).filter(Boolean),
        serviceAreas: parseServiceAreaLines(serviceAreaText),
      })
      setNotice('Business settings saved and published.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save business settings.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <SectionTitle
        eyebrow="Home-visit business settings"
        title="Business settings"
        description="Configure the areas you serve, working hours and dates off. Customer date/time choices remain preferences until you confirm them."
      />
      {resource.loading || resource.error ? <ResourceState loading={resource.loading} error={resource.error} /> : null}
      {error ? <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-900">{error}</p> : null}
      {notice ? <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">{notice}</p> : null}
      {!resource.loading && !resource.error ? (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-espresso/10 bg-soft-white p-5 sm:p-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold">Business name<input required maxLength={120} value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
            <label className="text-xs font-semibold">Contact person<input maxLength={120} value={form.contactPerson} onChange={(event) => setForm({ ...form, contactPerson: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
            <label className="text-xs font-semibold">Phone<input maxLength={30} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
            <label className="text-xs font-semibold">Email<input type="email" maxLength={254} value={form.email} onChange={(event) => setForm({ ...form, email: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
            <label className="text-xs font-semibold">WhatsApp number<input maxLength={30} value={form.whatsapp} onChange={(event) => setForm({ ...form, whatsapp: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
            <label className="text-xs font-semibold">Public contact address<input maxLength={500} value={form.contactAddress} onChange={(event) => setForm({ ...form, contactAddress: event.currentTarget.value })} className={`${inputClassName} mt-2`} /></label>
            {['instagram', 'facebook', 'website'].map((network) => <label key={network} className="text-xs font-semibold capitalize">{network} link<input type="url" maxLength={2048} value={form.socialLinks[network] ?? ''} onChange={(event) => setForm({ ...form, socialLinks: { ...form.socialLinks, [network]: event.currentTarget.value } })} className={`${inputClassName} mt-2`} /></label>)}
            <label className="text-xs font-semibold sm:col-span-2">
              Private business address (admin only; not shown publicly)
              <textarea maxLength={500} rows={2} value={form.address} onChange={(event) => setForm({ ...form, address: event.currentTarget.value })} className={`${inputClassName} mt-2`} />
            </label>
          </div>

          <fieldset className="mt-7">
            <legend className="font-heading text-2xl text-espresso">Home-visit working days and hours</legend>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {weekdays.map((day) => (
                <label key={day} className="text-xs font-semibold capitalize">{day}
                  <input value={form.businessHours[day] ?? ''} onChange={(event) => setForm({
                    ...form,
                    businessHours: { ...form.businessHours, [day]: event.currentTarget.value },
                  })} className={`${inputClassName} mt-2`} placeholder="09:00-17:00 or Closed" maxLength={11} />
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-7">
            <label htmlFor="unavailable-dates" className="text-xs font-semibold">Unavailable dates (comma-separated YYYY-MM-DD)</label>
            <input id="unavailable-dates" value={unavailableDatesText} onChange={(event) => setUnavailableDatesText(event.currentTarget.value)} className={`${inputClassName} mt-2`} placeholder="Add dates off; leave blank if none are configured" />
          </div>

          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            <label htmlFor="unavailable-times" className="text-xs font-semibold">Blocked date and time preferences (comma-separated YYYY-MM-DDTHH:MM)
              <input id="unavailable-times" value={unavailableTimesText} onChange={(event) => setUnavailableTimesText(event.currentTarget.value)} className={`${inputClassName} mt-2`} placeholder="2030-01-05T12:00, 2030-01-05T15:30" />
            </label>
            <label className="text-xs font-semibold">Minimum appointment buffer (minutes)
              <input type="number" min={180} max={1440} step={1} value={form.travelBufferMinutes} onChange={(event) => setForm({ ...form, travelBufferMinutes: Number(event.currentTarget.value) })} className={`${inputClassName} mt-2`} />
            </label>
          </div>
          <p className="mt-2 text-xs leading-5 text-espresso/55">Appointments are separated by this buffer after the full combined duration of all selected services. The default is 3 hours.</p>

          <div className="mt-7">
            <label htmlFor="service-areas" className="text-xs font-semibold">Serviceable localities and pincodes (one per line)</label>
            <textarea
              id="service-areas"
              rows={5}
              value={serviceAreaText}
              onChange={(event) => setServiceAreaText(event.currentTarget.value)}
              className={`${inputClassName} mt-2`}
              placeholder={'Locality | City | 6-digit pincode, 6-digit pincode'}
            />
            <p className="mt-2 text-xs leading-5 text-espresso/55">
              Requests outside these configured areas are not automatically rejected; an administrator must review and explicitly verify them before confirmation.
            </p>
          </div>

          <label className="mt-6 flex items-start gap-3 text-sm font-medium">
            <input type="checkbox" checked={form.isBookingOpen} onChange={(event) => setForm({ ...form, isBookingOpen: event.currentTarget.checked })} className="mt-0.5 h-4 w-4 accent-[#A87968]" />
            Accept new appointment requests
          </label>
          <Button type="submit" disabled={saving} className="mt-7 disabled:opacity-60">{saving ? 'Savingâ€¦' : 'Save and publish settings'}</Button>
        </form>
      ) : null}
    </div>
  )
}

function AdminReviewImage({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    void getReviewImageUrl(path).then((imageUrl) => { if (active) setUrl(imageUrl) }).catch(() => undefined)
    return () => { active = false }
  }, [path])
  return url ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="Customer review attachment" className="h-20 w-20 rounded-xl object-cover" /></a> : null
}

export function AdminReviews() {
  const resource = useAdminResource(subscribeAdminReviews)
  const reviews = resource.data ?? []
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function moderate(review: CustomerReview, status: 'approved' | 'rejected') {
    setError(null)
    setNotice(null)
    try {
      await setReviewModerationStatus(review.id, status)
      setNotice(`Review ${status}.`)
    } catch (moderationError) {
      setError(moderationError instanceof Error ? moderationError.message : 'Unable to update the review.')
    }
  }

  async function remove(review: CustomerReview) {
    if (!window.confirm(`Delete the review for ${review.serviceName}?`)) return
    setError(null)
    setNotice(null)
    try {
      await deleteCustomerReview(review.id, review.imagePaths)
      setNotice('Review deleted.')
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete the review.')
    }
  }

  return (
    <div>
      <SectionTitle eyebrow="Customer feedback" title="Review moderation" description="Review feedback from completed bookings. Only approved reviews are visible publicly." />
      {error ? <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-900">{error}</p> : null}
      {notice ? <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">{notice}</p> : null}
      <ResourceState loading={resource.loading} error={resource.error} />
      {!resource.loading && !resource.error && reviews.length === 0 ? <p className="rounded-2xl border border-espresso/10 bg-soft-white p-8 text-sm text-espresso/65">No booking reviews have been submitted yet.</p> : null}
      <div className="space-y-4">
        {reviews.map((review) => (
          <article key={review.id} className="rounded-2xl border border-espresso/10 bg-soft-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-rose">{review.serviceName} · Booking {review.bookingId}</p>
                <h2 className="mt-2 font-heading text-2xl text-espresso">{review.title || 'Customer review'}</h2>
                <p className="mt-1 text-xs text-espresso/55">{review.authorName} · {'?'.repeat(review.rating)}{'?'.repeat(Math.max(0, 5 - review.rating))} · {review.createdAt ? new Date(review.createdAt).toLocaleDateString() : 'Date not available'}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase ${review.status === 'approved' ? 'bg-emerald-100 text-emerald-900' : review.status === 'rejected' ? 'bg-red-100 text-red-900' : 'bg-amber-100 text-amber-900'}`}>{review.status}</span>
            </div>
            <p className="mt-4 whitespace-pre-line text-sm leading-7 text-espresso/75">{review.text}</p>
            {review.imagePaths.length ? <div className="mt-4 flex flex-wrap gap-3">{review.imagePaths.map((path) => <AdminReviewImage key={path} path={path} />)}</div> : null}
            {review.status !== 'deleted' ? <div className="mt-5 flex flex-wrap gap-2 border-t border-espresso/10 pt-4">
              <Button type="button" variant="secondary" onClick={() => void moderate(review, 'approved')} className="min-h-10 px-4 py-2 text-xs">Approve</Button>
              <Button type="button" variant="secondary" onClick={() => void moderate(review, 'rejected')} className="min-h-10 px-4 py-2 text-xs">Reject</Button>
              <Button type="button" variant="ghost" onClick={() => void remove(review)} className="min-h-10 px-3 py-2 text-red-900"><Trash2 size={16} aria-label="Delete review" /></Button>
            </div> : null}
          </article>
        ))}
      </div>
    </div>
  )
}
