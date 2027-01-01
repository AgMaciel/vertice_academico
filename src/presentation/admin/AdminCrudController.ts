import type { ManageDisciplines } from '../../application/use-cases/admin/ManageDisciplines.js';
import type { ManageQuestions } from '../../application/use-cases/admin/ManageQuestions.js';
import type { ListRegisteredUsers } from '../../application/use-cases/admin/ListRegisteredUsers.js';
import type { CreateDisciplineInput } from '../../domain/entities/Discipline.js';
import type { CreateCourseInput } from '../../domain/entities/Course.js';
import type { CreateQuestionInput, Difficulty, QuestionType } from '../../domain/entities/Question.js';
import { renderAdminPage, type AdminCrudState, type AdminTab } from './AdminCrudView.js';
import { parseQuestionCsv, QUESTION_CSV_TEMPLATE } from './questionCsv.js';

interface AdminUseCases {
  questions: ManageQuestions;
  disciplines: ManageDisciplines;
  courses: {
    list(): Promise<AdminCrudState['courses']>;
    create(input: CreateCourseInput): Promise<unknown>;
    update(id: string, input: Partial<Omit<CreateCourseInput, 'id'>>): Promise<unknown>;
    delete(id: string): Promise<void>;
  };
  users: ListRegisteredUsers;
}

