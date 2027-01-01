import { describe, expect, it, vi } from 'vitest';
import type { AuthGateway, AuthenticatedUser } from '../src/application/ports/AuthGateway.js';
import type { DisciplineRepository, QuestionRepository } from '../src/application/ports/QuestionRepository.js';
import type { RegisteredUserRepository } from '../src/application/ports/RegisteredUserRepository.js';
import type { CourseRepository } from '../src/application/ports/CourseRepository.js';
import type { CreateCourseInput } from '../src/domain/entities/Course.js';
import type { Question } from '../src/domain/entities/Question.js';
import { ManageCourses } from '../src/application/use-cases/admin/ManageCourses.js';
import { ManageDisciplines } from '../src/application/use-cases/admin/ManageDisciplines.js';
import { ListRegisteredUsers } from '../src/application/use-cases/admin/ListRegisteredUsers.js';
import { ManageQuestions } from '../src/application/use-cases/admin/ManageQuestions.js';

const student: AuthenticatedUser = {
  id: 'student-1',
  email: 'student@example.test',
  role: 'student',
  displayName: 'Estudante'
};

const question: Question = {
  id: 'QST-001',
  disciplineId: 'lgpd',
  type: 'mc',
  difficulty: 'medio',
  source: 'Material autorizado',
  prompt: 'Enunciado',
  options: { A: 'A', B: 'B' },
  correctOption: 'A',
  explanation: '',
  tags: [],
  isPublished: false,
  createdAt: '',
  updatedAt: ''
};

const auth: AuthGateway = {
  getCurrentUser: async () => student,
  requireRole: async (role) => {
    if (student.role !== role) throw new Error('Acesso restrito a administradores.');
    return student;
  },
  signIn: async () => student,
  signUp: async () => ({ user: student, requiresEmailConfirmation: false }),
  requestPasswordReset: async () => {},
  updatePassword: async () => {},
  signInWithGoogle: async () => {},
  signOut: async () => {}
};

