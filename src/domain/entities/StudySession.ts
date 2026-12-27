import type { StudyQuestion, QuestionFilters } from './Question.js';
import type { UserAnswer } from './UserAnswer.js';

export type StudyStatusFilter = 'all' | 'unanswered' | 'wrong';

export interface StudyQueueFilters extends QuestionFilters {
  status?: StudyStatusFilter;
  questionLimit?: number;
}

export interface StudySession {
  questionIds: string[];
  currentIndex: number;
  startedAt: string;
}

export function buildStudyQueue(
  questions: StudyQuestion[],
  answers: UserAnswer[],
  filters: StudyQueueFilters = {}
): StudyQuestion[] {
  if (
    filters.questionLimit !== undefined
    && (!Number.isInteger(filters.questionLimit) || filters.questionLimit < 1 || filters.questionLimit > 100)
  ) {
    throw new Error('O limite de questões deve ser um inteiro entre 1 e 100.');
  }

  const answeredIds = new Set(answers.map((answer) => answer.questionId));
  const wrongIds = new Set(answers.filter((answer) => !answer.isCorrect).map((answer) => answer.questionId));

  const queue = questions.filter((question) => {
    if (filters.disciplineId && question.disciplineId !== filters.disciplineId) return false;
    if (filters.difficulty && question.difficulty !== filters.difficulty) return false;
    if (filters.type && question.type !== filters.type) return false;
    if (filters.status === 'unanswered' && answeredIds.has(question.id)) return false;
    if (filters.status === 'wrong' && !wrongIds.has(question.id)) return false;
    return true;
  });

  return filters.questionLimit === undefined ? queue : queue.slice(0, filters.questionLimit);
}
