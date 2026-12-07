export type AuthUser = {
  uid: string
  email: string
  fullName: string | null
  phoneNumber: string | null
  photoURL: string | null
  createdAt: string | null
}

export type SignUpCredentials = {
  fullName: string
  email: string
  password: string
}

export type RegistrationCredentials = SignUpCredentials

export type SignInCredentials = {
  email: string
  password: string
}

export interface AuthService {
  subscribe(
    onUser: (user: AuthUser | null) => void,
    onError: (error: unknown) => void,
  ): () => void
  register(credentials: RegistrationCredentials): Promise<AuthUser>
  login(credentials: SignInCredentials): Promise<AuthUser>
  loginWithGoogle(): Promise<AuthUser>
  resetPassword(email: string): Promise<void>
  logout(): Promise<void>
}

export class AuthServiceUnavailableError extends Error {
  constructor() {
    super('Firebase Authentication is not configured. No account or session was created.')
    this.name = 'AuthServiceUnavailableError'
  }
}
