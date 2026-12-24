import type { AuthGateway } from '../../ports/AuthGateway.js';
import type { QuestionRepository } from '../../ports/QuestionRepository.js';
import type { CreateQuestionInput, Question, QuestionFilters, UpdateQuestionInput } from '../../../domain/entities/Question.js';
import { validateQuestion } from '../../../domain/entities/Question.js';

export class ManageQuestions {
  constructor(
    private readonly questions: QuestionRepository,
    private readonly auth: AuthGateway
  ) {}

  async list(filters?: QuestionFilters): Promise<Question[]> {
    await this.auth.requireRole('admin');
    return this.questions.findMany(filters);
  }

  async create(input: CreateQuestionInput): Promise<Question> {
    await this.auth.requireRole('admin');
    validateQuestion(input);
    return this.questions.create(input);
  }

  async update(id: string, input: UpdateQuestionInput): Promise<Question> {
    await this.auth.requireRole('admin');
    if (!id.trim()) throw new Error('O identificador da questão é obrigatório.');
    const existing = await this.questions.findById(id);
    if (!existing) throw new Error('Questão não encontrada.');
    validateQuestion({ ...existing, ...input, id });
    return this.questions.update(id, input);
  }

  async delete(id: string): Promise<void> {
    await this.auth.requireRole('admin');
    if (!id.trim()) throw new Error('O identificador da questão é obrigatório.');
    await this.questions.delete(id);
  }
}
