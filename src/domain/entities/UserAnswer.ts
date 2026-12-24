import type { Difficulty } from './Question.js';

export interface UserAnswer {
  id: string;
  userId: string;
  questionId: string;
  disciplineId: string;
  difficulty: Difficulty;
  selectedOption: string;
  isCorrect: boolean;
  timeSec: number;
  answeredAt: string;
}

export interface SubmitAnswerInput {
  questionId: string;
  selectedOption: string;
  timeSec: number;
  studySessionId?: string;
}

export interface SubmitAnswerResult {
  answer: UserAnswer;
  correctOption: string;
  explanation: string;
}
