import type { AuthenticatedUser } from '../../application/ports/AuthGateway.js';
import type { StudyQueueFilters } from '../../domain/entities/StudySession.js';
import type { Difficulty, StudyQuestion } from '../../domain/entities/Question.js';
import type { FinishStudySession } from '../../application/use-cases/study/FinishStudySession.js';
import type { ListStudyDisciplines } from '../../application/use-cases/study/ListStudyDisciplines.js';
import type { StartStudySession } from '../../application/use-cases/study/StartStudySession.js';
import type { SubmitAnswer } from '../../application/use-cases/study/SubmitAnswer.js';
import {
  renderStudyLoading,
  renderStudyQuestion,
  renderStudySetup,
  renderStudySummary,
  type ActiveStudyRun,
  type StudyAnswerOutcome,
  type StudyRunSummary
} from './StudySimulatorView.js';

interface StudySimulatorUseCases {
  listDisciplines: ListStudyDisciplines;
  startSession: StartStudySession;
  submitAnswer: SubmitAnswer;
  finishSession: FinishStudySession;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStudyQuestion(value: unknown): value is StudyQuestion {
  if (!isRecord(value) || !isRecord(value.options)) return false;
  return typeof value.id === 'string'
    && typeof value.disciplineId === 'string'
    && (value.type === 'mc' || value.type === 'tf')
    && (value.difficulty === 'facil' || value.difficulty === 'medio' || value.difficulty === 'dificil')
    && typeof value.source === 'string'
    && typeof value.prompt === 'string'
    && Object.values(value.options).every((option) => typeof option === 'string')
    && Array.isArray(value.tags)
    && value.tags.every((tag) => typeof tag === 'string')
    && typeof value.createdAt === 'string'
    && typeof value.updatedAt === 'string';
}

function isStudyOutcome(value: unknown): value is StudyAnswerOutcome {
  if (!isRecord(value)) return false;
  if (value.status === 'skipped') return true;
  return (value.status === 'correct' || value.status === 'incorrect')
    && typeof value.selectedOption === 'string'
    && typeof value.correctOption === 'string'
    && typeof value.explanation === 'string';
}

function isActiveRun(value: unknown, userId: string): value is ActiveStudyRun {
  if (!isRecord(value) || !Array.isArray(value.questions)) return false;
  if (
    value.userId !== userId
    || typeof value.sessionId !== 'string'
    || typeof value.startedAt !== 'string'
    || typeof value.disciplineName !== 'string'
    || !Number.isInteger(value.currentIndex)
    || typeof value.currentIndex !== 'number'
    || value.currentIndex < 0
    || value.currentIndex >= value.questions.length
    || value.questions.length === 0
    || !value.questions.every(isStudyQuestion)
    || !isRecord(value.outcomes)
    || !isRecord(value.elapsedSeconds)
    || !isRecord(value.selectedOptions)
  ) return false;

  const questionIds = new Set(value.questions.map((question) => (question as StudyQuestion).id));
  return Object.entries(value.outcomes).every(([id, outcome]) => questionIds.has(id) && isStudyOutcome(outcome))
    && Object.entries(value.elapsedSeconds).every(([id, seconds]) =>
      questionIds.has(id) && Number.isInteger(seconds) && typeof seconds === 'number' && seconds >= 0)
    && Object.entries(value.selectedOptions).every(([id, option]) =>
      questionIds.has(id) && typeof option === 'string');
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocorreu um erro inesperado no simulador.';
}

function isDifficulty(value: string): value is Difficulty {
  return value === 'facil' || value === 'medio' || value === 'dificil';
}

export class StudySimulatorController {
  private readonly storageKey: string;
  private readonly boundClick = (event: Event) => this.handleClick(event);
  private readonly boundSubmit = (event: SubmitEvent) => this.handleSubmit(event);
  private readonly boundPageHide = () => this.persistElapsedTime();
  private root: HTMLElement | null = null;
  private disciplines: Awaited<ReturnType<ListStudyDisciplines['execute']>> = [];
  private run: ActiveStudyRun | null = null;
  private summary: StudyRunSummary | null = null;
  private selectedOption = '';
  private activeSince: number | null = null;
  private timer: number | null = null;
  private loading = true;
  private busy = false;
  private initialized = false;
  private message = '';
  private restoreNotice = '';
  private initialFilters: Pick<StudyQueueFilters, 'disciplineId' | 'status'> = { status: 'all' };

