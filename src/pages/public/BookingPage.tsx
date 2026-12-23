import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { AlertCircle, ArrowLeft, ArrowRight, CalendarDays, Clock3, ImagePlus, ShieldCheck, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { BookingField } from '../../components/booking/BookingField'
import { BookingProgress } from '../../components/booking/BookingProgress'
import { BookingReview } from '../../components/booking/BookingReview'
import { DatePicker } from '../../components/booking/DatePicker'
import { TimeSlotPicker } from '../../components/booking/TimeSlotPicker'
import { Button } from '../../components/common/Button'
import { Container } from '../../components/common/Container'
import { ServiceCard } from '../../components/services/ServiceCard'
import {
  bookingSteps,
  createEmptyBookingDraft,
  type BookingDraft,
  type BookingErrors,
  type BookingField as BookingFieldName,
  type BookingStep,
} from '../../features/booking/types'
import { getLocalDateString, validateBookingStep } from '../../features/booking/validation'
import {
  createBookingSubmissionAttempt,
  submitBookingRequest,
  type BookingSubmissionAttempt,
  type BookingSubmissionResult,
} from '../../features/booking/bookingSubmissionService'
import { formatServicePrice } from '../../features/services/formatServicePrice'
import { getAuthErrorMessage, useAuth } from '../../contexts/AuthContext'
import { usePublicServices } from '../../hooks/usePublicServices'
import { canSubmitBookingRequest, usePublicSettings } from '../../hooks/usePublicSettings'
import type { ServicePrice } from '../../features/services/types'

const nextSteps: Record<BookingStep, BookingStep> = {
  0: 1,
  1: 2,
  2: 3,
  3: 4,
  4: 5,
  5: 5,
}

const previousSteps: Record<BookingStep, BookingStep> = {
  0: 0,
  1: 0,
  2: 1,
  3: 2,
  4: 3,
  5: 4,
}

const maxReferenceImageBytes = 5 * 1024 * 1024
const acceptedImageTypes = ['image/jpeg', 'image/png', 'image/webp']

type StepPanelProps = {
  title: string
  description: string
  children: ReactNode
}

function StepPanel({ title, description, children }: StepPanelProps) {
  return (
    <section aria-labelledby="booking-step-heading">
      <h2 id="booking-step-heading" className="font-heading text-3xl text-espresso sm:text-4xl">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-espresso/65">{description}</p>
      <div className="mt-7">{children}</div>
    </section>
  )
}

export function BookingPage() {
  const [searchParams] = useSearchParams()
  const requestedServiceId = searchParams.get('serviceId') ?? ''
  const { currentUser, userProfile } = useAuth()
  const { services, loading: servicesLoading, error: servicesError } = usePublicServices()
  const {
    settings,
    loading: settingsLoading,
    error: settingsError,
    retry: retrySettings,
  } = usePublicSettings()
  const bookingOpen = settings?.isBookingOpen === true
  const canSubmitRequest = canSubmitBookingRequest(settings, settingsLoading, settingsError)
  const [draft, setDraft] = useState<BookingDraft>(() =>
    createEmptyBookingDraft(requestedServiceId),
  )
  const [step, setStep] = useState<BookingStep>(0)
  const [errors, setErrors] = useState<BookingErrors>({})
  const [submissionError, setSubmissionError] = useState<string | null>(null)
  const [submissionResult, setSubmissionResult] = useState<BookingSubmissionResult | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const referenceImageInput = useRef<HTMLInputElement>(null)
  const submissionAttempt = useRef<BookingSubmissionAttempt | null>(null)
  const today = getLocalDateString()
  const selectedServices = services.filter((service) => draft.serviceIds.includes(service.id))
  const totalPrice: ServicePrice | null = selectedServices.length > 0
    && selectedServices.every((service) => service.price && service.price.currency === selectedServices[0].price?.currency)
    ? { amount: selectedServices.reduce((total, service) => total + (service.price?.amount ?? 0), 0), currency: selectedServices[0].price!.currency }
    : null
  const totalDurationMinutes = selectedServices.length > 0 && selectedServices.every((service) => service.durationMinutes !== null)
    ? selectedServices.reduce((total, service) => total + (service.durationMinutes ?? 0), 0)
    : null
  const isServiceAreaListed = settings?.serviceAreas.some((area) =>
    area.locality.trim().toLowerCase() === draft.locality.trim().toLowerCase()
    && area.city.trim().toLowerCase() === draft.city.trim().toLowerCase()
    && area.pincodes.includes(draft.pincode.trim()),
  ) ?? false
  const scheduleAllowed = (() => {
    if (!settings || !/^\d{4}-\d{2}-\d{2}$/.test(draft.appointmentDate) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.preferredTime)) return true
    const day = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date(`${draft.appointmentDate}T00:00:00Z`).getUTCDay()]
    const hours = settings.businessHours[day]
    const match = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/.exec(hours ?? '')
    if (!match || settings.unavailableDates.includes(draft.appointmentDate)) return false
    const start = Number(draft.preferredTime.slice(0, 2)) * 60 + Number(draft.preferredTime.slice(3))
    const close = Number(match[3]) * 60 + Number(match[4])
    return start >= Number(match[1]) * 60 + Number(match[2]) && totalDurationMinutes !== null && start + totalDurationMinutes <= close
  })()

  useEffect(() => {
    if (requestedServiceId && services.some((service) => service.id === requestedServiceId)) {
      setDraft((current) => current.serviceIds.includes(requestedServiceId)
        ? current
        : { ...current, serviceId: requestedServiceId, serviceIds: [...current.serviceIds, requestedServiceId] })
    }
  }, [requestedServiceId, services])

  useEffect(() => {
    if (!currentUser) {
      return
    }
    setDraft((current) => ({
      ...current,
      customerName: current.customerName || userProfile?.fullName || currentUser.fullName || '',
      phone: current.phone || userProfile?.phoneNumber || currentUser.phoneNumber || '',
      email: currentUser.email,
    }))
  }, [currentUser, userProfile])

  function updateField<Field extends BookingFieldName>(field: Field, value: BookingDraft[Field]) {
    setDraft((current) => ({ ...current, [field]: value }))
    setErrors((current) => {
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  function toggleService(serviceId: string) {
    setDraft((current) => {
      const serviceIds = current.serviceIds.includes(serviceId)
        ? current.serviceIds.filter((id) => id !== serviceId)
        : [...current.serviceIds, serviceId]
      return { ...current, serviceIds, serviceId: serviceIds[0] ?? '' }
    })
    setErrors((current) => {
      const next = { ...current }
      delete next.serviceId
      return next
    })
  }

  async function handleContinue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmissionError(null)
    if (step === 5) {
      if (settingsLoading) {
        setSubmissionError('Business settings are still loading. Please wait before submitting your request.')
        return
      }
      if (settingsError) {
        setSubmissionError('Business settings could not be verified. Your request was not submitted; please try again later.')
        return
      }
      if (!settings) {
        setSubmissionError('Business booking settings have not been published. Your request was not submitted.')
        return
      }
      if (!bookingOpen) {
        setSubmissionError('New home-visit booking requests are not being accepted right now.')
        return
      }
    }
    const stepsToValidate: BookingStep[] = step === 5 ? [0, 1, 2, 3] : [step]
    const validationErrors = stepsToValidate.reduce<BookingErrors>((allErrors, validationStep) => ({
      ...allErrors,
      ...validateBookingStep(validationStep, draft, services, today),
    }), {})

    if (settings && (step === 1 || step === 5) && settings.unavailableDates.includes(draft.appointmentDate)) {
      validationErrors.appointmentDate = 'Choose a date that is not marked unavailable.'
    }
    if (settings && (step === 2 || step === 5) && settings.unavailableTimes.includes(`${draft.appointmentDate}T${draft.preferredTime}`)) {
      validationErrors.preferredTime = 'That time is marked unavailable. Choose another preference.'
    }
    if (settings && (step === 2 || step === 5) && !scheduleAllowed) {
      validationErrors.preferredTime = 'Choose a working day and time that fits the combined duration of your selected services.'
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }

    setErrors({})
    if (step === 5) {
      if (!currentUser || !selectedServices.length) {
        setSubmissionError('Sign in and select at least one service before submitting your request.')
        return
      }

      setIsSubmitting(true)
      try {
        submissionAttempt.current ??= createBookingSubmissionAttempt()
        const result = await submitBookingRequest({
          customerId: currentUser.uid,
          services: selectedServices,
          draft,
          attempt: submissionAttempt.current,
        })
        setSubmissionResult(result)
      } catch (error) {
        setSubmissionError(getAuthErrorMessage(error, 'Unable to submit your booking request. No payment was taken.'))
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    setStep(nextSteps[step])
  }

  function handleBack() {
    setErrors({})
    setStep(previousSteps[step])
  }

  function handleReferenceImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null
    if (!file) {
      updateField('referenceImage', null)
      return
    }

    if (!acceptedImageTypes.includes(file.type)) {
      event.currentTarget.value = ''
      updateField('referenceImage', null)
      setErrors((current) => ({
        ...current,
        referenceImage: 'Choose a JPEG, PNG or WebP image.',
      }))
      return
    }

    if (file.size > maxReferenceImageBytes) {
      event.currentTarget.value = ''
      updateField('referenceImage', null)
      setErrors((current) => ({
        ...current,
        referenceImage: 'Choose an image smaller than 5 MB.',
      }))
      return
    }

    updateField('referenceImage', file)
  }

  function removeReferenceImage() {
    updateField('referenceImage', null)
    if (referenceImageInput.current) {
      referenceImageInput.current.value = ''
    }
  }

  const stepTitle = [
    'Choose your services',
    'Choose a preferred date',
    'Choose a preferred time',
    'Your details',
    'A few extra details',
    'Review your request',
  ][step]

  const stepDescription = [
    'Select one or more services. Prices and durations are combined from the published menu.',
    'Choose a date for your home visit. The date is not reserved until it is approved.',
    'Choose a time preference. It is not an available appointment slot or a reservation.',
    'Add your contact details and the address where you would like the service.',
    'Add an optional reference image or note for your home visit.',
    'Review your details. Submitting creates a pending request, not a confirmed visit.',
  ][step]

  if (submissionResult) {
    return (
      <section className="min-h-[70vh] bg-ivory py-16 sm:py-24">
        <Container size="narrow">
          <div className="rounded-[2rem] border border-espresso/10 bg-soft-white p-8 text-center shadow-soft sm:p-12">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-rose">Request received</p>
            <h1 className="mt-4 font-heading text-4xl text-espresso sm:text-5xl">Thank you. We have your request.</h1>
            <p role="status" className="mx-auto mt-5 max-w-xl text-sm leading-7 text-espresso/70">
              Your request is saved with <strong>Pending approval</strong> status. The requested date and time have not been confirmed. No payment has been taken.
            </p>
            <p className="mt-5 text-sm font-semibold text-espresso">
              {selectedServices.map((service) => service.name).join(' + ') || 'Requested services'} · {formatServicePrice(submissionResult.priceSnapshot)}
            </p>
            {submissionResult.areaReviewRequired ? (
              <p className="mx-auto mt-4 max-w-xl rounded-xl bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
                Your locality is not in the currently configured home-visit areas. The request needs manual area review before it can be accepted.
              </p>
            ) : null}
            {submissionResult.scheduleReviewRequired ? (
              <p className="mx-auto mt-3 max-w-xl rounded-xl bg-ivory px-4 py-3 text-sm leading-6 text-espresso/75">
                Business hours or unavailable dates are not fully configured for this preference. The requested time needs manual review.
              </p>
            ) : null}
            <p className="mt-6 break-all text-xs text-espresso/50">Booking reference: {submissionResult.bookingId}</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button as={Link} to="/account" className="gap-2">
                View my account <ArrowRight size={15} aria-hidden="true" />
              </Button>
              <Button as={Link} to="/" variant="secondary">Return home</Button>
            </div>
          </div>
        </Container>
      </section>
    )
  }

  return (
    <section className="min-h-[70vh] bg-ivory pb-20 pt-10 sm:pb-28 sm:pt-16">
      <Container size="narrow">
        <Link
          to="/services"
          className="mb-8 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-espresso/60 transition hover:text-muted-rose"
        >
          <ArrowLeft size={14} aria-hidden="true" /> Service menu
        </Link>

        <div className="mb-8">
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-muted-rose">Appointment request</p>
          <h1 className="mt-3 font-heading text-4xl leading-[0.95] text-espresso sm:text-6xl">Request a home visit.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-espresso/70">
            Srishti visits customers at home. Send your preferred date and time; the request stays pending until the visit is reviewed and accepted.
          </p>
        </div>

        <div role="note" className="mb-8 flex gap-3 rounded-2xl border border-muted-rose/25 bg-soft-white/80 p-4 text-sm leading-6 text-espresso/75 sm:p-5">
          <ShieldCheck size={19} className="mt-0.5 shrink-0 text-muted-rose" aria-hidden="true" />
          <p>
            <strong className="font-semibold text-espresso">No payment is taken.</strong>{' '}
            This submits a pending request only. Your preferred date and time are not reserved, and the home visit is not confirmed.
          </p>
        </div>

        <div className="rounded-[1.75rem] border border-espresso/10 bg-soft-white p-5 shadow-soft sm:rounded-[2rem] sm:p-8 lg:p-10">
          <BookingProgress currentStep={step} />

          <form onSubmit={handleContinue} noValidate>
            {submissionError ? (
              <p role="alert" className="mb-6 rounded-xl border border-red-800/20 bg-red-50 px-4 py-3 text-sm leading-6 text-red-900">
                {submissionError}
              </p>
            ) : null}
            {settingsError ? (
              <p role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-800/20 bg-red-50 px-4 py-3 text-sm leading-6 text-red-900">
                <span>Business settings could not be verified. Booking requests are paused until their status can be confirmed.</span>
                <button type="button" onClick={retrySettings} className="font-semibold underline underline-offset-2">
                  Retry settings
                </button>
              </p>
            ) : null}
            {settings && !bookingOpen ? (
              <p role="status" className="mb-6 rounded-xl bg-ivory px-4 py-3 text-sm leading-6 text-espresso/70">
                New home-visit booking requests are currently closed.
              </p>
            ) : null}
            {Object.keys(errors).length > 0 ? (
              <div role="alert" className="mb-6 flex gap-3 rounded-xl border border-red-800/20 bg-red-50 px-4 py-3 text-sm text-red-900">
                <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                <ul className="list-inside list-disc">
                  {Object.values(errors).map((error) => error ? <li key={error}>{error}</li> : null)}
                </ul>
              </div>
            ) : null}

            {step === 0 ? (
              <StepPanel title={stepTitle} description={stepDescription}>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                  {servicesLoading ? (
                    <p role="status" className="rounded-2xl bg-ivory p-6 text-sm text-espresso/65">
                      Loading service updates…
                    </p>
                  ) : null}
                  {servicesError ? (
                    <p role="alert" className="rounded-2xl border border-red-800/20 bg-red-50 p-6 text-sm leading-6 text-red-900">
                      {servicesError}
                    </p>
                  ) : null}
                  {!servicesLoading && !servicesError && services.length === 0 ? (
                    <p className="rounded-2xl bg-ivory p-6 text-sm leading-6 text-espresso/65">
                      No services are currently available to request.
                    </p>
                  ) : null}
                  {services.map((service) => (
                    <ServiceCard
                      key={service.id}
                      service={service}
                      selected={draft.serviceIds.includes(service.id)}
                      onSelect={toggleService}
                    />
                  ))}
                </div>
                {errors.serviceId ? <p className="mt-4 text-sm font-medium text-red-800">{errors.serviceId}</p> : null}
                {selectedServices.length ? (
                  <section aria-label="Selected services" className="mt-6 rounded-2xl border border-muted-rose/20 bg-ivory/60 p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-rose">Your selection</p>
                        <ul className="mt-3 space-y-2">
                          {selectedServices.map((service) => (
                            <li key={service.id} className="flex items-center justify-between gap-3 text-sm text-espresso">
                              <span>{service.name}</span>
                              <button type="button" onClick={() => toggleService(service.id)} className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 text-[10px] font-semibold text-espresso/55 transition hover:bg-white hover:text-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-muted-rose" aria-label={`Remove ${service.name}`}>
                                <X size={13} aria-hidden="true" /> Remove
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <dl className="grid grid-cols-2 gap-x-5 gap-y-2 text-right sm:flex sm:gap-6">
                        <div><dt className="text-[9px] font-bold uppercase tracking-wide text-espresso/45">Combined total</dt><dd className="mt-1 text-sm font-semibold text-espresso">{formatServicePrice(totalPrice) ?? 'Price to be confirmed'}</dd></div>
                        <div><dt className="text-[9px] font-bold uppercase tracking-wide text-espresso/45">Estimated time</dt><dd className="mt-1 text-sm font-semibold text-espresso">{totalDurationMinutes ? `About ${totalDurationMinutes} min` : 'To be confirmed'}</dd></div>
                      </dl>
                    </div>
                  </section>
                ) : null}
              </StepPanel>
            ) : null}

            {step === 1 ? (
              <StepPanel title={stepTitle} description={stepDescription}>
                <DatePicker
                  value={draft.appointmentDate}
                  today={today}
                  unavailableDates={settings?.unavailableDates ?? []}
                  onChange={(appointmentDate) => {
                    setDraft((current) => ({ ...current, appointmentDate, preferredTime: '' }))
                    setErrors((current) => { const next = { ...current }; delete next.appointmentDate; delete next.preferredTime; return next })
                  }}
                />
                {errors.appointmentDate ? <p className="mt-3 text-sm font-medium text-red-800">{errors.appointmentDate}</p> : null}
                <div role="status" className="mt-6 flex gap-3 rounded-xl bg-ivory px-4 py-4 text-sm leading-6 text-espresso/70">
                  <CalendarDays size={18} className="mt-0.5 shrink-0 text-muted-rose" aria-hidden="true" />
                  <p>This date is a preference only. It is not checked or reserved as an appointment.</p>
                </div>
              </StepPanel>
            ) : null}

            {step === 2 ? (
              <StepPanel title={stepTitle} description={stepDescription}>
                <TimeSlotPicker
                  date={draft.appointmentDate}
                  today={today}
                  value={draft.preferredTime}
                  durationMinutes={totalDurationMinutes}
                  settings={settings}
                  onChange={(preferredTime) => updateField('preferredTime', preferredTime)}
                />
                {errors.preferredTime ? <p className="mt-3 text-sm font-medium text-red-800">{errors.preferredTime}</p> : null}
                <div role="status" className="mt-6 flex gap-3 rounded-xl bg-ivory px-4 py-4 text-sm leading-6 text-espresso/70">
                  <Clock3 size={18} className="mt-0.5 shrink-0 text-muted-rose" aria-hidden="true" />
                  <p>Your preferred time is not reserved. The home visit is scheduled only after Quietly Creation confirms it.</p>
                </div>
              </StepPanel>
            ) : null}

            {step === 3 ? (
              <StepPanel title={stepTitle} description={stepDescription}>
                <div className="grid gap-5 sm:grid-cols-2">
                  <BookingField
                    id="customer-name"
                    name="customerName"
                    autoComplete="name"
                    label="Full name"
                    value={draft.customerName}
                    onChange={(event) => updateField('customerName', event.currentTarget.value)}
                    error={errors.customerName}
                    required
                    containerClassName="sm:col-span-2"
                  />
                  <BookingField
                    id="customer-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    label="Phone number"
                    placeholder="Your phone number"
                    value={draft.phone}
                    onChange={(event) => updateField('phone', event.currentTarget.value)}
                    error={errors.phone}
                    required
                  />
                  <BookingField
                    id="customer-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    label="Email address"
                    value={currentUser?.email ?? draft.email}
                    readOnly
                    error={errors.email}
                    required
                  />
                  <BookingField
                    id="address-line"
                    name="addressLine"
                    autoComplete="street-address"
                    label="House, street and complete address"
                    placeholder="House number, street and area"
                    value={draft.addressLine}
                    onChange={(event) => updateField('addressLine', event.currentTarget.value)}
                    error={errors.addressLine}
                    maxLength={200}
                    required
                    containerClassName="sm:col-span-2"
                  />
                  <BookingField
                    id="address-locality"
                    name="locality"
                    autoComplete="address-level3"
                    label="Locality"
                    value={draft.locality}
                    onChange={(event) => updateField('locality', event.currentTarget.value)}
                    error={errors.locality}
                    maxLength={100}
                    required
                  />
                  <BookingField
                    id="address-city"
                    name="city"
                    autoComplete="address-level2"
                    label="City"
                    value={draft.city}
                    onChange={(event) => updateField('city', event.currentTarget.value)}
                    error={errors.city}
                    maxLength={100}
                    required
                  />
                  <BookingField
                    id="address-pincode"
                    name="pincode"
                    autoComplete="postal-code"
                    inputMode="numeric"
                    label="Pincode"
                    value={draft.pincode}
                    onChange={(event) => updateField('pincode', event.currentTarget.value.replace(/\D/g, '').slice(0, 6))}
                    error={errors.pincode}
                    maxLength={6}
                    required
                  />
                  <BookingField
                    id="address-landmark"
                    name="landmark"
                    label="Landmark (optional)"
                    value={draft.landmark}
                    onChange={(event) => updateField('landmark', event.currentTarget.value)}
                    error={errors.landmark}
                    maxLength={100}
                  />
                </div>
                {draft.locality && draft.city && draft.pincode && !isServiceAreaListed ? (
                  <p role="status" className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
                    This address is not in the configured service areas. Your request can be submitted, but manual review is required before acceptance.
                  </p>
                ) : null}
                <p className="mt-5 rounded-xl bg-ivory px-4 py-3 text-xs leading-5 text-espresso/70">
                  Your address is attached to your private booking record and is visible to you and authorized administrators.
                </p>
              </StepPanel>
            ) : null}

            {step === 4 ? (
              <StepPanel title={stepTitle} description={stepDescription}>
                <div className="space-y-7">
                  <BookingField
                    id="reference-image"
                    label="Reference image (optional)"
                    error={errors.referenceImage}
                    hint="JPEG, PNG or WebP; up to 5 MB. Uploading requires Firebase Storage to be set up for this project."
                  >
                    <input
                      ref={referenceImageInput}
                      id="reference-image"
                      name="referenceImage"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      aria-invalid={Boolean(errors.referenceImage)}
                      aria-describedby={errors.referenceImage ? 'reference-image-error' : 'reference-image-help'}
                      onChange={handleReferenceImageChange}
                      className="block min-h-12 w-full rounded-xl border border-espresso/15 bg-soft-white px-3 py-2 text-sm text-espresso file:mr-4 file:rounded-full file:border-0 file:bg-ivory file:px-4 file:py-2 file:text-xs file:font-semibold file:text-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-muted-rose"
                    />
                  </BookingField>

                  {draft.referenceImage ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-espresso/10 bg-ivory/70 px-4 py-3">
                      <span className="flex min-w-0 items-center gap-2 text-sm text-espresso">
                        <ImagePlus size={16} className="shrink-0 text-muted-rose" aria-hidden="true" />
                        <span className="truncate">{draft.referenceImage.name}</span>
                      </span>
                      <button
                        type="button"
                        onClick={removeReferenceImage}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-espresso/65 hover:text-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-muted-rose"
                      >
                        <X size={14} aria-hidden="true" /> Remove image
                      </button>
                    </div>
                  ) : null}

                  <div>
                    <label htmlFor="booking-instructions" className="mb-2 block text-sm font-semibold text-espresso">
                      Special instructions (optional)
                    </label>
                    <textarea
                      id="booking-instructions"
                      name="instructions"
                      rows={5}
                      maxLength={500}
                      value={draft.instructions}
                      onChange={(event) => updateField('instructions', event.currentTarget.value)}
                      placeholder="Share a note for your home visit (up to 500 characters)."
                      className="w-full resize-y rounded-xl border border-espresso/15 bg-soft-white px-4 py-3 text-sm leading-6 text-espresso outline-none transition placeholder:text-espresso/35 focus:border-muted-rose focus:ring-2 focus:ring-muted-rose/15"
                    />
                    <p className="mt-2 text-right text-xs text-espresso/50">{draft.instructions.length}/500</p>
                  </div>
                </div>
              </StepPanel>
            ) : null}

            {step === 5 ? (
              <StepPanel title={stepTitle} description={stepDescription}>
                <BookingReview
                  draft={draft}
                  services={selectedServices}
                  totalPrice={totalPrice}
                  totalDurationMinutes={totalDurationMinutes}
                  onPaymentMethodChange={(paymentMethod) => updateField('paymentMethod', paymentMethod)}
                />
                {settingsLoading ? (
                  <p role="status" className="mt-5 rounded-xl bg-ivory px-4 py-3 text-sm leading-6 text-espresso/70">
                    Checking published business settings before submission…
                  </p>
                ) : null}
                {!settingsLoading && !settingsError && !settings ? (
                  <p role="alert" className="mt-5 rounded-xl border border-red-800/20 bg-red-50 px-4 py-3 text-sm leading-6 text-red-900">
                    Business booking settings have not been published. Requests cannot be submitted until the business settings are saved.
                  </p>
                ) : null}
                {settings && settings.isBookingOpen
                  && (Object.keys(settings.businessHours).length === 0 || settings.serviceAreas.length === 0) ? (
                    <p role="status" className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
                      Working hours or service areas are not fully configured. Your request will remain pending for manual review; no availability is being confirmed.
                    </p>
                  ) : null}
              </StepPanel>
            ) : null}

            <div className="mt-8 flex flex-col-reverse gap-3 border-t border-espresso/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                {step > 0 ? (
                  <Button type="button" variant="ghost" onClick={handleBack} className="w-full sm:w-auto">
                    <ArrowLeft size={15} className="mr-2" aria-hidden="true" /> Back
                  </Button>
                ) : (
                  <p className="text-xs text-espresso/55">Step {step + 1} of {bookingSteps.length}</p>
                )}
              </div>
              {step < 5 ? (
                <Button type="submit" className="w-full gap-2 sm:w-auto">
                  Continue <ArrowRight size={15} aria-hidden="true" />
                </Button>
              ) : (
                <div className="text-right">
                  <Button type="submit" disabled={isSubmitting || !canSubmitRequest} className="w-full gap-2 disabled:cursor-wait disabled:opacity-60 sm:w-auto">
                    {isSubmitting ? 'Sending request…' : 'Send booking request'}
                    {!isSubmitting ? <ArrowRight size={15} aria-hidden="true" /> : null}
                  </Button>
                  <p className="mt-2 text-xs text-espresso/55">Pending request only · no payment taken</p>
                </div>
              )}
            </div>
          </form>
        </div>
      </Container>
    </section>
  )
}
