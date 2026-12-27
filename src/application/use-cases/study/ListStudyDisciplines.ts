import type { AuthGateway } from '../../ports/AuthGateway.js';
import type { DisciplineRepository } from '../../ports/QuestionRepository.js';

export class ListStudyDisciplines {
  constructor(
    private readonly disciplines: DisciplineRepository,
    private readonly auth: AuthGateway
  ) {}

  async execute() {
    await this.auth.requireRole('student');
    const disciplines = await this.disciplines.findMany();
    return disciplines.filter((discipline) => discipline.isPublished);
  }
}
