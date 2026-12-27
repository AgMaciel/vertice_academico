import { describe, expect, it, vi } from 'vitest';
import type { AuthGateway, AuthenticatedUser, RegisterUserInput } from '../src/application/ports/AuthGateway.js';
import { RegisterAccount } from '../src/application/use-cases/auth/RegisterAccount.js';
import { RequestPasswordReset } from '../src/application/use-cases/auth/RequestPasswordReset.js';
import { SignIn } from '../src/application/use-cases/auth/SignIn.js';
import { UpdatePassword } from '../src/application/use-cases/auth/UpdatePassword.js';

const user: AuthenticatedUser = {
  id: 'student-1',
  email: 'student@example.test',
  role: 'student',
  displayName: 'Estudante'
};

function createAuthGateway() {
  const signIn = vi.fn(async () => user);
  const signUp = vi.fn(async (_input: RegisterUserInput) => ({
    user,
    requiresEmailConfirmation: false
  }));
  const requestPasswordReset = vi.fn(async () => {});
  const updatePassword = vi.fn(async () => {});
  const auth: AuthGateway = {
    getCurrentUser: async () => user,
    requireRole: async () => user,
    signIn,
    signUp,
    requestPasswordReset,
    updatePassword,
    signInWithGoogle: async () => {},
    signOut: async () => {}
  };
  return { auth, signIn, signUp, requestPasswordReset, updatePassword };
}

describe('auth use cases', () => {
  it('normalizes e-mail before signing in and rejects invalid credentials before calling the gateway', async () => {
    const { auth, signIn } = createAuthGateway();
    await expect(new SignIn(auth).execute(' student@example.test ', 'secret'))
      .resolves.toEqual(user);
    expect(signIn).toHaveBeenCalledWith('student@example.test', 'secret');
    await expect(new SignIn(auth).execute('invalid-email', 'secret'))
      .rejects.toThrow('endereço de e-mail válido');
    expect(signIn).toHaveBeenCalledTimes(1);
  });

  it('creates only student registrations after validating name, e-mail and password', async () => {
    const { auth, signUp } = createAuthGateway();
    await new RegisterAccount(auth).execute({
      displayName: '  Estudante  ',
      email: ' student@example.test ',
      password: 'secure-password',
      areaOfInterest: 'Engenharia de Software',
      acceptedTerms: true
    });
    expect(signUp).toHaveBeenCalledWith({
      displayName: 'Estudante',
      email: 'student@example.test',
      password: 'secure-password',
      areaOfInterest: 'Engenharia de Software',
      acceptedTerms: true
    });
    await expect(new RegisterAccount(auth).execute({
      displayName: 'A',
      email: 'student@example.test',
      password: 'secure-password',
      areaOfInterest: 'Engenharia de Software',
      acceptedTerms: true
    })).rejects.toThrow('nome completo');
    await expect(new RegisterAccount(auth).execute({
      displayName: 'Estudante',
      email: 'student@example.test',
      password: 'short',
      areaOfInterest: 'Engenharia de Software',
      acceptedTerms: true
    })).rejects.toThrow('pelo menos 8 caracteres');
    await expect(new RegisterAccount(auth).execute({
      displayName: 'Estudante',
      email: 'student@example.test',
      password: 'secure-password',
      areaOfInterest: '',
      acceptedTerms: true
    })).rejects.toThrow('área principal');
    await expect(new RegisterAccount(auth).execute({
      displayName: 'Estudante',
      email: 'student@example.test',
      password: 'secure-password',
      areaOfInterest: 'Direito',
      acceptedTerms: false
    })).rejects.toThrow('LGPD');
    expect(signUp).toHaveBeenCalledTimes(1);
  });

  it('validates reset e-mail and new password before calling the gateway', async () => {
    const { auth, requestPasswordReset, updatePassword } = createAuthGateway();
    await expect(new RequestPasswordReset(auth).execute('invalid')).rejects.toThrow('e-mail válido');
    await expect(new UpdatePassword(auth).execute('short')).rejects.toThrow('pelo menos 8 caracteres');
    expect(requestPasswordReset).not.toHaveBeenCalled();
    expect(updatePassword).not.toHaveBeenCalled();
  });
});
