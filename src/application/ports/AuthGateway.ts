export type UserRole = 'admin' | 'student';

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  role: UserRole;
  displayName: string;
}

export interface RegisterUserInput {
  displayName: string;
  email: string;
  password: string;
  areaOfInterest: string;
  acceptedTerms: boolean;
}

export interface RegistrationResult {
  user: AuthenticatedUser | null;
  requiresEmailConfirmation: boolean;
}

export interface AuthGateway {
  getCurrentUser(): Promise<AuthenticatedUser | null>;
  requireRole(role: UserRole): Promise<AuthenticatedUser>;
  signIn(email: string, password: string): Promise<AuthenticatedUser>;
  signUp(input: RegisterUserInput): Promise<RegistrationResult>;
  requestPasswordReset(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;
}
