import { useEffect, useState, type FormEvent } from 'react'
import { CalendarDays, Clock3, ChevronDown, ImagePlus, Star, X } from 'lucide-react'
import type { CustomerBooking, CustomerBookingStatus } from '../../features/customer/types'
import { Button } from '../common/Button'
import type { CustomerReview } from '../../features/reviews/reviewService'

const statusStyles: Record<CustomerBookingStatus, string> = {
  pending: 'bg-amber-100 text-amber-900',
  confirmed: 'bg-emerald-100 text-emerald-900',
  in_progress: 'bg-blue-100 text-blue-900',
  completed: 'bg-espresso/10 text-espresso',
  cancelled: 'bg-rose/30 text-espresso',
  rejected: 'bg-red-100 text-red-900',
}

const statusLabels: Record<CustomerBookingStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  rejected: 'Rejected',
}

type CustomerBookingCardProps = {
  booking: CustomerBooking
  onRequestCancellation?: (bookingId: string, reason: string) => Promise<void>
  review?: CustomerReview
  onSubmitReview?: (bookingId: string, rating: number, title: string, text: string, files: File[]) => Promise<void>
}

function formatAppointmentDate(date: string) {
  const parsed = new Date(`${date}T00:00:00`)
  return Number.isNaN(parsed.getTime())
    ? date
    : parsed.toLocaleDateString(undefined, { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' })
}

export function CustomerBookingCard({ booking, onRequestCancellation, review, onSubmitReview }: CustomerBookingCardProps) {
  const [isCancellationOpen, setIsCancellationOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [rating, setRating] = useState(0)
  const [reviewTitle, setReviewTitle] = useState('')
  const [reviewText, setReviewText] = useState('')
  const [reviewFiles, setReviewFiles] = useState<File[]>([])
  const [reviewError, setReviewError] = useState<string | null>(null)
  const [reviewSaving, setReviewSaving] = useState(false)
  const [previews, setPreviews] = useState<string[]>([])
  const canRequestCancellation = Boolean(onRequestCancellation)
    && (booking.status === 'pending' || booking.status === 'confirmed')
  const price = booking.priceAmount === null || !booking.priceCurrency
    ? 'Not recorded'
    : new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: booking.priceCurrency,
        maximumFractionDigits: 2,
      }).format(booking.priceAmount)

  useEffect(() => {
    const urls = reviewFiles.map((file) => URL.createObjectURL(file))
    setPreviews(urls)
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [reviewFiles])

  async function handleReviewSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!onSubmitReview || rating < 1 || !reviewText.trim()) {
      setReviewError('Choose a star rating and write a few words about your visit.')
      return
    }
    setReviewError(null)
    setReviewSaving(true)
    try {
      await onSubmitReview(booking.id, rating, reviewTitle.trim(), reviewText.trim(), reviewFiles)
      setReviewOpen(false)
    } catch (submitError) {
      setReviewError(submitError instanceof Error ? submitError.message : 'Unable to submit your review.')
    } finally {
      setReviewSaving(false)
    }
  }

  async function handleCancellationRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!onRequestCancellation) {
      return
    }

    if (reason.trim().length < 5) {
      setError('Please add a short reason (at least 5 characters).')
      return
    }

    setError(null)
    setIsSubmitting(true)
    try {
      await onRequestCancellation(booking.id, reason.trim())
      setNotice('Your cancellation request was sent. The booking status remains unchanged until Quietly Creation responds.')
      setIsCancellationOpen(false)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to send the request. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <article className="rounded-2xl border border-espresso/10 bg-soft-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-rose">Home visit request</p>
          <h3 className="mt-2 font-heading text-2xl text-espresso">{booking.services?.map((service) => service.name).join(' + ') || booking.serviceName}</h3>
        </div>
        <span className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${statusStyles[booking.status]}`}>
          {statusLabels[booking.status]}
        </span>
      </div>

      <div className="mt-5 flex flex-col gap-3 text-sm text-espresso/70 sm:flex-row sm:gap-6">
        <span className="flex items-center gap-2"><CalendarDays size={16} className="text-muted-rose" aria-hidden="true" />
          {formatAppointmentDate(booking.confirmedDate ?? booking.appointmentDate)}
        </span>
        <span className="flex items-center gap-2">
          <Clock3 size={16} className="text-muted-rose" aria-hidden="true" />
          {booking.confirmedTime
            ? booking.confirmedEndTime
              ? `Confirmed ${booking.confirmedTime}–${booking.confirmedEndTime}`
              : `Confirmed ${booking.confirmedTime}`
            : `Preferred time: ${booking.preferredTime}`}
        </span>
        <span className="font-semibold text-espresso">{price}</span>
        <span className="capitalize">Payment: {booking.paymentStatus}</span>
      </div>

      <details className="group mt-5 border-t border-espresso/10 pt-4">
        <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-espresso/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-muted-rose">
          Home visit details
          <ChevronDown size={16} className="transition group-open:rotate-180" aria-hidden="true" />
        </summary>
        <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
          <div><dt className="text-espresso/50">Booking reference</dt><dd className="mt-1 break-all font-medium text-espresso">{booking.id}</dd></div>
          <div><dt className="text-espresso/50">Requested date and time</dt><dd className="mt-1 font-medium text-espresso">{formatAppointmentDate(booking.preferredDate)} · {booking.preferredTime}</dd></div>
          {booking.homeVisitAddress ? (
            <div className="sm:col-span-2">
              <dt className="text-espresso/50">Home-visit address</dt>
              <dd className="mt-1 whitespace-pre-line font-medium text-espresso">
                {[booking.homeVisitAddress.addressLine, booking.homeVisitAddress.locality,
                  `${booking.homeVisitAddress.city} ${booking.homeVisitAddress.pincode}`,
                  booking.homeVisitAddress.landmark ? `Landmark: ${booking.homeVisitAddress.landmark}` : '']
                  .filter(Boolean)
                  .join('\n')}
              </dd>
            </div>
          ) : null}
          <div><dt className="text-espresso/50">Payment</dt><dd className="mt-1 font-medium text-espresso">
            {booking.paymentStatus === 'unpaid'
              ? `Unpaid${booking.paymentMethod === 'pay_after_service' ? ' · Pay after service' : ''}`
              : `${booking.paymentStatus} · ${booking.paymentMethod ?? 'method not recorded'}${booking.paymentAmount === null ? '' : ` · ₹${booking.paymentAmount.toLocaleString('en-IN')}`}`}
          </dd></div>
          {booking.rejectionReason ? <div className="sm:col-span-2"><dt className="text-espresso/50">Reason</dt><dd className="mt-1 font-medium text-espresso">{booking.rejectionReason}</dd></div> : null}
          {booking.cancellationReason ? <div className="sm:col-span-2"><dt className="text-espresso/50">Cancellation reason</dt><dd className="mt-1 font-medium text-espresso">{booking.cancellationReason}</dd></div> : null}
        </dl>
        {booking.statusHistory.length ? (
          <ol className="mt-4 space-y-2 border-t border-espresso/10 pt-4 text-xs text-espresso/65">
            {booking.statusHistory.map((entry, index) => (
              <li key={`${entry.status}-${entry.changedAt ?? index}`}>
                {entry.status.replace('_', ' ')} · {entry.changedAt ? new Date(entry.changedAt).toLocaleString() : 'time not recorded'}
                {entry.reason ? ` · ${entry.reason}` : ''}
              </li>
            ))}
          </ol>
        ) : null}
      </details>

      {canRequestCancellation ? (
        <div className="mt-4 border-t border-espresso/10 pt-4">
          {!isCancellationOpen ? (
            <Button type="button" variant="ghost" className="px-0 text-xs" onClick={() => setIsCancellationOpen(true)}>
              Request cancellation
            </Button>
          ) : (
            <form onSubmit={handleCancellationRequest} className="space-y-3">
              <label htmlFor={`cancellation-reason-${booking.id}`} className="block text-xs font-semibold text-espresso">
                Reason for your request
              </label>
              <textarea
                id={`cancellation-reason-${booking.id}`}
                value={reason}
                onChange={(event) => setReason(event.currentTarget.value)}
                maxLength={300}
                rows={3}
                required
                className="w-full rounded-xl border border-espresso/15 bg-soft-white px-4 py-3 text-sm text-espresso outline-none focus:border-muted-rose focus:ring-2 focus:ring-muted-rose/15"
              />
              {error ? <p role="alert" className="text-xs text-red-800">{error}</p> : null}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={isSubmitting} className="min-h-10 px-4 py-2 text-xs disabled:opacity-55">
                  {isSubmitting ? 'Sending…' : 'Send request'}
                </Button>
                <Button type="button" variant="ghost" className="min-h-10 px-4 py-2 text-xs" onClick={() => setIsCancellationOpen(false)}>
                  Keep appointment
                </Button>
              </div>
            </form>
          )}
          {notice ? <p role="status" className="mt-3 text-xs leading-5 text-emerald-900">{notice}</p> : null}
        </div>
      ) : null}
      {booking.status === 'completed' && onSubmitReview ? (
        <div className="mt-4 border-t border-espresso/10 pt-4">
          {review ? (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="font-semibold text-espresso">Review submitted</span>
              <span className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase ${review.status === 'approved' ? 'bg-emerald-100 text-emerald-900' : review.status === 'rejected' || review.status === 'deleted' ? 'bg-red-100 text-red-900' : 'bg-amber-100 text-amber-900'}`}>
                {review.status === 'deleted' ? 'removed' : review.status}
              </span>
            </div>
          ) : !reviewOpen ? (
            <Button type="button" variant="secondary" onClick={() => setReviewOpen(true)} className="gap-2 text-xs">
              <Star size={15} aria-hidden="true" /> Write a Review
            </Button>
          ) : (
            <form onSubmit={handleReviewSubmit} className="space-y-4 rounded-2xl bg-ivory/70 p-4 sm:p-5">
              <fieldset>
                <legend className="text-xs font-semibold text-espresso">Your rating</legend>
                <div className="mt-2 flex gap-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button key={value} type="button" aria-pressed={rating === value} aria-label={`${value} star${value === 1 ? '' : 's'}`} onClick={() => setRating(value)} className="rounded p-1 text-muted-rose focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-muted-rose">
                      <Star size={22} fill={value <= rating ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="block text-xs font-semibold text-espresso">Title (optional)
                <input value={reviewTitle} maxLength={120} onChange={(event) => setReviewTitle(event.currentTarget.value)} className="mt-2 min-h-11 w-full rounded-xl border border-espresso/15 bg-soft-white px-4 text-sm font-normal outline-none focus:border-muted-rose focus:ring-2 focus:ring-muted-rose/15" />
              </label>
              <label className="block text-xs font-semibold text-espresso">Your feedback
                <textarea required minLength={3} maxLength={3000} rows={4} value={reviewText} onChange={(event) => setReviewText(event.currentTarget.value)} className="mt-2 w-full rounded-xl border border-espresso/15 bg-soft-white px-4 py-3 text-sm font-normal leading-6 outline-none focus:border-muted-rose focus:ring-2 focus:ring-muted-rose/15" />
              </label>
              <label className="block text-xs font-semibold text-espresso">Photos (optional, up to 3; JPEG, PNG or WebP, 5 MB each)
                <span className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-espresso/20 bg-soft-white px-4 text-sm font-normal text-espresso/70"><ImagePlus size={16} className="text-muted-rose" /> Choose photos
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(event) => setReviewFiles(Array.from(event.currentTarget.files ?? []))} />
                </span>
              </label>
              {previews.length ? <div className="flex gap-3">{previews.map((src, index) => <div key={src} className="relative"><img src={src} alt={`Review photo preview ${index + 1}`} className="h-20 w-20 rounded-xl object-cover" /><button type="button" aria-label={`Remove photo ${index + 1}`} onClick={() => setReviewFiles((files) => files.filter((_, fileIndex) => fileIndex !== index))} className="absolute -right-2 -top-2 rounded-full bg-espresso p-1 text-white"><X size={12} /></button></div>)}</div> : null}
              {reviewError ? <p role="alert" className="text-xs text-red-900">{reviewError}</p> : null}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={reviewSaving} className="min-h-10 px-4 py-2 text-xs disabled:opacity-55">{reviewSaving ? 'Submitting…' : 'Submit review'}</Button>
                <Button type="button" variant="ghost" disabled={reviewSaving} className="min-h-10 px-4 py-2 text-xs" onClick={() => setReviewOpen(false)}>Cancel</Button>
              </div>
            </form>
          )}
        </div>
      ) : null}
    </article>
  )
}
