import type { Discipline } from '../../domain/entities/Discipline.js';
import type { Difficulty, Question } from '../../domain/entities/Question.js';
import { escapeHtml } from '../escapeHtml.js';

export type AdminTab = 'questions' | 'disciplines';

export interface AdminCrudState {
  questions: Question[];
  disciplines: Discipline[];
  activeTab: AdminTab;
  search: string;
  difficulty: Difficulty | '';
  questionEditorOpen: boolean;
  questionEditorId: string | null;
  disciplineEditorOpen: boolean;
  disciplineEditorId: string | null;
  message: string;
  messageKind: 'success' | 'error' | '';
  busy: boolean;
  dataLoaded: boolean;
}

const difficultyLabels: Record<Difficulty, string> = {
  facil: 'Fácil',
  medio: 'Médio',
  dificil: 'Difícil'
};

function filterQuestions(state: AdminCrudState): Question[] {
  const search = state.search.trim().toLocaleLowerCase('pt-BR');
  return state.questions.filter((question) => {
    if (state.difficulty && question.difficulty !== state.difficulty) return false;
    if (!search) return true;
    const discipline = state.disciplines.find((item) => item.id === question.disciplineId)?.name ?? '';
    return [question.id, question.prompt, question.source, discipline]
      .some((value) => value.toLocaleLowerCase('pt-BR').includes(search));
  });
}

function renderQuestionRows(state: AdminCrudState): string {
  const questions = filterQuestions(state);
  if (!questions.length) {
    return `<tr><td class="admin-table-empty" colspan="5">${state.questions.length
      ? 'Nenhuma questão corresponde aos filtros.'
      : 'Ainda não há questões cadastradas.'}</td></tr>`;
  }

  return questions.map((question) => {
    const disciplineName = state.disciplines.find((item) => item.id === question.disciplineId)?.name ?? 'Disciplina removida';
    const difficulty = difficultyLabels[question.difficulty];
    return `
      <tr>
        <td>
          <div class="admin-question-summary">
            <code>${escapeHtml(question.id)}</code>
            <span>${escapeHtml(question.prompt)}</span>
            <small>${question.type === 'tf' ? 'Verdadeiro ou falso' : 'Múltipla escolha'} · ${question.isPublished ? 'Publicada' : 'Rascunho'}</small>
          </div>
        </td>
        <td>${escapeHtml(disciplineName)}</td>
        <td><span class="admin-difficulty is-${question.difficulty}">${difficulty}</span></td>
        <td class="admin-table-actions">
          <button type="button" class="admin-icon-button" data-action="edit-question" data-id="${escapeHtml(question.id)}" aria-label="Editar questão ${escapeHtml(question.id)}" ${state.busy ? 'disabled' : ''}>Editar</button>
          <button type="button" class="admin-icon-button is-danger" data-action="delete-question" data-id="${escapeHtml(question.id)}" aria-label="Excluir questão ${escapeHtml(question.id)}" ${state.busy ? 'disabled' : ''}>Excluir</button>
        </td>
      </tr>`;
  }).join('');
}

function renderQuestionOptions(question: Question | null): string {
  const options: Array<[string, string]> = question
    ? Object.entries(question.options)
    : [['A', ''], ['B', '']];
  return options.map(([key, text]) => `
    <div class="admin-option-row" data-option-row>
      <label>
        <span>Chave</span>
        <input name="optionKey" value="${escapeHtml(key)}" maxlength="12" pattern="[A-Z][A-Z0-9_-]{0,11}" required>
      </label>
      <label class="admin-option-text">
        <span>Texto da alternativa</span>
        <input name="optionText" value="${escapeHtml(text)}" maxlength="2000" required>
      </label>
      <button class="admin-icon-button is-danger" type="button" data-action="remove-option" aria-label="Remover alternativa ${escapeHtml(key)}" ${options.length <= 2 ? 'disabled' : ''}>Remover</button>
    </div>`).join('');
}

