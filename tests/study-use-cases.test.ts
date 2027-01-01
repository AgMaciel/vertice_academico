import { describe, expect, it, vi } from 'vitest';
import type { AuthGateway } from '../src/application/ports/AuthGateway.js';
import type { AnswerRepository } from '../src/application/ports/AnswerRepository.js';
import type { DisciplineRepository, StudyQuestionRepository, StudySessionRepository } from '../src/application/ports/QuestionRepository.js';
import { ListStudyDisciplines } from '../src/application/use-cases/study/ListStudyDisciplines.js';
import { StartStudySession } from '../src/application/use-cases/study/StartStudySession.js';
import type { Discipline } from '../src/domain/entities/Discipline.js';
import type { StudyQuestion } from '../src/domain/entities/Question.js';

const student = { id: 'student-1', email: null, role: 'student' as const, displayName: 'Estudante' };
const auth: AuthGateway = {
  getCurrentUser: async () => student,
  requireRole: async () => student,
  signIn: async () => student,
  signUp: async () => ({ user: null, requiresEmailConfirmation: true }),
  requestPasswordReset: async () => {},
  updatePassword: async () => {},
  signInWithGoogle: async () => {},
  signOut: async () => {}
};

const question = (id: string): StudyQuestion => ({
  id,
  disciplineId: 'lgpd',
  type: 'mc',
  difficulty: 'facil',
  source: 'Material',
  prompt: `Questão ${id}`,
  options: { A: 'Alternativa A', B: 'Alternativa B' },
  tags: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
});

const discipline = (id: string, isPublished: boolean): Discipline => ({
  id,
  courseId: null,
  name: id,
  targetAccuracy: 80,
  isPublished,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
});

describe('study use cases', () => {
  it('lists only published study disciplines for a student', async () => {
    const repository: DisciplineRepository = {
      findById: async () => null,
      findMany: async () => [discipline('visible', true), discipline('draft', false)],
      create: async () => discipline('new', true),
      update: async () => discipline('changed', true),
      delete: async () => {}
    };

    await expect(new ListStudyDisciplines(repository, auth).execute())
      .resolves.toEqual([discipline('visible', true)]);
  });

  it('limits the session queue and creates no session when no questions match', async () => {
    let availableQuestions = [question('q1'), question('q2')];
    const questions: StudyQuestionRepository = {
      findByIdForStudy: async () => null,
      findForStudy: async () => availableQuestions
    };
    const answers: AnswerRepository = {
      submit: async () => { throw new Error('not used'); },
      findByUser: async () => []
    };
    const start = vi.fn(async () => ({ id: 'session-1', startedAt: '2026-01-01T10:00:00.000Z' }));
    const sessions: StudySessionRepository = { start, finish: async () => {} };
    const useCase = new StartStudySession(questions, answers, sessions, auth);

    const started = await useCase.execute({ questionLimit: 1 });
    expect(started.questionIds).toEqual(['q1']);
    expect(start).toHaveBeenCalledOnce();

    availableQuestions = [];
    const empty = await useCase.execute({ questionLimit: 1 });
    expect(empty.id).toBeNull();
    expect(start).toHaveBeenCalledOnce();
  });
});
