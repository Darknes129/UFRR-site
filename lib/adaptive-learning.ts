import type {
  DomainMasteryStatus,
  ErrorCauseTag,
  Question,
  QuestionAnswerRecord,
  QuestionResolution,
  SubjectName,
} from './types';
import {
  ALL_SUBJECTS_ORDERED,
  PRIMARY_FOCUS_SUBJECTS,
  SECONDARY_STRATEGIC_SUBJECT,
  getErrorCauseLabel,
} from './university-config';

export interface QuestionPerformanceState {
  questionId: string;
  attempts: number;
  wrongCount: number;
  correctCount: number;
  lastIsCorrect: boolean | null;
  lastHasKey: boolean;
  lastAnsweredAt: string;
}

export interface TopicAdaptiveStats {
  key: string;
  subject: SubjectName;
  topic: string;
  subtopic?: string;
  totalAttempts: number;
  gradedAttempts: number;
  correctCount: number;
  wrongCount: number;
  recentAccuracy: number;
  mastered: boolean;
  needsReview: boolean;
  lowSample: boolean;
  status: DomainMasteryStatus;
  missingConcepts: string[];
  lastAnsweredAt: string;
}

export interface DomainMasteryItem {
  key: string;
  scope: 'subject' | 'topic';
  subject: SubjectName;
  topic?: string;
  subtopic?: string;
  status: DomainMasteryStatus;
  totalAttempts: number;
  gradedAttempts: number;
  autonomousAttempts: number;
  autonomousCorrect: number;
  consultedCorrect: number;
  wrongCount: number;
  autonomousAccuracyPercent: number;
  overallAccuracyPercent: number;
  lowSample: boolean;
  sampleNotice?: string;
  missingConcepts: string[];
  lastAnsweredAt?: string;
}

export interface SubjectReadinessItem extends DomainMasteryItem {
  isPrimaryFocus: boolean;
  isSecondaryStrategic: boolean;
  catalogCount: number;
  solvedUniqueCount: number;
}

export interface ErrorDiagnosticsSummary {
  totalGradedErrors: number;
  classifiedCount: number;
  unclassifiedCount: number;
  byCause: Array<{
    tag: ErrorCauseTag;
    label: string;
    count: number;
    percent: number;
  }>;
}

export interface AdaptiveNextAction {
  kind: 'retry_wrong' | 'reinforce_gap' | 'start_exatas' | 'start_simulado';
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetSubject?: SubjectName;
  targetTopic?: string;
  targetQuestionId?: string;
}

export interface AdaptiveStudySummary {
  questionStates: Map<string, QuestionPerformanceState>;
  topicStats: Map<string, TopicAdaptiveStats>;
  weakTopics: TopicAdaptiveStats[];
  unsolvedAfterErrorQuestionIds: Set<string>;
  recommendedQuestions: Array<{
    question: Question;
    priorityReason: string;
    category: 'retry_wrong' | 'reinforce_topic' | 'fresh_gap';
  }>;
  subjectReadiness: SubjectReadinessItem[];
  topicMastery: DomainMasteryItem[];
  errorDiagnostics: ErrorDiagnosticsSummary;
  nextPrimaryAction: AdaptiveNextAction;
}