function renderQuestionForm(state: AdminCrudState): string {
  const question = state.questionEditorId
    ? state.questions.find((item) => item.id === state.questionEditorId) ?? null
    : null;
  const correctOption = question?.correctOption ?? Object.keys(question?.options ?? { A: '', B: '' })[0] ?? 'A';

  return `
    <aside class="admin-editor-panel">
      <header class="admin-editor-heading">
        <div>
          <span class="dashboard-eyebrow">${question ? 'UpdateQuestion' : 'CreateQuestion'}</span>
          <h2>${question ? `Editar ${escapeHtml(question.id)}` : 'Nova questão'}</h2>
        </div>
        <button type="button" class="admin-close-button" data-action="close-editor" aria-label="Fechar editor">×</button>
      </header>
      <form class="admin-editor-form" id="admin-question-form">
        <label class="admin-field">
          <span>Código da questão</span>
          <input name="id" value="${escapeHtml(question?.id ?? '')}" maxlength="120" required ${question ? 'readonly' : ''} placeholder="Ex.: QST-LGPD-0001">
        </label>
        <label class="admin-field">
          <span>Disciplina</span>
          <select name="disciplineId" required ${state.disciplines.length ? '' : 'disabled'}>
            <option value="">Selecione uma disciplina</option>
            ${state.disciplines.map((discipline) => `
              <option value="${escapeHtml(discipline.id)}" ${discipline.id === question?.disciplineId ? 'selected' : ''}>
                ${escapeHtml(discipline.name)}
              </option>`).join('')}
          </select>
          ${state.disciplines.length ? '' : '<small>Cadastre uma disciplina antes de criar questões.</small>'}
        </label>
        <div class="admin-field-grid">
          <label class="admin-field">
            <span>Dificuldade</span>
            <select name="difficulty" required>
              ${Object.entries(difficultyLabels).map(([value, label]) => `
                <option value="${value}" ${value === (question?.difficulty ?? 'medio') ? 'selected' : ''}>${label}</option>`).join('')}
            </select>
          </label>
          <label class="admin-field">
            <span>Tipo</span>
            <select name="type" required>
              <option value="mc" ${question?.type !== 'tf' ? 'selected' : ''}>Múltipla escolha</option>
              <option value="tf" ${question?.type === 'tf' ? 'selected' : ''}>Verdadeiro ou falso</option>
            </select>
          </label>
        </div>
        <label class="admin-field">
          <span>Fonte / referência</span>
          <input name="source" value="${escapeHtml(question?.source ?? '')}" maxlength="400" required placeholder="Informe a fonte autorizada do conteúdo">
        </label>
        <label class="admin-field">
          <span>Enunciado</span>
          <textarea name="prompt" rows="4" maxlength="20000" required>${escapeHtml(question?.prompt ?? '')}</textarea>
        </label>
        <fieldset class="admin-options-fieldset">
          <legend>Alternativas</legend>
          <div class="admin-option-list" id="admin-option-list">${renderQuestionOptions(question)}</div>
          <button type="button" class="admin-secondary-button" data-action="add-option" ${question?.type === 'tf' || (question?.options && Object.keys(question.options).length >= 10) ? 'hidden' : ''}>
            + Adicionar alternativa
          </button>
        </fieldset>
        <label class="admin-field">
          <span>Gabarito</span>
          <select name="correctOption" required>
            ${Object.keys(question?.options ?? { A: '', B: '' }).map((key) => `
              <option value="${escapeHtml(key)}" ${key === correctOption ? 'selected' : ''}>${escapeHtml(key)}</option>`).join('')}
          </select>
        </label>
        <label class="admin-field">
          <span>Explicação após a resposta</span>
          <textarea name="explanation" rows="3" maxlength="10000">${escapeHtml(question?.explanation ?? '')}</textarea>
        </label>
        <label class="admin-field">
          <span>Tags (separadas por vírgula)</span>
          <input name="tags" value="${escapeHtml(question?.tags.join(', ') ?? '')}" maxlength="500" placeholder="Ex.: LGPD, fundamentos">
        </label>
        <label class="admin-check-field">
          <input name="isPublished" type="checkbox" ${question?.isPublished ? 'checked' : ''}>
          <span>Publicar no simulador após salvar</span>
        </label>
        <footer class="admin-editor-actions">
          <button type="button" class="admin-secondary-button" data-action="close-editor" ${state.busy ? 'disabled' : ''}>Descartar</button>
          <button type="submit" class="dashboard-primary-button" ${state.busy || !state.disciplines.length ? 'disabled' : ''}>
            ${state.busy ? 'Salvando…' : question ? 'Salvar alterações' : 'Criar questão'}
          </button>
        </footer>
      </form>
    </aside>`;
}

