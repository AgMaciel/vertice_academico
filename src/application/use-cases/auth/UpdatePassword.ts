import type { AuthGateway } from '../../ports/AuthGateway.js';

export class UpdatePassword {
  constructor(private readonly auth: AuthGateway) {}

  async execute(password: string): Promise<void> {
    if (password.length < 8) throw new Error('A senha deve ter pelo menos 8 caracteres.');
    return this.auth.updatePassword(password);
  }
}
