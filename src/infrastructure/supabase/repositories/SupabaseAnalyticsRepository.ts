import type {
  AnalyticsRepository,
  DateRange,
  StudySessionMetrics
} from '../../../application/ports/AnalyticsRepository.js';
import type { DisciplineStats, TimeSeriesPoint } from '../../../domain/services/CalculatePerformance.js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../database.types.js';
import { throwIfSupabaseError } from '../errors.js';

export class SupabaseAnalyticsRepository implements AnalyticsRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async getUserDisciplineStats(userId: string): Promise<DisciplineStats[]> {
    const { data, error } = await this.client
      .from('vw_user_discipline_stats')
      .select('*')
      .eq('user_id', userId)
      .order('discipline_name');
    throwIfSupabaseError(error, 'consultar métricas por disciplina');

    return (data ?? []).map((row) => ({
      disciplineId: row.discipline_id,
      disciplineName: row.discipline_name,
      targetAccuracy: row.target_accuracy,
      totalAttempts: row.total_attempts,
      correctAttempts: row.correct_attempts,
      reviewCount: row.review_count,
      easyAttempts: row.easy_attempts,
      mediumAttempts: row.medium_attempts,
      hardAttempts: row.hard_attempts,
      accuracyPct: row.accuracy_pct,
      avgTimeSec: row.avg_time_sec,
      stddevTimeSec: row.stddev_time_sec
    }));
  }

  async getTimeSeries(userId: string, range: DateRange): Promise<TimeSeriesPoint[]> {
    const { data, error } = await this.client
      .from('vw_user_timeseries')
      .select('answer_date,total_attempts,correct_attempts,accuracy_pct,avg_time_sec')
      .eq('user_id', userId)
      .gte('answer_date', range.from)
      .lte('answer_date', range.to)
      .order('answer_date');
    throwIfSupabaseError(error, 'consultar série temporal');

    return (data ?? []).map((row) => ({
      date: row.answer_date,
      totalAttempts: row.total_attempts,
      correctAttempts: row.correct_attempts,
      accuracyPct: row.accuracy_pct,
      avgTimeSec: row.avg_time_sec
    }));
  }

  async getStudySessionMetrics(userId: string, range: DateRange): Promise<StudySessionMetrics> {
    const { data, error } = await this.client
      .from('study_sessions')
      .select('started_at,finished_at')
      .eq('user_id', userId)
      .gte('started_at', `${range.from}T00:00:00.000Z`)
      .lte('started_at', `${range.to}T23:59:59.999Z`);
    throwIfSupabaseError(error, 'consultar sessões de estudo');

    const sessions = data ?? [];
    const completed = sessions.filter((session) => session.finished_at !== null);
    const durationTotal = completed.reduce((total, session) => {
      if (!session.finished_at) return total;
      return total + Math.max(0, (Date.parse(session.finished_at) - Date.parse(session.started_at)) / 1000);
    }, 0);

    return {
      completedSessions: completed.length,
      activeSessions: sessions.length - completed.length,
      averageDurationSec: completed.length ? durationTotal / completed.length : null
    };
  }
}
