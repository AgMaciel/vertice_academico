import type { AuthGateway } from '../../ports/AuthGateway.js';

export class SignOut {
  constructor(private readonly auth: AuthGateway) {}

  execute(): Promise<void> {
    return this.auth.signOut();
  }
}
