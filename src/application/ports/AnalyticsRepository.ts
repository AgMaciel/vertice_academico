import type { DisciplineStats, TimeSeriesPoint } from '../../domain/services/CalculatePerformance.js';

export interface DateRange {
  from: string;
  to: string;
}

export interface StudySessionMetrics {
  completedSessions: number;
  activeSessions: number;
  averageDurationSec: number | null;
}

export interface AnalyticsRepository {
  getUserDisciplineStats(userId: string): Promise<DisciplineStats[]>;
  getTimeSeries(userId: string, range: DateRange): Promise<TimeSeriesPoint[]>;
  getStudySessionMetrics(userId: string, range: DateRange): Promise<StudySessionMetrics>;
}
