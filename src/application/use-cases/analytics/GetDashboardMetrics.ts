import type { AuthGateway } from '../../ports/AuthGateway.js';
import type { AnalyticsRepository, DateRange } from '../../ports/AnalyticsRepository.js';
import type { DisciplineStats, TimeSeriesPoint } from '../../../domain/services/CalculatePerformance.js';
import type { StudySessionMetrics } from '../../ports/AnalyticsRepository.js';

export interface DashboardMetrics {
  totalAttempts: number;
  correctAttempts: number;
  reviewCount: number;
  accuracyPct: number;
  targetAccuracy: number;
  disciplineStats: DisciplineStats[];
  timeSeries: TimeSeriesPoint[];
  studySessions: StudySessionMetrics;
}

export class GetDashboardMetrics {
  constructor(
    private readonly analytics: AnalyticsRepository,
    private readonly auth: AuthGateway
  ) {}

  async execute(range: DateRange): Promise<DashboardMetrics> {
    const user = await this.auth.getCurrentUser();
    if (!user) throw new Error('Autenticação obrigatória.');
    const [disciplineStats, timeSeries, studySessions] = await Promise.all([
      this.analytics.getUserDisciplineStats(user.id),
      this.analytics.getTimeSeries(user.id, range),
      this.analytics.getStudySessionMetrics(user.id, range)
    ]);
    const totalAttempts = disciplineStats.reduce((sum, row) => sum + row.totalAttempts, 0);
    const correctAttempts = disciplineStats.reduce((sum, row) => sum + row.correctAttempts, 0);
    const reviewCount = disciplineStats.reduce((sum, row) => sum + row.reviewCount, 0);
    const targetAccuracy = disciplineStats.length
      ? disciplineStats.reduce((sum, row) => sum + row.targetAccuracy, 0) / disciplineStats.length
      : 80;

    return {
      totalAttempts,
      correctAttempts,
      reviewCount,
      accuracyPct: totalAttempts ? (correctAttempts / totalAttempts) * 100 : 0,
      targetAccuracy,
      disciplineStats,
      timeSeries,
      studySessions
    };
  }
}
