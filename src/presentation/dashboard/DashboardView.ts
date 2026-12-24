import type { AuthenticatedUser } from '../../application/ports/AuthGateway.js';
import type { DashboardMetrics } from '../../application/use-cases/analytics/GetDashboardMetrics.js';

const difficultyLabels = {
  facil: 'Fácil',
  medio: 'Médio',
  dificil: 'Difícil'
} as const;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character] ?? character);
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase('pt-BR') ?? '')
    .join('') || 'E';
}

export function createDashboardShell(user: AuthenticatedUser): string {
  const name = escapeHtml(user.displayName);
  const email = escapeHtml(user.email ?? '');
  const avatarInitials = escapeHtml(initials(user.displayName));
  const role = user.role === 'admin' ? 'Administração' : 'Estudante';

  return `
    <div class="dashboard-shell">
      <aside class="dashboard-sidebar">
        <div class="dashboard-sidebar-top">
          <a class="dashboard-brand" href="/" aria-label="Vértice Acadêmico, página inicial">
            <span class="dashboard-brand-mark" aria-hidden="true">V</span>
            <span>
              <strong>Vértice</strong>
              <small>plataforma-estudos</small>
            </span>
          </a>
          <nav class="dashboard-nav" aria-label="Navegação principal">
            <a class="dashboard-nav-link is-active" href="#dashboard" aria-current="page">
              <span class="nav-glyph" aria-hidden="true">▦</span>
              <span>Dashboard</span>
            </a>
            <span class="dashboard-nav-link is-disabled" aria-disabled="true" title="Próxima tela a ser migrada">
              <span class="nav-glyph" aria-hidden="true">▤</span>
              <span>Simulador</span>
              <small>Em breve</small>
            </span>
            ${user.role === 'admin' ? `
              <span class="dashboard-nav-link is-disabled" aria-disabled="true" title="Próxima tela a ser migrada">
                <span class="nav-glyph" aria-hidden="true">⚙</span>
                <span>Administração</span>
                <small>Em breve</small>
              </span>
            ` : ''}
          </nav>
        </div>
        <div class="dashboard-profile">
          <span class="dashboard-avatar" aria-hidden="true">${avatarInitials}</span>
          <span class="dashboard-profile-copy">
            <strong>${name}</strong>
            <small>${role}</small>
          </span>
          <button class="dashboard-sign-out" id="dashboard-sign-out" type="button" aria-label="Sair da conta" title="Sair">
            <span aria-hidden="true">↪</span>
          </button>
        </div>
      </aside>
      <div class="dashboard-main">
        <header class="dashboard-header">
          <div>
            <span class="dashboard-eyebrow">AnalyticsDashboard</span>
            <h1>Desempenho e telemetria</h1>
          </div>
          <button class="dashboard-primary-button" type="button" disabled title="O simulador será migrado em seguida">
            <span aria-hidden="true">▶</span>
            Iniciar sessão
          </button>
        </header>
        <p class="dashboard-global-status" id="dashboard-global-status" role="status" aria-live="polite" hidden></p>
        <main class="dashboard-content" id="dashboard-content" aria-live="polite">
          <p class="dashboard-loading" role="status">Carregando seu desempenho…</p>
        </main>
      </div>
    </div>`;
}

function recentWeek(metrics: DashboardMetrics): Array<{ date: string; label: string; accuracy: number | null; attempts: number }> {
  const byDate = new Map(metrics.timeSeries.map((point) => [point.date, point]));
  const today = new Date();
  const utcToday = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(utcToday);
    date.setUTCDate(date.getUTCDate() - (6 - index));
    const key = date.toISOString().slice(0, 10);
    const point = byDate.get(key);
    return {
      date: key,
      label: new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' }).format(date).replace('.', ''),
      accuracy: point?.accuracyPct ?? null,
      attempts: point?.totalAttempts ?? 0
    };
  });
}

function predominantDifficulty(row: DashboardMetrics['disciplineStats'][number]): string {
  const attempts = [
    { key: 'facil' as const, count: row.easyAttempts },
    { key: 'medio' as const, count: row.mediumAttempts },
    { key: 'dificil' as const, count: row.hardAttempts }
  ].sort((left, right) => right.count - left.count);
  const dominant = attempts[0];
  return dominant && dominant.count > 0 ? difficultyLabels[dominant.key] : '—';
}

