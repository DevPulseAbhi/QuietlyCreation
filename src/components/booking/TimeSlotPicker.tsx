import { useMemo } from 'react'
import { Clock3 } from 'lucide-react'
import type { PublicBusinessSettings } from '../../features/firestore/firestoreService'

type TimeSlotPickerProps = {
  date: string
  today: string
  value: string
  durationMinutes: number | null
  settings: PublicBusinessSettings | null
  onChange: (time: string) => void
}

type Slot = { time: string; state: 'available' | 'unavailable' | 'preference' }

function clock(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

function configuredWindow(value: string | undefined) {
  const match = value && /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/.exec(value)
  if (!match) return null
  const start = Number(match[1]) * 60 + Number(match[2])
  const end = Number(match[3]) * 60 + Number(match[4])
  return end > start ? { start, end } : null
}

function weekdayForDate(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase()
}

export function TimeSlotPicker({ date, today, value, durationMinutes, settings, onChange }: TimeSlotPickerProps) {
  const slots = useMemo<Slot[]>(() => {
    if (!date) return []
    const weekday = weekdayForDate(date)
    const window = configuredWindow(settings?.businessHours[weekday])
    const configuredTimes = settings?.availableTimes ?? []
    const candidates = configuredTimes.length
      ? [...new Set(configuredTimes)].sort()
      : window
        ? Array.from({ length: Math.ceil((window.end - window.start) / 30) }, (_, index) => window.start + index * 30)
          .filter((minute) => minute < window.end && (durationMinutes === null || minute + durationMinutes <= window.end))
          .map(clock)
        : Array.from({ length: 48 }, (_, index) => clock(index * 30))

    return candidates.map((time) => {
      const minute = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
      const outOfHours = Boolean(window && (minute < window.start || minute >= window.end
        || (durationMinutes !== null && minute + durationMinutes > window.end)))
      const isUnavailable = outOfHours || (settings?.unavailableTimes ?? []).includes(`${date}T${time}`)
        || (date === today && time <= new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()))
      return { time, state: isUnavailable ? 'unavailable' : window || configuredTimes.length ? 'available' : 'preference' }
    })
  }, [date, durationMinutes, settings, today])

  if (!date) {
    return <p role="status" className="rounded-2xl bg-ivory p-5 text-sm text-espresso/60">Choose a date first to see time preferences.</p>
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-espresso">Choose a preferred time</p>
        <span className="inline-flex items-center gap-1.5 text-[10px] text-espresso/50"><Clock3 size={13} className="text-muted-rose" aria-hidden="true" /> Request only · not reserved</span>
      </div>
      {settings?.availableTimes.length ? <p className="mb-4 text-xs leading-5 text-espresso/55">Times configured by Quietly Creation. Your request still needs confirmation.</p>
        : settings?.businessHours[weekdayForDate(date)]
          ? <p className="mb-4 text-xs leading-5 text-espresso/55">Time preferences based on configured business hours. Your request still needs confirmation.</p>
          : <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-950">Hours are not configured for this day. You can still choose a preferred time for manual review.</p>}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6" role="group" aria-label="Preferred time choices">
        {slots.map(({ time, state }) => {
          const selected = time === value
          return (
            <button
              key={time}
              type="button"
              disabled={state === 'unavailable'}
              aria-pressed={selected}
              aria-label={`${time}, ${state}${selected ? ', selected' : ''}`}
              onClick={() => onChange(time)}
              className={`min-h-12 rounded-xl border px-2 py-2 text-sm font-semibold tabular-nums transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-muted-rose focus-visible:ring-offset-2 ${
                selected ? 'border-espresso bg-espresso text-soft-white shadow-soft' : state === 'unavailable' ? 'cursor-not-allowed border-espresso/5 bg-ivory/50 text-espresso/25 line-through' : state === 'available' ? 'border-emerald-900/15 bg-emerald-50/70 text-espresso hover:-translate-y-0.5 hover:border-emerald-900/30' : 'border-espresso/10 bg-soft-white text-espresso/75 hover:-translate-y-0.5 hover:border-muted-rose/40 hover:bg-ivory'
              }`}
            >
              {time}
            </button>
          )
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[10px] text-espresso/55">
        <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-emerald-100 ring-1 ring-emerald-900/20" /> Requestable preference</span>
        <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-espresso" /> Selected</span>
        <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-ivory" /> Unavailable / past times are dimmed</span>
      </div>
    </div>
  )
}
