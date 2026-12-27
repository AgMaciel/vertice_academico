import { createApplication } from '../../adapters/composition/createApplication.js';
import type { AuthenticatedUser } from '../../application/ports/AuthGateway.js';
import type { DateRange } from '../../application/ports/AnalyticsRepository.js';
import { AdminCrudController } from '../admin/AdminCrudController.js';
import { createAppShell } from '../AppShell.js';
import {
  createDashboardCsv,
  createDashboardShell,
  renderDashboardError,
  renderDashboardLoading,
  renderDashboardMetrics
} from '../dashboard/DashboardView.js';
import { StudySimulatorController } from '../study/StudySimulatorController.js';
import { renderStudyLoading } from '../study/StudySimulatorView.js';
import { escapeHtml } from '../escapeHtml.js';
import '../admin/admin.css';
import '../dashboard/dashboard.css';
import '../study/study.css';
import './login.css';

type LoginMode = 'sign-in' | 'sign-up' | 'recovery' | 'update-password';
type LoginApplication = ReturnType<typeof createApplication>;

function getRoot(): HTMLDivElement {
  const element = document.querySelector<HTMLDivElement>('#app');
  if (!element) throw new Error('O elemento raiz da aplicação não foi encontrado.');
  return element;
}

const courses = [
  {
    category: 'Novo · Engenharia',
    count: '240 questões',
    title: 'Estruturas de Dados Avançadas',
    description: 'Árvores AVL, grafos ponderados e análise assintótica passo a passo.'
  },
  {
    category: 'Novo · Direito',
    count: '310 questões',
    title: 'Direito Constitucional Aplicado',
    description: 'Controle de constitucionalidade, jurisprudência do STF e casos práticos.'
  },
  {
    category: 'Lançamento',
    count: '180 questões',
    title: 'Arquitetura Limpa & DDD',
    description: 'Entidades, casos de uso, portas e adaptadores com exercícios práticos.'
  },
  {
    category: 'Em alta',
    count: '220 questões',
    title: 'Direito Administrativo & Licitações',
    description: 'Nova Lei de Licitações, atos administrativos e responsabilidade civil.'
  }
];

const googleIcon = `
  <svg class="google-mark" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"></path>
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"></path>
    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"></path>
    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"></path>
  </svg>`;

let application: LoginApplication | null = null;
let mode: LoginMode = 'sign-in';
let currentUser: AuthenticatedUser | null = null;
let busy = false;
let configurationNotice: string | null = null;
let studySimulator: StudySimulatorController | null = null;
let studySimulatorUserId: string | null = null;
let adminCrud: AdminCrudController | null = null;
let adminCrudUserId: string | null = null;

function renderShell(): void {
  getRoot().innerHTML = `
    <div class="login-shell">
      <section class="showcase" aria-label="Cursos em destaque">
        <header class="brand">
          <span class="brand-mark" aria-hidden="true">V</span>
          <span>
            <span class="brand-name">Vértice Acadêmico</span>
            <span class="brand-caption">plataforma-estudos</span>
          </span>
        </header>

        <div class="showcase-content">
          <span class="eyebrow">Novas trilhas 2027</span>
          <h1>Estude com foco real e acompanhe cada ponto de evolução.</h1>
          <p class="showcase-intro">
            Novos cursos e bancos de questões comentadas para Engenharia e Direito,
            com fila adaptativa de revisão e telemetria por disciplina.
          </p>
          <div class="course-grid">
            ${courses.map((course) => `
              <article class="course-card">
                <div>
                  <div class="course-card-top">
                    <span class="course-chip">${course.category}</span>
                    <span class="mono course-count">${course.count}</span>
                  </div>
                  <h2>${course.title}</h2>
                  <p>${course.description}</p>
                </div>
              </article>
            `).join('')}
          </div>
        </div>

        <footer class="showcase-footer">
          <span>Uma rotina de estudos com progresso visível.</span>
          <span class="mono">Vértice Acadêmico</span>
        </footer>
      </section>
      <main class="login-panel">
        <div class="login-content" id="login-content"></div>
      </main>
    </div>`;
  renderLoginPanel();
}

