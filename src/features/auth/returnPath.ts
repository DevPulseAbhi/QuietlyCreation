export function getSafeReturnPath(state: unknown, fallback = '/account') {
  if (typeof state !== 'object' || state === null || !('from' in state)) {
    return fallback
  }

  const destination = state.from
  if (
    typeof destination !== 'string'
    || !destination.startsWith('/')
    || destination.startsWith('//')
    || destination.includes('\\')
    || ['/login', '/register', '/forgot-password'].includes(destination.split(/[?#]/)[0])
  ) {
    return fallback
  }

  return destination
}
