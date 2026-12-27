import { describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../src/application/ports/AuthGateway.js';
import type { DashboardMetrics } from '../src/application/use-cases/analytics/GetDashboardMetrics.js';
import { createDashboardCsv, createDashboardShell, renderDashboardMetrics } from '../src/presentation/dashboard/DashboardView.js';

const user: AuthenticatedUser = {
  id: 'student-1',
  email: 'student@example.com',
  role: 'student',
  displayName: '<script>alert(1)</script>'
};

const metrics: DashboardMetrics = {
  totalAttempts: 2,
  correctAttempts: 1,
  reviewCount: 1,
  accuracyPct: 50,
  targetAccuracy: 80,
  disciplineStats: [{
    disciplineId: 'lgpd',
    disciplineName: '=HYPERLINK("https://example.com")',
    targetAccuracy: 80,
    totalAttempts: 2,
    correctAttempts: 1,
    reviewCount: 1,
    easyAttempts: 1,
    mediumAttempts: 1,
    hardAttempts: 0,
    accuracyPct: 50,
    avgTimeSec: 20,
    stddevTimeSec: 5
  }],
  timeSeries: [],
  studySessions: {
    completedSessions: 0,
    activeSessions: 0,
    averageDurationSec: null
  }
};

describe('DashboardView', () => {
  it('escapes profile and discipline content before rendering HTML', () => {
    const shell = createDashboardShell(user);
    const report = renderDashboardMetrics(metrics);

    expect(shell).not.toContain('<script>');
    expect(shell).toContain('&lt;script&gt;');
    expect(shell).toContain('href="#simulator"');
    expect(report).toContain('&quot;https://example.com&quot;');
    expect(report).toContain('href="?studyDiscipline=lgpd&amp;studyStatus=wrong#simulator"');
    expect(report).toContain('href="?studyDiscipline=lgpd#simulator">Simular</a>');
    expect(report).not.toContain('<script>');
  });

  it('prefixes formula-like CSV values to prevent spreadsheet execution', () => {
    const csv = createDashboardCsv(metrics);

    expect(csv).toContain(`"'=HYPERLINK(""https://example.com"")"`);
  });
});
