import { describe, expect, it } from 'vitest';
import type { AdminCrudState } from '../src/presentation/admin/AdminCrudView.js';
import { renderAdminPage } from '../src/presentation/admin/AdminCrudView.js';

const state: AdminCrudState = {
  questions: [],
  disciplines: [],
  courses: [],
  users: [],
  activeTab: 'questions',
  search: '',
  difficulty: '',
  questionEditorOpen: false,
  questionEditorId: null,
  disciplineEditorOpen: false,
  disciplineEditorId: null,
  courseEditorOpen: false,
  courseEditorId: null,
  message: '',
  messageKind: '',
  busy: false,
  dataLoaded: true,
  importPreview: null
};

describe('renderAdminPage', () => {
  it('shows a retry action rather than empty-result states after an initial load failure', () => {
    const markup = renderAdminPage({
      ...state,
      dataLoaded: false,
      message: 'Falha ao carregar',
      messageKind: 'error'
    });

    expect(markup).toContain('role="alert"');
    expect(markup).toContain('data-action="retry-load"');
    expect(markup).not.toContain('Ainda não há questões cadastradas.');
  });

  it('escapes errors before rendering them as markup', () => {
    const markup = renderAdminPage({
      ...state,
      message: '<img src=x onerror=alert(1)>',
      messageKind: 'error'
    });

    expect(markup).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(markup).not.toContain('<img src=x');
  });

  it('offers a CSV template and keeps invalid imports from being submitted', () => {
    const markup = renderAdminPage({
      ...state,
      importPreview: {
        fileName: 'questoes.csv',
        rawContent: '',
        externalDisciplineIds: [],
        disciplineMappings: {},
        unmappedDisciplineIds: [],
        questions: [],
        issues: [{ record: 2, id: 'QST-2', message: '<script>erro</script>' }]
      }
    });

    expect(markup).toContain('Baixar modelo CSV');
    expect(markup).toContain('Importar questões CSV');
    expect(markup).toContain('disabled>');
    expect(markup).toContain('&lt;script&gt;erro&lt;/script&gt;');
    expect(markup).not.toContain('<script>erro');
  });

  it('offers a path to create a discipline when manual question creation needs one', () => {
    const markup = renderAdminPage({
      ...state,
      questionEditorOpen: true
    });

    expect(markup).toContain('Cadastre uma disciplina antes de criar questões.');
    expect(markup).toContain('data-action="create-first-discipline"');
  });

  it('offers a direct publish or unpublish action for each question', () => {
    const draftQuestion = {
      id: 'QST-001',
      disciplineId: 'lgpd',
      type: 'mc' as const,
      difficulty: 'medio' as const,
      source: 'Material autorizado',
      prompt: 'Enunciado',
      options: { A: 'Sim', B: 'Não' },
      correctOption: 'A',
      explanation: '',
      tags: [],
      isPublished: false,
      createdAt: '',
      updatedAt: ''
    };

    const draftMarkup = renderAdminPage({ ...state, questions: [draftQuestion] });
    const publishedMarkup = renderAdminPage({
      ...state,
      questions: [{ ...draftQuestion, isPublished: true }]
    });

    expect(draftMarkup).toContain('data-action="toggle-question-publication"');
    expect(draftMarkup).toMatch(/>\s*Publicar\s*<\/button>/);
    expect(draftMarkup).toContain('Publicar questão no simulador');
    expect(publishedMarkup).toMatch(/>\s*Despublicar\s*<\/button>/);
    expect(publishedMarkup).toContain('Retirar questão do simulador');
  });

  it('renders the registered users tab with escaped personal information', () => {
    const markup = renderAdminPage({
      ...state,
      activeTab: 'users',
      users: [{
        id: 'user-1',
        displayName: '<script>nome</script>',
        email: 'student@example.test',
        role: 'student',
        createdAt: '2026-12-27T12:00:00.000Z'
      }]
    });

    expect(markup).toContain('Inscritos (1)');
    expect(markup).toContain('student@example.test');
    expect(markup).toContain('Estudante');
    expect(markup).toContain('&lt;script&gt;nome&lt;/script&gt;');
    expect(markup).not.toContain('<script>nome');
    expect(markup).not.toContain('data-action="new-discipline"');
  });

  it('renders course card editing and the course selector for its disciplines', () => {
    const course = {
      id: 'direito-constitucional',
      title: 'Direito Constitucional',
      category: 'Novo · Direito',
      description: 'Curso para concursos',
      isPublished: true,
      createdAt: '',
      updatedAt: ''
    };
    const courseMarkup = renderAdminPage({
      ...state,
      activeTab: 'courses',
      courses: [course],
      courseEditorOpen: true,
      courseEditorId: course.id
    });
    const disciplineMarkup = renderAdminPage({
      ...state,
      activeTab: 'disciplines',
      courses: [course],
      disciplineEditorOpen: true
    });

    expect(courseMarkup).toContain('Cursos (1)');
    expect(courseMarkup).toContain('data-action="edit-course"');
    expect(courseMarkup).toContain('name="title" value="Direito Constitucional"');
    expect(courseMarkup).toContain('Exibir card na página inicial');
    expect(courseMarkup).toContain('data-action="submit-course"');
    expect(disciplineMarkup).toContain('<span>Curso</span>');
    expect(disciplineMarkup).toContain('value="direito-constitucional"');
    expect(disciplineMarkup).toContain('data-action="submit-discipline"');
  });
});
