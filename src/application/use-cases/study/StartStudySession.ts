import type { AuthGateway } from '../../ports/AuthGateway.js';
import type { AnswerRepository } from '../../ports/AnswerRepository.js';
import type { StudyQuestionRepository, StudySessionRepository } from '../../ports/QuestionRepository.js';
import type { StudyQueueFilters } from '../../../domain/entities/StudySession.js';
import { buildStudyQueue } from '../../../domain/entities/StudySession.js';

export class StartStudySession {
  constructor(
    private readonly questions: StudyQuestionRepository,
    private readonly answers: AnswerRepository,
    private readonly sessions: StudySessionRepository,
    private readonly auth: AuthGateway
  ) {}

  async execute(filters: StudyQueueFilters = {}) {
    const user = await this.auth.requireRole('student');
    const [questions, answers] = await Promise.all([
      this.questions.findForStudy({ ...filters, isPublished: true }),
      this.answers.findByUser(user.id)
    ]);
    const queue = buildStudyQueue(questions, answers, filters);
    const session = queue.length ? await this.sessions.start(user.id) : null;

    return {
      id: session?.id ?? null,
      userId: user.id,
      startedAt: session?.startedAt ?? null,
      questionIds: queue.map((question) => question.id),
      questions: queue
    };
  }
}
