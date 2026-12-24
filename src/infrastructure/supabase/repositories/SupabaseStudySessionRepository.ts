import type { StudySessionRepository } from '../../../application/ports/QuestionRepository.js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../database.types.js';
import { throwIfSupabaseError } from '../errors.js';

export class SupabaseStudySessionRepository implements StudySessionRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async start(userId: string): Promise<{ id: string; startedAt: string }> {
    const { data, error } = await this.client
      .from('study_sessions')
      .insert({ user_id: userId })
      .select('id,started_at')
      .single();
    throwIfSupabaseError(error, 'iniciar sessão de estudo');
    if (!data) throw new Error('O Supabase não retornou a sessão de estudo criada.');
    return { id: data.id, startedAt: data.started_at };
  }

  async finish(id: string, userId: string): Promise<void> {
    const { data, error } = await this.client
      .from('study_sessions')
      .update({ finished_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', userId)
      .is('finished_at', null)
      .select('id')
      .maybeSingle();
    throwIfSupabaseError(error, 'encerrar sessão de estudo');
    if (!data) throw new Error('Sessão não encontrada, já encerrada ou não pertence ao usuário autenticado.');
  }
}