  constructor(
    private readonly user: AuthenticatedUser,
    private readonly useCases: StudySimulatorUseCases
  ) {
    this.storageKey = `vertice.activeStudySession:${user.id}`;
    this.restoreRun();
  }

  async mount(root: HTMLElement): Promise<void> {
    this.unmount();
    this.root = root;
    root.addEventListener('click', this.boundClick);
    root.addEventListener('submit', this.boundSubmit);
    globalThis.addEventListener('pagehide', this.boundPageHide);

    if (!this.initialized) await this.loadDisciplines();
    if (this.run && !this.hasSubmitted(this.run.questions[this.run.currentIndex]?.id ?? '')) {
      this.activeSince = Date.now();
    }
    this.render();
  }

  unmount(): void {
    this.pauseActiveTimer();
    if (this.timer !== null) globalThis.clearInterval(this.timer);
    this.timer = null;
    if (!this.root) return;
    this.root.removeEventListener('click', this.boundClick);
    this.root.removeEventListener('submit', this.boundSubmit);
    globalThis.removeEventListener('pagehide', this.boundPageHide);
    this.root = null;
  }

  setInitialFilters(filters: Pick<StudyQueueFilters, 'disciplineId' | 'status'>): void {
    this.initialFilters = filters;
  }

  async finishForSignOut(): Promise<void> {
    if (this.busy) throw new Error('Aguarde a resposta atual ser salva antes de sair da conta.');
    if (this.run) {
      this.pauseActiveTimer();
      try {
        await this.useCases.finishSession.execute(this.run.sessionId);
      } catch (error) {
        const question = this.run.questions[this.run.currentIndex];
        if (question && !this.hasSubmitted(question.id)) this.activeSince = Date.now();
        throw error;
      }
    }
    this.run = null;
    this.summary = null;
    this.selectedOption = '';
    this.removeSavedRun();
  }

  private restoreRun(): void {
    const stored = globalThis.sessionStorage.getItem(this.storageKey);
    if (!stored) return;

    let value: unknown;
    try {
      value = JSON.parse(stored);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      this.restoreNotice = 'A sessão salva estava corrompida e foi descartada. Inicie uma nova sessão.';
      this.removeSavedRun();
      return;
    }

    if (!isActiveRun(value, this.user.id)) {
      this.restoreNotice = 'A sessão salva não pôde ser validada e foi descartada. Inicie uma nova sessão.';
      this.removeSavedRun();
      return;
    }

    this.run = value;
  }

  private async loadDisciplines(): Promise<void> {
    this.loading = true;
    this.message = '';
    this.render();
    try {
      this.disciplines = await this.useCases.listDisciplines.execute();
      this.initialized = true;
    } catch (error) {
      this.message = getErrorMessage(error);
      this.initialized = false;
    } finally {
      this.loading = false;
      this.render();
    }
  }

  private render(): void {
    if (!this.root) return;
    if (this.timer !== null) globalThis.clearInterval(this.timer);
    this.timer = null;
    if (this.loading || this.busy) {
      this.root.innerHTML = renderStudyLoading(this.busy ? 'Salvando a sessão…' : 'Carregando disciplinas…');
      return;
    }

    if (this.run) {
      const currentQuestion = this.run.questions[this.run.currentIndex];
      if (currentQuestion && !this.hasSubmitted(currentQuestion.id) && this.activeSince === null) {
        this.activeSince = Date.now();
      }
      this.root.innerHTML = renderStudyQuestion(
        this.run,
        this.selectedOption || this.run.selectedOptions[currentQuestion?.id ?? ''] || '',
        this.elapsedFor(currentQuestion?.id ?? ''),
        this.message
      );
      this.startTimer();
      return;
    }

    if (this.summary) {
      this.root.innerHTML = renderStudySummary(this.summary, this.message);
      return;
    }

    this.root.innerHTML = renderStudySetup(
      this.disciplines,
      this.initialFilters.disciplineId ?? '',
      this.message || this.restoreNotice,
      this.initialFilters.status ?? 'all'
    );
  }