function renderLoginPanel(message?: { text: string; kind: 'error' | 'success' }): void {
  const panel = document.querySelector<HTMLDivElement>('#login-content');
  if (!panel) return;

  if (mode === 'update-password') {
    panel.innerHTML = `
      <header class="login-heading">
        <span class="mono">SupabaseAuthGateway</span>
        <h2>Definir nova senha</h2>
        <p>Escolha uma senha com pelo menos 8 caracteres para proteger sua conta.</p>
      </header>
      ${message ? `<p class="form-message is-${message.kind}" role="status" aria-live="polite">${escapeHtml(message.text)}</p>` : ''}
      <form class="login-form" id="login-form" novalidate>
        <div class="field">
          <label for="password">Nova senha</label>
          <span class="password-wrap">
            <input id="password" name="password" type="password" autocomplete="new-password" placeholder="Mínimo de 8 caracteres" required minlength="8">
            <button class="password-toggle" id="password-toggle" type="button" aria-label="Mostrar senha" aria-pressed="false">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
            </button>
          </span>
        </div>
        <p class="form-message" id="form-message" role="status" aria-live="polite" hidden></p>
        <button class="button button-primary" id="submit-button" type="submit" ${busy ? 'disabled' : ''}>
          ${busy ? 'Aguarde…' : 'Atualizar senha'}
        </button>
      </form>`;
    document.querySelector<HTMLFormElement>('#login-form')
      ?.addEventListener('submit', (event) => void submitForm(event));
    document.querySelector<HTMLButtonElement>('#password-toggle')
      ?.addEventListener('click', togglePasswordVisibility);
    return;
  }

  if (!application) {
    panel.innerHTML = `
      <header class="login-heading">
        <span class="mono">SupabaseAuthGateway</span>
        <h2>Configuração necessária</h2>
        <p>Configure a conexão com Supabase para habilitar o acesso à plataforma.</p>
      </header>
      <div class="setup-notice" role="alert">
        ${configurationNotice ? `<p>${escapeHtml(configurationNotice)}</p>` : ''}
        Preencha <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code>
        no arquivo <code>.env.local</code>, reinicie o servidor e atualize esta página.
        Use somente a chave pública do projeto. Nunca coloque a chave <code>service_role</code> no navegador.
      </div>`;
    return;
  }

  const title = mode === 'sign-up'
    ? 'Criar conta de estudante'
    : mode === 'recovery'
      ? 'Recuperar senha'
      : 'Entrar na plataforma';
  const subtitle = mode === 'sign-up'
    ? 'Crie sua conta de estudante para acompanhar seu progresso.'
    : mode === 'recovery'
      ? 'Enviaremos um link para redefinir sua senha.'
      : 'Retome seus simulados e acompanhe seu desempenho por disciplina.';
  const buttonLabel = mode === 'sign-up'
    ? 'Criar conta de estudante'
    : mode === 'recovery'
      ? 'Enviar link de recuperação'
      : 'Entrar na plataforma';

  panel.innerHTML = `
    <header class="login-heading">
      <span class="mono">SupabaseAuthGateway</span>
      <h2>${title}</h2>
      <p>${subtitle}</p>
    </header>

    ${mode === 'recovery' ? '' : `
      <button class="button button-secondary" id="google-button" type="button" ${busy ? 'disabled' : ''}>
        ${googleIcon}<span>Entrar com Google</span>
      </button>
      <div class="divider"><span>ou com e-mail e senha</span></div>
    `}

    <form class="login-form" id="login-form" novalidate>
      ${mode === 'sign-up' ? `
        <div class="form-grid">
          <label class="field">
            <span>Nome completo</span>
            <input name="displayName" type="text" autocomplete="name" placeholder="Ex.: Mariana Costa" required maxlength="120">
          </label>
          <label class="field">
            <span>Área principal</span>
            <select name="areaOfInterest" required>
              <option value="">Selecione uma área</option>
              <option value="Engenharia de Software">Engenharia de Software</option>
              <option value="Direito">Direito</option>
              <option value="Estruturas de Dados & TI">Estruturas de Dados &amp; TI</option>
              <option value="Trilha Mista">Trilha Mista</option>
            </select>
          </label>
        </div>
      ` : ''}
      <label class="field">
        <span>E-mail acadêmico</span>
        <input name="email" type="email" autocomplete="email" placeholder="voce@universidade.edu.br" required maxlength="254">
      </label>
      ${mode === 'recovery' ? '' : `
        ${mode === 'sign-up' ? '<div class="form-grid">' : ''}
        <div class="field">
          <div class="field-heading">
            <label for="password">Senha</label>
            ${mode === 'sign-in' ? '<button class="text-link" type="button" id="recovery-link">Esqueci minha senha</button>' : ''}
          </div>
          <span class="password-wrap">
            <input id="password" name="password" type="password" autocomplete="${mode === 'sign-up' ? 'new-password' : 'current-password'}" placeholder="${mode === 'sign-up' ? 'Mínimo de 8 caracteres' : 'Digite sua senha'}" required minlength="${mode === 'sign-up' ? '8' : '1'}">
            <button class="password-toggle" id="password-toggle" type="button" aria-label="Mostrar senha" aria-pressed="false">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
            </button>
          </span>
        </div>
        ${mode === 'sign-up' ? `
          <label class="field">
            <span>Confirmar senha</span>
            <input name="passwordConfirmation" type="password" autocomplete="new-password" placeholder="Repita a senha" required minlength="8">
          </label>
        </div>
        ` : ''}
      `}
      ${mode === 'sign-up' ? `
        <label class="check-row">
          <input name="acceptedTerms" type="checkbox" required>
          <span>Concordo com os Termos de Uso e com o tratamento de dados acadêmicos conforme a LGPD.</span>
        </label>
      ` : ''}
      ${mode === 'sign-in' ? `
        <label class="check-row">
          <input id="remember-session" type="checkbox" ${application.sessionStorage.getRememberSession() ? 'checked' : ''}>
          <span>Manter sessão conectada neste dispositivo</span>
        </label>
      ` : ''}
      <p class="form-message" id="form-message" role="status" aria-live="polite" hidden></p>
      <button class="button button-primary" id="submit-button" type="submit" ${busy ? 'disabled' : ''}>
        ${busy ? 'Aguarde…' : buttonLabel}
      </button>
    </form>

    <footer class="login-footer">
      <span>${mode === 'sign-up' ? 'Já tem uma conta?' : mode === 'recovery' ? 'Lembrou sua senha?' : 'Ainda não tem conta?'}</span>
      <button class="text-link" id="mode-link" type="button">
        ${mode === 'sign-up' || mode === 'recovery' ? 'Voltar para entrar' : 'Criar cadastro'}
      </button>
    </footer>`;

  document.querySelector<HTMLFormElement>('#login-form')
    ?.addEventListener('submit', (event) => void submitForm(event));
  document.querySelector<HTMLButtonElement>('#google-button')
    ?.addEventListener('click', () => void signInWithGoogle());
  document.querySelector<HTMLButtonElement>('#mode-link')
    ?.addEventListener('click', () => {
      mode = mode === 'sign-in' ? 'sign-up' : 'sign-in';
      renderLoginPanel();
    });
  document.querySelector<HTMLButtonElement>('#recovery-link')
    ?.addEventListener('click', () => {
      mode = 'recovery';
      renderLoginPanel();
    });
  document.querySelector<HTMLInputElement>('#remember-session')
    ?.addEventListener('change', (event) => {
      const input = event.currentTarget;
      if (input instanceof HTMLInputElement) application?.sessionStorage.setRememberSession(input.checked);
    });
  document.querySelector<HTMLButtonElement>('#password-toggle')
    ?.addEventListener('click', togglePasswordVisibility);

  if (message) showMessage(message.text, message.kind);
}