describe('admin use cases', () => {
  it('requires an administrator before listing registered users', async () => {
    const findAll = vi.fn(async () => []);
    const repository: RegisteredUserRepository = { findAll };

    await expect(new ListRegisteredUsers(repository, auth).execute())
      .rejects.toThrow('Acesso restrito');
    expect(findAll).not.toHaveBeenCalled();
  });

  it('validates a complete batch before issuing one bulk repository call', async () => {
    const createMany = vi.fn(async (inputs: typeof question[]) =>
      inputs.map((input) => ({ ...input, createdAt: '', updatedAt: '' })));
    const adminAuth: AuthGateway = {
      ...auth,
      requireRole: async () => ({ ...student, role: 'admin' })
    };
    const repository: QuestionRepository = {
      findById: async () => null,
      findMany: async () => [],
      create: async (input) => ({ ...input, createdAt: '', updatedAt: '' }),
      createMany,
      update: async (id) => ({ ...question, id }),
      delete: async () => {}
    };
    const manageQuestions = new ManageQuestions(repository, adminAuth);

    await expect(manageQuestions.createMany([question])).resolves.toHaveLength(1);
    await expect(manageQuestions.createMany([{ ...question, correctOption: 'Z' }]))
      .rejects.toThrow('gabarito');
    await expect(manageQuestions.createMany([question, question]))
      .rejects.toThrow('repetido');
    expect(createMany).toHaveBeenCalledTimes(1);
  });

  it('denies student access before querying question or discipline repositories', async () => {
    const findQuestions = vi.fn(async () => []);
    const findDisciplines = vi.fn(async () => []);
    const questions: QuestionRepository = {
      findById: async () => null,
      findMany: findQuestions,
      create: async (input) => ({ ...input, createdAt: '', updatedAt: '' }),
      createMany: async (inputs) => inputs.map((input) => ({ ...input, createdAt: '', updatedAt: '' })),
      update: async (id) => ({ ...question, id }),
      delete: async () => {}
    };
    const disciplines: DisciplineRepository = {
      findById: async () => null,
      findMany: findDisciplines,
      create: async (input) => ({ ...input, createdAt: '', updatedAt: '' }),
      update: async (_id, input) => ({
        id: _id,
        courseId: input.courseId ?? null,
        name: input.name ?? '',
        targetAccuracy: input.targetAccuracy ?? 80,
        isPublished: input.isPublished ?? false,
        createdAt: '',
        updatedAt: ''
      }),
      delete: async () => {}
    };

    await expect(new ManageQuestions(questions, auth).list())
      .rejects.toThrow('Acesso restrito');
    await expect(new ManageDisciplines(disciplines, auth).list())
      .rejects.toThrow('Acesso restrito');
    expect(findQuestions).not.toHaveBeenCalled();
    expect(findDisciplines).not.toHaveBeenCalled();
  });

  it('creates a course-linked discipline only after admin authorization', async () => {
    const create = vi.fn(async (input: Parameters<DisciplineRepository['create']>[0]) => ({
      ...input,
      createdAt: '',
      updatedAt: ''
    }));
    const adminAuth: AuthGateway = {
      ...auth,
      requireRole: async () => ({ ...student, role: 'admin' })
    };
    const repository: DisciplineRepository = {
      findById: async () => null,
      findMany: async () => [],
      create,
      update: async () => {
        throw new Error('not used');
      },
      delete: async () => {}
    };
    const input = {
      id: 'direito-constitucional',
      courseId: 'direito-constitucional-aplicado',
      name: 'Direito Constitucional',
      targetAccuracy: 80,
      isPublished: true
    };

    await expect(new ManageDisciplines(repository, adminAuth).create(input))
      .resolves.toMatchObject(input);
    expect(create).toHaveBeenCalledWith(input);
  });

  it('persists a changed course assignment when updating a discipline', async () => {
    const adminAuth: AuthGateway = {
      ...auth,
      requireRole: async () => ({ ...student, role: 'admin' })
    };
    const update = vi.fn(async (_id: string, input: Parameters<DisciplineRepository['update']>[1]) => ({
      id: _id,
      courseId: input.courseId ?? null,
      name: input.name ?? 'Disciplina',
      targetAccuracy: input.targetAccuracy ?? 80,
      isPublished: input.isPublished ?? true,
      createdAt: '',
      updatedAt: ''
    }));
    const repository: DisciplineRepository = {
      findById: async () => ({
        id: 'direito-constitucional',
        courseId: null,
        name: 'Direito Constitucional',
        targetAccuracy: 80,
        isPublished: true,
        createdAt: '',
        updatedAt: ''
      }),
      findMany: async () => [],
      create: async () => {
        throw new Error('not used');
      },
      update,
      delete: async () => {}
    };

    await new ManageDisciplines(repository, adminAuth).update('direito-constitucional', {
      courseId: 'direito-constitucional-aplicado'
    });

    expect(update).toHaveBeenCalledWith('direito-constitucional', {
      courseId: 'direito-constitucional-aplicado'
    });
  });

  it('creates valid courses through the repository only for admins', async () => {
    const adminAuth: AuthGateway = {
      ...auth,
      requireRole: async () => ({ ...student, role: 'admin' })
    };
    const create = vi.fn(async (input: CreateCourseInput) => ({
      ...input,
      createdAt: '',
      updatedAt: ''
    }));
    const repository: CourseRepository = {
      findById: async () => null,
      findMany: async () => [],
      findPublished: async () => [],
      create,
      update: async () => {
        throw new Error('not used');
      },
      delete: async () => {}
    };
    const manageCourses = new ManageCourses(repository, adminAuth);
    const input: CreateCourseInput = {
      id: 'direito-constitucional',
      title: 'Direito Constitucional',
      category: 'Novo · Direito',
      description: 'Curso para concursos.',
      isPublished: true
    };

    await expect(manageCourses.create(input)).resolves.toMatchObject(input);
    expect(create).toHaveBeenCalledWith(input);
    await expect(manageCourses.create({ ...input, id: 'Direito' })).rejects.toThrow('slug');
    expect(create).toHaveBeenCalledTimes(1);
    await expect(new ManageCourses(repository, auth).create(input)).rejects.toThrow('Acesso restrito');
  });
});