  private startTimer(): void {
    if (!this.run || !this.root) return;
    const question = this.run.questions[this.run.currentIndex];
    if (!question || this.hasSubmitted(question.id)) return;
    this.timer = globalThis.setInterval(() => {
      const timerElement = this.root?.querySelector<HTMLElement>('#study-timer');
      if (timerElement) timerElement.textContent = this.formatTime(this.elapsedFor(question.id));
    }, 1000);
  }

  private formatTime(seconds: number): string {
    const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
    return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`;
  }

  private elapsedFor(questionId: string): number {
    if (!this.run) return 0;
    const stored = this.run.elapsedSeconds[questionId] ?? 0;
    const active = this.activeSince === null ? 0 : Math.floor((Date.now() - this.activeSince) / 1000);
    return stored + Math.max(active, 0);
  }

  private pauseActiveTimer(): void {
    if (!this.run || this.activeSince === null) return;
    const question = this.run.questions[this.run.currentIndex];
    if (question) this.run.elapsedSeconds[question.id] = this.elapsedFor(question.id);
    this.activeSince = null;
    this.persistRun();
  }

  private hasSubmitted(questionId: string): boolean {
    const status = this.run?.outcomes[questionId]?.status;
    return status === 'correct' || status === 'incorrect';
  }

  private handleClick(event: Event): void {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('[data-action]');
    if (!button || !this.root?.contains(button) || this.busy) return;

    const action = button.dataset.action;
    if (action === 'retry') {
      void this.loadDisciplines();
    } else if (action === 'select') {
      this.selectOption(button.dataset.option ?? '');
    } else if (action === 'submit') {
      void this.submitCurrentAnswer();
    } else if (action === 'skip') {
      this.skipCurrentQuestion();
    } else if (action === 'go') {
      this.moveToQuestion(Number(button.dataset.index));
    } else if (action === 'previous') {
      this.moveToQuestion((this.run?.currentIndex ?? 0) - 1);
    } else if (action === 'next') {
      this.moveToQuestion((this.run?.currentIndex ?? 0) + 1);
    } else if (action === 'finish') {
      void this.finishCurrentSession();
    } else if (action === 'restart') {
      this.summary = null;
      this.message = '';
      this.render();
    }
  }

  private handleSubmit(event: SubmitEvent): void {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || form.id !== 'study-setup-form') return;
    event.preventDefault();
    void this.startSession(new FormData(form));
  }

  private async startSession(formData: FormData): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.message = '';
    this.render();

    try {
      const status = String(formData.get('status') ?? 'all');
      if (status !== 'all' && status !== 'unanswered' && status !== 'wrong') {
        throw new Error('O filtro da fila selecionado não é válido.');
      }
      const rawDifficulty = String(formData.get('difficulty') ?? '');
      let difficulty: Difficulty | undefined;
      if (rawDifficulty) {
        if (!isDifficulty(rawDifficulty)) throw new Error('A dificuldade selecionada não é válida.');
        difficulty = rawDifficulty;
      }
      const rawLimit = String(formData.get('questionLimit') ?? '');
      const questionLimit = rawLimit ? Number(rawLimit) : undefined;
      if (questionLimit !== undefined && (!Number.isInteger(questionLimit) || questionLimit < 1 || questionLimit > 100)) {
        throw new Error('A quantidade de questões deve ser um inteiro entre 1 e 100.');
      }
      const disciplineId = String(formData.get('disciplineId') ?? '').trim() || undefined;
      const filters: StudyQueueFilters = {
        status,
        ...(difficulty ? { difficulty } : {}),
        ...(questionLimit !== undefined ? { questionLimit } : {}),
        ...(disciplineId ? { disciplineId } : {})
      };
      const result = await this.useCases.startSession.execute(filters);

      if (!result.id || !result.startedAt || !result.questions.length) {
        this.message = 'Não há questões publicadas que correspondam a esses filtros. Escolha outra fila ou solicite a publicação de questões.';
        return;
      }

      this.run = {
        userId: this.user.id,
        sessionId: result.id,
        startedAt: result.startedAt,
        disciplineName: this.disciplines.find((item) => item.id === disciplineId)?.name
          ?? (disciplineId ? 'Disciplina selecionada' : 'Todas as disciplinas'),
        questions: result.questions,
        currentIndex: 0,
        outcomes: {},
        elapsedSeconds: {},
        selectedOptions: {}
      };
      this.selectedOption = '';
      this.activeSince = Date.now();
      this.persistRun();
    } catch (error) {
      this.message = getErrorMessage(error);
    } finally {
      this.busy = false;
      this.render();
    }
  }

  private selectOption(option: string): void {
    const question = this.run?.questions[this.run.currentIndex];
    if (!this.run || !question || this.hasSubmitted(question.id) || !(option in question.options)) return;
    this.selectedOption = option;
    this.run.selectedOptions[question.id] = option;
    this.message = '';
    this.persistRun();
    this.render();
  }

  private async submitCurrentAnswer(): Promise<void> {
    const run = this.run;
    const question = run?.questions[run.currentIndex];
    const selectedOption = this.selectedOption || run?.selectedOptions[question?.id ?? ''];
    if (!run || !question || !selectedOption || this.hasSubmitted(question.id) || this.busy) return;

    const timeSec = this.elapsedFor(question.id);
    run.elapsedSeconds[question.id] = timeSec;
    this.activeSince = null;
    this.busy = true;
    this.message = '';
    this.persistRun();
    this.render();

    try {
      const result = await this.useCases.submitAnswer.execute({
        questionId: question.id,
        selectedOption,
        timeSec,
        studySessionId: run.sessionId
      });
      run.outcomes[question.id] = {
        status: result.answer.isCorrect ? 'correct' : 'incorrect',
        selectedOption,
        correctOption: result.correctOption,
        explanation: result.explanation
      };
      this.selectedOption = '';
      this.persistRun();
    } catch (error) {
      this.message = getErrorMessage(error);
      this.activeSince = Date.now();
    } finally {
      this.busy = false;
      this.render();
    }
  }

  private skipCurrentQuestion(): void {
    const run = this.run;
    const question = run?.questions[run.currentIndex];
    if (!run || !question || this.hasSubmitted(question.id)) return;

    this.pauseActiveTimer();
    run.outcomes[question.id] = { status: 'skipped' };
    if (run.currentIndex < run.questions.length - 1) run.currentIndex += 1;
    this.selectedOption = '';
    this.message = '';
    this.activeSince = null;
    this.persistRun();
    this.render();
  }

  private moveToQuestion(index: number): void {
    const run = this.run;
    if (!run || !Number.isInteger(index) || index < 0 || index >= run.questions.length || index === run.currentIndex) {
      return;
    }
    this.pauseActiveTimer();
    run.currentIndex = index;
    this.selectedOption = run.selectedOptions[run.questions[index]?.id ?? ''] ?? '';
    this.message = '';
    this.activeSince = null;
    this.persistRun();
    this.render();
  }

  private async finishCurrentSession(): Promise<void> {
    const run = this.run;
    if (!run || this.busy) return;
    this.pauseActiveTimer();
    this.busy = true;
    this.message = '';
    this.render();

    try {
      await this.useCases.finishSession.execute(run.sessionId);
      const outcomes = Object.values(run.outcomes);
      const correct = outcomes.filter((item) => item.status === 'correct').length;
      const incorrect = outcomes.filter((item) => item.status === 'incorrect').length;
      const skipped = outcomes.filter((item) => item.status === 'skipped').length;
      this.summary = {
        correct,
        incorrect,
        skipped,
        unanswered: run.questions.length - outcomes.length,
        total: run.questions.length,
        durationSeconds: Math.max(0, Math.floor((Date.now() - Date.parse(run.startedAt)) / 1000))
      };
      this.run = null;
      this.selectedOption = '';
      this.removeSavedRun();
    } catch (error) {
      this.message = getErrorMessage(error);
    } finally {
      this.busy = false;
      this.render();
    }
  }

  private persistElapsedTime(): void {
    this.pauseActiveTimer();
  }

  private persistRun(): void {
    if (!this.run) return;
    const snapshot: ActiveStudyRun = {
      ...this.run,
      elapsedSeconds: { ...this.run.elapsedSeconds }
    };
    if (this.activeSince !== null) {
      const question = this.run.questions[this.run.currentIndex];
      if (question) snapshot.elapsedSeconds[question.id] = this.elapsedFor(question.id);
    }
    globalThis.sessionStorage.setItem(this.storageKey, JSON.stringify(snapshot));
  }

  private removeSavedRun(): void {
    globalThis.sessionStorage.removeItem(this.storageKey);
  }
}