function showMessage(text: string, kind: 'error' | 'success'): void {
  const message = document.querySelector<HTMLParagraphElement>('#form-message');
  if (!message) return;
  message.textContent = text;
  message.className = `form-message is-${kind}`;
  message.hidden = false;
}

function togglePasswordVisibility(): void {
  const password = document.querySelector<HTMLInputElement>('[name="password"]');
  const toggle = document.querySelector<HTMLButtonElement>('#password-toggle');
  if (!password || !toggle) return;
  const showPassword = password.type === 'password';
  password.type = showPassword ? 'text' : 'password';
  toggle.setAttribute('aria-label', showPassword ? 'Ocultar senha' : 'Mostrar senha');
  toggle.setAttribute('aria-pressed', String(showPassword));
}

async function submitForm(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  if (!application || busy) return;

  const form = event.currentTarget;
  if (!(form instanceof HTMLFormElement)) return;
  const formData = new FormData(form);
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const displayName = String(formData.get('displayName') ?? '').trim();
  const areaOfInterest = String(formData.get('areaOfInterest') ?? '').trim();
  const passwordConfirmation = String(formData.get('passwordConfirmation') ?? '');
  const acceptedTerms = formData.has('acceptedTerms');

  if (!form.reportValidity()) return;
  if (mode === 'sign-up' && displayName.length < 2) {
    showMessage('Informe seu nome completo.', 'error');
    return;
  }
  if (mode === 'sign-up' && password !== passwordConfirmation) {
    showMessage('As senhas informadas não coincidem.', 'error');
    return;
  }
  if (mode === 'sign-up' && !acceptedTerms) {
    showMessage('É necessário aceitar os Termos de Uso e o tratamento de dados conforme a LGPD.', 'error');
    return;
  }

  busy = true;
  renderLoginPanel();
  try {
    if (mode === 'sign-in') {
      currentUser = await application.authentication.signIn.execute(email, password);
      await showAuthenticatedPage(currentUser);
      return;
    }

    if (mode === 'sign-up') {
      const registration = await application.authentication.register.execute({
        displayName,
        email,
        password,
        areaOfInterest,
        acceptedTerms
      });
      currentUser = registration.user;
      if (currentUser) {
        await showAuthenticatedPage(currentUser);
      } else {
        mode = 'sign-in';
        renderLoginPanel({
          text: 'Cadastro recebido. Confirme seu e-mail para ativar a conta e depois entre na plataforma.',
          kind: 'success'
        });
      }
      return;
    }

    if (mode === 'update-password') {
      await application.authentication.updatePassword.execute(password);
      mode = 'sign-in';
      currentUser = await application.auth.getCurrentUser();
      if (currentUser) {
        await showAuthenticatedPage(currentUser);
      } else {
        renderLoginPanel({ text: 'Senha atualizada. Você já pode entrar com a nova senha.', kind: 'success' });
      }
      return;
    }

    await application.authentication.requestPasswordReset.execute(email);
    mode = 'sign-in';
    renderLoginPanel({
      text: 'Se houver uma conta associada a este e-mail, você receberá um link para redefinir a senha.',
      kind: 'success'
    });
  } catch (error) {
    renderLoginPanel();
    showMessage(formatAuthError(error), 'error');
  } finally {
    busy = false;
    setBusyState(false);
  }
}

