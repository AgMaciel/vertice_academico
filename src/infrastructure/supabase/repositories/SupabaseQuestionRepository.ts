import type { QuestionRepository } from '../../../application/ports/QuestionRepository.js';
import type { CreateQuestionInput, Question, QuestionFilters, UpdateQuestionInput } from '../../../domain/entities/Question.js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../database.types.js';
import { throwIfSupabaseError } from '../errors.js';
import { mapQuestion, mapQuestionToInsert } from '../mappers/QuestionMapper.js';

export class SupabaseQuestionRepository implements QuestionRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async findById(id: string): Promise<Question | null> {
    const { data, error } = await this.client.from('questions').select('*').eq('id', id).maybeSingle();
    throwIfSupabaseError(error, 'buscar questão');
    return data ? mapQuestion(data) : null;
  }

  async findMany(filters: QuestionFilters = {}): Promise<Question[]> {
    let query = this.client.from('questions').select('*').order('created_at', { ascending: false });
    if (filters.disciplineId) query = query.eq('discipline_id', filters.disciplineId);
    if (filters.difficulty) query = query.eq('difficulty', filters.difficulty);
    if (filters.type) query = query.eq('question_type', filters.type);
    if (filters.isPublished !== undefined) query = query.eq('is_published', filters.isPublished);

    const { data, error } = await query;
    throwIfSupabaseError(error, 'listar questões');
    return (data ?? []).map(mapQuestion);
  }

  async create(input: CreateQuestionInput): Promise<Question> {
    const { data, error } = await this.client
      .from('questions')
      .insert(mapQuestionToInsert(input))
      .select('*')
      .single();
    throwIfSupabaseError(error, 'criar questão');
    if (!data) throw new Error('O Supabase não retornou a questão criada.');
    return mapQuestion(data);
  }

  async createMany(inputs: CreateQuestionInput[]): Promise<Question[]> {
    if (!inputs.length) return [];
    const { data, error } = await this.client
      .from('questions')
      .insert(inputs.map(mapQuestionToInsert))
      .select('*');
    throwIfSupabaseError(error, 'importar questões');
    if (!data || data.length !== inputs.length) {
      throw new Error('O Supabase não retornou todas as questões importadas.');
    }
    return data.map(mapQuestion);
  }

  async update(id: string, input: UpdateQuestionInput): Promise<Question> {
    const patch: Database['public']['Tables']['questions']['Update'] = {};
    if (input.disciplineId !== undefined) patch.discipline_id = input.disciplineId;
    if (input.type !== undefined) patch.question_type = input.type;
    if (input.difficulty !== undefined) patch.difficulty = input.difficulty;
    if (input.source !== undefined) patch.source_ref = input.source;
    if (input.prompt !== undefined) patch.prompt = input.prompt;
    if (input.options !== undefined) patch.options = input.options;
    if (input.correctOption !== undefined) patch.correct_option = input.correctOption;
    if (input.explanation !== undefined) patch.explanation = input.explanation;
    if (input.tags !== undefined) patch.tags = input.tags;
    if (input.isPublished !== undefined) patch.is_published = input.isPublished;

    const { data, error } = await this.client.from('questions').update(patch).eq('id', id).select('*').single();
    throwIfSupabaseError(error, 'atualizar questão');
    if (!data) throw new Error('O Supabase não retornou a questão atualizada.');
    return mapQuestion(data);
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.client.from('questions').delete().eq('id', id);
    throwIfSupabaseError(error, 'excluir questão');
  }
}
