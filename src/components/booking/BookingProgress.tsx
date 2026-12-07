import { Check } from 'lucide-react'
import { bookingSteps, type BookingStep } from '../../features/booking/types'

type BookingProgressProps = {
  currentStep: BookingStep
}

export function BookingProgress({ currentStep }: BookingProgressProps) {
  return (
    <nav aria-label="Appointment preview progress" className="mb-8">
      <ol className="grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-6 sm:gap-3">
        {bookingSteps.map((label, index) => {
          const isComplete = index < currentStep
          const isCurrent = index === currentStep

          return (
            <li
              key={label}
              aria-current={isCurrent ? 'step' : undefined}
              className="min-w-0"
            >
              <div className={`mb-2 h-1 rounded-full ${isComplete || isCurrent ? 'bg-muted-rose' : 'bg-espresso/10'}`} />
              <div className="flex items-center gap-2">
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                    isComplete || isCurrent ? 'bg-espresso text-soft-white' : 'bg-espresso/10 text-espresso/55'
                  }`}
                >
                  {isComplete ? <Check size={13} aria-hidden="true" /> : index + 1}
                </span>
                <span className={`truncate text-[10px] font-semibold sm:text-xs ${isCurrent ? 'text-espresso' : 'text-espresso/55'}`}>
                  {label}
                </span>
              </div>
            </li>
          )
        })}
      </ol>
      <p className="sr-only" aria-live="polite">
        Step {currentStep + 1} of {bookingSteps.length}: {bookingSteps[currentStep]}
      </p>
    </nav>
  )
}
