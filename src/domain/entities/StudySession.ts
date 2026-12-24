import type { StudyQuestion, QuestionFilters } from './Question.js';
import type { UserAnswer } from './UserAnswer.js';

export type StudyStatusFilter = 'all' | 'unanswered' | 'wrong';

export interface StudyQueueFilters extends QuestionFilters {
  status?: StudyStatusFilter;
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
  const answeredIds = new Set(answers.map((answer) => answer.questionId));
  const wrongIds = new Set(answers.filter((answer) => !answer.isCorrect).map((answer) => answer.questionId));

  return questions.filter((question) => {
    if (filters.disciplineId && question.disciplineId !== filters.disciplineId) return false;
    if (filters.difficulty && question.difficulty !== filters.difficulty) return false;
    if (filters.type && question.type !== filters.type) return false;
    if (filters.status === 'unanswered' && answeredIds.has(question.id)) return false;
    if (filters.status === 'wrong' && !wrongIds.has(question.id)) return false;
    return true;
  });
}
