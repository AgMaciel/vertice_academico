import type { AuthGateway } from '../../ports/AuthGateway.js';

export class RequestPasswordReset {
  constructor(private readonly auth: AuthGateway) {}

  async execute(email: string): Promise<void> {
    const normalizedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new Error('Informe um endereço de e-mail válido.');
    }
    return this.auth.requestPasswordReset(normalizedEmail);
  }
}