function errorText(error: unknown): string {
  const detail = error instanceof Error ? error.message : 'Ocorreu um erro inesperado na administração.';
  if (/permission denied for table (disciplines|questions)/i.test(detail)) {
    return `${detail}. Aplique supabase/migrations/007_admin_catalog_write_grants.sql e confirme que sua conta tem papel de administrador.`;
  }
  if (/permission denied for table courses/i.test(detail)) {
    return `${detail}. Aplique supabase/migrations/008_courses_and_course_disciplines.sql e confirme que sua conta tem papel de administrador.`;
  }
  if (/row-level security policy/i.test(detail)) {
    return `${detail}. Confirme que a conta conectada tem papel de administrador no Supabase e entre novamente.`;
  }
  if (
    /relation ["']?public\.courses["']? does not exist|vw_published_courses|could not find the table ['"]?public\.courses/i.test(detail)
    || /column ["']?course_id["']? .*does not exist/i.test(detail)
  ) {
    return `${detail}. Aplique supabase/migrations/008_courses_and_course_disciplines.sql.`;
  }
  return detail;
}

function registeredUsersErrorText(error: unknown): string {
  const detail = errorText(error);
  if (/column\s+profiles\.email\s+does not exist/i.test(detail)) {
    return `${detail}. Aplique supabase/migrations/006_admin_user_directory.sql no projeto Supabase.`;
  }
  return detail;
}

function parseQuestionForm(formData: FormData): CreateQuestionInput {
  const rawType = String(formData.get('type') ?? '');
  const rawDifficulty = String(formData.get('difficulty') ?? '');
  let type: QuestionType;
  if (rawType === 'mc' || rawType === 'tf') type = rawType;
  else throw new Error('Selecione um tipo de questão válido.');
  let difficulty: Difficulty;
  if (rawDifficulty === 'facil' || rawDifficulty === 'medio' || rawDifficulty === 'dificil') {
    difficulty = rawDifficulty;
  } else {
    throw new Error('Selecione uma dificuldade válida.');
  }

  const keys = formData.getAll('optionKey').map((value) => String(value).trim());
  const texts = formData.getAll('optionText').map((value) => String(value).trim());
  if (keys.length !== texts.length) throw new Error('Cada alternativa precisa ter chave e texto.');
  const options: Record<string, string> = Object.create(null) as Record<string, string>;
  keys.forEach((key, index) => {
    const text = texts[index] ?? '';
    if (!key || !text) throw new Error('Preencha a chave e o texto de todas as alternativas.');
    if (Object.prototype.hasOwnProperty.call(options, key)) throw new Error(`A chave de alternativa "${key}" está repetida.`);
    options[key] = text;
  });

  return {
    id: String(formData.get('id') ?? '').trim(),
    disciplineId: String(formData.get('disciplineId') ?? '').trim(),
    type,
    difficulty,
    source: String(formData.get('source') ?? '').trim(),
    prompt: String(formData.get('prompt') ?? '').trim(),
    options,
    correctOption: String(formData.get('correctOption') ?? '').trim(),
    explanation: String(formData.get('explanation') ?? '').trim(),
    tags: String(formData.get('tags') ?? '').split(',').map((tag) => tag.trim()).filter(Boolean),
    isPublished: formData.has('isPublished')
  };
}

function parseCourseForm(formData: FormData): CreateCourseInput {
  return {
    id: String(formData.get('id') ?? '').trim(),
    title: String(formData.get('title') ?? '').trim(),
    category: String(formData.get('category') ?? '').trim(),
    description: String(formData.get('description') ?? '').trim(),
    isPublished: formData.has('isPublished')
  };
}

function updateCorrectOptionSelect(form: HTMLFormElement): void {
  const select = form.querySelector<HTMLSelectElement>('select[name="correctOption"]');
  if (!select) return;
  const selected = select.value;
  const keys = Array.from(form.querySelectorAll<HTMLInputElement>('input[name="optionKey"]'))
    .map((input) => input.value.trim())
    .filter(Boolean);
  select.replaceChildren(...keys.map((key) => {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = key;
    return option;
  }));
  select.value = keys.includes(selected) ? selected : (keys[0] ?? '');
}

export class AdminCrudController {
  private readonly boundClick = (event: Event) => this.handleClick(event);
  private readonly boundSubmit = (event: SubmitEvent) => this.handleSubmit(event);
  private readonly boundChange = (event: Event) => this.handleChange(event);
  private root: HTMLElement | null = null;
  private questions: AdminCrudState['questions'] = [];
  private disciplines: AdminCrudState['disciplines'] = [];
  private courses: AdminCrudState['courses'] = [];
  private users: AdminCrudState['users'] = [];
  private activeTab: AdminTab = 'questions';
  private search = '';
  private difficulty: Difficulty | '' = '';
  private questionEditorOpen = false;
  private questionEditorId: string | null = null;
  private disciplineEditorOpen = false;
  private disciplineEditorId: string | null = null;
  private courseEditorOpen = false;
  private courseEditorId: string | null = null;
  private message = '';
  private messageKind: AdminCrudState['messageKind'] = '';
  private busy = false;
  private dataLoaded = false;
  private importPreview: AdminCrudState['importPreview'] = null;

  constructor(private readonly useCases: AdminUseCases) {}

  async mount(root: HTMLElement): Promise<void> {
    this.unmount();
    this.root = root;
    root.addEventListener('click', this.boundClick);
    root.addEventListener('submit', this.boundSubmit);
    root.addEventListener('change', this.boundChange);
    await this.loadData();
  }

  unmount(): void {
    if (!this.root) return;
    this.root.removeEventListener('click', this.boundClick);
    this.root.removeEventListener('submit', this.boundSubmit);
    this.root.removeEventListener('change', this.boundChange);
    this.root = null;
  }

  private state(): AdminCrudState {
    return {
      questions: this.questions,
      disciplines: this.disciplines,
      courses: this.courses,
      users: this.users,
      activeTab: this.activeTab,
      search: this.search,
      difficulty: this.difficulty,
      questionEditorOpen: this.questionEditorOpen,
      questionEditorId: this.questionEditorId,
      disciplineEditorOpen: this.disciplineEditorOpen,
      disciplineEditorId: this.disciplineEditorId,
      courseEditorOpen: this.courseEditorOpen,
      courseEditorId: this.courseEditorId,
      message: this.message,
      messageKind: this.messageKind,
      busy: this.busy,
      dataLoaded: this.dataLoaded,
      importPreview: this.importPreview
    };
  }

  private render(): void {
    if (this.root) this.root.innerHTML = renderAdminPage(this.state());
  }

  private async loadData(): Promise<void> {
    this.busy = true;
    this.message = '';
    this.messageKind = '';
    this.render();
    try {
      try {
        const [questions, disciplines, courses] = await Promise.all([
          this.useCases.questions.list(),
          this.useCases.disciplines.list(),
          this.useCases.courses.list()
        ]);
        this.questions = questions;
        this.disciplines = disciplines;
        this.courses = courses;
        this.dataLoaded = true;
      } catch (error) {
        this.message = errorText(error);
        this.messageKind = 'error';
        return;
      }

      this.users = await this.useCases.users.execute();
    } catch (error) {
      this.message = registeredUsersErrorText(error);
      this.messageKind = 'error';
    } finally {
      this.busy = false;
      this.render();
    }
  }

  private async mutate(
    action: () => Promise<unknown>,
    successMessage: string,
    afterSuccess: () => void
  ): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.message = '';
    this.messageKind = '';
    this.render();
    try {
      await action();
      afterSuccess();
      this.message = successMessage;
      this.messageKind = 'success';
      try {
        const [questions, disciplines, courses] = await Promise.all([
          this.useCases.questions.list(),
          this.useCases.disciplines.list(),
          this.useCases.courses.list()
        ]);
        this.questions = questions;
        this.disciplines = disciplines;
        this.courses = courses;
        this.dataLoaded = true;
      } catch (error) {
        this.message = `${successMessage} As listas de questões e disciplinas não puderam ser atualizadas: ${errorText(error)}`;
        this.messageKind = 'error';
      }
      try {
        this.users = await this.useCases.users.execute();
      } catch (error) {
        this.message = `${this.message || successMessage} A lista de inscritos não pôde ser atualizada: ${registeredUsersErrorText(error)}`;
        this.messageKind = 'error';
      }
    } catch (error) {
      this.message = errorText(error);
      this.messageKind = 'error';
    } finally {
      this.busy = false;
      this.render();
    }
  }

  private handleClick(event: Event): void {
    if (!(event.target instanceof Element) || this.busy) return;
    const button = event.target.closest<HTMLButtonElement>('[data-action]');
    if (!button || !this.root?.contains(button)) return;
    const id = button.dataset.id ?? '';

    switch (button.dataset.action) {
      case 'tab':
        this.activeTab = button.dataset.tab === 'disciplines' || button.dataset.tab === 'courses'
          ? button.dataset.tab
          : button.dataset.tab === 'users' ? 'users' : 'questions';
        this.message = '';
        this.render();
        break;
      case 'new-question':
        this.activeTab = 'questions';
        this.questionEditorOpen = true;
        this.questionEditorId = null;
        this.message = '';
        this.render();
        break;
      case 'edit-question':
        this.activeTab = 'questions';
        this.questionEditorOpen = true;
        this.questionEditorId = id;
        this.message = '';
        this.render();
        break;
      case 'toggle-question-publication': {
        const question = this.questions.find((item) => item.id === id);
        if (!question) {
          this.message = 'A questão selecionada não foi encontrada.';
          this.messageKind = 'error';
          this.render();
          break;
        }
        const isPublished = !question.isPublished;
        void this.mutate(
          () => this.useCases.questions.update(question.id, { isPublished }),
          isPublished ? 'Questão publicada no simulador.' : 'Questão retirada do simulador.',
          () => {
            this.questions = this.questions.map((item) =>
              item.id === question.id ? { ...item, isPublished } : item
            );
          }
        );
        break;
      }
      case 'delete-question':
        if (globalThis.confirm(`Excluir a questão "${id}"?`)) {
          void this.mutate(
            () => this.useCases.questions.delete(id),
            'Questão excluída.',
            () => {
              if (this.questionEditorId === id) this.questionEditorOpen = false;
            }
          );
        }
        break;
      case 'new-discipline':
      case 'create-first-discipline':
        this.activeTab = 'disciplines';
        this.disciplineEditorOpen = true;
        this.disciplineEditorId = null;
        this.message = '';
        this.render();
        break;
      case 'edit-discipline':
        this.activeTab = 'disciplines';
        this.disciplineEditorOpen = true;
        this.disciplineEditorId = id;
        this.message = '';
        this.render();
        break;
      case 'new-course':
        this.activeTab = 'courses';
        this.courseEditorOpen = true;
        this.courseEditorId = null;
        this.message = '';
        this.render();
        break;
      case 'edit-course':
        this.activeTab = 'courses';
        this.courseEditorOpen = true;
        this.courseEditorId = id;
        this.message = '';
        this.render();
        break;
      case 'delete-course':
        if (globalThis.confirm(`Excluir o curso "${id}"? As disciplinas vinculadas ficarão sem curso.`)) {
          void this.mutate(
            () => this.useCases.courses.delete(id),
            'Curso excluído.',
            () => {
              if (this.courseEditorId === id) this.courseEditorOpen = false;
            }
          );
        }
        break;
      case 'delete-discipline':
        if (globalThis.confirm(`Excluir a disciplina "${id}"? Questões vinculadas podem impedir a exclusão.`)) {
          void this.mutate(
            () => this.useCases.disciplines.delete(id),
            'Disciplina excluída.',
            () => {
              if (this.disciplineEditorId === id) this.disciplineEditorOpen = false;
            }
          );
        }
        break;
      case 'submit-discipline':
      case 'submit-course': {
        event.preventDefault();
        const form = button.closest<HTMLFormElement>('form');
        if (form) this.submitAdminForm(form);
        break;
      }
      case 'close-editor':
        this.questionEditorOpen = false;
        this.disciplineEditorOpen = false;
        this.courseEditorOpen = false;
        this.message = '';
        this.render();
        break;
      case 'add-option':
        this.addOption();
        break;
      case 'remove-option':
        this.removeOption(button);
        break;
      case 'export-backup':
        this.exportBackup();
        break;
      case 'import-csv':
        this.root?.querySelector<HTMLInputElement>('#admin-question-csv')?.click();
        break;
      case 'download-csv-template':
        this.downloadCsvTemplate();
        break;
      case 'clear-import':
        this.importPreview = null;
        this.message = '';
        this.render();
        break;
      case 'confirm-import':
        this.importQuestions();
        break;
      case 'retry-load':
        void this.loadData();
        break;
    }
  }

  private handleSubmit(event: SubmitEvent): void {
    if (!(event.target instanceof HTMLFormElement)) return;
    event.preventDefault();
    this.submitAdminForm(event.target);
  }

  private submitAdminForm(form: HTMLFormElement): void {
    if (!this.root?.contains(form)) return;
    if (this.busy || !form.reportValidity()) return;

    if (form.id === 'admin-question-filter') {
      const formData = new FormData(form);
      const rawDifficulty = String(formData.get('difficulty') ?? '');
      if (rawDifficulty && rawDifficulty !== 'facil' && rawDifficulty !== 'medio' && rawDifficulty !== 'dificil') {
        this.message = 'O filtro de dificuldade não é válido.';
        this.messageKind = 'error';
      } else {
        this.difficulty = rawDifficulty as Difficulty | '';
        this.search = String(formData.get('search') ?? '');
        this.message = '';
      }
      this.render();
    } else if (form.id === 'admin-question-form') {
      void this.saveQuestion(new FormData(form));
    } else if (form.id === 'admin-discipline-form') {
      void this.saveDiscipline(new FormData(form));
    } else if (form.id === 'admin-course-form') {
      void this.saveCourse(new FormData(form));
    }
  }

  private async saveQuestion(formData: FormData): Promise<void> {
    let input: CreateQuestionInput;
    try {
      input = parseQuestionForm(formData);
    } catch (error) {
      this.message = errorText(error);
      this.messageKind = 'error';
      this.render();
      return;
    }

    const id = this.questionEditorId;
    await this.mutate(
      () => id
        ? this.useCases.questions.update(id, {
            disciplineId: input.disciplineId,
            type: input.type,
            difficulty: input.difficulty,
            source: input.source,
            prompt: input.prompt,
            options: input.options,
            correctOption: input.correctOption,
            explanation: input.explanation,
            tags: input.tags,
            isPublished: input.isPublished
          })
        : this.useCases.questions.create(input),
      id ? 'Questão atualizada.' : 'Questão criada.',
      () => {
        this.questionEditorOpen = false;
        this.questionEditorId = null;
      }
    );
  }

  private async saveDiscipline(formData: FormData): Promise<void> {
    const input: CreateDisciplineInput = {
      id: String(formData.get('id') ?? '').trim(),
      courseId: String(formData.get('courseId') ?? '').trim() || null,
      name: String(formData.get('name') ?? '').trim(),
      targetAccuracy: Number(formData.get('targetAccuracy')),
      isPublished: formData.has('isPublished')
    };
    const id = this.disciplineEditorId;
    await this.mutate(
      () => id
        ? this.useCases.disciplines.update(id, {
            courseId: input.courseId,
            name: input.name,
            targetAccuracy: input.targetAccuracy,
            isPublished: input.isPublished
          })
        : this.useCases.disciplines.create(input),
      id ? 'Disciplina atualizada.' : 'Disciplina criada.',
      () => {
        this.disciplineEditorOpen = false;
        this.disciplineEditorId = null;
      }
    );
  }

  private async saveCourse(formData: FormData): Promise<void> {
    const input = parseCourseForm(formData);
    const id = this.courseEditorId;
    await this.mutate(
      () => id
        ? this.useCases.courses.update(id, {
            title: input.title,
            category: input.category,
            description: input.description,
            isPublished: input.isPublished
          })
        : this.useCases.courses.create(input),
      id ? 'Curso atualizado.' : 'Curso criado.',
      () => {
        this.courseEditorOpen = false;
        this.courseEditorId = null;
      }
    );
  }

  private handleChange(event: Event): void {
    if (event.target instanceof HTMLInputElement && event.target.id === 'admin-question-csv') {
      void this.previewCsv(event.target);
      return;
    }
    if (event.target instanceof HTMLSelectElement && event.target.dataset.importDiscipline !== undefined) {
      const preview = this.importPreview;
      if (!preview || this.busy) return;
      const mappings = { ...preview.disciplineMappings };
      mappings[event.target.dataset.importDiscipline] = event.target.value;
      try {
        this.importPreview = parseQuestionCsv(
          preview.rawContent,
          preview.fileName,
          this.disciplines,
          new Set(this.questions.map((question) => question.id)),
          mappings
        );
        this.message = '';
        this.messageKind = '';
      } catch (error) {
        this.message = errorText(error);
        this.messageKind = 'error';
      }
      this.render();
      return;
    }
    if (event.target instanceof HTMLInputElement && event.target.name === 'optionKey') {
      if (event.target.form) updateCorrectOptionSelect(event.target.form);
      return;
    }
    if (!(event.target instanceof HTMLSelectElement) || event.target.name !== 'type') return;
    const form = event.target.form;
    if (!form) return;
    const rows = Array.from(form.querySelectorAll<HTMLElement>('[data-option-row]'));

    if (event.target.value === 'tf') {
      if (rows.length > 2 && !globalThis.confirm('Verdadeiro ou falso usa duas alternativas. As alternativas adicionais serão removidas. Continuar?')) {
        event.target.value = 'mc';
        return;
      }
      rows.slice(2).forEach((row) => row.remove());
      const remainingRows = Array.from(form.querySelectorAll<HTMLElement>('[data-option-row]'));
      const texts = ['Verdadeiro', 'Falso'];
      remainingRows.forEach((row, index) => {
        const key = row.querySelector<HTMLInputElement>('input[name="optionKey"]');
        const text = row.querySelector<HTMLInputElement>('input[name="optionText"]');
        if (key) key.value = index === 0 ? 'A' : 'B';
        if (text) text.value = texts[index] ?? '';
        const remove = row.querySelector<HTMLButtonElement>('[data-action="remove-option"]');
        if (remove) remove.disabled = true;
      });
    } else {
      form.querySelectorAll<HTMLButtonElement>('[data-action="remove-option"]')
        .forEach((button) => { button.disabled = rows.length <= 2; });
    }

    const addButton = form.querySelector<HTMLButtonElement>('[data-action="add-option"]');
    if (addButton) addButton.hidden = event.target.value === 'tf';
    updateCorrectOptionSelect(form);
  }

  private addOption(): void {
    const form = this.root?.querySelector<HTMLFormElement>('#admin-question-form');
    const list = form?.querySelector<HTMLElement>('#admin-option-list');
    if (!form || !list || form.querySelector<HTMLSelectElement>('select[name="type"]')?.value === 'tf'
      || list.querySelectorAll('[data-option-row]').length >= 10) return;
    const usedKeys = new Set(Array.from(form.querySelectorAll<HTMLInputElement>('input[name="optionKey"]'))
      .map((input) => input.value.trim()));
    const key = Array.from('ABCDEFGHIJ').find((candidate) => !usedKeys.has(candidate));
    if (!key) return;

    const row = document.createElement('div');
    row.className = 'admin-option-row';
    row.dataset.optionRow = '';
    row.innerHTML = `
      <label><span>Chave</span><input name="optionKey" maxlength="12" value="${key}" pattern="[A-Z][A-Z0-9_-]{0,11}" required></label>
      <label class="admin-option-text"><span>Texto da alternativa</span><input name="optionText" maxlength="2000" required></label>
      <button class="admin-icon-button is-danger" type="button" data-action="remove-option" aria-label="Remover alternativa ${key}">Remover</button>`;
    list.append(row);
    updateCorrectOptionSelect(form);
    row.querySelector<HTMLInputElement>('input[name="optionText"]')?.focus();
  }

  private removeOption(button: HTMLButtonElement): void {
    const form = button.closest<HTMLFormElement>('#admin-question-form');
    const rows = form?.querySelectorAll('[data-option-row]');
    if (!form || !rows || rows.length <= 2) return;
    button.closest('[data-option-row]')?.remove();
    form.querySelectorAll<HTMLButtonElement>('[data-action="remove-option"]')
      .forEach((remove) => { remove.disabled = form.querySelectorAll('[data-option-row]').length <= 2; });
    updateCorrectOptionSelect(form);
  }

  private exportBackup(): void {
    const backup = {
      formatVersion: 1,
      exportedAt: new Date().toISOString(),
      courses: this.courses,
      disciplines: this.disciplines,
      questions: this.questions
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `vertice-backup-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    globalThis.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  private async previewCsv(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.busy) return;
    if (!file.name.toLocaleLowerCase('en-US').endsWith('.csv')) {
      this.message = 'Selecione um arquivo .csv.';
      this.messageKind = 'error';
      this.render();
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.message = 'O arquivo CSV deve ter no máximo 5 MB.';
      this.messageKind = 'error';
      this.render();
      return;
    }

    try {
      const preview = parseQuestionCsv(
        await file.text(),
        file.name,
        this.disciplines,
        new Set(this.questions.map((question) => question.id))
      );
      this.importPreview = preview;
      this.message = '';
      this.messageKind = '';
    } catch (error) {
      this.importPreview = null;
      this.message = errorText(error);
      this.messageKind = 'error';
    }
    this.render();
  }

  private importQuestions(): void {
    const preview = this.importPreview;
    if (!preview || preview.issues.length || !preview.questions.length) return;
    void this.mutate(
      () => this.useCases.questions.createMany(preview.questions),
      `${preview.questions.length} questão(ões) importada(s) como rascunho.`,
      () => {
        this.importPreview = null;
        this.activeTab = 'questions';
      }
    );
  }

  private downloadCsvTemplate(): void {
    const blob = new Blob([`\uFEFF${QUESTION_CSV_TEMPLATE}\r\n`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'modelo-importacao-questoes.csv';
    anchor.click();
    globalThis.setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
