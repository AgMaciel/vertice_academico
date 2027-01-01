import type { AuthGateway } from '../../ports/AuthGateway.js';
import type { CourseRepository } from '../../ports/CourseRepository.js';
import type { CreateCourseInput, UpdateCourseInput } from '../../../domain/entities/Course.js';

function validateCourse(input: CreateCourseInput): void {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.id)) {
    throw new Error('Informe um identificador de curso em formato slug.');
  }
  if (!input.title.trim() || !input.category.trim() || !input.description.trim()) {
    throw new Error('Preencha o título, a categoria e a descrição do curso.');
  }
}

export class ManageCourses {
  constructor(
    private readonly courses: CourseRepository,
    private readonly auth: AuthGateway
  ) {}

  async list() {
    await this.auth.requireRole('admin');
    return this.courses.findMany();
  }

  async create(input: CreateCourseInput) {
    await this.auth.requireRole('admin');
    validateCourse(input);
    return this.courses.create(input);
  }

  async update(id: string, input: UpdateCourseInput) {
    await this.auth.requireRole('admin');
    if (!id.trim()) throw new Error('O identificador do curso é obrigatório.');
    const existing = await this.courses.findById(id);
    if (!existing) throw new Error('Curso não encontrado.');
    validateCourse({ ...existing, ...input });
    return this.courses.update(id, input);
  }

  async delete(id: string): Promise<void> {
    await this.auth.requireRole('admin');
    if (!id.trim()) throw new Error('O identificador do curso é obrigatório.');
    await this.courses.delete(id);
  }
}
