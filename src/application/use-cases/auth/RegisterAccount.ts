import type { AuthGateway, RegisterUserInput, RegistrationResult } from '../../ports/AuthGateway.js';

export class RegisterAccount {
  constructor(private readonly auth: AuthGateway) {}

  async execute(input: RegisterUserInput): Promise<RegistrationResult> {
    const displayName = input.displayName.trim();
    const email = input.email.trim();
    if (displayName.length < 2) throw new Error('Informe seu nome completo.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Informe um endereço de e-mail válido.');
    }
    if (input.password.length < 8) throw new Error('A senha deve ter pelo menos 8 caracteres.');
    return this.auth.signUp({ displayName, email, password: input.password });
  }
}
