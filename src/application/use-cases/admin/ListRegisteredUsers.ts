import type { AuthGateway } from '../../ports/AuthGateway.js';
import type { RegisteredUserRepository } from '../../ports/RegisteredUserRepository.js';

export class ListRegisteredUsers {
  constructor(
    private readonly users: RegisteredUserRepository,
    private readonly auth: AuthGateway
  ) {}

  async execute() {
    await this.auth.requireRole('admin');
    return this.users.findAll();
  }
}
