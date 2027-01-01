import type { Discipline } from '../../domain/entities/Discipline.js';
import type { StudyQuestion } from '../../domain/entities/Question.js';
import { escapeHtml } from '../escapeHtml.js';

export type StudyAnswerOutcome =
  | {
      status: 'correct' | 'incorrect';
      selectedOption: string;
      correctOption: string;
      explanation: string;
    }
  | { status: 'skipped' };

export interface ActiveStudyRun {
  userId: string;
  sessionId: string;
  startedAt: string;
  disciplineName: string;
  questions: StudyQuestion[];
  currentIndex: number;
  outcomes: Record<string, StudyAnswerOutcome>;
  elapsedSeconds: Record<string, number>;
  selectedOptions: Record<string, string>;
}

export interface StudyRunSummary {
  correct: number;
  incorrect: number;
  skipped: number;
  unanswered: number;
  total: number;
  durationSeconds: number;
}

const difficultyLabels = {
  facil: 'Fácil',
  medio: 'Médio',
  dificil: 'Difícil'
} as const;

const statusLabels = {
  all: 'Todas as questões',
  unanswered: 'Ainda não respondidas',
  wrong: 'Respondidas incorretamente'
} as const;

export function renderStudyLoading(message = 'Preparando seu simulador…'): string {
  return `<p class="study-status-card" role="status">${escapeHtml(message)}</p>`;
}

export function renderStudySetup(
  disciplines: Discipline[],
  selectedDisciplineId = '',
  message = '',
  selectedStatus: 'all' | 'unanswered' | 'wrong' = 'all'
): string {
  const disciplineOptions = disciplines.map((discipline) => `
    <option value="${escapeHtml(discipline.id)}" ${discipline.id === selectedDisciplineId ? 'selected' : ''}>
      ${escapeHtml(discipline.name)}
    </option>`).join('');

  return `
    <section class="study-setup-card">
      <div class="study-section-heading">
        <div>
          <span class="dashboard-eyebrow">BuildStudyQueue</span>
          <h2>Configure sua sessão</h2>
          <p>Escolha uma disciplina e os critérios da fila. Suas respostas serão registradas no seu histórico.</p>
        </div>
      </div>
      ${message ? `<p class="study-inline-message is-error" role="alert">${escapeHtml(message)}</p>` : ''}
      ${disciplines.length ? `
        <form class="study-setup-form" id="study-setup-form">
          <label class="study-field">
            <span>Disciplina</span>
            <select name="disciplineId">
              <option value="">Todas as disciplinas</option>
              ${disciplineOptions}
            </select>
          </label>
          <label class="study-field">
            <span>Dificuldade</span>
            <select name="difficulty">
              <option value="">Todas</option>
              <option value="facil">Fácil</option>
              <option value="medio">Médio</option>
              <option value="dificil">Difícil</option>
            </select>
          </label>
          <label class="study-field">
            <span>Fila</span>
            <select name="status">
              ${Object.entries(statusLabels).map(([value, label]) =>
                `<option value="${value}" ${value === selectedStatus ? 'selected' : ''}>${label}</option>`
              ).join('')}
            </select>
          </label>
          <label class="study-field">
            <span>Quantidade de questões</span>
            <select name="questionLimit">
              <option value="5">5 questões</option>
              <option value="10">10 questões</option>
              <option value="15" selected>15 questões</option>
              <option value="">Todas disponíveis</option>
            </select>
          </label>
          <div class="study-setup-actions">
            <p>O gabarito e a explicação só aparecem após confirmar cada resposta.</p>
            <button class="dashboard-primary-button" type="submit">
              <span aria-hidden="true">▶</span> Iniciar sessão
            </button>
          </div>
        </form>
      ` : `
        <div class="study-empty-state" role="status">
          <strong>Nenhuma disciplina publicada</strong>
          <p>As disciplinas disponíveis aparecerão aqui quando forem publicadas no banco de questões.</p>
          ${message ? '<button class="study-secondary-button" type="button" data-action="retry">Tentar novamente</button>' : ''}
        </div>
      `}
    </section>`;
}