function recommendation(metrics: DashboardMetrics): { disciplineName: string; text: string; count: number } {
  const practiced = metrics.disciplineStats
    .filter((discipline) => discipline.totalAttempts > 0)
    .sort((left, right) => left.accuracyPct - right.accuracyPct);
  const weakest = practiced[0];
  const firstDiscipline = metrics.disciplineStats[0];

  if (!weakest && !firstDiscipline) {
    return {
      disciplineName: 'Nenhuma disciplina publicada',
      text: 'As disciplinas disponíveis aparecerão aqui assim que forem publicadas.',
      count: 0
    };
  }
  if (!weakest && firstDiscipline) {
    return {
      disciplineName: firstDiscipline.disciplineName,
      text: 'Comece por esta disciplina para registrar seus primeiros resultados e montar uma rotina de revisão.',
      count: 0
    };
  }
  if (!weakest) {
    return { disciplineName: '—', text: 'Nenhuma recomendação disponível.', count: 0 };
  }

  const belowTarget = weakest.accuracyPct < weakest.targetAccuracy;
  return {
    disciplineName: weakest.disciplineName,
    text: belowTarget
      ? `A acurácia está abaixo da meta de ${formatPercent(weakest.targetAccuracy)}. Reforce esta disciplina na próxima sessão.`
      : `A acurácia está na meta de ${formatPercent(weakest.targetAccuracy)}. Continue praticando para manter o resultado.`,
    count: weakest.reviewCount
  };
}

