import type { CreateQuestionInput, Question, QuestionFilters, StudyQuestion, UpdateQuestionInput } from '../../domain/entities/Question.js';
import type { CreateDisciplineInput, Discipline, UpdateDisciplineInput } from '../../domain/entities/Discipline.js';

export interface StudyQuestionRepository {
  findByIdForStudy(id: string): Promise<StudyQuestion | null>;
  findForStudy(filters?: QuestionFilters): Promise<StudyQuestion[]>;
}

export interface StudySessionRepository {
  start(userId: string): Promise<{ id: string; startedAt: string }>;
  finish(id: string, userId: string): Promise<void>;
}

export interface QuestionRepository {
  findById(id: string): Promise<Question | null>;
  findMany(filters?: QuestionFilters): Promise<Question[]>;
  create(input: CreateQuestionInput): Promise<Question>;
  createMany(inputs: CreateQuestionInput[]): Promise<Question[]>;
  update(id: string, input: UpdateQuestionInput): Promise<Question>;
  delete(id: string): Promise<void>;
}

export interface DisciplineRepository {
  findById(id: string): Promise<Discipline | null>;
  findMany(): Promise<Discipline[]>;
  create(input: CreateDisciplineInput): Promise<Discipline>;
  update(id: string, input: UpdateDisciplineInput): Promise<Discipline>;
  delete(id: string): Promise<void>;
}