async function signInWithGoogle(): Promise<void> {
  if (!application || busy) return;
  busy = true;
  renderLoginPanel();
  try {
    await application.authentication.signInWithGoogle.execute();
  } catch (error) {
    renderLoginPanel();
    showMessage(formatAuthError(error), 'error');
  } finally {
    busy = false;
    setBusyState(false);
  }
}

async function signOut(): Promise<void> {
  if (!application || busy) return;
  busy = true;
  const signOutButton = document.querySelector<HTMLButtonElement>('#dashboard-sign-out');
  if (signOutButton) {
    signOutButton.disabled = true;
    signOutButton.textContent = '…';
  }
  try {
    await studySimulator?.finishForSignOut();
    await application.authentication.signOut.execute();
    studySimulator?.unmount();
    adminCrud?.unmount();
    currentUser = null;
    mode = 'sign-in';
    globalThis.history.replaceState(null, '', `${globalThis.location.pathname}${globalThis.location.search}`);
    renderShell();
  } catch (error) {
    const status = document.querySelector<HTMLParagraphElement>('#dashboard-global-status');
    if (status) {
      status.textContent = formatAuthError(error);
      status.hidden = false;
    }
  } finally {
    busy = false;
    setBusyState(false);
    if (currentUser && signOutButton) {
      signOutButton.disabled = false;
      signOutButton.textContent = '↪';
    }
  }
}

function dashboardRange(): DateRange {
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const firstDay = new Date(today);
  firstDay.setUTCDate(firstDay.getUTCDate() - 29);
  return {
    from: firstDay.toISOString().slice(0, 10),
    to: today.toISOString().slice(0, 10)
  };
}

