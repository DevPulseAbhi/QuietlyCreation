import type { ReactNode } from 'react'

type AuthFieldProps = {
  id: string
  label: string
  error?: string
  hint?: string
  children: ReactNode
}

export function AuthField({ id, label, error, hint, children }: AuthFieldProps) {
  const hintId = `${id}-hint`
  const errorId = `${id}-error`

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-espresso">{label}</label>
      {children}
      {hint ? <p id={hintId} className="mt-2 text-xs leading-5 text-espresso/55">{hint}</p> : null}
      {error ? <p id={errorId} className="mt-2 text-xs font-medium text-red-800">{error}</p> : null}
    </div>
  )
}

export function authInputClassName(hasError = false) {
  return `min-h-12 w-full rounded-xl border bg-soft-white px-4 py-3 text-sm text-espresso outline-none transition placeholder:text-espresso/35 focus:border-muted-rose focus:ring-2 focus:ring-muted-rose/15 ${
    hasError ? 'border-red-700' : 'border-espresso/15'
  }`
}
