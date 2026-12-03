import type {
  AnalyticsPeriodFilter,
  AutonomyBucket,
  ExamAttempt,
  PedagogicalDifficultyLevel,
  Question,
  QuestionAnswerRecord,
  SubjectName,
  UserQuestionFlags,
} from './types';
import { PEDAGOGICAL_DIFFICULTY_LEVELS } from './university-config';

export interface SubjectMetric {
  subject: SubjectName;
  answeredCount: number;
  correctCount: number;
  incorrectCount: number;
  accuracyPercent: number;
  avgTimeSeconds: number;
  shareOfStudyPercent: number;
}

export interface TopicMetric {
  subject: SubjectName;
  topic: string;
  answeredCount: number;
  correctCount: number;
  incorrectCount: number;
  accuracyPercent: number;
  errorRatePercent: number;
}

export interface PeriodPoint {
  dateKey: string; // YYYY-MM-DD
  label: string; // DD/MM
  answered: number;
  correct: number;
  accuracyPercent: number;
}

export interface AutonomyDistributionItem {
  bucket: AutonomyBucket;
  label: string;
  count: number;
  percent: number;
}

export interface DifficultyBreakdownItem {
  level: PedagogicalDifficultyLevel;
  label: string;
  hint: string;
  catalogCount: number;
  answeredCount: number;
  gradedCount: number;
  correctCount: number;
  accuracyPercent: number;
}

export interface DashboardMetrics {
  period: AnalyticsPeriodFilter;
  totalSolvedUnique: number;
  totalAnswerEvents: number;
  gradedAnswerEvents: number;
  pendingKeyEventsCount: number;
  totalCorrect: number;
  totalIncorrect: number;
  accuracyPercent: number;
  totalStudySeconds: number;
  avgTimePerQuestionSeconds: number;
  pendingReviewCount: number;
  wrongLatestCount: number;
  favoriteCount: number;
  completedSimuladosCount: number;
  activeStudyDaysCount: number;
  subjectMetrics: SubjectMetric[];
  topicMetrics: TopicMetric[];
  highestErrorTopics: TopicMetric[];
  evolutionByPeriod: PeriodPoint[];
  autonomyDistribution: AutonomyDistributionItem[];
  difficultyBreakdown: DifficultyBreakdownItem[];
  recentActivity: Array<{
    id: string;
    type: 'question' | 'simulado';
    title: string;
    subtitle: string;
    timestamp: string;
    resultLabel: string;
    isPositive: boolean;
    isPendingKey?: boolean;
  }>;
  attemptComparisons: Array<{
    examId: string;
    examName: string;
    attempts: Array<{
      attemptId: string;
      mode: 'real' | 'treino';
      finishedAt: string;
      accuracyPercent: number;
      correctCount: number;
      totalQuestions: number;
      pendingKeyCount: number;
      elapsedSeconds: number;
    }>;
  }>;
  assistedBreakdown: {
    unassistedTotal: number;
    unassistedGraded: number;
    unassistedCorrect: number;
    unassistedAccuracyPercent: number;
    consultedTotal: number;
    consultedGraded: number;
    consultedCorrect: number;
    consultedAccuracyPercent: number;
  };
}

export function toLocalDateKey(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso.slice(0, 10);
  }
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function resolveAutonomyBucket(
  chronologicalQuestionRecords: QuestionAnswerRecord[]
): AutonomyBucket {
  if (chronologicalQuestionRecords.length === 0) return 'nao_respondida';

  const firstGraded = chronologicalQuestionRecords.find(
    (r) => r.hasOfficialKey !== false && !r.wasAnnulled
  );
  const latest =
    chronologicalQuestionRecords[chronologicalQuestionRecords.length - 1];

  if (!firstGraded && latest.hasOfficialKey === false) {
    return 'pendente_gabarito';
  }

  const latestGraded = [...chronologicalQuestionRecords]
    .reverse()
    .find((r) => r.hasOfficialKey !== false && !r.wasAnnulled);

  if (!latestGraded) {
    return 'pendente_gabarito';
  }

  if (latestGraded.autonomyBucket) {
    return latestGraded.autonomyBucket;
  }

  if (latestGraded.isCorrect) {
    if (latestGraded.resolutionConsulted) {
      return 'acerto_com_resolucao';
    }
    if (firstGraded && firstGraded.id === latestGraded.id) {
      return 'acerto_autonomo_primeira';
    }
    return 'acerto_apos_revisao';
  }

  return latestGraded.resolutionConsulted
    ? 'erro_mesmo_com_resolucao'
    : 'erro_autonomo';
}

