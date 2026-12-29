import type { Discipline } from '../../domain/entities/Discipline.js';
import type { CreateQuestionInput, Difficulty, QuestionType } from '../../domain/entities/Question.js';
import { validateQuestion } from '../../domain/entities/Question.js';

export interface QuestionCsvIssue {
  record: number;
  id: string;
  message: string;
}

export interface QuestionCsvPreview {
  fileName: string;
  rawContent: string;
  externalDisciplineIds: string[];
  disciplineMappings: Record<string, string>;
  unmappedDisciplineIds: string[];
  questions: CreateQuestionInput[];
  issues: QuestionCsvIssue[];
}

export const QUESTION_CSV_TEMPLATE = [
  'id;discipline_id;type;difficulty;source;prompt;option_a;option_b;option_c;option_d;correct_option;explanation;tags',
  'QST-EXEMPLO-0001;lgpd-encarregado;mc;medio;Banca Exemplo - Prova 2025;Qual alternativa corresponde ao princípio da finalidade?;Uso de dados para propósitos legítimos e informados;Coleta ilimitada sem justificativa;Compartilhamento irrestrito;Eliminação imediata de todos os dados;A;A finalidade exige propósitos legítimos, específicos e informados.;LGPD|princípios'
].join('\r\n');

function countHeaderDelimiters(value: string, delimiter: string): number {
  let quoted = false;
  let count = 0;
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (character === '"' && value[index + 1] === '"' && quoted) {
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === delimiter && !quoted) {
      count += 1;
    }
  }
  return count;
}

function readCsvRows(content: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let closedQuote = false;

  for (let index = 0; index < content.length; index += 1) {
    const character = content[index] ?? '';
    if (quoted) {
      if (character === '"' && content[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
        closedQuote = true;
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"' && field.trim() === '' && !closedQuote) {
      field = '';
      quoted = true;
    } else if (character === delimiter) {
      row.push(field);
      field = '';
      closedQuote = false;
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && content[index + 1] === '\n') index += 1;
      row.push(field);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      field = '';
      closedQuote = false;
    } else if (closedQuote && character.trim()) {
      throw new Error('O CSV contém texto depois do fechamento de aspas.');
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error('O CSV contém um campo com aspas sem fechamento.');
  row.push(field);
  if (row.some((cell) => cell.trim())) rows.push(row);
  return rows;
}

function isDifficulty(value: string): value is Difficulty {
  return value === 'facil' || value === 'medio' || value === 'dificil';
}

function isQuestionType(value: string): value is QuestionType {
  return value === 'mc' || value === 'tf';
}

export function parseQuestionCsv(
  content: string,
  fileName: string,
  disciplines: Discipline[],
  existingIds: Set<string>,
  disciplineMappings: Record<string, string> = {}
): QuestionCsvPreview {
  const normalized = content.replace(/^\uFEFF/, '');
  const firstRecord = normalized.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = [';', ',', '\t'].reduce((selected, candidate) =>
    countHeaderDelimiters(firstRecord, candidate) > countHeaderDelimiters(firstRecord, selected)
      ? candidate
      : selected
  , ';');
  const rows = readCsvRows(normalized, delimiter);
  if (rows.length < 2) throw new Error('O arquivo precisa ter cabeçalho e pelo menos uma questão.');

  const headers = rows[0]?.map((header) => header.trim().toLocaleLowerCase('pt-BR')) ?? [];
  if (headers.some((header) => !header)) throw new Error('O cabeçalho do CSV contém uma coluna sem nome.');
  if (new Set(headers).size !== headers.length) throw new Error('O cabeçalho do CSV contém nomes de coluna repetidos.');

  const requiredHeaders = [
    'id', 'discipline_id', 'type', 'difficulty', 'source', 'prompt',
    'option_a', 'option_b', 'correct_option'
  ];
  const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
  if (missingHeaders.length) {
    throw new Error(`Faltam colunas obrigatórias: ${missingHeaders.join(', ')}.`);
  }

  if (rows.length - 1 > 1000) throw new Error('O limite por arquivo é de 1.000 questões.');
  const column = new Map(headers.map((header, index) => [header, index]));
  const disciplineIds = new Set(disciplines.map((discipline) => discipline.id));
  const seenIds = new Set(existingIds);
  const externalDisciplineIds = [...new Set(rows.slice(1).map((cells) =>
    (cells[column.get('discipline_id') ?? -1] ?? '').trim()
  ).filter(Boolean))];
  const unmappedDisciplineIds = new Set<string>();
  const questions: CreateQuestionInput[] = [];
  const issues: QuestionCsvIssue[] = [];

  rows.slice(1).forEach((cells, index) => {
    const record = index + 2;
    const id = (cells[column.get('id') ?? -1] ?? '').trim();
    const value = (name: string): string => (cells[column.get(name) ?? -1] ?? '').trim();
    try {
      if (cells.length > headers.length) throw new Error('A linha tem mais campos do que o cabeçalho.');
      if (!id) throw new Error('O identificador da questão é obrigatório.');
      if (seenIds.has(id)) throw new Error('O identificador já existe no banco ou está repetido no arquivo.');
      seenIds.add(id);

      const sourceDisciplineId = value('discipline_id');
      if (!sourceDisciplineId) throw new Error('discipline_id é obrigatório.');
      const disciplineId = disciplineMappings[sourceDisciplineId]
        ?? (disciplineIds.has(sourceDisciplineId) ? sourceDisciplineId : '');
      if (!disciplineIds.has(disciplineId)) {
        unmappedDisciplineIds.add(sourceDisciplineId);
        throw new Error(`Associe a disciplina "${sourceDisciplineId}" a uma disciplina do Vértice.`);
      }

      const rawType = value('type').toLocaleLowerCase('pt-BR');
      const normalizedType = rawType === 'ce' ? 'tf' : rawType;
      if (!isQuestionType(normalizedType)) throw new Error('type deve ser mc, tf ou ce.');
      const rawDifficulty = value('difficulty').toLocaleLowerCase('pt-BR');
      if (!isDifficulty(rawDifficulty)) throw new Error('difficulty deve ser facil, medio ou dificil.');

      const options: Record<string, string> = Object.create(null) as Record<string, string>;
      for (const key of 'ABCDEFGHIJ') {
        const option = value(`option_${key.toLocaleLowerCase('en-US')}`);
        if (option) options[key] = option;
      }

      const question: CreateQuestionInput = {
        id,
        disciplineId,
        type: normalizedType,
        difficulty: rawDifficulty,
        source: value('source'),
        prompt: value('prompt'),
        options,
        correctOption: value('correct_option'),
        explanation: value('explanation'),
        tags: value('tags').split('|').map((tag) => tag.trim()).filter(Boolean),
        isPublished: false
      };
      validateQuestion(question);
      questions.push(question);
    } catch (error) {
      issues.push({
        record,
        id,
        message: error instanceof Error ? error.message : 'Registro inválido.'
      });
    }
  });

  return {
    fileName,
    rawContent: content,
    externalDisciplineIds,
    disciplineMappings: { ...disciplineMappings },
    unmappedDisciplineIds: [...unmappedDisciplineIds],
    questions,
    issues
  };
}