function formatTime(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60).toString().padStart(2, '0');
  const remaining = (safeSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remaining}`;
}

function statusClass(run: ActiveStudyRun, questionId: string): string {
  const outcome = run.outcomes[questionId];
  if (!outcome) return 'is-pending';
  return outcome.status === 'skipped' ? 'is-skipped' : `is-${outcome.status}`;
}

export function renderStudyQuestion(
  run: ActiveStudyRun,
  selectedOption: string,
  elapsedSeconds: number,
  message = ''
): string {
  const question = run.questions[run.currentIndex];
  if (!question) return '<p class="study-status-card" role="alert">A questão atual não existe.</p>';
  const outcome = run.outcomes[question.id];
  const answerOutcome = outcome?.status === 'correct' || outcome?.status === 'incorrect' ? outcome : null;
  const answered = answerOutcome !== null;
  const options = Object.entries(question.options).map(([key, text]) => {
    const isSelected = selectedOption === key;
    const isCorrect = answerOutcome?.correctOption === key;
    const optionClass = isCorrect ? 'is-correct' : isSelected && answered ? 'is-incorrect' : isSelected ? 'is-selected' : '';
    return `
      <button class="study-option ${optionClass}" type="button" role="radio"
        aria-checked="${isSelected}" ${answered ? 'disabled' : ''}
        data-action="select" data-option="${escapeHtml(key)}">
        <span class="study-option-key">${escapeHtml(key)}</span>
        <span class="study-option-text">${escapeHtml(text)}</span>
        ${isCorrect ? '<span class="study-option-state" aria-label="Resposta correta">✓</span>' : ''}
      </button>`;
  }).join('');

  const feedback = answerOutcome
    ? `<section class="study-answer-feedback ${answerOutcome.status === 'correct' ? 'is-correct' : 'is-incorrect'}" role="status">
        <strong>${answerOutcome.status === 'correct' ? 'Resposta correta' : `Resposta incorreta · correta: ${escapeHtml(answerOutcome.correctOption)}`}</strong>
        ${answerOutcome.explanation ? `<p>${escapeHtml(answerOutcome.explanation)}</p>` : ''}
      </section>`
    : outcome?.status === 'skipped'
      ? '<p class="study-skip-note">Questão pulada. Você ainda pode respondê-la antes de encerrar a sessão.</p>'
      : '';
  const progress = Math.round(((run.currentIndex + 1) / run.questions.length) * 100);
  const answerOutcomes = Object.values(run.outcomes)
    .filter((item) => item.status === 'correct' || item.status === 'incorrect');
  const countAnswered = answerOutcomes.length;
  const countCorrect = answerOutcomes.filter((item) => item.status === 'correct').length;
  const accuracy = countAnswered ? Math.round((countCorrect / countAnswered) * 100) : null;
  const questionNumber = String(run.currentIndex + 1).padStart(2, '0');

  return `
    <section class="study-progress-card" aria-label="Progresso da sessão">
      <div class="study-progress-heading">
        <div class="study-badges">
          <strong>${escapeHtml(run.disciplineName)}</strong>
          <span class="study-badge is-${question.difficulty}">${difficultyLabels[question.difficulty]}</span>
          <span class="study-badge">${question.type === 'tf' ? 'Verdadeiro ou falso' : 'Múltipla escolha'}</span>
        </div>
        <div class="study-session-metadata">
          <span class="study-timer" id="study-timer" aria-label="Tempo nesta questão">${formatTime(elapsedSeconds)}</span>
          <span>Questão ${questionNumber} / ${run.questions.length}</span>
        </div>
      </div>
      <progress class="study-progress-track" max="100" value="${progress}" aria-label="Progresso da sessão">${progress}%</progress>
    </section>

    <section class="study-workspace">
      <article class="study-question-card">
        <header class="study-question-header">
          <span>${escapeHtml(question.id)}</span>
          <span>${escapeHtml(question.tags.join(' · ') || question.source)}</span>
        </header>
        <p class="study-question-prompt">${escapeHtml(question.prompt)}</p>
        <div class="study-options" role="radiogroup" aria-label="Alternativas da questão">
          ${options}
        </div>
        ${message ? `<p class="study-inline-message is-error" role="alert">${escapeHtml(message)}</p>` : ''}
        ${feedback}
        <footer class="study-question-actions">
          ${answered
            ? '<span class="study-answer-recorded">Resposta registrada</span>'
            : `<button class="study-secondary-button" type="button" data-action="skip">Pular questão</button>
              <button class="dashboard-primary-button" type="button" data-action="submit" ${selectedOption ? '' : 'disabled'}>
                Confirmar resposta
              </button>`}
        </footer>
        <nav class="study-sequential-nav" aria-label="Navegar pelas questões">
          <button type="button" class="study-secondary-button" data-action="previous" ${run.currentIndex === 0 ? 'disabled' : ''}>
            ← Anterior
          </button>
          <span>${run.currentIndex + 1} de ${run.questions.length}</span>
          <button type="button" class="study-secondary-button" data-action="next" ${run.currentIndex === run.questions.length - 1 ? 'disabled' : ''}>
            Próxima →
          </button>
        </nav>
      </article>

      <aside class="study-map-card" aria-label="Mapa da sessão">
        <div>
          <h2>Mapa da sessão</h2>
          <p>Questões respondidas: ${countAnswered} / ${run.questions.length}</p>
        </div>
        <div class="study-question-map">
          ${run.questions.map((item, index) => `
            <button class="study-map-item ${statusClass(run, item.id)} ${index === run.currentIndex ? 'is-current' : ''}"
              type="button" data-action="go" data-index="${index}"
              aria-label="Ir para questão ${index + 1}, ${run.outcomes[item.id]?.status ?? 'não respondida'}"
              aria-current="${index === run.currentIndex ? 'step' : 'false'}">
              ${String(index + 1).padStart(2, '0')}
            </button>`).join('')}
        </div>
        <div class="study-map-legend">
          <span><i class="is-correct"></i>Acerto</span>
          <span><i class="is-incorrect"></i>Erro</span>
          <span><i class="is-skipped"></i>Pulada</span>
          <span><i class="is-pending"></i>Pendente</span>
        </div>
        <div class="study-session-stats">
          <div>
            <span>Acertos parciais</span>
            <strong>${countCorrect} / ${countAnswered} (${accuracy === null ? '—' : `${accuracy}%`})</strong>
          </div>
          <div>
            <span>Sessão ID</span>
            <code>#${escapeHtml(run.sessionId.slice(0, 8))}</code>
          </div>
        </div>
        <div class="study-session-actions">
          <span>${countAnswered} respondida(s)</span>
          <button type="button" class="study-secondary-button is-danger" data-action="finish">Encerrar sessão</button>
        </div>
      </aside>
    </section>`;
}

export function renderStudySummary(summary: StudyRunSummary, message = ''): string {
  const answered = summary.correct + summary.incorrect;
  const accuracy = answered ? Math.round((summary.correct / answered) * 100) : 0;
  const durationMinutes = Math.floor(summary.durationSeconds / 60);
  const durationSeconds = summary.durationSeconds % 60;

  return `
    <section class="study-summary-card">
      <span class="dashboard-eyebrow">StudySession</span>
      <h2>Sessão encerrada</h2>
      <p class="study-summary-intro">Confira o resultado desta sessão. Suas respostas foram adicionadas ao histórico de desempenho.</p>
      ${message ? `<p class="study-inline-message is-error" role="alert">${escapeHtml(message)}</p>` : ''}
      <div class="study-summary-grid">
        <article><span>Acertos</span><strong class="is-correct">${summary.correct}</strong></article>
        <article><span>Erros</span><strong class="is-incorrect">${summary.incorrect}</strong></article>
        <article><span>Precisão</span><strong>${accuracy}%</strong></article>
        <article><span>Sem resposta</span><strong>${summary.skipped + summary.unanswered}</strong></article>
      </div>
      <p class="study-summary-time">Tempo de sessão: ${durationMinutes} min ${String(durationSeconds).padStart(2, '0')} s</p>
      <button class="study-secondary-button" type="button" data-action="restart">Nova sessão</button>
      <a class="dashboard-primary-button" href="#dashboard">Voltar ao dashboard</a>
    </section>`;
}
