'use client';

import React, { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Clock,
  FileCheck2,
  Flag,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { formatStudyTimeHuman } from '@/lib/engine';
import { useStudy } from '@/lib/study-store';
import {
  UNIVERSITY_PROFILES,
  getDomainMasteryMeta,
} from '@/lib/university-config';
import type { SubjectName } from '@/lib/types';
import { Button, EmptyState, SectionHeader } from './ui';

export const HomeView: React.FC = () => {
  const {
    metrics,
    activeAttempt,
    exams,
    questions,
    resolutionCoverage,
    adaptiveSummary,
    selectedUniversity,
    setActiveSection,
    setResumeAttemptId,
    setFocusedQuestionId,
    setFocusedBankPreset,
  } = useStudy();

  const profile = UNIVERSITY_PROFILES[selectedUniversity];
  const hasData =
    metrics.totalAnswerEvents > 0 || metrics.completedSimuladosCount > 0;
  const hasPendingKeysOnly =
    hasData &&
    metrics.gradedAnswerEvents === 0 &&
    metrics.pendingKeyEventsCount > 0;

  const officialExams = exams.filter((e) => !e.isDemoFixture);
  const officialQuestionsCount = questions.filter(
    (q) => !q.provenance.isDemoFixture
  ).length;

  const lastActivityLabel = useMemo(() => {
    const latest = metrics.recentActivity[0]?.timestamp;
    if (!latest) return 'Sem atividade registrada ainda';
    const d = new Date(latest);
    if (Number.isNaN(d.getTime())) return 'Atividade registrada localmente';
    return `Última atividade em ${new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d)}`;
  }, [metrics.recentActivity]);

  const strategicSubjects = useMemo(() => {
    return adaptiveSummary.subjectReadiness.filter(
      (s) => s.isPrimaryFocus || s.isSecondaryStrategic
    );
  }, [adaptiveSummary.subjectReadiness]);

  const handlePrimaryAction = () => {
    if (activeAttempt) {
      setResumeAttemptId(activeAttempt.id);
      setActiveSection('simulados');
      return;
    }
    const next = adaptiveSummary.nextPrimaryAction;
    if (next.targetQuestionId) {
      setFocusedQuestionId(next.targetQuestionId);
      setActiveSection('questoes');
      return;
    }
    if (next.targetSubject) {
      setFocusedBankPreset({
        subject: next.targetSubject,
        topic: next.targetTopic ?? 'Todos',
        trainingMode: 'nucleo_ufrr',
      });
    }
    setActiveSection('questoes');
  };

  const handlePracticeSubject = (subject: SubjectName) => {
    setFocusedBankPreset({
      subject,
      topic: 'Todos',
      trainingMode: 'nucleo_ufrr',
    });
    setActiveSection('questoes');
  };

  const unassistedRate =
    metrics.assistedBreakdown.unassistedGraded > 0
      ? `${metrics.assistedBreakdown.unassistedAccuracyPercent}%`
      : '—';

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* 1. Objetivo Acadêmico */}
      <section aria-label="Objetivo acadêmico">
        <SectionHeader
          eyebrow={`${profile.shortName} · ${profile.targetCycleLabel}`}
          title="Medicina UFRR · Mesa de Preparação"
          description={`Prioridade estratégica em Química, Matemática e Física, com Biologia como reforço de corte. ${officialExams.length} provas oficiais carregadas (${officialQuestionsCount} questões).`}
          meta={lastActivityLabel}
        />
      </section>

      {/* 2. Próxima Ação (Único CTA primário dominante) */}
      <section
        aria-label="Próxima ação recomendada"
        className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
      >
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-text)]">
            {activeAttempt ? 'Simulado em andamento' : 'Próxima ação'}
          </p>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)] tracking-tight">
            {activeAttempt
              ? `Retomar ${activeAttempt.examName}`
              : adaptiveSummary.nextPrimaryAction.title}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {activeAttempt
              ? `${Object.keys(activeAttempt.answers).length} questões marcadas (${activeAttempt.mode === 'real' ? 'Modo Realista' : 'Modo Treino'}). Retome do ponto exato em que parou.`
              : adaptiveSummary.nextPrimaryAction.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Button
            variant="primary"
            size="lg"
            onClick={handlePrimaryAction}
            data-testid="home-primary-cta"
          >
            <span>
              {activeAttempt
                ? 'Retomar simulado'
                : adaptiveSummary.nextPrimaryAction.ctaLabel}
            </span>
            <ArrowRight className="w-4 h-4" />
          </Button>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setActiveSection('simulados')}
            >
              <ClipboardCheck className="w-4 h-4 text-[var(--text-muted)]" />
              <span>Simulados</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setActiveSection('questoes')}
            >
              <BookOpen className="w-4 h-4 text-[var(--text-muted)]" />
              <span>Banco</span>
            </Button>
          </div>
        </div>
      </section>

      {/* 3. Prioridades de Aprendizagem (Disciplinas-chave + Lacunas reais) */}
      <section aria-label="Prioridades de aprendizagem" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Prioridades de aprendizagem
          </h2>
          <button
            type="button"
            onClick={() => setActiveSection('desempenho')}
            className="text-xs font-medium text-[var(--accent-text)] hover:underline"
          >
            Abrir diagnóstico completo
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Core Strategic Subjects */}
          <div className="lg:col-span-7 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span className="font-medium text-[var(--text-secondary)]">
                Eixo Exatas &amp; Ciências da Natureza
              </span>
              <span>Clique para treinar</span>
            </div>
            <ul className="divide-y divide-[var(--border-hairline)]">
              {strategicSubjects.map((item) => {
                const mastery = getDomainMasteryMeta(item.status);
                return (
                  <li key={item.subject}>
                    <button
                      type="button"
                      onClick={() => handlePracticeSubject(item.subject)}
                      className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[var(--bg-surface-alt)]/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {item.subject}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {item.isPrimaryFocus
                              ? 'Prioridade 1'
                              : 'Estratégica'}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)] tabular-nums">
                          {item.solvedUniqueCount} de {item.catalogCount} questões no acervo
                          {item.lowSample && item.gradedAttempts > 0
                            ? ` · ${item.sampleNotice}`
                            : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <span
                            className={`text-xs font-medium ${mastery.toneClass}`}
                          >
                            {mastery.label}
                          </span>
                          <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                            {item.autonomousAttempts > 0
                              ? `${item.autonomousAccuracyPercent}% autônomo`
                              : item.gradedAttempts > 0
                                ? `${item.overallAccuracyPercent}% assistido`
                                : 'Sem tentativas'}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Evidenced Gaps or Recommended Retries */}
          <div
            data-testid="home-adaptive-next-step"
            className="lg:col-span-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-secondary)]">
                Pontos de atenção evidenciados
              </span>
              {adaptiveSummary.weakTopics.length > 0 && (
                <span className="text-[var(--text-muted)] tabular-nums">
                  {adaptiveSummary.weakTopics.length}{' '}
                  {adaptiveSummary.weakTopics.length === 1 ? 'tópico' : 'tópicos'}
                </span>
              )}
            </div>

            {adaptiveSummary.recommendedQuestions.length > 0 ? (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {adaptiveSummary.recommendedQuestions.slice(0, 4).map((rec) => (
                  <li key={rec.question.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setFocusedQuestionId(rec.question.id);
                        setActiveSection('questoes');
                      }}
                      className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-surface-alt)]/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {rec.question.originalCode} · {rec.question.classification.subject}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                          {rec.priorityReason}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-5 text-xs text-[var(--text-secondary)] leading-relaxed space-y-2">
                <p>
                  Nenhuma lacuna registrada ainda. Erros em questões ou marcações de revisão passam a aparecer aqui automaticamente, com diferenciação entre amostra inicial e lacuna recorrente.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. Progresso Recente */}
      <section aria-label="Progresso recente" className="space-y-4">
        <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
          Progresso recente
        </h2>

        {/* 4-Metric Hairline Row */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)]">
          <div className="p-5 border-r lg:border-r-0 border-[var(--border-hairline)]">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Questões resolvidas</span>
              <FileCheck2 className="w-4 h-4" />
            </div>
            <p className="mt-2 font-display text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
              {metrics.totalSolvedUnique}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
              {metrics.totalAnswerEvents}{' '}
              {metrics.totalAnswerEvents === 1 ? 'registro' : 'registros'} no total
            </p>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Acerto autônomo</span>
              <Target className="w-4 h-4" />
            </div>
            <p className="mt-2 font-display text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
              {hasPendingKeysOnly ? 'Em verif.' : unassistedRate}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
              {metrics.assistedBreakdown.unassistedGraded > 0
                ? `${metrics.assistedBreakdown.unassistedCorrect}/${metrics.assistedBreakdown.unassistedGraded} sem consultar resolução`
                : 'Sem tentativas avaliadas sem consulta'}
            </p>
          </div>

          <div className="p-5 border-r lg:border-r-0 border-[var(--border-hairline)]">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Pendências de revisão</span>
              <Flag className="w-4 h-4" />
            </div>
            <p className="mt-2 font-display text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
              {metrics.wrongLatestCount + metrics.pendingReviewCount}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
              {metrics.wrongLatestCount} erradas · {metrics.pendingReviewCount} marcadas
            </p>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Tempo &amp; simulados</span>
              <Clock className="w-4 h-4" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
              {metrics.totalStudySeconds > 0
                ? formatStudyTimeHuman(metrics.totalStudySeconds)
                : '0 min'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
              {metrics.completedSimuladosCount}{' '}
              {metrics.completedSimuladosCount === 1
                ? 'simulado concluído'
                : 'simulados concluídos'}
            </p>
          </div>
        </div>

        {/* Chronological Activity + Local Storage Notice */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
          {metrics.recentActivity.length === 0 ? (
            <div className="p-6">
              <EmptyState
                compact
                title="Sem histórico recente neste dispositivo"
                description="Ao resolver questões ou finalizar simulados, seus últimos registros aparecerão aqui em ordem cronológica."
              />
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)]">
              {metrics.recentActivity.slice(0, 5).map((item) => (
                <li
                  key={item.id}
                  className="px-5 py-3 flex items-center justify-between gap-4 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--text-primary)] truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] truncate">
                      {item.subtitle}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium tabular-nums shrink-0 ${
                      item.isPendingKey
                        ? 'text-[var(--accent-text)]'
                        : item.isPositive
                          ? 'text-[var(--success)]'
                          : 'text-[var(--error)]'
                    }`}
                  >
                    {item.resultLabel}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="px-5 py-3 border-t border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/45 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span className="flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>
                Dados e anotações salvos localmente no dispositivo ({resolutionCoverage.resolvedCount}/{resolutionCoverage.totalQuestions} com resolução).
              </span>
            </span>
            <button
              type="button"
              onClick={() => setActiveSection('meu-estudo')}
              className="text-[var(--accent-text)] font-medium hover:underline"
            >
              Backup e integridade
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