async function showDashboard(user: AuthenticatedUser): Promise<void> {
  if (!application) throw new Error('A aplicação ainda não foi configurada.');
  studySimulator?.unmount();
  adminCrud?.unmount();
  getRoot().innerHTML = createDashboardShell(user);
  bindAppShellEvents();
  await loadDashboardMetrics(user);
}

async function showStudySimulator(user: AuthenticatedUser): Promise<void> {
  if (!application) throw new Error('A aplicação ainda não foi configurada.');
  if (user.role !== 'student') {
    replaceHash('dashboard');
    await showDashboard(user);
    return;
  }

  adminCrud?.unmount();
  getRoot().innerHTML = createAppShell({
    user,
    activePage: 'simulator',
    eyebrow: 'StudySimulator',
    title: 'Sessão de estudo',
    headerAction: '<a class="dashboard-export-button app-header-link" href="#dashboard">Desempenho</a>',
    content: `<main class="dashboard-content" id="study-page-content" aria-live="polite">
      ${renderStudyLoading()}
    </main>`
  });
  bindAppShellEvents();
  if (!studySimulator || studySimulatorUserId !== user.id) {
    studySimulator?.unmount();
    studySimulator = new StudySimulatorController(user, {
      listDisciplines: application.study.listDisciplines,
      startSession: application.study.startSession,
      submitAnswer: application.study.submitAnswer,
      finishSession: application.study.finishSession
    });
    studySimulatorUserId = user.id;
  }
  const search = new URLSearchParams(globalThis.location.search);
  const initialDisciplineId = search.get('studyDiscipline');
  const initialStatus = search.get('studyStatus');
  studySimulator.setInitialFilters({
    ...(initialDisciplineId ? { disciplineId: initialDisciplineId } : {}),
    status: initialStatus === 'wrong' || initialStatus === 'unanswered' ? initialStatus : 'all'
  });
  const content = document.querySelector<HTMLElement>('#study-page-content');
  if (content) {
    try {
      await studySimulator.mount(content);
    } catch (error) {
      content.innerHTML = `<section class="study-status-card" role="alert">${escapeHtml(
        error instanceof Error ? error.message : 'Não foi possível iniciar o simulador.'
      )}</section>`;
    }
  }
}

async function showAdministration(user: AuthenticatedUser): Promise<void> {
  if (!application) throw new Error('A aplicação ainda não foi configurada.');
  if (user.role !== 'admin') {
    replaceHash('dashboard');
    await showDashboard(user);
    return;
  }

  studySimulator?.unmount();
  adminCrud?.unmount();
  getRoot().innerHTML = createAppShell({
    user,
    activePage: 'admin',
    eyebrow: 'AdminCrud',
    title: 'Gestão do banco de questões',
    content: `<main class="dashboard-content" id="admin-page-content" aria-live="polite">
      <p class="study-status-card" role="status">Carregando o banco administrativo…</p>
    </main>`
  });
  bindAppShellEvents();
  if (!adminCrud || adminCrudUserId !== user.id) {
    adminCrud?.unmount();
    adminCrud = new AdminCrudController(application.admin);
    adminCrudUserId = user.id;
  }
  const content = document.querySelector<HTMLElement>('#admin-page-content');
  if (content) {
    try {
      await adminCrud.mount(content);
    } catch (error) {
      content.innerHTML = `<section class="study-status-card" role="alert">${escapeHtml(
        error instanceof Error ? error.message : 'Não foi possível abrir a administração.'
      )}</section>`;
    }
  }
}

async function showAuthenticatedPage(user: AuthenticatedUser): Promise<void> {
  if (globalThis.location.hash === '#simulator' && user.role === 'student') {
    await showStudySimulator(user);
    return;
  }
  if (globalThis.location.hash === '#admin' && user.role === 'admin') {
    await showAdministration(user);
    return;
  }
  if (globalThis.location.hash === '#admin' || globalThis.location.hash === '#simulator') {
    replaceHash('dashboard');
  }
  await showDashboard(user);
}

function replaceHash(hash: 'dashboard' | 'simulator' | 'admin' | ''): void {
  const suffix = hash ? `#${hash}` : '';
  globalThis.history.replaceState(null, '', `${globalThis.location.pathname}${globalThis.location.search}${suffix}`);
}