function renderQuestionList(state: AdminCrudState): string {
  return `
    <section class="admin-list-panel">
      <form class="admin-filter-form" id="admin-question-filter">
        <label class="admin-field admin-search-field">
          <span>Buscar questão</span>
          <input name="search" type="search" value="${escapeHtml(state.search)}" placeholder="Código, enunciado ou fonte">
        </label>
        <label class="admin-field">
          <span>Dificuldade</span>
          <select name="difficulty">
            <option value="">Todas</option>
            ${Object.entries(difficultyLabels).map(([value, label]) => `
              <option value="${value}" ${state.difficulty === value ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
        </label>
        <button type="submit" class="admin-secondary-button">Filtrar</button>
      </form>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th scope="col">Código e enunciado</th>
              <th scope="col">Disciplina</th>
              <th scope="col">Nível</th>
              <th scope="col">Ações</th>
            </tr>
          </thead>
          <tbody>${renderQuestionRows(state)}</tbody>
        </table>
      </div>
      <p class="admin-list-count">${filterQuestions(state).length} questão(ões)</p>
    </section>`;
}

function renderDisciplineRows(state: AdminCrudState): string {
  if (!state.disciplines.length) {
    return '<tr><td class="admin-table-empty" colspan="4">Ainda não há disciplinas cadastradas.</td></tr>';
  }
  return state.disciplines.map((discipline) => `
    <tr>
      <td><strong>${escapeHtml(discipline.name)}</strong><code>${escapeHtml(discipline.id)}</code></td>
      <td>${discipline.targetAccuracy}%</td>
      <td><span class="admin-publication ${discipline.isPublished ? 'is-published' : ''}">${discipline.isPublished ? 'Publicada' : 'Rascunho'}</span></td>
      <td class="admin-table-actions">
        <button type="button" class="admin-icon-button" data-action="edit-discipline" data-id="${escapeHtml(discipline.id)}" aria-label="Editar disciplina ${escapeHtml(discipline.name)}" ${state.busy ? 'disabled' : ''}>Editar</button>
        <button type="button" class="admin-icon-button is-danger" data-action="delete-discipline" data-id="${escapeHtml(discipline.id)}" aria-label="Excluir disciplina ${escapeHtml(discipline.name)}" ${state.busy ? 'disabled' : ''}>Excluir</button>
      </td>
    </tr>`).join('');
}

function renderDisciplineForm(state: AdminCrudState): string {
  const discipline = state.disciplineEditorId
    ? state.disciplines.find((item) => item.id === state.disciplineEditorId) ?? null
    : null;
  return `
    <aside class="admin-editor-panel">
      <header class="admin-editor-heading">
        <div>
          <span class="dashboard-eyebrow">${discipline ? 'UpdateDiscipline' : 'CreateDiscipline'}</span>
          <h2>${discipline ? 'Editar disciplina' : 'Nova disciplina'}</h2>
        </div>
        <button type="button" class="admin-close-button" data-action="close-editor" aria-label="Fechar editor">×</button>
      </header>
      <form class="admin-editor-form" id="admin-discipline-form">
        <label class="admin-field">
          <span>Identificador (slug)</span>
          <input name="id" value="${escapeHtml(discipline?.id ?? '')}" maxlength="80" pattern="[a-z0-9]+(-[a-z0-9]+)*" required ${discipline ? 'readonly' : ''} placeholder="ex.: direito-constitucional">
          <small>Use letras minúsculas, números e hífens.</small>
        </label>
        <label class="admin-field">
          <span>Nome da disciplina</span>
          <input name="name" value="${escapeHtml(discipline?.name ?? '')}" maxlength="180" required>
        </label>
        <label class="admin-field">
          <span>Meta de acurácia (%)</span>
          <input name="targetAccuracy" type="number" min="10" max="100" step="0.1" value="${discipline?.targetAccuracy ?? 80}" required>
        </label>
        <label class="admin-check-field">
          <input name="isPublished" type="checkbox" ${(discipline?.isPublished ?? true) ? 'checked' : ''}>
          <span>Disponibilizar para estudantes</span>
        </label>
        <footer class="admin-editor-actions">
          <button type="button" class="admin-secondary-button" data-action="close-editor" ${state.busy ? 'disabled' : ''}>Descartar</button>
          <button type="submit" class="dashboard-primary-button" ${state.busy ? 'disabled' : ''}>
            ${state.busy ? 'Salvando…' : discipline ? 'Salvar alterações' : 'Criar disciplina'}
          </button>
        </footer>
      </form>
    </aside>`;
}

function renderDisciplineList(state: AdminCrudState): string {
  return `
    <section class="admin-list-panel">
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th scope="col">Disciplina</th>
              <th scope="col">Meta</th>
              <th scope="col">Status</th>
              <th scope="col">Ações</th>
            </tr>
          </thead>
          <tbody>${renderDisciplineRows(state)}</tbody>
        </table>
      </div>
      <p class="admin-list-count">${state.disciplines.length} disciplina(s)</p>
    </section>`;
}

export function renderAdminPage(state: AdminCrudState): string {
  const isQuestions = state.activeTab === 'questions';
  const editorOpen = isQuestions ? state.questionEditorOpen : state.disciplineEditorOpen;
  const list = isQuestions ? renderQuestionList(state) : renderDisciplineList(state);
  const editor = editorOpen
    ? isQuestions ? renderQuestionForm(state) : renderDisciplineForm(state)
    : `<aside class="admin-editor-panel admin-editor-empty">
        <span class="dashboard-eyebrow">${isQuestions ? 'QuestionRepository' : 'DisciplineRepository'}</span>
        <h2>${isQuestions ? 'Selecione uma questão' : 'Selecione uma disciplina'}</h2>
        <p>Edite um item da tabela ou crie um novo para manter o banco de estudos atualizado.</p>
      </aside>`;

  return `
    <div class="admin-page ${state.busy ? 'is-busy' : ''}" aria-busy="${state.busy}">
      <div class="admin-toolbar">
        <div class="admin-tabs" role="tablist" aria-label="Entidades administrativas">
          <button type="button" role="tab" aria-selected="${isQuestions}" class="${isQuestions ? 'is-active' : ''}" data-action="tab" data-tab="questions">
            Questões (${state.questions.length})
          </button>
          <button type="button" role="tab" aria-selected="${!isQuestions}" class="${!isQuestions ? 'is-active' : ''}" data-action="tab" data-tab="disciplines">
            Disciplinas (${state.disciplines.length})
          </button>
        </div>
        <div class="admin-toolbar-actions">
          <button type="button" class="admin-secondary-button" data-action="export-backup" ${state.busy ? 'disabled' : ''}>Exportar backup JSON</button>
          <button type="button" class="dashboard-primary-button" data-action="${isQuestions ? 'new-question' : 'new-discipline'}" ${state.busy ? 'disabled' : ''}>
            + ${isQuestions ? 'Nova questão' : 'Nova disciplina'}
          </button>
        </div>
      </div>
      ${state.message ? `<p class="admin-message is-${state.messageKind}" role="${state.messageKind === 'error' ? 'alert' : 'status'}">${escapeHtml(state.message)}</p>` : ''}
      ${state.busy && !state.questions.length && !state.disciplines.length
        ? '<p class="study-status-card" role="status">Carregando o banco administrativo…</p>'
        : !state.dataLoaded
          ? '<section class="study-status-card" role="status"><p>Não foi possível carregar os dados administrativos.</p><button type="button" class="admin-secondary-button" data-action="retry-load">Tentar novamente</button></section>'
          : `<div class="admin-crud-grid">${list}${editor}</div>`}
    </div>`;
}
