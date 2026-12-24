import type { AuthGateway, AuthenticatedUser } from '../../ports/AuthGateway.js';

function validateEmail(email: string): string {
  const normalized = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('Informe um endereço de e-mail válido.');
  }
  return normalized;
}

export class SignIn {
  constructor(private readonly auth: AuthGateway) {}

  async execute(email: string, password: string): Promise<AuthenticatedUser> {
    const normalizedEmail = validateEmail(email);
    if (!password) throw new Error('Informe sua senha.');
    return this.auth.signIn(normalizedEmail, password);
  }
}
