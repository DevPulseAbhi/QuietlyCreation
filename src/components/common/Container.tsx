import type { ElementType, HTMLAttributes } from 'react'

type ContainerProps = HTMLAttributes<HTMLElement> & {
  as?: ElementType
  size?: 'narrow' | 'standard' | 'wide'
}

export function Container({
  as,
  size = 'standard',
  className = '',
  ...props
}: ContainerProps) {
  const Component = as ?? 'div'
  const sizeClass = {
    narrow: 'max-w-5xl',
    standard: 'max-w-7xl',
    wide: 'max-w-[90rem]',
  }[size]

  return (
    <Component
      className={`mx-auto w-full px-5 sm:px-8 lg:px-12 ${sizeClass} ${className}`}
      {...props}
    />
  )
}
