import type { InputHTMLAttributes, ReactNode } from 'react'

type BookingFieldProps = {
  id: string
  label: string
  error?: string
  hint?: string
  children?: ReactNode
  containerClassName?: string
} & InputHTMLAttributes<HTMLInputElement>

export function BookingField({
  id,
  label,
  error,
  hint,
  children,
  containerClassName = '',
  className = '',
  ...inputProps
}: BookingFieldProps) {
  const helpId = `${id}-help`
  const errorId = `${id}-error`
  const describedBy = [hint ? helpId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined

  return (
    <div className={containerClassName}>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-espresso">
        {label}
      </label>
      {children ?? (
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={`min-h-12 w-full rounded-xl border bg-soft-white px-4 py-3 text-sm text-espresso outline-none transition placeholder:text-espresso/35 focus:border-muted-rose focus:ring-2 focus:ring-muted-rose/15 ${
            error ? 'border-red-700' : 'border-espresso/15'
          } ${className}`}
          {...inputProps}
        />
      )}
      {hint ? <p id={helpId} className="mt-2 text-xs leading-5 text-espresso/55">{hint}</p> : null}
      {error ? <p id={errorId} className="mt-2 text-xs font-medium text-red-800">{error}</p> : null}
    </div>
  )
}
