import type { AuthGateway } from '../../ports/AuthGateway.js';
import type { DisciplineRepository } from '../../ports/QuestionRepository.js';
import type { CreateDisciplineInput, UpdateDisciplineInput } from '../../../domain/entities/Discipline.js';

function validateDiscipline(input: CreateDisciplineInput): void {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.id) || !input.name.trim()) {
    throw new Error('Informe um identificador em formato slug e o nome da disciplina.');
  }
  if (!Number.isFinite(input.targetAccuracy) || input.targetAccuracy < 10 || input.targetAccuracy > 100) {
    throw new Error('A meta de acurácia deve estar entre 10 e 100.');
  }
}

export class ManageDisciplines {
  constructor(
    private readonly disciplines: DisciplineRepository,
    private readonly auth: AuthGateway
  ) {}

  async list() {
    await this.auth.requireRole('admin');
    return this.disciplines.findMany();
  }

  async create(input: CreateDisciplineInput) {
    await this.auth.requireRole('admin');
    validateDiscipline(input);
    return this.disciplines.create(input);
  }

  async update(id: string, input: UpdateDisciplineInput) {
    await this.auth.requireRole('admin');
    if (!id.trim()) throw new Error('O identificador da disciplina é obrigatório.');
    const existing = await this.disciplines.findById(id);
    if (!existing) throw new Error('Disciplina não encontrada.');
    validateDiscipline({ ...existing, ...input });
    return this.disciplines.update(id, input);
  }

  async delete(id: string): Promise<void> {
    await this.auth.requireRole('admin');
    if (!id.trim()) throw new Error('O identificador da disciplina é obrigatório.');
    await this.disciplines.delete(id);
  }
}
