import { describe, expect, it, vi } from 'vitest';
import type { AuthGateway } from '../src/application/ports/AuthGateway.js';
import type { AnswerRepository } from '../src/application/ports/AnswerRepository.js';
import type { StudyQuestionRepository } from '../src/application/ports/QuestionRepository.js';
import type { SubmitAnswerResult } from '../src/domain/entities/UserAnswer.js';
import { SubmitAnswer } from '../src/application/use-cases/study/SubmitAnswer.js';

const studentAuth: AuthGateway = {
  getCurrentUser: async () => ({ id: 'student-1', email: null, role: 'student', displayName: 'Estudante' }),
  requireRole: async () => ({ id: 'student-1', email: null, role: 'student', displayName: 'Estudante' }),
  signIn: async () => ({ id: 'student-1', email: null, role: 'student', displayName: 'Estudante' }),
  signUp: async () => ({ user: null, requiresEmailConfirmation: true }),
  requestPasswordReset: async () => {},
  updatePassword: async () => {},
  signInWithGoogle: async () => {},
  signOut: async () => {}
};

const result: SubmitAnswerResult = {
  answer: {
    id: 'answer-1',
    userId: 'student-1',
    questionId: 'q1',
    disciplineId: 'lgpd',
    difficulty: 'facil',
    selectedOption: 'A',
    isCorrect: true,
    timeSec: 12,
    answeredAt: '2026-01-01T10:00:00.000Z'
  },
  correctOption: 'A',
  explanation: 'Feedback disponível somente após a submissão.'
};

function createUseCase() {
  const questions: StudyQuestionRepository = {
    findByIdForStudy: async (id) => id === 'q1'
      ? {
          id: 'q1',
          disciplineId: 'lgpd',
          type: 'mc',
          difficulty: 'facil',
          source: 'Fonte',
          prompt: 'Enunciado',
          options: { A: 'Correta', B: 'Incorreta' },
          tags: [],
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z'
        }
      : null,
    findForStudy: async () => []
  };
  const submit = vi.fn(async () => result);
  const answers: AnswerRepository = { submit, findByUser: async () => [] };
  return { useCase: new SubmitAnswer(questions, answers, studentAuth), submit };
}

describe('SubmitAnswer', () => {
  it('valida a alternativa e delega a gravação para o repositório', async () => {
    const { useCase, submit } = createUseCase();
    await expect(useCase.execute({ questionId: 'q1', selectedOption: 'A', timeSec: 12 }))
      .resolves.toEqual(result);
    expect(submit).toHaveBeenCalledWith({ questionId: 'q1', selectedOption: 'A', timeSec: 12 });
  });

  it('não tenta gravar alternativa inexistente nem tempo inválido', async () => {
    const { useCase, submit } = createUseCase();
    await expect(useCase.execute({ questionId: 'q1', selectedOption: 'Z', timeSec: 12 }))
      .rejects.toThrow('não pertence à questão');
    await expect(useCase.execute({ questionId: 'q1', selectedOption: 'A', timeSec: -1 }))
      .rejects.toThrow('inteiro não negativo');
    expect(submit).not.toHaveBeenCalled();
  });

  it('não grava questão não publicada ou inexistente', async () => {
    const { useCase, submit } = createUseCase();
    await expect(useCase.execute({ questionId: 'missing', selectedOption: 'A', timeSec: 1 }))
      .rejects.toThrow('não existe ou não está publicada');
    expect(submit).not.toHaveBeenCalled();
  });
});
