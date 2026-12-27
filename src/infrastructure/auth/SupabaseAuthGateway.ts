import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AuthGateway,
  AuthenticatedUser,
  RegisterUserInput,
  RegistrationResult,
  UserRole
} from '../../application/ports/AuthGateway.js';
import type { Database } from '../supabase/database.types.js';

export class SupabaseAuthGateway implements AuthGateway {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async getCurrentUser(): Promise<AuthenticatedUser | null> {
    const { data, error } = await this.client.auth.getUser();
    if (error?.name === 'AuthSessionMissingError') return null;
    if (error) throw new Error(`Falha ao consultar sessão: ${error.message}`);
    if (!data.user) return null;

    const { data: profile, error: profileError } = await this.client
      .from('profiles')
      .select('role,display_name')
      .eq('id', data.user.id)
      .maybeSingle();
    if (profileError) throw new Error(`Falha ao consultar perfil: ${profileError.message}`);
    if (!profile) throw new Error('O perfil do usuário autenticado não foi encontrado.');

    return {
      id: data.user.id,
      email: data.user.email ?? null,
      role: profile.role,
      displayName: profile.display_name || data.user.email || 'Estudante'
    };
  }

  async requireRole(role: UserRole): Promise<AuthenticatedUser> {
    const user = await this.getCurrentUser();
    if (!user) throw new Error('Autenticação obrigatória.');
    if (user.role !== role) throw new Error(`Acesso restrito ao papel ${role}.`);
    return user;
  }

  async signIn(email: string, password: string): Promise<AuthenticatedUser> {
    const { error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    const user = await this.getCurrentUser();
    if (!user) throw new Error('A autenticação foi concluída, mas a sessão não está disponível.');
    return user;
  }

  async signUp(input: RegisterUserInput): Promise<RegistrationResult> {
    const { data, error } = await this.client.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: {
          name: input.displayName,
          area_of_interest: input.areaOfInterest,
          terms_accepted_at: new Date().toISOString()
        }
      }
    });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('O Supabase não retornou o usuário criado.');

    return {
      user: data.session ? await this.getCurrentUser() : null,
      requiresEmailConfirmation: data.session === null
    };
  }

  async requestPasswordReset(email: string): Promise<void> {
    const { error } = await this.client.auth.resetPasswordForEmail(email, {
      redirectTo: `${globalThis.location.origin}/?flow=recovery`
    });
    if (error) throw new Error(error.message);
  }

  async updatePassword(password: string): Promise<void> {
    const { error } = await this.client.auth.updateUser({ password });
    if (error) throw new Error(error.message);
  }

  async signInWithGoogle(): Promise<void> {
    const { error } = await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: globalThis.location.origin }
    });
    if (error) throw new Error(error.message);
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut();
    if (error) throw new Error(error.message);
  }
}
