import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ElementType, ReactNode } from 'react'

type ButtonProps = (AnchorHTMLAttributes<HTMLAnchorElement> & ButtonHTMLAttributes<HTMLButtonElement>) & {
  as?: ElementType
  variant?: 'primary' | 'secondary' | 'ghost'
  children: ReactNode
  to?: string
}

export function Button({
  as,
  variant = 'primary',
  className = '',
  children,
  ...props
}: ButtonProps) {
  const Component = as ?? 'button'
  const variantClass = {
    primary: 'border-espresso bg-espresso text-soft-white hover:border-muted-rose hover:bg-muted-rose',
    secondary: 'border-espresso/30 bg-soft-white/70 text-espresso hover:border-espresso hover:bg-soft-white',
    ghost: 'border-transparent bg-transparent text-espresso hover:bg-espresso/5',
  }[variant]

  return (
    <Component
      className={`inline-flex min-h-12 items-center justify-center rounded-full border px-6 py-3 text-sm font-semibold tracking-[0.08em] transition duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-muted-rose focus-visible:ring-offset-4 focus-visible:ring-offset-ivory ${variantClass} ${className}`}
      {...props}
    >
      {children}
    </Component>
  )
}
