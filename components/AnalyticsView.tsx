'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  Target,
  TrendingUp,
} from 'lucide-react';
import { computeFilteredMetrics } from '@/lib/analytics';
import { formatStudyTimeHuman } from '@/lib/engine';
import { useStudy } from '@/lib/study-store';
import { getDomainMasteryMeta } from '@/lib/university-config';
import type { AnalyticsPeriodFilter, SubjectName } from '@/lib/types';
import { MathText } from './MathText';
import { Button, EmptyState, SectionHeader, SegmentedTabs } from './ui';

const PERIOD_OPTIONS: Array<{ value: AnalyticsPeriodFilter; label: string }> = [
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: '90d', label: '90 dias' },
  { value: 'all', label: 'Ciclo completo' },
];

export const AnalyticsView: React.FC = () => {
  const {
    questionRecords,
    attempts,
    questions,
    userFlags,
    adaptiveSummary,
    setFocusedQuestionId,
    setFocusedBankPreset,
    setActiveSection,
  } = useStudy();

  const [period, setPeriod] = useState<AnalyticsPeriodFilter>('all');
  const [hoveredPointIndex, setHoveredPointIndex] = useState<number | null>(null);
  const [attemptsExpanded, setAttemptsExpanded] = useState(false);

  const metrics = useMemo(
    () =>
      computeFilteredMetrics(
        questionRecords,
        attempts,
        questions,
        userFlags,
        period
      ),
    [attempts, period, questionRecords, questions, userFlags]
  );

  const hasAnyHistory =
    questionRecords.length > 0 ||
    attempts.some((a) => a.status === 'completed' || a.status === 'expired');
  const hasPeriodData =
    metrics.totalAnswerEvents > 0 || metrics.completedSimuladosCount > 0;
  const hasGradedData = metrics.gradedAnswerEvents > 0;
  const hasPendingKeysOnly =
    hasPeriodData && !hasGradedData && metrics.pendingKeyEventsCount > 0;

  const isLowSample =
    hasGradedData &&
    (metrics.gradedAnswerEvents < 5 || metrics.activeStudyDaysCount <= 1);

  const activePoint =
    hoveredPointIndex !== null
      ? metrics.evolutionByPeriod[hoveredPointIndex] ?? null
      : null;

  const handlePracticeTopic = (subject: SubjectName, topic?: string) => {
    setFocusedBankPreset({
      subject,
      topic: topic ?? 'Todos',
      trainingMode: 'todas',
    });
    setActiveSection('questoes');
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <SectionHeader
        eyebrow="Diagnóstico pedagógico"
        title="Desempenho e Domínio de Conteúdo"
        description="Acompanhe prontidão por disciplina, autonomia real de resolução, lacunas conceituais e evolução no ciclo."
        actions={
          <SegmentedTabs
            ariaLabel="Filtrar período de análise"
            value={period}
            onChange={(v) => {
              setPeriod(v as AnalyticsPeriodFilter);
              setHoveredPointIndex(null);
            }}
            items={PERIOD_OPTIONS}
          />
        }
      />

      {!hasAnyHistory ? (
        <EmptyState
          icon={<BarChart3 className="w-5 h-5" />}
          title="Ainda não há histórico de estudo neste dispositivo"
          description="Esta plataforma nunca fabrica estatísticas. Resolva questões no Banco de Questões ou conclua um simulado para gerar seu mapa de domínio, autonomia e diagnóstico de erros."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button
                variant="primary"
                size="md"
                onClick={() => setActiveSection('questoes')}
              >
                Ir para o Banco de Questões
              </Button>
              <Button
                variant="outline"
                size="md"
                onClick={() => setActiveSection('simulados')}
              >
                Abrir Simulados
              </Button>
            </div>
          }
        />
      ) : !hasPeriodData ? (
        <EmptyState
          icon={<BarChart3 className="w-5 h-5" />}
          title="Nenhum registro no período selecionado"
          description="Amplie a janela para 30 dias, 90 dias ou Ciclo completo para visualizar todo o seu histórico."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPeriod('all')}
            >
              Ver ciclo completo
            </Button>
          }
        />
      ) : (
        <>
          {/* Sample Size Transparency Notice */}
          {isLowSample && (
            <div
              role="status"
              data-testid="analytics-low-sample-banner"
              className="rounded-xl border border-[var(--warning)]/35 bg-[var(--warning-subtle)] px-4 py-3 flex items-start gap-2.5 text-xs text-[var(--text-primary)]"
            >
              <AlertTriangle className="w-4 h-4 text-[var(--warning)] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong className="font-semibold">Amostra inicial:</strong>{' '}
                {metrics.gradedAnswerEvents}{' '}
                {metrics.gradedAnswerEvents === 1
                  ? 'questão corrigida'
                  : 'questões corrigidas'}{' '}
                em {metrics.activeStudyDaysCount}{' '}
                {metrics.activeStudyDaysCount === 1 ? 'dia ativo' : 'dias ativos'}.
                O status <strong className="font-medium">Dominado</strong> exige ao menos 3 tentativas autônomas com ≥ 80% de acerto e consolidação recente.
              </p>
            </div>
          )}

          {/* Top 4-KPI Hairline Strip */}
          <section
            aria-label="Indicadores principais de desempenho"
            className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)]"
          >
            <div className="p-5 border-r lg:border-r-0 border-[var(--border-hairline)]">
              <p className="text-xs text-[var(--text-muted)]">Questões únicas</p>
              <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
                {metrics.totalSolvedUnique}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                {metrics.totalAnswerEvents}{' '}
                {metrics.totalAnswerEvents === 1
                  ? 'tentativa registrada'
                  : 'tentativas registradas'}
              </p>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Autonomia real</span>
                <BookOpenCheck className="w-4 h-4" />
              </div>
              <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-[var(--success)]">
                {metrics.assistedBreakdown.unassistedGraded > 0
                  ? `${metrics.assistedBreakdown.unassistedAccuracyPercent}%`
                  : '—'}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                {metrics.assistedBreakdown.unassistedGraded > 0
                  ? `${metrics.assistedBreakdown.unassistedCorrect}/${metrics.assistedBreakdown.unassistedGraded} sem consultar resolução`
                  : 'Sem tentativas autônomas avaliadas'}
              </p>
            </div>

            <div className="p-5 border-r lg:border-r-0 border-[var(--border-hairline)]">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Aproveitamento geral</span>
                <Target className="w-4 h-4" />
              </div>
              <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-[var(--accent-text)]">
                {hasPendingKeysOnly ? 'Pendente' : `${metrics.accuracyPercent}%`}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                {hasPendingKeysOnly
                  ? `${metrics.pendingKeyEventsCount} aguardando gabarito`
                  : `${metrics.totalCorrect} acertos · ${metrics.totalIncorrect} erros`}
              </p>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Ritmo e tempo</span>
                <Clock className="w-4 h-4" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
                {formatStudyTimeHuman(metrics.avgTimePerQuestionSeconds)}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                por questão · total{' '}
                <span className="font-mono">
                  {formatStudyTimeHuman(metrics.totalStudySeconds)}
                </span>
              </p>
            </div>
          </section>

          {/* 1. Mapa de Domínio por Disciplina + 2. O que impede meu gabarito? */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Domain Mastery Map */}
            <section
              aria-label="Mapa de domínio por disciplina"
              className="lg:col-span-7 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                    Mapa de domínio por disciplina
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Química, Matemática e Física em destaque para Medicina UFRR
                  </p>
                </div>
                <span className="text-xs text-[var(--text-muted)]">
                  6 estados de prontidão
                </span>
              </div>

              <ul className="divide-y divide-[var(--border-hairline)]">
                {adaptiveSummary.subjectReadiness.map((item) => {
                  const meta = getDomainMasteryMeta(item.status);
                  return (
                    <li key={item.subject}>
                      <button
                        type="button"
                        onClick={() => handlePracticeTopic(item.subject)}
                        className="w-full px-5 py-3 flex items-center justify-between gap-4 text-left hover:bg-[var(--bg-surface-alt)]/50 transition-colors"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">
                              {item.subject}
                            </span>
                            {item.isPrimaryFocus && (
                              <span className="text-[11px] font-medium text-[var(--accent-text)]">
                                Foco 1
                              </span>
                            )}
                            {item.isSecondaryStrategic && (
                              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                                Estratégica
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--text-muted)] tabular-nums">
                            {item.solvedUniqueCount}/{item.catalogCount} questões
                            {item.gradedAttempts > 0
                              ? ` · ${item.autonomousAttempts} autônomas (${item.autonomousAccuracyPercent}%)`
                              : ''}
                            {item.lowSample && item.gradedAttempts > 0
                              ? ` · ${item.sampleNotice}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span
                            className={`px-2.5 py-1 rounded-md text-xs font-medium ${meta.toneClass} ${meta.bgClass}`}
                          >
                            {meta.label}
                          </span>
                          <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" />
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* What blocks my score? Evidenced Gaps */}
            <section
              data-testid="analytics-adaptive-focus"
              aria-label="O que impede meu gabarito"
              className="lg:col-span-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[var(--border-hairline)]">
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  O que impede meu gabarito?
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Assuntos com erro registrado e conceito decisivo pendente
                </p>
              </div>

              {adaptiveSummary.weakTopics.length === 0 ? (
                <div className="p-6 text-xs text-[var(--text-secondary)] leading-relaxed">
                  Nenhuma lacuna por tópico detectada até agora. Conforme erros forem registrados em questões com gabarito verificado, os conceitos decisivos a revisar aparecerão aqui com treino direcionado.
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border-hairline)]">
                  {adaptiveSummary.weakTopics.map((wt) => (
                    <li key={wt.key} className="p-5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {wt.subtopic ?? wt.topic}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] tabular-nums">
                            {wt.subject} · {wt.wrongCount}{' '}
                            {wt.wrongCount === 1 ? 'erro' : 'erros'} em{' '}
                            {wt.gradedAttempts}{' '}
                            {wt.gradedAttempts === 1 ? 'tentativa' : 'tentativas'}
                            {wt.lowSample ? ' · Amostra inicial' : ''}
                          </p>
                        </div>
                        <span className="text-xs font-semibold tabular-nums text-[var(--error)] shrink-0">
                          {wt.recentAccuracy}%
                        </span>
                      </div>

                      {wt.missingConcepts.length > 0 && (
                        <div className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          <MathText text={`Revisar: ${wt.missingConcepts[0]}`} />
                        </div>
                      )}

                      <div className="pt-1 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            handlePracticeTopic(wt.subject, wt.topic)
                          }
                          className="text-xs font-medium text-[var(--accent-text)] hover:underline inline-flex items-center gap-1"
                        >
                          <span>Praticar este assunto</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {adaptiveSummary.recommendedQuestions.length > 0 && (
                <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/45">
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedQuestionId(
                        adaptiveSummary.recommendedQuestions[0].question.id
                      );
                      setActiveSection('questoes');
                    }}
                    className="text-xs font-semibold text-[var(--accent-text)] hover:underline inline-flex items-center gap-1.5"
                  >
                    <span>
                      Abrir próxima questão recomendada (
                      {adaptiveSummary.recommendedQuestions[0].question.originalCode}
                      )
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </section>
          </div>

          {/* 3. Autonomia Real (7 estados) & 4. Prontidão por Dificuldade */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Autonomy 7-state breakdown */}
            <section
              data-testid="assisted-breakdown-section"
              aria-label="Autonomia de resolução em 7 estados"
              className="lg:col-span-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Autonomia real vs. resolução assistida
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Distribuição das {metrics.totalSolvedUnique} questões resolvidas neste período e cobertura do acervo ({questions.length} Q)
                </p>
              </div>

              <ul className="divide-y divide-[var(--border-hairline)]">
                {metrics.autonomyDistribution.map((row) => (
                  <li
                    key={row.bucket}
                    className="py-2.5 flex items-center justify-between gap-4 text-xs"
                  >
                    <span className="text-[var(--text-primary)] font-medium">
                      {row.label}
                    </span>
                    <span className="tabular-nums text-[var(--text-secondary)] shrink-0">
                      <strong className="font-semibold text-[var(--text-primary)]">
                        {row.count}
                      </strong>{' '}
                      ({row.percent}%)
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Pedagogical Difficulty Breakdown */}
            <section
              aria-label="Prontidão por nível pedagógico"
              className="lg:col-span-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Prontidão por dificuldade pedagógica
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Questões sem calibração manual permanecem explicitamente em &ldquo;Não classificada&rdquo;
                </p>
              </div>

              <ul className="divide-y divide-[var(--border-hairline)]">
                {metrics.difficultyBreakdown.map((tier) => (
                  <li
                    key={tier.level}
                    className="py-2.5 flex items-center justify-between gap-4 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--text-primary)]">
                        {tier.label}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        {tier.catalogCount} no acervo · {tier.hint}
                      </p>
                    </div>
                    <span className="tabular-nums text-[var(--text-secondary)] shrink-0">
                      {tier.gradedCount > 0
                        ? `${tier.accuracyPercent}% (${tier.correctCount}/${tier.gradedCount})`
                        : tier.answeredCount > 0
                          ? `${tier.answeredCount} resp.`
                          : '—'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* 5. Evolução Temporal (>= 2 dias para gráfico) & 6. Diagnóstico de Erros */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[var(--accent-text)]" />
                  Evolução temporal
                </h2>
                {metrics.evolutionByPeriod.length >= 2 && (
                  <div className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                    {activePoint ? (
                      <span className="text-[var(--accent-text)] font-medium">
                        {activePoint.dateKey} · {activePoint.accuracyPercent}% (
                        {activePoint.correct}/{activePoint.answered} · n=
                        {activePoint.answered})
                      </span>
                    ) : (
                      <span>Passe o cursor ou toque nos pontos</span>
                    )}
                  </div>
                )}
              </div>

              {!hasGradedData ? (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/50 p-5 text-xs text-[var(--text-secondary)] leading-relaxed">
                  Suas respostas no período aguardam vinculação do gabarito oficial em Meu Estudo → Administração &amp; Integridade para gerar a curva de acertos.
                </div>
              ) : metrics.evolutionByPeriod.length < 2 ? (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/50 p-5 space-y-2 text-xs">
                  <p className="font-semibold text-[var(--text-primary)]">
                    Curva temporal disponível a partir de 2 dias ativos
                  </p>
                  {metrics.evolutionByPeriod[0] ? (
                    <p className="text-[var(--text-secondary)] tabular-nums">
                      Dia registrado ({metrics.evolutionByPeriod[0].label}):{' '}
                      <strong className="text-[var(--text-primary)]">
                        {metrics.evolutionByPeriod[0].correct}/
                        {metrics.evolutionByPeriod[0].answered} acertos (
                        {metrics.evolutionByPeriod[0].accuracyPercent}%)
                      </strong>
                      . Resolva questões em outro dia para acompanhar a tendência ao longo do ciclo.
                    </p>
                  ) : (
                    <p className="text-[var(--text-secondary)]">
                      Resolva questões ao longo de pelo menos 2 dias distintos neste recorte para visualizar a linha de evolução.
                    </p>
                  )}
                </div>
              ) : (
                <div className="h-56 w-full">
                  <svg
                    viewBox="0 0 600 190"
                    className="w-full h-full overflow-visible"
                    role="img"
                    aria-label="Gráfico interativo de evolução por período"
                  >
                    {[0, 25, 50, 75, 100].map((pct) => {
                      const y = 152 - (pct / 100) * 126;
                      return (
                        <g key={pct}>
                          <line
                            x1="40"
                            y1={y}
                            x2="584"
                            y2={y}
                            stroke="var(--border-hairline)"
                            strokeDasharray={pct === 0 ? undefined : '4 4'}
                          />
                          <text
                            x="32"
                            y={y + 3.5}
                            textAnchor="end"
                            fill="var(--text-muted)"
                            className="text-[10px] font-mono"
                          >
                            {pct}%
                          </text>
                        </g>
                      );
                    })}

                    {(() => {
                      const pts = metrics.evolutionByPeriod;
                      const coords = pts.map((p, i) => {
                        const x = 58 + (i / (pts.length - 1)) * 508;
                        const y = 152 - (p.accuracyPercent / 100) * 126;
                        return { x, y, p, i };
                      });
                      const pathD = coords
                        .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x} ${c.y}`)
                        .join(' ');

                      return (
                        <>
                          <path
                            d={pathD}
                            fill="none"
                            stroke="var(--accent)"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          {coords.map((c) => {
                            const isActive = hoveredPointIndex === c.i;
                            const tooltipX = Math.min(Math.max(c.x, 96), 524);
                            const tooltipY = c.y < 52 ? c.y + 18 : c.y - 36;
                            return (
                              <g
                                key={c.p.dateKey}
                                tabIndex={0}
                                role="button"
                                aria-label={`${c.p.dateKey}: ${c.p.accuracyPercent}% de acerto (${c.p.correct} de ${c.p.answered}, n=${c.p.answered})`}
                                onMouseEnter={() => setHoveredPointIndex(c.i)}
                                onMouseLeave={() => setHoveredPointIndex(null)}
                                onFocus={() => setHoveredPointIndex(c.i)}
                                onBlur={() => setHoveredPointIndex(null)}
                                onClick={() =>
                                  setHoveredPointIndex((prev) =>
                                    prev === c.i ? null : c.i
                                  )
                                }
                                className="cursor-pointer focus:outline-none"
                              >
                                <circle cx={c.x} cy={c.y} r="14" fill="transparent" />
                                {isActive && (
                                  <circle
                                    cx={c.x}
                                    cy={c.y}
                                    r="9"
                                    fill="var(--accent-subtle)"
                                  />
                                )}
                                <circle
                                  cx={c.x}
                                  cy={c.y}
                                  r={isActive ? '6' : '4.5'}
                                  fill="var(--accent)"
                                  stroke="var(--bg-surface)"
                                  strokeWidth="1.5"
                                />
                                <text
                                  x={c.x}
                                  y="174"
                                  textAnchor="middle"
                                  fill={
                                    isActive
                                      ? 'var(--text-primary)'
                                      : 'var(--text-muted)'
                                  }
                                  className="text-[10px] font-mono"
                                >
                                  {c.p.label}
                                </text>
                                {isActive && (
                                  <g pointerEvents="none">
                                    <rect
                                      x={tooltipX - 74}
                                      y={tooltipY}
                                      width="148"
                                      height="26"
                                      rx="6"
                                      fill="var(--bg-elevated)"
                                      stroke="var(--border-strong)"
                                    />
                                    <text
                                      x={tooltipX}
                                      y={tooltipY + 16.5}
                                      textAnchor="middle"
                                      fill="var(--text-primary)"
                                      className="text-[10px] font-mono font-medium"
                                    >
                                      {`${c.p.label} · ${c.p.accuracyPercent}% (${c.p.correct}/${c.p.answered} · n=${c.p.answered})`}
                                    </text>
                                  </g>
                                )}
                              </g>
                            );
                          })}
                        </>
                      );
                    })()}
                  </svg>
                </div>
              )}
            </section>

            {/* Error Cause Diagnostics */}
            <section
              aria-label="Diagnóstico de causas de erro"
              className="lg:col-span-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Diagnóstico de erros
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Classificação opcional marcada por você ao conferir um erro no leitor
                </p>
              </div>

              {adaptiveSummary.errorDiagnostics.totalGradedErrors === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed py-2">
                  Nenhum erro avaliado registrado até o momento.
                </p>
              ) : (
                <div className="space-y-3">
                  <ul className="divide-y divide-[var(--border-hairline)]">
                    {adaptiveSummary.errorDiagnostics.byCause.map((cause) => (
                      <li
                        key={cause.tag}
                        className="py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="font-medium text-[var(--text-primary)]">
                          {cause.label}
                        </span>
                        <span className="tabular-nums text-[var(--text-secondary)]">
                          <strong className="text-[var(--text-primary)]">
                            {cause.count}
                          </strong>{' '}
                          ({cause.percent}%)
                        </span>
                      </li>
                    ))}
                  </ul>
                  {adaptiveSummary.errorDiagnostics.unclassifiedCount > 0 && (
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      Ao errar uma questão no Banco de Questões, você pode escolher a causa (ex.: conta/álgebra, sinal/unidade, lacuna conceitual) para identificar padrões reais.
                    </p>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Collapsible Simulado Attempt History & Comparisons */}
          {metrics.attemptComparisons.length > 0 && (
            <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                    Histórico de simulados e comparação entre tentativas
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] tabular-nums mt-0.5">
                    {metrics.completedSimuladosCount}{' '}
                    {metrics.completedSimuladosCount === 1
                      ? 'simulado concluído'
                      : 'simulados concluídos'}{' '}
                    em {metrics.attemptComparisons.length}{' '}
                    {metrics.attemptComparisons.length === 1
                      ? 'edição'
                      : 'edições'}
                  </p>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  aria-expanded={attemptsExpanded}
                  onClick={() => setAttemptsExpanded((v) => !v)}
                >
                  <span>
                    {attemptsExpanded ? 'Recolher' : 'Expandir comparação'}
                  </span>
                  {attemptsExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </Button>
              </div>

              {attemptsExpanded && (
                <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
                  {metrics.attemptComparisons.map((group) => (
                    <div key={group.examId} className="py-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                          {group.examName}
                        </h3>
                        <span className="text-xs tabular-nums text-[var(--text-muted)]">
                          {group.attempts.length}{' '}
                          {group.attempts.length === 1
                            ? 'tentativa'
                            : 'tentativas'}
                        </span>
                      </div>

                      <div className="divide-y divide-[var(--border-hairline)] pl-3 border-l border-[var(--border-hairline)]">
                        {group.attempts.map((a, idx) => (
                          <div
                            key={a.attemptId}
                            className="py-2 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <span className="font-medium text-[var(--text-secondary)]">
                              Tentativa #{idx + 1} ·{' '}
                              {a.mode === 'real' ? 'Realista' : 'Treino'} ·{' '}
                              {new Intl.DateTimeFormat('pt-BR', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              }).format(new Date(a.finishedAt))}
                            </span>
                            <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                              {a.pendingKeyCount === a.totalQuestions
                                ? `Gabarito pendente · ${formatStudyTimeHuman(a.elapsedSeconds)}`
                                : `${a.correctCount}/${a.totalQuestions} (${a.accuracyPercent}%) · `}
                              {a.pendingKeyCount !== a.totalQuestions && (
                                <span className="font-mono font-normal text-[var(--text-muted)]">
                                  {formatStudyTimeHuman(a.elapsedSeconds)}
                                </span>
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
};
