import type { DisciplineRepository } from '../../../application/ports/QuestionRepository.js';
import type { CreateDisciplineInput, Discipline, UpdateDisciplineInput } from '../../../domain/entities/Discipline.js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../database.types.js';
import { throwIfSupabaseError } from '../errors.js';

function mapDiscipline(row: Database['public']['Tables']['disciplines']['Row']): Discipline {
  return {
    id: row.id,
    courseId: row.course_id,
    name: row.name,
    targetAccuracy: row.target_accuracy,
    isPublished: row.is_published,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export class SupabaseDisciplineRepository implements DisciplineRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async findById(id: string): Promise<Discipline | null> {
    const { data, error } = await this.client.from('disciplines').select('*').eq('id', id).maybeSingle();
    throwIfSupabaseError(error, 'buscar disciplina');
    return data ? mapDiscipline(data) : null;
  }

  async findMany(): Promise<Discipline[]> {
    const { data, error } = await this.client.from('disciplines').select('*').order('name');
    throwIfSupabaseError(error, 'listar disciplinas');
    return (data ?? []).map(mapDiscipline);
  }

  async create(input: CreateDisciplineInput): Promise<Discipline> {
    const { data, error } = await this.client
      .from('disciplines')
      .insert({
        id: input.id,
        course_id: input.courseId,
        name: input.name,
        target_accuracy: input.targetAccuracy,
        is_published: input.isPublished
      })
      .select('*')
      .single();
    throwIfSupabaseError(error, 'criar disciplina');
    if (!data) throw new Error('O Supabase não retornou a disciplina criada.');
    return mapDiscipline(data);
  }

  async update(id: string, input: UpdateDisciplineInput): Promise<Discipline> {
    const patch: Database['public']['Tables']['disciplines']['Update'] = {};
    if (input.courseId !== undefined) patch.course_id = input.courseId;
    if (input.name !== undefined) patch.name = input.name;
    if (input.targetAccuracy !== undefined) patch.target_accuracy = input.targetAccuracy;
    if (input.isPublished !== undefined) patch.is_published = input.isPublished;

    const { data, error } = await this.client.from('disciplines').update(patch).eq('id', id).select('*').single();
    throwIfSupabaseError(error, 'atualizar disciplina');
    if (!data) throw new Error('O Supabase não retornou a disciplina atualizada.');
    return mapDiscipline(data);
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.client.from('disciplines').delete().eq('id', id);
    throwIfSupabaseError(error, 'excluir disciplina');
  }
}
