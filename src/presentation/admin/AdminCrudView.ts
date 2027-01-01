import type { Discipline } from '../../domain/entities/Discipline.js';
import type { Course } from '../../domain/entities/Course.js';
import type { Difficulty, Question } from '../../domain/entities/Question.js';
import type { RegisteredUser } from '../../application/ports/RegisteredUserRepository.js';
import type { QuestionCsvPreview } from './questionCsv.js';
import { escapeHtml } from '../escapeHtml.js';

export type AdminTab = 'questions' | 'disciplines' | 'courses' | 'users';

export interface AdminCrudState {
  questions: Question[];
  disciplines: Discipline[];
  courses: Course[];
  users: RegisteredUser[];
  activeTab: AdminTab;
  search: string;
  difficulty: Difficulty | '';
  questionEditorOpen: boolean;
  questionEditorId: string | null;
  disciplineEditorOpen: boolean;
  disciplineEditorId: string | null;
  courseEditorOpen: boolean;
  courseEditorId: string | null;
  message: string;
  messageKind: 'success' | 'error' | '';
  busy: boolean;
  dataLoaded: boolean;
  importPreview: QuestionCsvPreview | null;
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
          <button type="button" class="admin-icon-button" data-action="toggle-question-publication" data-id="${escapeHtml(question.id)}" aria-label="${question.isPublished ? 'Retirar questão do simulador' : 'Publicar questão no simulador'}" ${state.busy ? 'disabled' : ''}>
            ${question.isPublished ? 'Despublicar' : 'Publicar'}
          </button>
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
          ${state.disciplines.length ? '' : `
            <button type="button" class="admin-secondary-button" data-action="create-first-discipline">
              Cadastrar disciplina
            </button>
          `}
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
    return '<tr><td class="admin-table-empty" colspan="5">Ainda não há disciplinas cadastradas.</td></tr>';
  }
  return state.disciplines.map((discipline) => `
    <tr>
      <td><strong>${escapeHtml(discipline.name)}</strong><code>${escapeHtml(discipline.id)}</code></td>
      <td>${escapeHtml(state.courses.find((course) => course.id === discipline.courseId)?.title ?? 'Sem curso')}</td>
      <td>${discipline.targetAccuracy}%</td>
      <td><span class="admin-publication ${discipline.isPublished ? 'is-published' : ''}">${discipline.isPublished ? 'Publicada' : 'Rascunho'}</span></td>
      <td class="admin-table-actions">
        <button type="button" class="admin-icon-button" data-action="edit-discipline" data-id="${escapeHtml(discipline.id)}" aria-label="Editar disciplina ${escapeHtml(discipline.name)}" ${state.busy ? 'disabled' : ''}>Editar</button>
        <button type="button" class="admin-icon-button is-danger" data-action="delete-discipline" data-id="${escapeHtml(discipline.id)}" aria-label="Excluir disciplina ${escapeHtml(discipline.name)}" ${state.busy ? 'disabled' : ''}>Excluir</button>
      </td>
    </tr>`).join('');
}

function renderCourseRows(state: AdminCrudState): string {
  if (!state.courses.length) {
    return '<tr><td class="admin-table-empty" colspan="4">Ainda não há cursos cadastrados.</td></tr>';
  }
  return state.courses.map((course) => {
    const disciplineCount = state.disciplines.filter((discipline) => discipline.courseId === course.id).length;
    return `
      <tr>
        <td><strong>${escapeHtml(course.title)}</strong><code>${escapeHtml(course.id)}</code></td>
        <td>${escapeHtml(course.category)}</td>
        <td><span class="admin-publication ${course.isPublished ? 'is-published' : ''}">${course.isPublished ? 'Publicado' : 'Rascunho'}</span><small>${disciplineCount} disciplina(s)</small></td>
        <td class="admin-table-actions">
          <button type="button" class="admin-icon-button" data-action="edit-course" data-id="${escapeHtml(course.id)}" aria-label="Editar curso ${escapeHtml(course.title)}" ${state.busy ? 'disabled' : ''}>Editar</button>
          <button type="button" class="admin-icon-button is-danger" data-action="delete-course" data-id="${escapeHtml(course.id)}" aria-label="Excluir curso ${escapeHtml(course.title)}" ${state.busy ? 'disabled' : ''}>Excluir</button>
        </td>
      </tr>`;
  }).join('');
}

