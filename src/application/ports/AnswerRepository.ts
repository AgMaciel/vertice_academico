import type { SubmitAnswerInput, SubmitAnswerResult, UserAnswer } from '../../domain/entities/UserAnswer.js';

export interface AnswerRepository {
  submit(input: SubmitAnswerInput): Promise<SubmitAnswerResult>;
  findByUser(userId: string): Promise<UserAnswer[]>;
}
