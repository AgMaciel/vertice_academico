import type { AuthGateway } from '../../ports/AuthGateway.js';
import type { StudySessionRepository } from '../../ports/QuestionRepository.js';

export class FinishStudySession {
  constructor(
    private readonly sessions: StudySessionRepository,
    private readonly auth: AuthGateway
  ) {}

  async execute(sessionId: string): Promise<void> {
    const user = await this.auth.requireRole('student');
    if (!sessionId.trim()) throw new Error('O identificador da sessão é obrigatório.');
    await this.sessions.finish(sessionId, user.id);
  }
}
