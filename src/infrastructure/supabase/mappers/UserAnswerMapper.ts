import type { UserAnswer } from '../../../domain/entities/UserAnswer.js';
import type { Difficulty } from '../../../domain/entities/Question.js';

export interface UserAnswerRecord {
  id: string;
  user_id: string;
  question_id: string;
  discipline_id: string;
  difficulty: Difficulty;
  selected_option: string;
  is_correct: boolean;
  time_sec: number;
  answered_at: string;
}

export function mapUserAnswer(row: UserAnswerRecord): UserAnswer {
  return {
    id: row.id,
    userId: row.user_id,
    questionId: row.question_id,
    disciplineId: row.discipline_id,
    difficulty: row.difficulty,
    selectedOption: row.selected_option,
    isCorrect: row.is_correct,
    timeSec: row.time_sec,
    answeredAt: row.answered_at
  };
}
