import { describe, expect, it } from 'vitest';
import type { Discipline } from '../src/domain/entities/Discipline.js';
import { parseQuestionCsv } from '../src/presentation/admin/questionCsv.js';

const disciplines: Discipline[] = [{
  id: 'lgpd-encarregado',
  courseId: null,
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

  it('accepts tab-separated Cebraspe-style exports', () => {
    const tsv = [
      'id\tdiscipline_id\ttype\tdifficulty\tsource\tprompt\toption_a\toption_b\toption_c\toption_d\tcorrect_option\texplanation\ttags',
      'QST-ANPD-001\tregimento-anpd\tce\tfacil\tProva de exemplo\tEnunciado de teste\tCerto (C)\tErrado (E)\t\t\tB\t\tANPD'
    ].join('\r\n');

    const preview = parseQuestionCsv(tsv, 'questoes.csv', [{
      ...disciplines[0]!,
      id: 'regimento-anpd',
      name: 'Regimento Interno ANPD'
    }], new Set());

    expect(preview.issues).toEqual([]);
    expect(preview.questions[0]).toMatchObject({
      id: 'QST-ANPD-001',
      type: 'tf',
      correctOption: 'B',
      options: { A: 'Certo (C)', B: 'Errado (E)' },
      isPublished: false
    });
  });

  it('lets an administrator map an external topic ID to an existing discipline', () => {
    const tsv = [
      'id\tdiscipline_id\ttype\tdifficulty\tsource\tprompt\toption_a\toption_b\tcorrect_option',
      'QST-001\tassunto-externo\tce\tmedio\tFonte\tEnunciado\tCerto\tErrado\tA'
    ].join('\n');

    const initialPreview = parseQuestionCsv(tsv, 'questoes.csv', disciplines, new Set());
    const mappedPreview = parseQuestionCsv(tsv, 'questoes.csv', disciplines, new Set(), {
      'assunto-externo': 'lgpd-encarregado'
    });

    expect(initialPreview.unmappedDisciplineIds).toEqual(['assunto-externo']);
    expect(initialPreview.issues[0]?.message).toContain('Associe a disciplina');
    expect(mappedPreview.unmappedDisciplineIds).toEqual([]);
    expect(mappedPreview.issues).toEqual([]);
    expect(mappedPreview.questions[0]?.disciplineId).toBe('lgpd-encarregado');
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
      .toContain('Associe a disciplina');
    expect(() => parseQuestionCsv('id;prompt\nQST-1;"aspas abertas', 'questoes.csv', disciplines, new Set()))
      .toThrow('aspas sem fechamento');
  });
});
