export type Difficulty = 'facil' | 'medio' | 'dificil';
export type QuestionType = 'mc' | 'tf';

export interface StudyQuestion {
  id: string;
  disciplineId: string;
  type: QuestionType;
  difficulty: Difficulty;
  source: string;
  prompt: string;
  options: Record<string, string>;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Question extends StudyQuestion {
  correctOption: string;
  explanation: string;
  isPublished: boolean;
}

export type CreateQuestionInput = Omit<Question, 'createdAt' | 'updatedAt'>;
export type UpdateQuestionInput = Partial<Omit<CreateQuestionInput, 'id'>>;

export interface QuestionFilters {
  disciplineId?: string;
  difficulty?: Difficulty;
  type?: QuestionType;
  isPublished?: boolean;
}

export function validateQuestion(input: CreateQuestionInput): void {
  if (!input.id.trim() || !input.prompt.trim() || !input.source.trim()) {
    throw new Error('Questão, enunciado e fonte são obrigatórios.');
  }
  if (!Object.keys(input.options).length || !(input.correctOption in input.options)) {
    throw new Error('O gabarito deve corresponder a uma alternativa existente.');
  }
  if (!input.disciplineId.trim()) {
    throw new Error('A questão deve estar vinculada a uma disciplina.');
  }
}
