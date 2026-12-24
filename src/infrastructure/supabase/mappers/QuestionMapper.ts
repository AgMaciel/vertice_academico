import type { CreateQuestionInput, Question, StudyQuestion } from '../../../domain/entities/Question.js';
import type { Json } from '../database.types.js';

type StudyQuestionRecord = {
  id: string;
  discipline_id: string;
  question_type: 'mc' | 'tf';
  difficulty: 'facil' | 'medio' | 'dificil';
  source_ref: string;
  prompt: string;
  options: Json;
  tags: string[];
  created_at: string;
  updated_at: string;
};

type AdminQuestionRecord = StudyQuestionRecord & {
  correct_option: string;
  explanation: string;
  is_published: boolean;
};

function mapOptions(value: Json): Record<string, string> {
  if (!value || Array.isArray(value) || typeof value !== 'object') {
    throw new Error('Formato inválido de alternativas recebido do Supabase.');
  }
  return Object.entries(value).reduce<Record<string, string>>((options, [key, option]) => {
    if (typeof option !== 'string') throw new Error('As alternativas da questão devem ser textos.');
    options[key] = option;
    return options;
  }, {});
}

export function mapStudyQuestion(row: StudyQuestionRecord): StudyQuestion {
  return {
    id: row.id,
    disciplineId: row.discipline_id,
    type: row.question_type,
    difficulty: row.difficulty,
    source: row.source_ref,
    prompt: row.prompt,
    options: mapOptions(row.options),
    tags: row.tags,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function mapQuestion(row: AdminQuestionRecord): Question {
  return {
    ...mapStudyQuestion(row),
    correctOption: row.correct_option,
    explanation: row.explanation,
    isPublished: row.is_published
  };
}

export function mapQuestionToInsert(input: CreateQuestionInput) {
  return {
    id: input.id,
    discipline_id: input.disciplineId,
    question_type: input.type,
    difficulty: input.difficulty,
    source_ref: input.source,
    prompt: input.prompt,
    options: input.options,
    correct_option: input.correctOption,
    explanation: input.explanation,
    tags: input.tags,
    is_published: input.isPublished
  };
}