function renderCourseForm(state: AdminCrudState): string {
  const course = state.courseEditorId
    ? state.courses.find((item) => item.id === state.courseEditorId) ?? null
    : null;
  return `
    <aside class="admin-editor-panel">
      <header class="admin-editor-heading">
        <div>
          <span class="dashboard-eyebrow">${course ? 'UpdateCourse' : 'CreateCourse'}</span>
          <h2>${course ? 'Editar curso' : 'Novo curso'}</h2>
        </div>
        <button type="button" class="admin-close-button" data-action="close-editor" aria-label="Fechar editor">×</button>
      </header>
      <form class="admin-editor-form" id="admin-course-form">
        <label class="admin-field">
          <span>Identificador (slug)</span>
          <input name="id" value="${escapeHtml(course?.id ?? '')}" maxlength="80" pattern="[a-z0-9]+(-[a-z0-9]+)*" required ${course ? 'readonly' : ''} placeholder="ex.: direito-constitucional">
          <small>Use letras minúsculas, números e hífens.</small>
        </label>
        <label class="admin-field">
          <span>Título do card</span>
          <input name="title" value="${escapeHtml(course?.title ?? '')}" maxlength="180" required>
        </label>
        <label class="admin-field">
          <span>Categoria</span>
          <input name="category" value="${escapeHtml(course?.category ?? '')}" maxlength="80" required placeholder="ex.: Novo · Direito">
        </label>
        <label class="admin-field">
          <span>Descrição</span>
          <textarea name="description" rows="4" maxlength="500" required>${escapeHtml(course?.description ?? '')}</textarea>
        </label>
        <label class="admin-check-field">
          <input name="isPublished" type="checkbox" ${(course?.isPublished ?? false) ? 'checked' : ''}>
          <span>Exibir card na página inicial</span>
        </label>
        <footer class="admin-editor-actions">
          <button type="button" class="admin-secondary-button" data-action="close-editor" ${state.busy ? 'disabled' : ''}>Descartar</button>
          <button type="submit" class="dashboard-primary-button" data-action="submit-course" ${state.busy ? 'disabled' : ''}>
            ${state.busy ? 'Salvando…' : course ? 'Salvar alterações' : 'Criar curso'}
          </button>
        </footer>
      </form>
    </aside>`;
}

