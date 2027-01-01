import { describe, expect, it } from 'vitest';
import { buildStudyQueue } from '../src/domain/entities/StudySession.js';
import type { Discipline } from '../src/domain/entities/Discipline.js';
import { validateQuestion, type CreateQuestionInput, type StudyQuestion } from '../src/domain/entities/Question.js';
import type { UserAnswer } from '../src/domain/entities/UserAnswer.js';
import {
  calculateDisciplineStats,
  calculateTimeSeries,
  computeDescriptiveStats
} from '../src/domain/services/CalculatePerformance.js';

const question = (id: string, difficulty: StudyQuestion['difficulty'] = 'facil'): StudyQuestion => ({
  id,
  disciplineId: 'lgpd',
  type: 'mc',
  difficulty,
  source: 'Material de estudo',
  prompt: `Questão ${id}`,
  options: { A: 'Alternativa A', B: 'Alternativa B' },
  tags: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
});

const answer = (
  id: string,
  questionId: string,
  isCorrect: boolean,
  timeSec: number,
  answeredAt: string
): UserAnswer => ({
  id,
  userId: 'student-1',
  questionId,
  disciplineId: 'lgpd',
  difficulty: 'facil',
  selectedOption: isCorrect ? 'A' : 'B',
  isCorrect,
  timeSec,
  answeredAt
});

const discipline: Discipline = {
  id: 'lgpd',
  courseId: null,
  name: 'LGPD',
  targetAccuracy: 80,
  isPublished: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

describe('computeDescriptiveStats', () => {
  it('retorna null para uma amostra vazia e calcula média, mediana e desvio populacional', () => {
    expect(computeDescriptiveStats([])).toEqual({ mean: null, median: null, stdDev: null });
    expect(computeDescriptiveStats([4, 1, 3, 2])).toEqual({ mean: 2.5, median: 2.5, stdDev: Math.sqrt(1.25) });
  });

  it('não modifica a amostra e rejeita valores não finitos', () => {
    const values = [3, 1, 2];
    computeDescriptiveStats(values);
    expect(values).toEqual([3, 1, 2]);
    expect(() => computeDescriptiveStats([Number.NaN])).toThrow('números finitos');
  });
});

describe('buildStudyQueue', () => {
  it('filtra questões não respondidas e questões com erro registrado', () => {
    const questions = [question('q1'), question('q2', 'medio'), question('q3')];
    const answers = [answer('a1', 'q1', false, 10, '2026-01-01T10:00:00Z')];

    expect(buildStudyQueue(questions, answers, { status: 'unanswered' }).map((item) => item.id))
      .toEqual(['q2', 'q3']);
    expect(buildStudyQueue(questions, answers, { status: 'wrong', difficulty: 'facil' }).map((item) => item.id))
      .toEqual(['q1']);
  });

  it('limita o tamanho da fila após aplicar os filtros e valida o limite', () => {
    const questions = [question('q1'), question('q2'), question('q3')];

    expect(buildStudyQueue(questions, [], { questionLimit: 2 }).map((item) => item.id))
      .toEqual(['q1', 'q2']);
    expect(() => buildStudyQueue(questions, [], { questionLimit: 0 }))
      .toThrow('inteiro entre 1 e 100');
  });
});

describe('validateQuestion', () => {
  const validQuestion: CreateQuestionInput = {
    id: 'QST-001',
    disciplineId: 'lgpd',
    type: 'mc',
    difficulty: 'medio',
    source: 'Material autorizado',
    prompt: 'Qual alternativa está correta?',
    options: { A: 'Primeira', B: 'Segunda' },
    correctOption: 'A',
    explanation: '',
    tags: [],
    isPublished: false
  };

  it('aceita questão válida e exige gabarito correspondente a uma alternativa', () => {
    expect(() => validateQuestion(validQuestion)).not.toThrow();
    expect(() => validateQuestion({ ...validQuestion, correctOption: 'C' }))
      .toThrow('gabarito deve corresponder');
  });

  it('exige exatamente duas opções em verdadeiro ou falso e rejeita chaves inválidas', () => {
    expect(() => validateQuestion({
      ...validQuestion,
      type: 'tf',
      options: { A: 'Verdadeiro', B: 'Falso', C: 'Talvez' }
    })).toThrow('exatamente duas');
    expect(() => validateQuestion({
      ...validQuestion,
      options: Object.fromEntries([['A', 'Primeira'], ['__proto__', 'Segunda']])
    })).toThrow('chaves válidas');
  });
});

describe('analytics domain services', () => {
  it('agrega acurácia por disciplina e ordena a série por data', () => {
    const answers = [
      answer('a1', 'q1', true, 20, '2026-01-02T10:00:00Z'),
      answer('a2', 'q2', false, 40, '2026-01-01T10:00:00Z')
    ];

    expect(calculateDisciplineStats([discipline], answers)[0]).toMatchObject({
      totalAttempts: 2,
      correctAttempts: 1,
      accuracyPct: 50,
      avgTimeSec: 30
    });
    expect(calculateTimeSeries(answers).map((point) => point.date)).toEqual(['2026-01-01', '2026-01-02']);
  });
});