function bindAppShellEvents(): void {
  document.querySelector<HTMLButtonElement>('#dashboard-sign-out')
    ?.addEventListener('click', () => void signOut());
}

async function loadDashboardMetrics(user: AuthenticatedUser): Promise<void> {
  if (!application) return;
  const content = document.querySelector<HTMLElement>('#dashboard-content');
  if (!content) return;
  content.innerHTML = renderDashboardLoading();

  try {
    const metrics = await application.analytics.execute(dashboardRange());
    content.innerHTML = renderDashboardMetrics(metrics);
    document.querySelector<HTMLButtonElement>('#dashboard-export-csv')
      ?.addEventListener('click', () => downloadDashboardCsv(createDashboardCsv(metrics)));
  } catch (error) {
    content.innerHTML = renderDashboardError(formatDashboardError(error));
    document.querySelector<HTMLButtonElement>('#dashboard-retry')
      ?.addEventListener('click', () => void loadDashboardMetrics(user));
  }
}

function downloadDashboardCsv(contents: string): void {
  const blob = new Blob([contents], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'desempenho-por-disciplina.csv';
  anchor.click();
  URL.revokeObjectURL(url);
}

function setBusyState(isBusy: boolean): void {
  document.querySelectorAll<HTMLButtonElement>('.login-content button').forEach((button) => {
    button.disabled = isBusy;
  });
  const submitButton = document.querySelector<HTMLButtonElement>('#submit-button');
  if (submitButton) submitButton.textContent = isBusy ? 'Aguarde…' : mode === 'sign-up'
    ? 'Criar conta de estudante'
    : mode === 'recovery'
      ? 'Enviar link de recuperação'
      : mode === 'update-password'
        ? 'Atualizar senha'
      : 'Entrar na plataforma';
}

function formatAuthError(error: unknown): string {
  const detail = error instanceof Error ? error.message : 'Erro inesperado ao autenticar.';
  const normalized = detail.toLocaleLowerCase('pt-BR');
  if (normalized.includes("could not find the table 'public.profiles'")) {
    return 'O login foi aceito, mas falta aplicar o schema no Supabase. Execute as migrations em supabase/migrations na ordem 001–005; a primeira migration também cria o perfil desta conta já cadastrada.';
  }
  if (normalized.includes('invalid login credentials')) return 'E-mail ou senha incorretos.';
  if (normalized.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar.';
  if (normalized.includes('user already registered')) return 'Já existe uma conta com este e-mail.';
  if (normalized.includes('password should be at least')) return 'A senha deve ter pelo menos 8 caracteres.';
  if (normalized.includes('provider is not enabled')) return 'O acesso com Google ainda não está habilitado no projeto Supabase.';
  return detail;
}

function formatDashboardError(error: unknown): string {
  const detail = error instanceof Error ? error.message : 'Erro inesperado ao consultar o dashboard.';
  const normalized = detail.toLocaleLowerCase('pt-BR');
  if (
    normalized.includes('vw_user_discipline_stats')
    || normalized.includes('vw_user_timeseries')
    || normalized.includes("public.study_sessions")
  ) {
    return 'As views e tabelas analíticas ainda não existem no Supabase remoto. Aplique as migrations na ordem indicada em supabase/migrations e tente novamente.';
  }
  return detail;
}

async function initialize(): Promise<void> {
  try {
    application = createApplication({
      VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
      VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY
    });
  } catch (error) {
    configurationNotice = error instanceof Error ? error.message : 'Erro inesperado ao inicializar o acesso.';
    renderShell();
    return;
  }

  const isPasswordRecovery = new URLSearchParams(globalThis.location.search).get('flow') === 'recovery';
  if (isPasswordRecovery) mode = 'update-password';
  renderShell();
  try {
    currentUser = await application.auth.getCurrentUser();
    if (isPasswordRecovery) currentUser = null;
    if (currentUser) await showAuthenticatedPage(currentUser);
  } catch (error) {
    renderLoginPanel({ text: formatAuthError(error), kind: 'error' });
  }
}

globalThis.addEventListener('hashchange', () => {
  if (currentUser) void showAuthenticatedPage(currentUser);
});

void initialize();