function formatPercent(value: number): string {
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(value)}%`;
}

function formatDuration(seconds: number | null): string {
  if (seconds === null) return '—';
  const roundedMinutes = Math.round(seconds / 60);
  if (roundedMinutes < 60) return `${roundedMinutes} min média`;
  const hours = Math.floor(roundedMinutes / 60);
  const minutes = roundedMinutes % 60;
  return minutes ? `${hours}h ${minutes}min média` : `${hours}h média`;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('pt-BR').format(value);
}

function renderWeeklyChart(metrics: DashboardMetrics): string {
  const week = recentWeek(metrics);
  const chartBars = week.map((day) => {
    const percent = day.accuracy ?? 0;
    const height = day.accuracy === null ? 0 : Math.max(4, Math.min(percent, 100));
    const label = day.accuracy === null ? 'Sem dados' : `${formatPercent(percent)} de acertos`;
    return `
      <div class="weekly-bar-column" aria-label="${day.label}: ${label}; ${formatNumber(day.attempts)} questões">
        <span class="weekly-bar-value">${day.accuracy === null ? '—' : formatPercent(percent)}</span>
        <div class="weekly-bar-track">
          <span class="weekly-bar-fill ${percent >= metrics.targetAccuracy ? 'is-on-target' : ''}" style="height:${height}%"></span>
        </div>
        <span class="weekly-bar-label">${escapeHtml(day.label)}</span>
      </div>`;
  }).join('');

  return `
    <div class="weekly-chart" role="img" aria-label="Acurácia diária nos últimos sete dias">
      ${chartBars}
    </div>
    ${metrics.totalAttempts === 0
      ? '<p class="dashboard-empty-hint">Suas respostas vão aparecer neste gráfico depois da primeira sessão.</p>'
      : ''}`;
}

function renderDisciplineRows(metrics: DashboardMetrics): string {
  if (!metrics.disciplineStats.length) {
    return '<tr><td class="dashboard-table-empty" colspan="5">Ainda não há disciplinas publicadas.</td></tr>';
  }

  return metrics.disciplineStats.map((row) => {
    const accuracy = row.totalAttempts ? formatPercent(row.accuracyPct) : 'Sem dados';
    const tone = !row.totalAttempts
      ? 'neutral'
      : row.accuracyPct >= row.targetAccuracy
        ? 'success'
        : 'needs-work';
    return `
      <tr>
        <td><strong>${escapeHtml(row.disciplineName)}</strong></td>
        <td>${predominantDifficulty(row)}</td>
        <td class="numeric-cell">${formatNumber(row.totalAttempts)}</td>
        <td><span class="accuracy-value is-${tone}">${accuracy}</span></td>
        <td><button class="dashboard-table-action" type="button" disabled title="O simulador será migrado em seguida">Simular</button></td>
      </tr>`;
  }).join('');
}

export function renderDashboardMetrics(metrics: DashboardMetrics): string {
  const suggested = recommendation(metrics);
  const accuracy = metrics.totalAttempts ? formatPercent(metrics.accuracyPct) : '—';
  const averageSession = formatDuration(metrics.studySessions.averageDurationSec);

  return `
    <div class="dashboard-report-bar">
      <p>Métricas dos últimos 30 dias, calculadas a partir das suas respostas e sessões.</p>
      <button class="dashboard-export-button" id="dashboard-export-csv" type="button">
        <span aria-hidden="true">↓</span> Exportar CSV
      </button>
    </div>

    <section class="dashboard-kpis" aria-label="Métricas gerais">
      <article class="dashboard-card dashboard-kpi">
        <h2>Acurácia global</h2>
        <strong class="dashboard-kpi-value">${accuracy}</strong>
        <span class="dashboard-kpi-caption">Meta média: ${formatPercent(metrics.targetAccuracy)}</span>
      </article>
      <article class="dashboard-card dashboard-kpi">
        <h2>Questões respondidas</h2>
        <strong class="dashboard-kpi-value">${formatNumber(metrics.totalAttempts)}</strong>
        <span class="dashboard-kpi-caption">${formatNumber(metrics.correctAttempts)} acertos no período</span>
      </article>
      <article class="dashboard-card dashboard-kpi">
        <h2>Sessões concluídas</h2>
        <strong class="dashboard-kpi-value">${formatNumber(metrics.studySessions.completedSessions)}</strong>
        <span class="dashboard-kpi-caption">${averageSession}</span>
      </article>
      <article class="dashboard-card dashboard-kpi">
        <h2>Respostas para revisar</h2>
        <strong class="dashboard-kpi-value">${formatNumber(metrics.reviewCount)}</strong>
        <span class="dashboard-kpi-caption">Respostas incorretas registradas</span>
      </article>
    </section>

    <section class="dashboard-primary-grid">
      <article class="dashboard-card dashboard-chart-card">
        <header class="dashboard-card-heading">
          <div>
            <h2>Evolução semanal de acurácia</h2>
            <p>Percentual de acertos por dia nos últimos sete dias.</p>
          </div>
          <span class="dashboard-target">Meta: ${formatPercent(metrics.targetAccuracy)}</span>
        </header>
        ${renderWeeklyChart(metrics)}
      </article>

      <article class="dashboard-card dashboard-recommendation">
        <header>
          <span class="dashboard-eyebrow">BuildStudyQueue</span>
          <h2>Próxima fila recomendada</h2>
        </header>
        <p>${escapeHtml(suggested.text)}</p>
        <div class="dashboard-recommendation-discipline">
          <strong>${escapeHtml(suggested.disciplineName)}</strong>
          <span>${formatNumber(suggested.count)} ${suggested.count === 1 ? 'resposta' : 'respostas'} para revisar</span>
        </div>
        <footer>
          <button class="dashboard-primary-button dashboard-practice-button" type="button" disabled title="O simulador será migrado em seguida">
            Praticar fila <span aria-hidden="true">→</span>
          </button>
        </footer>
      </article>
    </section>

    <section class="dashboard-discipline-section" aria-label="Desempenho por disciplina">
      <div class="dashboard-section-heading">
        <h2>Desempenho por disciplina</h2>
        <span>${formatNumber(metrics.disciplineStats.length)} disciplinas ativas</span>
      </div>
      <div class="dashboard-table-wrap">
        <table class="dashboard-table">
          <thead>
            <tr>
              <th scope="col">Disciplina</th>
              <th scope="col">Dificuldade predominante</th>
              <th scope="col" class="numeric-cell">Respondidas</th>
              <th scope="col">Acurácia</th>
              <th scope="col">Ação</th>
            </tr>
          </thead>
          <tbody>${renderDisciplineRows(metrics)}</tbody>
        </table>
      </div>
    </section>

    <p class="dashboard-session-note" ${metrics.studySessions.activeSessions ? '' : 'hidden'}>
      Você tem ${formatNumber(metrics.studySessions.activeSessions)} sessão(ões) em andamento.
    </p>`;
}

export function renderDashboardError(message: string): string {
  return `
    <section class="dashboard-load-error" role="alert">
      <h2>Não foi possível carregar as métricas</h2>
      <p>${escapeHtml(message)}</p>
      <button class="dashboard-export-button" id="dashboard-retry" type="button">Tentar novamente</button>
    </section>`;
}

export function renderDashboardLoading(): string {
  return '<p class="dashboard-loading" role="status">Atualizando suas métricas…</p>';
}

export function createDashboardCsv(metrics: DashboardMetrics): string {
  const escapeCell = (value: string | number) => {
    const text = String(value);
    const safeText = /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${safeText.replace(/"/g, '""')}"`;
  };
  const rows = [
    ['Disciplina', 'Questões respondidas', 'Acertos', 'Respostas para revisar', 'Acurácia (%)', 'Meta (%)', 'Tempo médio (s)'],
    ...metrics.disciplineStats.map((row) => [
      row.disciplineName,
      row.totalAttempts,
      row.correctAttempts,
      row.reviewCount,
      row.accuracyPct.toFixed(2),
      row.targetAccuracy.toFixed(2),
      row.avgTimeSec.toFixed(2)
    ])
  ];
  return `\uFEFF${rows.map((row) => row.map(escapeCell).join(',')).join('\r\n')}`;
}
