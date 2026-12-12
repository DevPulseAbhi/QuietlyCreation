import { CalendarDays, Clock3, Home, Image as ImageIcon, UserRound } from 'lucide-react'
import type { BookingDraft, BookingPaymentMethod } from '../../features/booking/types'
import type { ServiceCatalogItem } from '../../features/services/types'
import { formatServicePrice } from '../../features/services/formatServicePrice'

type BookingReviewProps = {
  draft: BookingDraft
  service?: ServiceCatalogItem
  services?: ServiceCatalogItem[]
  totalPrice?: { amount: number; currency: string } | null
  totalDurationMinutes?: number | null
  onPaymentMethodChange: (method: BookingPaymentMethod) => void
}

function formatDate(value: string) {
  if (!value) {
    return 'Not selected'
  }

  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export function BookingReview({ draft, service, services, totalPrice, totalDurationMinutes, onPaymentMethodChange }: BookingReviewProps) {
  const selectedServices = services ?? (service ? [service] : [])
  const combinedPrice = totalPrice ?? service?.price ?? null
  const combinedDuration = totalDurationMinutes === undefined ? service?.durationMinutes ?? null : totalDurationMinutes
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-muted-rose/20 bg-ivory/70 p-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-rose">Request, not confirmation</p>
        <p className="mt-2 text-sm leading-6 text-espresso/75">
          Your date and time are preferences only. The home visit is not confirmed until Quietly Creation accepts the request.
        </p>
      </div>

      <section aria-labelledby="review-service-heading" className="rounded-2xl border border-espresso/10 bg-soft-white p-5 sm:p-6">
        <h3 id="review-service-heading" className="flex items-center gap-2 font-semibold text-espresso">
          <CalendarDays size={17} className="text-muted-rose" aria-hidden="true" />
          Service & preferred visit time
        </h3>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <div className="sm:col-span-2">
            <dt className="text-xs text-espresso/55">Selected services</dt>
            <dd className="mt-2 space-y-1 font-medium text-espresso">
              {selectedServices.length ? selectedServices.map((item) => <span className="block" key={item.id}>{item.name}</span>) : 'Not selected'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-espresso/55">Service duration & price</dt>
            <dd className="mt-1 font-medium text-espresso">
              {combinedDuration ? `About ${combinedDuration} min` : 'Duration to be confirmed'}
              {' · '}
              {formatServicePrice(combinedPrice) ?? 'Price to be confirmed'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-espresso/55">Preferred date</dt>
            <dd className="mt-1 font-medium text-espresso">{formatDate(draft.appointmentDate)}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-xs text-espresso/55">
              <Clock3 size={13} aria-hidden="true" /> Preferred time · request only
            </dt>
            <dd className="mt-1 font-medium text-espresso">{draft.preferredTime || 'Not selected'}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="review-address-heading" className="rounded-2xl border border-espresso/10 bg-soft-white p-5 sm:p-6">
        <h3 id="review-address-heading" className="flex items-center gap-2 font-semibold text-espresso">
          <Home size={17} className="text-muted-rose" aria-hidden="true" />
          Home-visit address
        </h3>
        <address className="mt-4 whitespace-pre-line text-sm leading-6 not-italic text-espresso/75">
          {[draft.addressLine, draft.locality, `${draft.city} ${draft.pincode}`, draft.landmark ? `Landmark: ${draft.landmark}` : '']
            .filter(Boolean)
            .join('\n')}
        </address>
      </section>

      <section aria-labelledby="review-payment-heading" className="rounded-2xl border border-espresso/10 bg-soft-white p-5 sm:p-6">
        <h3 id="review-payment-heading" className="font-semibold text-espresso">Payment method</h3>
        <fieldset className="mt-4">
          <legend className="sr-only">Choose a payment method</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex min-h-24 cursor-not-allowed items-start gap-3 rounded-xl border border-espresso/10 bg-ivory/50 p-4 opacity-65">
              <input
                type="radio"
                name="paymentMethod"
                value="pay_now"
                disabled
                className="mt-1 accent-muted-rose"
              />
              <span>
                <span className="flex flex-wrap items-center gap-2 font-semibold text-espresso">
                  Pay Now
                  <span className="rounded-full bg-espresso/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-espresso/60">
                    Coming Soon
                  </span>
                </span>
                <span className="mt-1 block text-xs leading-5 text-espresso/60">Online payment is not available yet.</span>
              </span>
            </label>
            <label className={`flex min-h-24 cursor-pointer items-start gap-3 rounded-xl border p-4 transition focus-within:ring-2 focus-within:ring-muted-rose/30 ${
              draft.paymentMethod === 'pay_after_service'
                ? 'border-muted-rose bg-ivory/70'
                : 'border-espresso/15 bg-soft-white hover:border-muted-rose/60'
            }`}>
              <input
                type="radio"
                name="paymentMethod"
                value="pay_after_service"
                checked={draft.paymentMethod === 'pay_after_service'}
                onChange={() => onPaymentMethodChange('pay_after_service')}
                className="mt-1 accent-muted-rose"
              />
              <span>
                <span className="font-semibold text-espresso">Pay After Service</span>
                <span className="mt-1 block text-xs leading-5 text-espresso/60">Payment is recorded after your service.</span>
              </span>
            </label>
          </div>
        </fieldset>
      </section>

      <section aria-labelledby="review-customer-heading" className="rounded-2xl border border-espresso/10 bg-soft-white p-5 sm:p-6">
        <h3 id="review-customer-heading" className="flex items-center gap-2 font-semibold text-espresso">
          <UserRound size={17} className="text-muted-rose" aria-hidden="true" />
          Your details
        </h3>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
          <div><dt className="text-xs text-espresso/55">Name</dt><dd className="mt-1 break-words font-medium text-espresso">{draft.customerName}</dd></div>
          <div><dt className="text-xs text-espresso/55">Phone</dt><dd className="mt-1 break-words font-medium text-espresso">{draft.phone}</dd></div>
          <div><dt className="text-xs text-espresso/55">Email</dt><dd className="mt-1 break-words font-medium text-espresso">{draft.email}</dd></div>
        </dl>
      </section>

      <section aria-labelledby="review-extras-heading" className="rounded-2xl border border-espresso/10 bg-soft-white p-5 sm:p-6">
        <h3 id="review-extras-heading" className="flex items-center gap-2 font-semibold text-espresso">
          <ImageIcon size={17} className="text-muted-rose" aria-hidden="true" />
          Reference & notes
        </h3>
        <p className="mt-4 text-sm text-espresso/75">
          {draft.referenceImage ? draft.referenceImage.name : 'No reference image attached'}
        </p>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-espresso/65">
          {draft.instructions || 'No special instructions'}
        </p>
      </section>

      <p className="text-xs leading-5 text-espresso/55">
        No payment is collected now. The preferred time is not a reserved slot; the home visit and final appointment time require approval.
      </p>
    </div>
  )
}
