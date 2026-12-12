import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

type DatePickerProps = {
  value: string
  today: string
  unavailableDates: string[]
  onChange: (date: string) => void
}

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function DatePicker({ value, today, unavailableDates, onChange }: DatePickerProps) {
  const initialDate = value ? new Date(`${value}T12:00:00`) : new Date(`${today}T12:00:00`)
  const [visibleMonth, setVisibleMonth] = useState(() => new Date(initialDate.getFullYear(), initialDate.getMonth(), 1))
  const monthStart = useMemo(() => new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1), [visibleMonth])
  const daysInMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate()
  const leadingDays = monthStart.getDay()
  const minMonth = new Date(`${today}T12:00:00`)
  const canGoPrevious = visibleMonth.getFullYear() > minMonth.getFullYear()
    || (visibleMonth.getFullYear() === minMonth.getFullYear() && visibleMonth.getMonth() > minMonth.getMonth())

  useEffect(() => {
    if (!value) return
    const selected = new Date(`${value}T12:00:00`)
    setVisibleMonth((current) => current.getFullYear() === selected.getFullYear() && current.getMonth() === selected.getMonth()
      ? current
      : new Date(selected.getFullYear(), selected.getMonth(), 1))
  }, [value])

  function moveMonth(delta: number) {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1))
  }

  return (
    <div className="max-w-xl rounded-[1.75rem] border border-espresso/10 bg-soft-white p-4 shadow-soft sm:p-6" aria-label="Choose a preferred visit date">
      <div className="flex items-center justify-between gap-3">
        <button type="button" aria-label="Previous month" disabled={!canGoPrevious} onClick={() => moveMonth(-1)} className="grid h-10 w-10 place-items-center rounded-full border border-espresso/10 text-espresso transition hover:border-muted-rose/40 hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-30">
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <div aria-live="polite" className="text-center">
          <p className="font-heading text-2xl text-espresso">{visibleMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</p>
          <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.13em] text-espresso/45">Choose a day that suits you</p>
        </div>
        <button type="button" aria-label="Next month" onClick={() => moveMonth(1)} className="grid h-10 w-10 place-items-center rounded-full border border-espresso/10 text-espresso transition hover:border-muted-rose/40 hover:bg-ivory">
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="mt-5 grid grid-cols-7 gap-1.5 sm:gap-2" role="group" aria-label="Calendar dates">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day, index) => (
          <span key={day} aria-label={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][index]} className="grid h-8 place-items-center text-[10px] font-bold uppercase tracking-wide text-espresso/45">{day}</span>
        ))}
        {Array.from({ length: leadingDays }, (_, index) => <span key={`empty-${index}`} aria-hidden="true" />)}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const day = index + 1
          const key = dateKey(visibleMonth.getFullYear(), visibleMonth.getMonth(), day)
          const isPast = key < today
          const isUnavailable = unavailableDates.includes(key)
          const isDisabled = isPast || isUnavailable
          const isSelected = value === key
          const isToday = today === key
          return (
            <button
              key={key}
              type="button"
              aria-label={`${visibleMonth.toLocaleDateString(undefined, { month: 'long' })} ${day}${isUnavailable ? ', unavailable' : ''}${isPast ? ', past date' : ''}`}
              aria-pressed={isSelected}
              disabled={isDisabled}
              onClick={() => onChange(key)}
              className={`group relative grid aspect-square min-h-9 place-items-center rounded-xl text-sm font-medium transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-muted-rose focus-visible:ring-offset-2 sm:rounded-2xl ${
                isSelected ? 'bg-espresso font-semibold text-soft-white shadow-soft' : isDisabled ? 'cursor-not-allowed bg-ivory/50 text-espresso/25 line-through' : 'text-espresso hover:-translate-y-0.5 hover:bg-beige/45'
              } ${isToday && !isSelected ? 'ring-1 ring-muted-rose/50' : ''}`}
            >
              {day}
              {isUnavailable && !isPast ? <span aria-hidden="true" className="absolute bottom-1 h-1 w-1 rounded-full bg-rose" /> : null}
            </button>
          )
        })}
      </div>
      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-espresso/10 pt-4 text-[10px] text-espresso/55">
        <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-espresso" /> Selected</span>
        <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full ring-1 ring-muted-rose/50" /> Today</span>
        <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-ivory" /> Unavailable dates are dimmed</span>
      </div>
    </div>
  )
}
