import { describe, expect, it } from 'vitest';
import type { Discipline } from '../src/domain/entities/Discipline.js';
import { parseQuestionCsv } from '../src/presentation/admin/questionCsv.js';

const disciplines: Discipline[] = [{
  id: 'lgpd-encarregado',
  name: 'LGPD & Encarregado',
  targetAccuracy: 80,
  isPublished: true,
  createdAt: '',
  updatedAt: ''
}];

describe('parseQuestionCsv', () => {
  it('parses quoted separators and escaped quotes and creates questions as drafts', () => {
    const csv = [
      'id;discipline_id;type;difficulty;source;prompt;option_a;option_b;correct_option;explanation;tags',
      'QST-001;lgpd-encarregado;mc;medio;Banca Exemplo 2025;"Qual o ""objetivo; geral""?";Alternativa A;Alternativa B;A;Explicação;LGPD|princípios'
    ].join('\r\n');

    const preview = parseQuestionCsv(csv, 'questoes.csv', disciplines, new Set());

    expect(preview.issues).toEqual([]);
    expect(preview.questions).toHaveLength(1);
    expect(preview.questions[0]).toMatchObject({
      id: 'QST-001',
      prompt: 'Qual o "objetivo; geral"?',
      options: { A: 'Alternativa A', B: 'Alternativa B' },
      tags: ['LGPD', 'princípios'],
      isPublished: false
    });
  });

  it('reports duplicate IDs and invalid discipline references without importing partial data', () => {
    const csv = [
      'id,discipline_id,type,difficulty,source,prompt,option_a,option_b,correct_option',
      'QST-001,lgpd-encarregado,mc,medio,Fonte,Enunciado,A,B,A',
      'QST-001,nao-existe,mc,medio,Fonte,Enunciado,A,B,A'
    ].join('\n');

    const preview = parseQuestionCsv(csv, 'questoes.csv', disciplines, new Set());

    expect(preview.questions).toHaveLength(1);
    expect(preview.issues).toHaveLength(1);
    expect(preview.issues[0]?.message).toContain('já existe no banco ou está repetido');
  });

  it('rejects unknown disciplines and malformed CSV quoting', () => {
    const csv = [
      'id;discipline_id;type;difficulty;source;prompt;option_a;option_b;correct_option',
      'QST-001;nao-existe;mc;medio;Fonte;Enunciado;A;B;A'
    ].join('\n');

    expect(parseQuestionCsv(csv, 'questoes.csv', disciplines, new Set()).issues[0]?.message)
      .toContain('não está cadastrada');
    expect(() => parseQuestionCsv('id;prompt\nQST-1;"aspas abertas', 'questoes.csv', disciplines, new Set()))
      .toThrow('aspas sem fechamento');
  });
});
