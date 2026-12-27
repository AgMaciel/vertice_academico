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
  const options = Object.entries(input.options);
  if (options.length < 2 || options.length > 10 || options.some(([key, text]) =>
    !/^[A-Z][A-Z0-9_-]{0,11}$/.test(key) || !text.trim())) {
    throw new Error('A questão deve ter de 2 a 10 alternativas preenchidas com chaves válidas.');
  }
  if (!Object.prototype.hasOwnProperty.call(input.options, input.correctOption)) {
    throw new Error('O gabarito deve corresponder a uma alternativa existente.');
  }
  if (input.type === 'tf' && options.length !== 2) {
    throw new Error('Questões de verdadeiro ou falso devem ter exatamente duas alternativas.');
  }
  if (input.type !== 'mc' && input.type !== 'tf') {
    throw new Error('O tipo de questão selecionado não é válido.');
  }
  if (input.difficulty !== 'facil' && input.difficulty !== 'medio' && input.difficulty !== 'dificil') {
    throw new Error('A dificuldade selecionada não é válida.');
  }
  if (!input.disciplineId.trim()) {
    throw new Error('A questão deve estar vinculada a uma disciplina.');
  }
}
