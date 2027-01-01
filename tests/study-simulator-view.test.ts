import { describe, expect, it } from 'vitest';
import type { Discipline } from '../src/domain/entities/Discipline.js';
import type { StudyQuestion } from '../src/domain/entities/Question.js';
import {
  renderStudyQuestion,
  renderStudySetup,
  type ActiveStudyRun
} from '../src/presentation/study/StudySimulatorView.js';

const question: StudyQuestion = {
  id: 'q1',
  disciplineId: 'lgpd',
  type: 'mc',
  difficulty: 'medio',
  source: 'Material',
  prompt: '<script>questao</script>',
  options: {
    A: '<img src=x onerror=alert(1)>',
    B: 'Alternativa correta'
  },
  tags: ['Fundamentos'],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

const discipline: Discipline = {
  id: 'lgpd',
  courseId: null,
  name: 'LGPD',
  targetAccuracy: 80,
  isPublished: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

const run: ActiveStudyRun = {
  userId: 'student-1',
  sessionId: 'session-1',
  startedAt: '2026-01-01T10:00:00.000Z',
  disciplineName: 'LGPD',
  questions: [question],
  currentIndex: 0,
  outcomes: {},
  elapsedSeconds: {},
  selectedOptions: {}
};

describe('StudySimulatorView', () => {
  it('renders session filters and escapes question content without exposing feedback', () => {
    const setup = renderStudySetup([discipline]);
    const recommendedSetup = renderStudySetup([discipline], 'lgpd', '', 'wrong');
    const questionView = renderStudyQuestion(run, '', 0);

    expect(setup).toContain('Quantidade de questões');
    expect(setup).toContain('Ainda não respondidas');
    expect(recommendedSetup).toContain('<option value="lgpd" selected>');
    expect(recommendedSetup).toContain('<option value="wrong" selected>');
    expect(questionView).toContain('&lt;script&gt;questao&lt;/script&gt;');
    expect(questionView).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(questionView).not.toContain('Resposta correta');
  });

  it('shows server-validated feedback only after an answer is submitted', () => {
    const answeredRun: ActiveStudyRun = {
      ...run,
      outcomes: {
        q1: {
          status: 'incorrect',
          selectedOption: 'A',
          correctOption: 'B',
          explanation: 'Revealed after submission.'
        }
      }
    };

    const html = renderStudyQuestion(answeredRun, 'A', 12);

    expect(html).toContain('Resposta incorreta · correta: B');
    expect(html).toContain('Revealed after submission.');
    expect(html).not.toContain('data-action="submit"');
  });

  it('renders live partial accuracy and a shortened session ID in the session map', () => {
    const answeredRun: ActiveStudyRun = {
      ...run,
      sessionId: 'session-123456',
      outcomes: {
        q1: {
          status: 'correct',
          selectedOption: 'B',
          correctOption: 'B',
          explanation: ''
        }
      }
    };

    const html = renderStudyQuestion(answeredRun, 'B', 12);

    expect(html).toContain('Acertos parciais');
    expect(html).toContain('1 / 1 (100%)');
    expect(html).toContain('#session');
  });
});
