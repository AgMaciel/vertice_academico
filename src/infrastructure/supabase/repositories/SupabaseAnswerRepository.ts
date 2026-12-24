import type { AnswerRepository } from '../../../application/ports/AnswerRepository.js';
import type { SubmitAnswerInput, SubmitAnswerResult, UserAnswer } from '../../../domain/entities/UserAnswer.js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../database.types.js';
import { throwIfSupabaseError } from '../errors.js';
import { mapUserAnswer } from '../mappers/UserAnswerMapper.js';

export class SupabaseAnswerRepository implements AnswerRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async submit(input: SubmitAnswerInput): Promise<SubmitAnswerResult> {
    const { data, error } = await this.client.rpc('submit_answer', {
      p_question_id: input.questionId,
      p_selected_option: input.selectedOption,
      p_time_sec: input.timeSec,
      p_study_session_id: input.studySessionId ?? null
    });
    throwIfSupabaseError(error, 'registrar resposta');
    const row = data?.[0];
    if (!row) throw new Error('O Supabase não retornou o resultado da resposta registrada.');

    return {
      answer: mapUserAnswer({
        id: row.answer_id,
        user_id: row.user_id,
        question_id: row.question_id,
        discipline_id: row.discipline_id,
        difficulty: row.difficulty,
        selected_option: row.selected_option,
        is_correct: row.is_correct,
        time_sec: row.time_sec,
        answered_at: row.answered_at
      }),
      correctOption: row.correct_option,
      explanation: row.explanation
    };
  }

  async findByUser(userId: string): Promise<UserAnswer[]> {
    const { data, error } = await this.client
      .from('user_answers')
      .select('id,user_id,question_id,discipline_id,difficulty,selected_option,is_correct,time_sec,answered_at')
      .eq('user_id', userId)
      .order('answered_at', { ascending: true });
    throwIfSupabaseError(error, 'listar respostas do estudante');
    return (data ?? []).map(mapUserAnswer);
  }
}