export function normalizeAdaptiveKey(
  subject: SubjectName,
  topic: string,
  subtopic?: string
): string {
  const norm = (v?: string) =>
    (v ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  return `${subject}::${norm(topic)}${subtopic ? `::${norm(subtopic)}` : ''}`;
}

export function evaluateDomainMasteryStatus(params: {
  scope: 'subject' | 'topic';
  graded: QuestionAnswerRecord[];
}): {
  status: DomainMasteryStatus;
  autonomousAttempts: number;
  autonomousCorrect: number;
  consultedCorrect: number;
  wrongCount: number;
  autonomousAccuracyPercent: number;
  overallAccuracyPercent: number;
  lowSample: boolean;
  sampleNotice?: string;
} {
  const { scope, graded } = params;
  const gradedCount = graded.length;

  if (gradedCount === 0) {
    return {
      status: 'nao_avaliado',
      autonomousAttempts: 0,
      autonomousCorrect: 0,
      consultedCorrect: 0,
      wrongCount: 0,
      autonomousAccuracyPercent: 0,
      overallAccuracyPercent: 0,
      lowSample: true,
      sampleNotice: 'Sem tentativas avaliadas',
    };
  }

  const autonomous = graded.filter((r) => !r.resolutionConsulted);
  const consulted = graded.filter((r) => Boolean(r.resolutionConsulted));

  const autonomousCorrect = autonomous.filter((r) => r.isCorrect).length;
  const consultedCorrect = consulted.filter((r) => r.isCorrect).length;
  const totalCorrect = autonomousCorrect + consultedCorrect;
  const wrongCount = graded.filter((r) => !r.isCorrect).length;

  const autonomousAccuracyPercent =
    autonomous.length > 0
      ? Math.round((autonomousCorrect / autonomous.length) * 100)
      : 0;
  const overallAccuracyPercent = Math.round((totalCorrect / gradedCount) * 100);

  const lowSample = gradedCount < 3;
  const sampleNotice = lowSample
    ? `Amostra inicial (${gradedCount} ${gradedCount === 1 ? 'questão avaliada' : 'questões avaliadas'})`
    : undefined;

  const recentAutonomous = autonomous.slice(-2);
  const lastTwoAutonomousCorrect =
    recentAutonomous.length >= 2 && recentAutonomous.every((r) => r.isCorrect);

  // Mastery NEVER awarded with < 3 autonomous graded attempts or when latest accuracy came only after consulting
  if (
    autonomous.length >= 3 &&
    autonomousAccuracyPercent >= 80 &&
    lastTwoAutonomousCorrect
  ) {
    return {
      status: 'dominado',
      autonomousAttempts: autonomous.length,
      autonomousCorrect,
      consultedCorrect,
      wrongCount,
      autonomousAccuracyPercent,
      overallAccuracyPercent,
      lowSample,
      sampleNotice,
    };
  }

  if (
    autonomous.length >= 2 &&
    autonomousAccuracyPercent >= 65 &&
    lastTwoAutonomousCorrect
  ) {
    return {
      status: 'em_consolidacao',
      autonomousAttempts: autonomous.length,
      autonomousCorrect,
      consultedCorrect,
      wrongCount,
      autonomousAccuracyPercent,
      overallAccuracyPercent,
      lowSample,
      sampleNotice,
    };
  }

  // Guardrail: never condemn an entire Subject from < 3 questions
  if (scope === 'subject' && lowSample) {
    return {
      status: 'em_aprendizagem',
      autonomousAttempts: autonomous.length,
      autonomousCorrect,
      consultedCorrect,
      wrongCount,
      autonomousAccuracyPercent,
      overallAccuracyPercent,
      lowSample: true,
      sampleNotice: `Amostra inicial (${gradedCount}/3 mín. para diagnóstico da disciplina)`,
    };
  }

  if (wrongCount > 0) {
    if (
      (scope === 'topic' && lowSample) ||
      (gradedCount >= 3 && autonomousAccuracyPercent < 55)
    ) {
      return {
        status: 'lacuna_identificada',
        autonomousAttempts: autonomous.length,
        autonomousCorrect,
        consultedCorrect,
        wrongCount,
        autonomousAccuracyPercent,
        overallAccuracyPercent,
        lowSample,
        sampleNotice,
      };
    }

    return {
      status: 'necessita_revisao',
      autonomousAttempts: autonomous.length,
      autonomousCorrect,
      consultedCorrect,
      wrongCount,
      autonomousAccuracyPercent,
      overallAccuracyPercent,
      lowSample,
      sampleNotice,
    };
  }

  // Only got right with resolution consulted or small unreviewed streak
  return {
    status: 'em_aprendizagem',
    autonomousAttempts: autonomous.length,
    autonomousCorrect,
    consultedCorrect,
    wrongCount,
    autonomousAccuracyPercent,
    overallAccuracyPercent,
    lowSample,
    sampleNotice,
  };
}

export function buildAdaptiveStudySummary(
  questions: Question[],
  records: QuestionAnswerRecord[],
  resolutionsById: Record<string, QuestionResolution>
): AdaptiveStudySummary {
  const sortedAsc = [...records].sort((a, b) =>
    a.answeredAt.localeCompare(b.answeredAt)
  );

  const questionById = new Map<string, Question>();
  for (const q of questions) {
    questionById.set(q.id, q);
  }

  const questionStates = new Map<string, QuestionPerformanceState>();
  const topicRecordsMap = new Map<string, QuestionAnswerRecord[]>();
  const subjectRecordsMap = new Map<SubjectName, QuestionAnswerRecord[]>();
  const subjectSolvedSet = new Map<SubjectName, Set<string>>();

  const pushSubjectRecord = (subj: SubjectName, rec: QuestionAnswerRecord) => {
    if (!subjectRecordsMap.has(subj)) {
      subjectRecordsMap.set(subj, []);
    }
    subjectRecordsMap.get(subj)!.push(rec);

    if (!subjectSolvedSet.has(subj)) {
      subjectSolvedSet.set(subj, new Set());
    }
    subjectSolvedSet.get(subj)!.add(rec.questionId);
  };

  for (const rec of sortedAsc) {
    const prev = questionStates.get(rec.questionId) ?? {
      questionId: rec.questionId,
      attempts: 0,
      wrongCount: 0,
      correctCount: 0,
      lastIsCorrect: null,
      lastHasKey: false,
      lastAnsweredAt: rec.answeredAt,
    };

    const isGraded = rec.hasOfficialKey !== false && !rec.wasAnnulled;
    const nextWrong =
      isGraded && !rec.isCorrect ? prev.wrongCount + 1 : prev.wrongCount;
    const nextCorrect =
      isGraded && rec.isCorrect ? prev.correctCount + 1 : prev.correctCount;

    questionStates.set(rec.questionId, {
      questionId: rec.questionId,
      attempts: prev.attempts + 1,
      wrongCount: nextWrong,
      correctCount: nextCorrect,
      lastIsCorrect: isGraded ? rec.isCorrect : prev.lastIsCorrect,
      lastHasKey: isGraded || prev.lastHasKey,
      lastAnsweredAt: rec.answeredAt,
    });

    pushSubjectRecord(rec.subject, rec);
    const linkedQ = questionById.get(rec.questionId);
    if (
      rec.subject !== 'Literatura' &&
      linkedQ?.classification.subSubjectGroup === 'Literatura'
    ) {
      pushSubjectRecord('Literatura', rec);
    }

    const tKey = normalizeAdaptiveKey(rec.subject, rec.topic, rec.subtopic);
    if (!topicRecordsMap.has(tKey)) topicRecordsMap.set(tKey, []);
    topicRecordsMap.get(tKey)!.push(rec);

    if (rec.subtopic) {
      const parentKey = normalizeAdaptiveKey(rec.subject, rec.topic);
      if (!topicRecordsMap.has(parentKey)) topicRecordsMap.set(parentKey, []);
      topicRecordsMap.get(parentKey)!.push(rec);
    }
  }

  const topicStats = new Map<string, TopicAdaptiveStats>();
  const topicMastery: DomainMasteryItem[] = [];

  for (const [key, list] of topicRecordsMap.entries()) {
    const graded = list.filter(
      (r) => r.hasOfficialKey !== false && !r.wasAnnulled
    );
    const evalResult = evaluateDomainMasteryStatus({ scope: 'topic', graded });
    const recentWindow = graded.slice(-5);
    const recentCorrect = recentWindow.filter((r) => r.isCorrect).length;
    const recentAccuracy =
      recentWindow.length > 0
        ? Math.round((recentCorrect / recentWindow.length) * 100)
        : 0;

    const mastered = evalResult.status === 'dominado';
    const needsReview = evalResult.wrongCount > 0 && !mastered;

    const conceptSet = new Set<string>();
    for (const r of list) {
      if (r.hasOfficialKey !== false && !r.isCorrect) {
        if (r.missingConcept) {
          conceptSet.add(r.missingConcept);
        } else {
          const res = resolutionsById[r.questionId];
          if (res?.decisiveConcept) conceptSet.add(res.decisiveConcept);
        }
      }
    }

    const sample = list[list.length - 1];
    const parts = key.split('::');
    const isSub = parts.length === 3;

    topicStats.set(key, {
      key,
      subject: sample.subject,
      topic: sample.topic,
      subtopic: isSub ? sample.subtopic : undefined,
      totalAttempts: list.length,
      gradedAttempts: graded.length,
      correctCount: evalResult.autonomousCorrect + evalResult.consultedCorrect,
      wrongCount: evalResult.wrongCount,
      recentAccuracy,
      mastered,
      needsReview,
      lowSample: evalResult.lowSample,
      status: evalResult.status,
      missingConcepts: Array.from(conceptSet).slice(0, 3),
      lastAnsweredAt: sample.answeredAt,
    });

    // Only keep non-duplicated parent or explicit subtopic entries in topicMastery list
    topicMastery.push({
      key,
      scope: 'topic',
      subject: sample.subject,
      topic: sample.topic,
      subtopic: isSub ? sample.subtopic : undefined,
      status: evalResult.status,
      totalAttempts: list.length,
      gradedAttempts: graded.length,
      autonomousAttempts: evalResult.autonomousAttempts,
      autonomousCorrect: evalResult.autonomousCorrect,
      consultedCorrect: evalResult.consultedCorrect,
      wrongCount: evalResult.wrongCount,
      autonomousAccuracyPercent: evalResult.autonomousAccuracyPercent,
      overallAccuracyPercent: evalResult.overallAccuracyPercent,
      lowSample: evalResult.lowSample,
      sampleNotice: evalResult.sampleNotice,
      missingConcepts: Array.from(conceptSet).slice(0, 3),
      lastAnsweredAt: sample.answeredAt,
    });
  }

  // Catalog question counts per subject (including Literatura subSubjectGroup)
  const subjectCatalogCount = new Map<SubjectName, number>();
  for (const q of questions) {
    const subj = q.classification.subject;
    subjectCatalogCount.set(subj, (subjectCatalogCount.get(subj) ?? 0) + 1);
    if (subj !== 'Literatura' && q.classification.subSubjectGroup === 'Literatura') {
      subjectCatalogCount.set(
        'Literatura',
        (subjectCatalogCount.get('Literatura') ?? 0) + 1
      );
    }
  }

  const subjectReadiness: SubjectReadinessItem[] = ALL_SUBJECTS_ORDERED.map(
    (subject) => {
      const list = subjectRecordsMap.get(subject) ?? [];
      const graded = list.filter(
        (r) => r.hasOfficialKey !== false && !r.wasAnnulled
      );
      const evalResult = evaluateDomainMasteryStatus({
        scope: 'subject',
        graded,
      });
      const conceptSet = new Set<string>();
      for (const r of list) {
        if (r.hasOfficialKey !== false && !r.isCorrect) {
          const res = resolutionsById[r.questionId];
          if (r.missingConcept) conceptSet.add(r.missingConcept);
          else if (res?.decisiveConcept) conceptSet.add(res.decisiveConcept);
        }
      }
      return {
        key: subject,
        scope: 'subject',
        subject,
        status: evalResult.status,
        totalAttempts: list.length,
        gradedAttempts: graded.length,
        autonomousAttempts: evalResult.autonomousAttempts,
        autonomousCorrect: evalResult.autonomousCorrect,
        consultedCorrect: evalResult.consultedCorrect,
        wrongCount: evalResult.wrongCount,
        autonomousAccuracyPercent: evalResult.autonomousAccuracyPercent,
        overallAccuracyPercent: evalResult.overallAccuracyPercent,
        lowSample: evalResult.lowSample,
        sampleNotice: evalResult.sampleNotice,
        missingConcepts: Array.from(conceptSet).slice(0, 3),
        lastAnsweredAt: list[list.length - 1]?.answeredAt,
        isPrimaryFocus: PRIMARY_FOCUS_SUBJECTS.includes(subject),
        isSecondaryStrategic: subject === SECONDARY_STRATEGIC_SUBJECT,
        catalogCount: subjectCatalogCount.get(subject) ?? 0,
        solvedUniqueCount: subjectSolvedSet.get(subject)?.size ?? 0,
      };
    }
  );

  const unsolvedAfterErrorQuestionIds = new Set<string>();
  for (const [qId, state] of questionStates.entries()) {
    if (state.lastHasKey && state.lastIsCorrect === false) {
      unsolvedAfterErrorQuestionIds.add(qId);
    }
  }

  const allReviewTopics = Array.from(topicStats.values()).filter(
    (t) => t.needsReview && t.wrongCount > 0
  );

  // Deduplicate parent topic when an explicit subtopic holds the exact same sample counts
  const weakTopics = allReviewTopics
    .filter((candidate) => {
      if (candidate.subtopic) return true;
      const hasIdenticalSubtopic = allReviewTopics.some(
        (other) =>
          Boolean(other.subtopic) &&
          other.subject === candidate.subject &&
          other.topic === candidate.topic &&
          other.totalAttempts === candidate.totalAttempts &&
          other.wrongCount === candidate.wrongCount
      );
      return !hasIdenticalSubtopic;
    })
    .sort((a, b) => {
      if (a.recentAccuracy !== b.recentAccuracy) {
        return a.recentAccuracy - b.recentAccuracy;
      }
      return b.wrongCount - a.wrongCount;
    })
    .slice(0, 6);

  // Recommend concrete next questions prioritizing missed Exatas/Biologia first
  const recommendedQuestions: AdaptiveStudySummary['recommendedQuestions'] = [];
  const addedIds = new Set<string>();

  const prioritizedQuestions = [...questions].sort((a, b) => {
    const aFocus = PRIMARY_FOCUS_SUBJECTS.includes(a.classification.subject)
      ? 2
      : a.classification.subject === SECONDARY_STRATEGIC_SUBJECT
        ? 1
        : 0;
    const bFocus = PRIMARY_FOCUS_SUBJECTS.includes(b.classification.subject)
      ? 2
      : b.classification.subject === SECONDARY_STRATEGIC_SUBJECT
        ? 1
        : 0;
    if (bFocus !== aFocus) return bFocus - aFocus;
    return b.year - a.year || a.originalNumber - b.originalNumber;
  });

  for (const q of prioritizedQuestions) {
    if (unsolvedAfterErrorQuestionIds.has(q.id) && !addedIds.has(q.id)) {
      addedIds.add(q.id);
      recommendedQuestions.push({
        question: q,
        priorityReason: `Erro recente pendente (${q.classification.subject} · ${q.classification.topic})`,
        category: 'retry_wrong',
      });
    }
    if (recommendedQuestions.length >= 4) break;
  }

  for (const wt of weakTopics) {
    for (const q of prioritizedQuestions) {
      if (addedIds.has(q.id) || questionStates.has(q.id)) continue;
      const qSubKey = normalizeAdaptiveKey(
        q.classification.subject,
        q.classification.topic,
        q.classification.subtopic
      );
      const qTopKey = normalizeAdaptiveKey(
        q.classification.subject,
        q.classification.topic
      );
      if (qSubKey === wt.key || qTopKey === wt.key) {
        addedIds.add(q.id);
        recommendedQuestions.push({
          question: q,
          priorityReason: `Reforço inédito em ${wt.subtopic ?? wt.topic} (${wt.wrongCount} ${wt.wrongCount === 1 ? 'erro registrado' : 'erros registrados'})`,
          category: 'reinforce_topic',
        });
        break;
      }
    }
    if (recommendedQuestions.length >= 8) break;
  }

  // Error cause diagnostics strictly from real graded wrong attempts
  const gradedErrors = sortedAsc.filter(
    (r) => r.hasOfficialKey !== false && !r.wasAnnulled && !r.isCorrect
  );
  const causeCounts = new Map<ErrorCauseTag, number>();
  let classifiedCount = 0;
  for (const err of gradedErrors) {
    const tag: ErrorCauseTag = err.errorCauseTag ?? 'nao_classificado';
    if (tag !== 'nao_classificado') classifiedCount += 1;
    causeCounts.set(tag, (causeCounts.get(tag) ?? 0) + 1);
  }
  const errorDiagnostics: ErrorDiagnosticsSummary = {
    totalGradedErrors: gradedErrors.length,
    classifiedCount,
    unclassifiedCount: gradedErrors.length - classifiedCount,
    byCause: Array.from(causeCounts.entries())
      .map(([tag, count]) => ({
        tag,
        label: getErrorCauseLabel(tag),
        count,
        percent:
          gradedErrors.length > 0
            ? Math.round((count / gradedErrors.length) * 100)
            : 0,
      }))
      .sort((a, b) => b.count - a.count),
  };

  // Single unambiguous adaptive next primary action
  let nextPrimaryAction: AdaptiveNextAction;
  const firstRetry = recommendedQuestions.find((r) => r.category === 'retry_wrong');
  const firstReinforce = recommendedQuestions.find(
    (r) => r.category === 'reinforce_topic'
  );

  if (firstRetry) {
    nextPrimaryAction = {
      kind: 'retry_wrong',
      title: `Revisar ${firstRetry.question.originalCode} (${firstRetry.question.classification.subject})`,
      subtitle: `${unsolvedAfterErrorQuestionIds.size} ${unsolvedAfterErrorQuestionIds.size === 1 ? 'questão aguarda' : 'questões aguardam'} reexecução autônoma após erro recente.`,
      ctaLabel: 'Revisar questão errada',
      targetSubject: firstRetry.question.classification.subject,
      targetQuestionId: firstRetry.question.id,
    };
  } else if (firstReinforce) {
    nextPrimaryAction = {
      kind: 'reinforce_gap',
      title: `Reforçar ${firstReinforce.question.classification.topic}`,
      subtitle: firstReinforce.priorityReason,
      ctaLabel: 'Praticar questão inédita',
      targetSubject: firstReinforce.question.classification.subject,
      targetTopic: firstReinforce.question.classification.topic,
      targetQuestionId: firstReinforce.question.id,
    };
  } else {
    // Recommend highest-priority Exatas subject with fewest solved questions
    const focusCandidate = subjectReadiness
      .filter((s) => s.isPrimaryFocus && s.catalogCount > 0)
      .sort((a, b) => a.solvedUniqueCount - b.solvedUniqueCount)[0];
    const targetSubj = focusCandidate?.subject ?? 'Química';
    const firstUnsolvedFocus = prioritizedQuestions.find(
      (q) =>
        q.classification.subject === targetSubj && !questionStates.has(q.id)
    );
    nextPrimaryAction = {
      kind: 'start_exatas',
      title: `Iniciar bloco de ${targetSubj} (Núcleo UFRR)`,
      subtitle:
        records.length === 0
          ? 'Sem histórico registrado ainda. Comece pelas disciplinas centrais de Medicina UFRR (Química, Matemática e Física).'
          : `${focusCandidate?.solvedUniqueCount ?? 0} de ${focusCandidate?.catalogCount ?? 0} questões resolvidas em ${targetSubj}.`,
      ctaLabel: `Praticar ${targetSubj}`,
      targetSubject: targetSubj,
      targetQuestionId: firstUnsolvedFocus?.id,
    };
  }

  return {
    questionStates,
    topicStats,
    weakTopics,
    unsolvedAfterErrorQuestionIds,
    recommendedQuestions,
    subjectReadiness,
    topicMastery: topicMastery.sort(
      (a, b) => b.wrongCount - a.wrongCount || b.gradedAttempts - a.gradedAttempts
    ),
    errorDiagnostics,
    nextPrimaryAction,
  };
}