function renderCourseList(state: AdminCrudState): string {
  return `
    <section class="admin-list-panel">
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr><th scope="col">Curso / card</th><th scope="col">Categoria</th><th scope="col">Status / disciplinas</th><th scope="col">Ações</th></tr></thead>
          <tbody>${renderCourseRows(state)}</tbody>
        </table>
      </div>
      <p class="admin-list-count">${state.courses.length} curso(s)</p>
    </section>`;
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
          <span>Curso</span>
          <select name="courseId">
            <option value="">Sem curso vinculado</option>
            ${state.courses.map((course) => `
              <option value="${escapeHtml(course.id)}" ${course.id === discipline?.courseId ? 'selected' : ''}>
                ${escapeHtml(course.title)}
              </option>`).join('')}
          </select>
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
          <button type="submit" class="dashboard-primary-button" data-action="submit-discipline" ${state.busy ? 'disabled' : ''}>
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
              <th scope="col">Curso</th>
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

function renderRegisteredUsers(state: AdminCrudState): string {
  const rows = state.users.length
    ? state.users.map((user) => `
        <tr>
          <td><strong>${escapeHtml(user.displayName || 'Nome não informado')}</strong></td>
          <td>${escapeHtml(user.email ?? '—')}</td>
          <td>${user.role === 'admin' ? 'Administrador' : 'Estudante'}</td>
          <td>${escapeHtml(new Date(user.createdAt).toLocaleDateString('pt-BR'))}</td>
        </tr>`).join('')
    : '<tr><td class="admin-table-empty" colspan="4">Ainda não há inscritos cadastrados.</td></tr>';

  return `
    <section class="admin-list-panel">
      <div class="admin-section-heading">
        <div>
          <h2>Inscritos</h2>
          <p>Contas cadastradas na plataforma. A alteração de papéis é feita por operador no Supabase.</p>
        </div>
        <span class="admin-list-count">${state.users.length} inscrito(s)</span>
      </div>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th scope="col">Nome</th>
              <th scope="col">E-mail</th>
              <th scope="col">Papel</th>
              <th scope="col">Data de cadastro</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </section>`;
}

function renderImportPreview(
  preview: QuestionCsvPreview,
  disciplines: Discipline[],
  busy: boolean
): string {
  const rows = preview.questions.slice(0, 5).map((question) => `
    <tr>
      <td><code>${escapeHtml(question.id)}</code></td>
      <td>${escapeHtml(question.disciplineId)}</td>
      <td>${escapeHtml(question.prompt)}</td>
    </tr>`).join('');
  const issues = preview.issues.slice(0, 20).map((issue) => `
    <li><strong>Registro ${issue.record}${issue.id ? ` · ${escapeHtml(issue.id)}` : ''}:</strong> ${escapeHtml(issue.message)}</li>
  `).join('');
  const mappingIssueCount = preview.issues
    .filter((issue) => issue.message.startsWith('Associe a disciplina')).length;
  const otherIssueCount = preview.issues.length - mappingIssueCount;
  const mappings = preview.externalDisciplineIds.map((sourceId) => {
    const mappedId = preview.disciplineMappings[sourceId]
      ?? (disciplines.some((discipline) => discipline.id === sourceId) ? sourceId : '');
    return `
      <label class="admin-import-mapping">
        <span>${escapeHtml(sourceId)}</span>
        <select data-import-discipline="${escapeHtml(sourceId)}" ${busy ? 'disabled' : ''}>
          <option value="">Selecione a disciplina de destino</option>
          ${disciplines.map((discipline) => `
            <option value="${escapeHtml(discipline.id)}" ${discipline.id === mappedId ? 'selected' : ''}>
              ${escapeHtml(discipline.name)} (${escapeHtml(discipline.id)})
            </option>`).join('')}
        </select>
      </label>`;
  }).join('');

  return `
    <section class="admin-import-panel" aria-labelledby="admin-import-title">
      <header class="admin-editor-heading">
        <div>
          <span class="dashboard-eyebrow">CSVQuestionImport</span>
          <h2 id="admin-import-title">Prévia da importação</h2>
        </div>
        <button type="button" class="admin-close-button" data-action="clear-import" aria-label="Fechar prévia" ${busy ? 'disabled' : ''}>×</button>
      </header>
      <p class="admin-import-file">${escapeHtml(preview.fileName)}</p>
      <p class="${preview.issues.length ? 'admin-import-invalid' : 'admin-import-valid'}" role="${preview.issues.length ? 'alert' : 'status'}">
        ${preview.unmappedDisciplineIds.length
          ? `${preview.unmappedDisciplineIds.length} tópico(s) aguardando associação${otherIssueCount ? `; ${otherIssueCount} outro(s) registro(s) precisam ser corrigidos no CSV` : ''}.`
          : preview.issues.length
            ? `${preview.issues.length} registro(s) com erro. Corrija o arquivo para importar tudo de uma vez.`
          : `${preview.questions.length} questão(ões) válidas. Serão criadas como rascunho para revisão.`}
      </p>
      ${preview.externalDisciplineIds.length ? `
        <div class="admin-import-mappings">
          <strong>Associe os tópicos do arquivo às disciplinas do Vértice</strong>
          <p>O CSV usa IDs de disciplina diferentes. Selecione o destino de cada tópico; tópicos repetidos compartilham a mesma associação.</p>
          ${mappings}
        </div>
      ` : ''}
      ${preview.questions.length ? `
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead><tr><th>Código</th><th>Disciplina</th><th>Enunciado</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        ${preview.questions.length > 5 ? `<p class="admin-import-file">Exibindo 5 de ${preview.questions.length} questões.</p>` : ''}
      ` : ''}
      ${preview.issues.length ? `
        <ul class="admin-import-issues">${issues}</ul>
        ${preview.issues.length > 20 ? `<p class="admin-import-file">Exibindo 20 de ${preview.issues.length} erros.</p>` : ''}
      ` : ''}
      <footer class="admin-editor-actions">
        <button type="button" class="admin-secondary-button" data-action="clear-import" ${busy ? 'disabled' : ''}>Cancelar</button>
        <button type="button" class="dashboard-primary-button" data-action="confirm-import"
          ${busy || !preview.questions.length || preview.issues.length ? 'disabled' : ''}>
          ${busy ? 'Importando…' : `Importar ${preview.questions.length} questão(ões)`}
        </button>
      </footer>
    </section>`;
}

export function renderAdminPage(state: AdminCrudState): string {
  const isQuestions = state.activeTab === 'questions';
  const isCourses = state.activeTab === 'courses';
  const isUsers = state.activeTab === 'users';
  const editorOpen = isQuestions ? state.questionEditorOpen : isCourses
    ? state.courseEditorOpen
    : state.disciplineEditorOpen;
  const list = isUsers
    ? renderRegisteredUsers(state)
    : isQuestions ? renderQuestionList(state) : isCourses ? renderCourseList(state) : renderDisciplineList(state);
  const editor = editorOpen
    ? isQuestions ? renderQuestionForm(state) : isCourses ? renderCourseForm(state) : renderDisciplineForm(state)
    : `<aside class="admin-editor-panel admin-editor-empty">
        <span class="dashboard-eyebrow">${isQuestions ? 'QuestionRepository' : isCourses ? 'CourseRepository' : 'DisciplineRepository'}</span>
        <h2>${isQuestions ? 'Selecione uma questão' : isCourses ? 'Selecione um curso' : 'Selecione uma disciplina'}</h2>
        <p>Edite um item da tabela ou crie um novo para manter o catálogo atualizado.</p>
      </aside>`;

  return `
    <div class="admin-page ${state.busy ? 'is-busy' : ''}" aria-busy="${state.busy}">
      <div class="admin-toolbar">
        <div class="admin-tabs" role="tablist" aria-label="Entidades administrativas">
          <button type="button" role="tab" aria-selected="${isQuestions}" class="${isQuestions ? 'is-active' : ''}" data-action="tab" data-tab="questions">
            Questões (${state.questions.length})
          </button>
          <button type="button" role="tab" aria-selected="${state.activeTab === 'disciplines'}" class="${state.activeTab === 'disciplines' ? 'is-active' : ''}" data-action="tab" data-tab="disciplines">
            Disciplinas (${state.disciplines.length})
          </button>
          <button type="button" role="tab" aria-selected="${isCourses}" class="${isCourses ? 'is-active' : ''}" data-action="tab" data-tab="courses">
            Cursos (${state.courses.length})
          </button>
          <button type="button" role="tab" aria-selected="${isUsers}" class="${isUsers ? 'is-active' : ''}" data-action="tab" data-tab="users">
            Inscritos (${state.users.length})
          </button>
        </div>
        <div class="admin-toolbar-actions">
          ${isQuestions ? `
            <button type="button" class="admin-secondary-button" data-action="download-csv-template" ${state.busy ? 'disabled' : ''}>Baixar modelo CSV</button>
            <button type="button" class="admin-secondary-button" data-action="import-csv" ${state.busy ? 'disabled' : ''}>Importar questões CSV</button>
          ` : ''}
          <button type="button" class="admin-secondary-button" data-action="export-backup" ${state.busy ? 'disabled' : ''}>Exportar backup JSON</button>
          ${isUsers ? '' : `
            <button type="button" class="dashboard-primary-button" data-action="${isQuestions ? 'new-question' : isCourses ? 'new-course' : 'new-discipline'}" ${state.busy ? 'disabled' : ''}>
              + ${isQuestions ? 'Nova questão' : isCourses ? 'Novo curso' : 'Nova disciplina'}
            </button>
          `}
        </div>
      </div>
      <input id="admin-question-csv" type="file" accept=".csv,text/csv" hidden>
      ${state.message ? `<p class="admin-message is-${state.messageKind}" role="${state.messageKind === 'error' ? 'alert' : 'status'}">${escapeHtml(state.message)}</p>` : ''}
      ${state.importPreview ? renderImportPreview(state.importPreview, state.disciplines, state.busy) : ''}
      ${state.busy && !state.questions.length && !state.disciplines.length && !state.courses.length
        ? '<p class="study-status-card" role="status">Carregando o banco administrativo…</p>'
        : !state.dataLoaded
          ? '<section class="study-status-card" role="status"><p>Não foi possível carregar os dados administrativos.</p><button type="button" class="admin-secondary-button" data-action="retry-load">Tentar novamente</button></section>'
          : `<div class="admin-crud-grid ${isUsers ? 'is-users' : ''}">${list}${isUsers ? '' : editor}</div>`}
    </div>`;
}
