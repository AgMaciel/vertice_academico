import type { StudyQuestionRepository } from '../../../application/ports/QuestionRepository.js';
import type { QuestionFilters, StudyQuestion } from '../../../domain/entities/Question.js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../database.types.js';
import { throwIfSupabaseError } from '../errors.js';
import { mapStudyQuestion } from '../mappers/QuestionMapper.js';

export class SupabaseStudyQuestionRepository implements StudyQuestionRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async findByIdForStudy(id: string): Promise<StudyQuestion | null> {
    const { data, error } = await this.client
      .from('vw_published_questions')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    throwIfSupabaseError(error, 'buscar questão publicada');
    return data ? mapStudyQuestion(data) : null;
  }

  async findForStudy(filters: QuestionFilters = {}): Promise<StudyQuestion[]> {
    let query = this.client.from('vw_published_questions').select('*').order('created_at', { ascending: false });
    if (filters.disciplineId) query = query.eq('discipline_id', filters.disciplineId);
    if (filters.difficulty) query = query.eq('difficulty', filters.difficulty);
    if (filters.type) query = query.eq('question_type', filters.type);

    const { data, error } = await query;
    throwIfSupabaseError(error, 'listar questões publicadas');
    return (data ?? []).map(mapStudyQuestion);
  }
}
