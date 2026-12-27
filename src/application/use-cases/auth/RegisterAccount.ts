import type { AuthGateway, RegisterUserInput, RegistrationResult } from '../../ports/AuthGateway.js';

export class RegisterAccount {
  constructor(private readonly auth: AuthGateway) {}

  async execute(input: RegisterUserInput): Promise<RegistrationResult> {
    const displayName = input.displayName.trim();
    const email = input.email.trim();
    const areaOfInterest = input.areaOfInterest.trim();
    if (displayName.length < 2) throw new Error('Informe seu nome completo.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Informe um endereço de e-mail válido.');
    }
    if (input.password.length < 8) throw new Error('A senha deve ter pelo menos 8 caracteres.');
    if (!areaOfInterest) throw new Error('Selecione sua área principal.');
    if (!input.acceptedTerms) throw new Error('É necessário aceitar os Termos de Uso e o tratamento de dados conforme a LGPD.');
    return this.auth.signUp({ displayName, email, password: input.password, areaOfInterest, acceptedTerms: true });
  }
}
