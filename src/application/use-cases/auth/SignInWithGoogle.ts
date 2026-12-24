import type { AuthGateway } from '../../ports/AuthGateway.js';

export class SignInWithGoogle {
  constructor(private readonly auth: AuthGateway) {}

  execute(): Promise<void> {
    return this.auth.signInWithGoogle();
  }
}