function getAutonomyBucketLabel(bucket: AutonomyBucket): string {
  switch (bucket) {
    case 'acerto_autonomo_primeira':
      return 'Acerto autônomo de 1ª';
    case 'acerto_apos_revisao':
      return 'Acerto após revisão';
    case 'acerto_com_resolucao':
      return 'Acerto após consultar resolução';
    case 'erro_autonomo':
      return 'Erro sem consulta';
    case 'erro_mesmo_com_resolucao':
      return 'Erro mesmo após consulta';
    case 'pendente_gabarito':
      return 'Aguardando gabarito';
    case 'nao_respondida':
    default:
      return 'Não respondida no acervo';
  }
}

function isWithinPeriod(
  iso: string,
  period: AnalyticsPeriodFilter,
  nowMs: number
): boolean {
  if (period === 'all') return true;
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return true;
  const days = period === '7d' ? 7 : period === '30d' ? 30 : 90;
  return parsed >= nowMs - days * 86_400_000;
}

export function computeDashboardMetrics(
  records: QuestionAnswerRecord[],
  attempts: ExamAttempt[],
  questions: Question[],
  flagsMap: Record<string, UserQuestionFlags>,
  period: AnalyticsPeriodFilter = 'all',
  nowMs: number = Date.now()
): DashboardMetrics {
  const periodRecords = records.filter((r) =>
    isWithinPeriod(r.answeredAt, period, nowMs)
  );

  const uniqueSolvedIds = new Set<string>();
  const latestGradedByQuestion = new Map<string, QuestionAnswerRecord>();
  const recordsByQuestionAsc = new Map<string, QuestionAnswerRecord[]>();

  const sortedAsc = [...periodRecords].sort((a, b) =>
    a.answeredAt.localeCompare(b.answeredAt)
  );
  for (const r of sortedAsc) {
    uniqueSolvedIds.add(r.questionId);
    if (!recordsByQuestionAsc.has(r.questionId)) {
      recordsByQuestionAsc.set(r.questionId, []);
    }
    recordsByQuestionAsc.get(r.questionId)!.push(r);

    if (r.hasOfficialKey !== false) {
      latestGradedByQuestion.set(r.questionId, r);
    }
  }

  const questionLookup = new Map<string, Question>();
  for (const q of questions) {
    questionLookup.set(q.id, q);
  }

  const totalAnswerEvents = periodRecords.length;
  let gradedAnswerEvents = 0;
  let pendingKeyEventsCount = 0;
  let totalCorrect = 0;
  let totalIncorrect = 0;
  let totalTimeMs = 0;
  let unassistedTotal = 0;
  let unassistedGraded = 0;
  let unassistedCorrect = 0;
  let consultedTotal = 0;
  let consultedGraded = 0;
  let consultedCorrect = 0;

  const subjectBuckets = new Map<
    SubjectName,
    {
      answered: number;
      graded: number;
      correct: number;
      incorrect: number;
      timeMs: number;
    }
  >();
  const topicBuckets = new Map<
    string,
    {
      subject: SubjectName;
      topic: string;
      answered: number;
      graded: number;
      correct: number;
      incorrect: number;
    }
  >();
  const dayBuckets = new Map<
    string,
    { answered: number; graded: number; correct: number }
  >();
  const difficultyRecordBuckets = new Map<
    PedagogicalDifficultyLevel,
    { answered: number; graded: number; correct: number }
  >();

  for (const r of periodRecords) {
    const isGraded = r.hasOfficialKey !== false;
    const consulted = Boolean(r.resolutionConsulted);
    if (consulted) {
      consultedTotal += 1;
    } else {
      unassistedTotal += 1;
    }

    if (isGraded) {
      gradedAnswerEvents += 1;
      if (r.isCorrect) totalCorrect += 1;
      else totalIncorrect += 1;
      if (consulted) {
        consultedGraded += 1;
        if (r.isCorrect) consultedCorrect += 1;
      } else {
        unassistedGraded += 1;
        if (r.isCorrect) unassistedCorrect += 1;
      }
    } else {
      pendingKeyEventsCount += 1;
    }

    const safeMs = Math.max(0, r.timeSpentMs || 0);
    totalTimeMs += safeMs;

    if (!subjectBuckets.has(r.subject)) {
      subjectBuckets.set(r.subject, {
        answered: 0,
        graded: 0,
        correct: 0,
        incorrect: 0,
        timeMs: 0,
      });
    }
    const sb = subjectBuckets.get(r.subject)!;
    sb.answered += 1;
    if (isGraded) {
      sb.graded += 1;
      if (r.isCorrect) sb.correct += 1;
      else sb.incorrect += 1;
    }
    sb.timeMs += safeMs;

    const topicKey = `${r.subject}::${r.topic}`;
    if (!topicBuckets.has(topicKey)) {
      topicBuckets.set(topicKey, {
        subject: r.subject,
        topic: r.topic,
        answered: 0,
        graded: 0,
        correct: 0,
        incorrect: 0,
      });
    }
    const tb = topicBuckets.get(topicKey)!;
    tb.answered += 1;
    if (isGraded) {
      tb.graded += 1;
      if (r.isCorrect) tb.correct += 1;
      else tb.incorrect += 1;
    }

    const dateKey = toLocalDateKey(r.answeredAt);
    if (!dayBuckets.has(dateKey)) {
      dayBuckets.set(dateKey, { answered: 0, graded: 0, correct: 0 });
    }
    const db = dayBuckets.get(dateKey)!;
    db.answered += 1;
    if (isGraded) {
      db.graded += 1;
      if (r.isCorrect) db.correct += 1;
    }

    const q = questionLookup.get(r.questionId);
    const diffLevel: PedagogicalDifficultyLevel =
      q?.pedagogicalDifficulty ?? q?.difficulty ?? 'Não classificada';
    if (!difficultyRecordBuckets.has(diffLevel)) {
      difficultyRecordBuckets.set(diffLevel, {
        answered: 0,
        graded: 0,
        correct: 0,
      });
    }
    const dBucket = difficultyRecordBuckets.get(diffLevel)!;
    dBucket.answered += 1;
    if (isGraded && !r.wasAnnulled) {
      dBucket.graded += 1;
      if (r.isCorrect) dBucket.correct += 1;
    }
  }

  const completedAttempts = attempts.filter(
    (a) =>
      (a.status === 'completed' || a.status === 'expired') &&
      isWithinPeriod(a.finishedAt ?? a.startedAt, period, nowMs)
  );
  const attemptsTimeSeconds = completedAttempts.reduce(
    (acc, a) => acc + Math.max(0, a.elapsedSeconds || 0),
    0
  );
  const recordsTimeSeconds = Math.round(totalTimeMs / 1000);
  const totalStudySeconds = Math.max(recordsTimeSeconds, attemptsTimeSeconds);

  const accuracyPercent =
    gradedAnswerEvents > 0
      ? Math.round((totalCorrect / gradedAnswerEvents) * 1000) / 10
      : 0;

  const avgTimePerQuestionSeconds =
    totalAnswerEvents > 0
      ? Math.round(recordsTimeSeconds / totalAnswerEvents)
      : 0;

  let pendingReviewCount = 0;
  let favoriteCount = 0;
  for (const flag of Object.values(flagsMap)) {
    if (flag.isFlaggedForReview) pendingReviewCount += 1;
    if (flag.isFavorite) favoriteCount += 1;
  }

  let wrongLatestCount = 0;
  for (const rec of latestGradedByQuestion.values()) {
    if (!rec.isCorrect) wrongLatestCount += 1;
  }

  const subjectMetrics: SubjectMetric[] = Array.from(subjectBuckets.entries())
    .map(([subject, b]) => ({
      subject,
      answeredCount: b.answered,
      correctCount: b.correct,
      incorrectCount: b.incorrect,
      accuracyPercent:
        b.graded > 0 ? Math.round((b.correct / b.graded) * 1000) / 10 : 0,
      avgTimeSeconds:
        b.answered > 0 ? Math.round(b.timeMs / 1000 / b.answered) : 0,
      shareOfStudyPercent:
        totalAnswerEvents > 0
          ? Math.round((b.answered / totalAnswerEvents) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.answeredCount - a.answeredCount);

  const topicMetrics: TopicMetric[] = Array.from(topicBuckets.values())
    .map((b) => {
      const acc =
        b.graded > 0 ? Math.round((b.correct / b.graded) * 1000) / 10 : 0;
      const err =
        b.graded > 0 ? Math.round((b.incorrect / b.graded) * 1000) / 10 : 0;
      return {
        subject: b.subject,
        topic: b.topic,
        answeredCount: b.answered,
        correctCount: b.correct,
        incorrectCount: b.incorrect,
        accuracyPercent: acc,
        errorRatePercent: err,
      };
    })
    .sort((a, b) => b.answeredCount - a.answeredCount);

  const highestErrorTopics = [...topicMetrics]
    .filter((t) => t.incorrectCount > 0)
    .sort((a, b) => {
      if (b.errorRatePercent !== a.errorRatePercent) {
        return b.errorRatePercent - a.errorRatePercent;
      }
      return b.incorrectCount - a.incorrectCount;
    })
    .slice(0, 6);

  const maxPoints =
    period === '7d' ? 7 : period === '30d' ? 30 : period === '90d' ? 90 : 30;
  const evolutionByPeriod: PeriodPoint[] = Array.from(dayBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-maxPoints)
    .map(([dateKey, d]) => {
      const [, month, day] = dateKey.split('-');
      return {
        dateKey,
        label: `${day}/${month}`,
        answered: d.answered,
        correct: d.correct,
        accuracyPercent:
          d.graded > 0 ? Math.round((d.correct / d.graded) * 1000) / 10 : 0,
      };
    });

  // 7-state Autonomy classification across unique solved questions + unsolved catalog
  const autonomyCounts = new Map<AutonomyBucket, number>();
  for (const qRecords of recordsByQuestionAsc.values()) {
    const bucket = resolveAutonomyBucket(qRecords);
    autonomyCounts.set(bucket, (autonomyCounts.get(bucket) ?? 0) + 1);
  }
  const solvedCountForPercent = Math.max(1, uniqueSolvedIds.size);
  const autonomyOrder: AutonomyBucket[] = [
    'acerto_autonomo_primeira',
    'acerto_apos_revisao',
    'acerto_com_resolucao',
    'erro_autonomo',
    'erro_mesmo_com_resolucao',
    'pendente_gabarito',
    'nao_respondida',
  ];
  const unsolvedCatalogCount = Math.max(
    0,
    questions.length - uniqueSolvedIds.size
  );
  autonomyCounts.set('nao_respondida', unsolvedCatalogCount);

  const autonomyDistribution: AutonomyDistributionItem[] = autonomyOrder.map(
    (bucket) => {
      const count = autonomyCounts.get(bucket) ?? 0;
      const denom =
        bucket === 'nao_respondida'
          ? Math.max(1, questions.length)
          : solvedCountForPercent;
      return {
        bucket,
        label: getAutonomyBucketLabel(bucket),
        count,
        percent:
          count === 0 ? 0 : Math.round((count / denom) * 1000) / 10,
      };
    }
  );

  // Pedagogical difficulty breakdown
  const catalogByDifficulty = new Map<PedagogicalDifficultyLevel, number>();
  for (const q of questions) {
    const level: PedagogicalDifficultyLevel =
      q.pedagogicalDifficulty ?? q.difficulty ?? 'Não classificada';
    catalogByDifficulty.set(level, (catalogByDifficulty.get(level) ?? 0) + 1);
  }
  const orderedLevels = [
    ...PEDAGOGICAL_DIFFICULTY_LEVELS,
    {
      id: 'Não classificada' as PedagogicalDifficultyLevel,
      label: 'Não classificada',
      hint: 'Questões ainda sem calibração pedagógica manual',
    },
  ];
  const difficultyBreakdown: DifficultyBreakdownItem[] = orderedLevels.map(
    (item) => {
      const recStats = difficultyRecordBuckets.get(item.id) ?? {
        answered: 0,
        graded: 0,
        correct: 0,
      };
      return {
        level: item.id,
        label: item.label,
        hint: item.hint,
        catalogCount: catalogByDifficulty.get(item.id) ?? 0,
        answeredCount: recStats.answered,
        gradedCount: recStats.graded,
        correctCount: recStats.correct,
        accuracyPercent:
          recStats.graded > 0
            ? Math.round((recStats.correct / recStats.graded) * 1000) / 10
            : 0,
      };
    }
  );

  const recentQuestionItems = [...periodRecords]
    .sort((a, b) => b.answeredAt.localeCompare(a.answeredAt))
    .slice(0, 8)
    .map((r) => {
      const q = questionLookup.get(r.questionId);
      const isPending = r.hasOfficialKey === false;
      return {
        id: r.id,
        type: 'question' as const,
        title: q ? `${q.originalCode} · ${r.subject}` : `${r.subject} · ${r.topic}`,
        subtitle: r.topic,
        timestamp: r.answeredAt,
        resultLabel: isPending
          ? `Registrada (${r.selectedLetter}) · Pendente`
          : r.wasAnnulled
            ? 'Anulada (ponto)'
            : r.isCorrect
              ? `Acerto (${r.selectedLetter})`
              : `Erro (${r.selectedLetter})`,
        isPositive: isPending ? true : r.isCorrect,
        isPendingKey: isPending,
      };
    });

  const recentSimuladoItems = completedAttempts
    .slice()
    .sort((a, b) =>
      (b.finishedAt ?? b.startedAt).localeCompare(a.finishedAt ?? a.startedAt)
    )
    .slice(0, 5)
    .map((a) => {
      const s = a.scoreSummary;
      const allPending =
        Boolean(s) && (s?.pendingKeyCount ?? 0) === s?.totalQuestions;
      return {
        id: a.id,
        type: 'simulado' as const,
        title: a.examName,
        subtitle: a.mode === 'real' ? 'Modo Realista' : 'Modo Treino',
        timestamp: a.finishedAt ?? a.startedAt,
        resultLabel: allPending
          ? `${s?.answeredCount ?? 0}/${s?.totalQuestions ?? 0} resp. (gabarito pendente)`
          : s
            ? `${s.correctCount}/${s.gradedCount ?? s.totalQuestions} (${s.accuracyPercent}%)`
            : 'Finalizado',
        isPositive: allPending ? true : (s?.accuracyPercent ?? 0) >= 60,
        isPendingKey: allPending,
      };
    });

  const recentActivity = [...recentSimuladoItems, ...recentQuestionItems]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 8);

  const groupedAttempts = new Map<
    string,
    {
      examId: string;
      examName: string;
      attempts: DashboardMetrics['attemptComparisons'][number]['attempts'];
    }
  >();

  for (const a of completedAttempts) {
    if (!a.scoreSummary) continue;
    if (!groupedAttempts.has(a.examId)) {
      groupedAttempts.set(a.examId, {
        examId: a.examId,
        examName: a.examName,
        attempts: [],
      });
    }
    groupedAttempts.get(a.examId)!.attempts.push({
      attemptId: a.id,
      mode: a.mode,
      finishedAt: a.finishedAt ?? a.startedAt,
      accuracyPercent: a.scoreSummary.accuracyPercent,
      correctCount: a.scoreSummary.correctCount,
      totalQuestions: a.scoreSummary.totalQuestions,
      pendingKeyCount: a.scoreSummary.pendingKeyCount ?? 0,
      elapsedSeconds: a.elapsedSeconds,
    });
  }

  const attemptComparisons = Array.from(groupedAttempts.values()).map((g) => ({
    ...g,
    attempts: g.attempts.sort((a, b) =>
      a.finishedAt.localeCompare(b.finishedAt)
    ),
  }));

  return {
    period,
    totalSolvedUnique: uniqueSolvedIds.size,
    totalAnswerEvents,
    gradedAnswerEvents,
    pendingKeyEventsCount,
    totalCorrect,
    totalIncorrect,
    accuracyPercent,
    totalStudySeconds,
    avgTimePerQuestionSeconds,
    pendingReviewCount,
    wrongLatestCount,
    favoriteCount,
    completedSimuladosCount: completedAttempts.length,
    activeStudyDaysCount: dayBuckets.size,
    subjectMetrics,
    topicMetrics,
    highestErrorTopics,
    evolutionByPeriod,
    autonomyDistribution,
    difficultyBreakdown,
    recentActivity,
    attemptComparisons,
    assistedBreakdown: {
      unassistedTotal,
      unassistedGraded,
      unassistedCorrect,
      unassistedAccuracyPercent:
        unassistedGraded > 0
          ? Math.round((unassistedCorrect / unassistedGraded) * 1000) / 10
          : 0,
      consultedTotal,
      consultedGraded,
      consultedCorrect,
      consultedAccuracyPercent:
        consultedGraded > 0
          ? Math.round((consultedCorrect / consultedGraded) * 1000) / 10
          : 0,
    },
  };
}

export const computeFilteredMetrics = computeDashboardMetrics;
