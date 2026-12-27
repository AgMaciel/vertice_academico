import type { RegisteredUserRepository, RegisteredUser } from '../../../application/ports/RegisteredUserRepository.js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../database.types.js';
import { throwIfSupabaseError } from '../errors.js';

export class SupabaseRegisteredUserRepository implements RegisteredUserRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async findAll(): Promise<RegisteredUser[]> {
    const { data, error } = await this.client
      .from('profiles')
      .select('id,display_name,email,role,created_at')
      .order('created_at', { ascending: false });
    throwIfSupabaseError(error, 'listar inscritos');
    return (data ?? []).map((profile) => ({
      id: profile.id,
      displayName: profile.display_name,
      email: profile.email,
      role: profile.role,
      createdAt: profile.created_at
    }));
  }
}
