import type { AuthenticatedUser } from '../application/ports/AuthGateway.js';
import { escapeHtml } from './escapeHtml.js';

export type AppPage = 'dashboard' | 'simulator' | 'admin';

interface AppShellOptions {
  user: AuthenticatedUser;
  activePage: AppPage;
  eyebrow: string;
  title: string;
  headerAction?: string;
  content: string;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase('pt-BR') ?? '')
    .join('') || 'E';
}

export function createAppShell({
  user,
  activePage,
  eyebrow,
  title,
  headerAction = '',
  content
}: AppShellOptions): string {
  const name = escapeHtml(user.displayName);
  const avatarInitials = escapeHtml(initials(user.displayName));
  const role = user.role === 'admin' ? 'Administração' : 'Estudante';
  const simulatorLink = user.role === 'student'
    ? `<a class="dashboard-nav-link ${activePage === 'simulator' ? 'is-active' : ''}" href="#simulator" ${activePage === 'simulator' ? 'aria-current="page"' : ''}>
        <span class="nav-glyph" aria-hidden="true">▤</span>
        <span>Simulador</span>
      </a>`
    : `<span class="dashboard-nav-link is-disabled" aria-disabled="true" title="Disponível para estudantes">
        <span class="nav-glyph" aria-hidden="true">▤</span>
        <span>Simulador</span>
      </span>`;
  const adminLink = user.role === 'admin'
    ? `<a class="dashboard-nav-link ${activePage === 'admin' ? 'is-active' : ''}" href="#admin" ${activePage === 'admin' ? 'aria-current="page"' : ''}>
        <span class="nav-glyph" aria-hidden="true">⚙</span>
        <span>Administração</span>
      </a>`
    : '';

  return `
    <div class="dashboard-shell">
      <aside class="dashboard-sidebar">
        <div class="dashboard-sidebar-top">
          <a class="dashboard-brand" href="#dashboard" aria-label="Vértice Acadêmico, página inicial">
            <span class="dashboard-brand-mark" aria-hidden="true">V</span>
            <span>
              <strong>Vértice</strong>
              <small>plataforma-estudos</small>
            </span>
          </a>
          <nav class="dashboard-nav" aria-label="Navegação principal">
            <a class="dashboard-nav-link ${activePage === 'dashboard' ? 'is-active' : ''}" href="#dashboard" ${activePage === 'dashboard' ? 'aria-current="page"' : ''}>
              <span class="nav-glyph" aria-hidden="true">▦</span>
              <span>Dashboard</span>
            </a>
            ${simulatorLink}
            ${adminLink}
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
            <span class="dashboard-eyebrow">${escapeHtml(eyebrow)}</span>
            <h1>${escapeHtml(title)}</h1>
          </div>
          ${headerAction}
        </header>
        <p class="dashboard-global-status" id="dashboard-global-status" role="status" aria-live="polite" hidden></p>
        ${content}
      </div>
    </div>`;
}
