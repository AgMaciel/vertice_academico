import { describe, expect, it } from 'vitest';
import type { AdminCrudState } from '../src/presentation/admin/AdminCrudView.js';
import { renderAdminPage } from '../src/presentation/admin/AdminCrudView.js';

const state: AdminCrudState = {
  questions: [],
  disciplines: [],
  activeTab: 'questions',
  search: '',
  difficulty: '',
  questionEditorOpen: false,
  questionEditorId: null,
  disciplineEditorOpen: false,
  disciplineEditorId: null,
  message: '',
  messageKind: '',
  busy: false,
  dataLoaded: true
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
});
