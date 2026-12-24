import type { Discipline } from '../entities/Discipline.js';
import type { UserAnswer } from '../entities/UserAnswer.js';

export interface DescriptiveStats {
  mean: number | null;
  median: number | null;
  stdDev: number | null;
}

export interface DisciplineStats {
  disciplineId: string;
  disciplineName: string;
  targetAccuracy: number;
  totalAttempts: number;
  correctAttempts: number;
  reviewCount: number;
  easyAttempts: number;
  mediumAttempts: number;
  hardAttempts: number;
  accuracyPct: number;
  avgTimeSec: number;
  stddevTimeSec: number;
}

export interface TimeSeriesPoint {
  date: string;
  totalAttempts: number;
  correctAttempts: number;
  accuracyPct: number;
  avgTimeSec: number;
}

export function computeDescriptiveStats(values: number[]): DescriptiveStats {
  if (values.length === 0) return { mean: null, median: null, stdDev: null };
  if (values.some((value) => !Number.isFinite(value))) {
    throw new Error('Os valores estatísticos devem ser números finitos.');
  }

  const sorted = [...values].sort((a, b) => a - b);
  const mean = sorted.reduce((sum, value) => sum + value, 0) / sorted.length;
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 0
    ? ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2
    : sorted[middle] ?? 0;
  const variance = sorted.reduce((sum, value) => sum + (value - mean) ** 2, 0) / sorted.length;

  return { mean, median, stdDev: Math.sqrt(variance) };
}

export function calculateDisciplineStats(
  disciplines: Discipline[],
  answers: UserAnswer[]
): DisciplineStats[] {
  return disciplines.map((discipline) => {
    const disciplineAnswers = answers.filter((answer) => answer.disciplineId === discipline.id);
    const correctAttempts = disciplineAnswers.filter((answer) => answer.isCorrect).length;
    const times = disciplineAnswers.map((answer) => answer.timeSec);
    const timeStats = computeDescriptiveStats(times);

    return {
      disciplineId: discipline.id,
      disciplineName: discipline.name,
      targetAccuracy: discipline.targetAccuracy,
      totalAttempts: disciplineAnswers.length,
      correctAttempts,
      reviewCount: disciplineAnswers.filter((answer) => !answer.isCorrect).length,
      easyAttempts: 0,
      mediumAttempts: 0,
      hardAttempts: 0,
      accuracyPct: disciplineAnswers.length ? (correctAttempts / disciplineAnswers.length) * 100 : 0,
      avgTimeSec: timeStats.mean ?? 0,
      stddevTimeSec: timeStats.stdDev ?? 0
    };
  });
}

export function calculateTimeSeries(answers: UserAnswer[]): TimeSeriesPoint[] {
  const byDate = new Map<string, UserAnswer[]>();
  for (const answer of answers) {
    const date = answer.answeredAt.slice(0, 10);
    const group = byDate.get(date) ?? [];
    group.push(answer);
    byDate.set(date, group);
  }

  return [...byDate.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, group]) => {
      const correctAttempts = group.filter((answer) => answer.isCorrect).length;
      return {
        date,
        totalAttempts: group.length,
        correctAttempts,
        accuracyPct: (correctAttempts / group.length) * 100,
        avgTimeSec: group.reduce((sum, answer) => sum + answer.timeSec, 0) / group.length
      };
    });
}
