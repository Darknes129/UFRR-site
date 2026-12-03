'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  ListChecks,
  Sparkles,
  Zap,
} from 'lucide-react';
import { MathText } from './MathText';
import { SegmentedTabs } from './ui';
import {
  getVerificationStatusLabel,
  type RelatedBankQuestionMatch,
} from '@/lib/resolutions';
import type {
  AlternativeLetter,
  Question,
  QuestionResolution,
} from '@/lib/types';

type ResolutionTab = 'como-resolver' | 'macete' | 'semelhantes';

interface ResolutionPanelProps {
  question: Question;
  resolution: QuestionResolution | null;
  relatedMatches: RelatedBankQuestionMatch[];
  selectedLetter?: AlternativeLetter;
  onNavigateToQuestion?: (questionId: string) => void;
}

const ADAPTIVE_TAG_LABEL: Record<
  RelatedBankQuestionMatch['adaptiveTag'],
  { label: string; toneClass: string }
> = {
  retry_wrong: {
    label: 'Errou antes · refazer',
    toneClass: 'text-[var(--error)]',
  },
  error_reinforcement: {
    label: 'Reforçar ponto fraco',
    toneClass: 'text-[var(--warning)]',
  },
  unsolved: {
    label: 'Inédita recomendada',
    toneClass: 'text-[var(--accent-text)]',
  },
  practice: {
    label: 'Prática adicional',
    toneClass: 'text-[var(--text-muted)]',
  },
};

export const ResolutionPanel: React.FC<ResolutionPanelProps> = ({
  question,
  resolution,
  relatedMatches,
  selectedLetter,
  onNavigateToQuestion,
}) => {
  const [activeTab, setActiveTab] = useState<ResolutionTab>('como-resolver');
  const [showSteps, setShowSteps] = useState(false);
  const [showAlternatives, setShowAlternatives] = useState(false);

  const [lastQuestionId, setLastQuestionId] = useState(question.id);
  if (lastQuestionId !== question.id) {
    setLastQuestionId(question.id);
    setActiveTab('como-resolver');
    setShowSteps(false);
    setShowAlternatives(false);
  }

  const verificationMeta = useMemo(() => {
    if (!resolution) return null;
    const label = getVerificationStatusLabel(resolution.verificationStatus);
    switch (resolution.verificationStatus) {
      case 'official_definitive':
      case 'official_preliminary':
        return {
          label,
          badgeClass:
            'border-[var(--success)]/35 bg-[var(--success-subtle)] text-[var(--text-primary)]',
          icon: <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" />,
        };
      case 'verified_independent':
        return {
          label,
          badgeClass:
            'border-[var(--accent)]/35 bg-[var(--accent-subtle)] text-[var(--text-primary)]',
          icon: <Sparkles className="w-4 h-4 text-[var(--accent-text)] shrink-0" />,
        };
      case 'divergence_detected':
        return {
          label,
          badgeClass:
            'border-[var(--warning)]/40 bg-[var(--warning-subtle)] text-[var(--text-primary)]',
          icon: <AlertTriangle className="w-4 h-4 text-[var(--warning)] shrink-0" />,
        };
      case 'annulled_official':
        return {
          label,
          badgeClass:
            'border-[var(--error)]/35 bg-[var(--error-subtle)] text-[var(--text-primary)]',
          icon: <AlertCircle className="w-4 h-4 text-[var(--error)] shrink-0" />,
        };
      case 'pending_verification':
      default:
        return {
          label,
          badgeClass:
            'border-[var(--border-hairline)] bg-[var(--bg-surface-alt)] text-[var(--text-secondary)]',
          icon: <Clock className="w-4 h-4 text-[var(--text-muted)] shrink-0" />,
        };
    }
  }, [resolution]);

  const normalizedSteps = useMemo(() => {
    if (!resolution?.stepByStep) return [];
    if (Array.isArray(resolution.stepByStep)) {
      return resolution.stepByStep.map((s) => s.trim()).filter(Boolean);
    }
    return resolution.stepByStep
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, [resolution]);

  if (!resolution) {
    return (
      <section
        data-testid={`resolution-panel-${question.id}`}
        aria-label="Painel de resolução comentada"
        className="mt-7 pt-6 border-t border-[var(--border-hairline)] space-y-3"
      >
        <div className="flex items-start gap-3">
          <Clock className="w-5 h-5 text-[var(--text-muted)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
              Resolução em preparação
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed max-w-[68ch]">
              Esta questão ({question.originalCode}) ainda não possui resolução estruturada auditada.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const hasSteps = normalizedSteps.length > 0;
  const answerChip =
    resolution.verificationStatus === 'annulled_official'
      ? 'ANULADA'
      : resolution.proposedAnswer ?? resolution.officialAnswer ?? 'Em verificação';

  return (
    <section
      data-testid={`resolution-panel-${question.id}`}
      aria-label={`Resolução da questão ${question.originalCode}`}
      className="mt-7 pt-6 border-t border-[var(--border-hairline)] space-y-5"
    >
      {/* Compact Header & Verification Strip */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0 flex-1">
          <h3 className="font-display text-base sm:text-lg font-semibold text-[var(--text-primary)]">
            {resolution.methodTitle}
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            {resolution.subject} · {resolution.topic}
            {resolution.subtopic ? ` › ${resolution.subtopic}` : ''}
          </p>
        </div>

        {verificationMeta && (
          <div
            className={`rounded-xl border px-3 py-1.5 flex flex-wrap items-center gap-2 text-xs ${verificationMeta.badgeClass}`}
          >
            {verificationMeta.icon}
            <span className="font-medium">{verificationMeta.label}</span>
            <span className="font-mono font-semibold px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-primary)]">
              {answerChip}
            </span>
            {selectedLetter && (
              <span className="font-mono text-[var(--text-muted)]">
                · Sua: {selectedLetter}
              </span>
            )}
          </div>
        )}
      </div>

      {/* 3 Compact Single-Visibility Tabs */}
      <SegmentedTabs
        ariaLabel="Áreas da resolução"
        fullWidth
        value={activeTab}
        onChange={setActiveTab}
        items={[
          {
            value: 'como-resolver',
            label: 'Como resolver',
            icon: <BookOpen className="w-3.5 h-3.5" />,
            testId: 'resolution-tab-como-resolver',
          },
          {
            value: 'macete',
            label: 'Macete',
            icon: <Zap className="w-3.5 h-3.5" />,
            testId: 'resolution-tab-macete',
          },
          {
            value: 'semelhantes',
            label: 'Questões semelhantes',
            icon: <Layers className="w-3.5 h-3.5" />,
            count: relatedMatches.length,
            testId: 'resolution-tab-semelhantes',
          },
        ]}
      />

      {/* TAB 1: Como resolver */}
      {activeTab === 'como-resolver' && (
        <div
          role="tabpanel"
          data-testid="resolution-tabpanel-como-resolver"
          className="space-y-4 pt-1"
        >
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-text)]">
              Resolução rápida
            </p>
            <div className="text-[15px] text-[var(--text-primary)] leading-[1.7] max-w-[70ch]">
              <MathText text={resolution.quickSolution} />
            </div>
          </div>

          <div className="rounded-xl bg-[var(--bg-surface-alt)]/60 border border-[var(--border-hairline)] px-4 py-3 space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Conceito decisivo
            </p>
            <div className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              <MathText text={resolution.decisiveConcept} />
            </div>
          </div>

          {(resolution.verificationStatus === 'divergence_detected' ||
            resolution.verificationStatus === 'pending_verification') && (
            <div className="rounded-xl border border-[var(--warning)]/35 bg-[var(--warning-subtle)] px-4 py-3 text-xs text-[var(--text-primary)] leading-relaxed">
              <MathText text={resolution.verificationNotes} />
            </div>
          )}

          {/* On-Demand Toggles */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {hasSteps && (
              <button
                type="button"
                data-testid="toggle-step-by-step-btn"
                aria-expanded={showSteps}
                onClick={() => setShowSteps((v) => !v)}
                className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] inline-flex items-center gap-1.5 transition-colors"
              >
                <ListChecks className="w-4 h-4 text-[var(--accent-text)]" />
                <span>{showSteps ? 'Ocultar passo a passo' : 'Ver passo a passo'}</span>
                {showSteps ? (
                  <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                )}
              </button>
            )}

            <button
              type="button"
              data-testid="toggle-alternatives-analysis-btn"
              aria-expanded={showAlternatives}
              onClick={() => setShowAlternatives((v) => !v)}
              className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] inline-flex items-center gap-1.5 transition-colors"
            >
              <span>
                {showAlternatives
                  ? 'Ocultar análise das alternativas'
                  : 'Analisar alternativas'}
              </span>
              {showAlternatives ? (
                <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              )}
            </button>
          </div>

          {showSteps && hasSteps && (
            <div
              data-testid="step-by-step-list"
              className="pt-3 border-t border-[var(--border-hairline)] space-y-2.5"
            >
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Passo a passo detalhado
              </p>
              <ol className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                {normalizedSteps.map((step, idx) => (
                  <li key={idx} className="px-4 py-3">
                    <MathText text={step} />
                  </li>
                ))}
              </ol>
            </div>
          )}

          {showAlternatives && (
            <div className="pt-3 border-t border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)]">
              {resolution.alternativeAnalysis.map((item) => {
                const isCorrect = item.status === 'correta';
                return (
                  <div
                    key={item.letter}
                    className={`px-4 py-3 flex items-start gap-3 text-xs sm:text-sm ${
                      isCorrect ? 'bg-[var(--success-subtle)]' : ''
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-md font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                        isCorrect
                          ? 'bg-[var(--success)] text-white'
                          : 'bg-[var(--bg-surface-alt)] border border-[var(--border-hairline)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {item.letter}
                    </span>
                    <div className="flex-1 min-w-0 text-[var(--text-secondary)] leading-relaxed">
                      <MathText text={item.explanation} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {resolution.officialAnswerSource && (
            <p className="text-[11px] text-[var(--text-muted)]">
              Fonte: {resolution.officialAnswerSource}
            </p>
          )}
        </div>
      )}

      {/* TAB 2: Macete */}
      {activeTab === 'macete' && (
        <div
          role="tabpanel"
          data-testid="resolution-tabpanel-macete"
          className="space-y-4 pt-1"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-sm sm:text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Zap className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
              <span>
                {resolution.macete.title.trim().toLowerCase() ===
                resolution.methodTitle.trim().toLowerCase()
                  ? 'Atalho de resolução rápida'
                  : resolution.macete.title}
              </span>
            </h4>
            {resolution.macete.isConventionalBest && (
              <span className="text-[11px] font-medium px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)] text-[var(--text-secondary)]">
                Método direto mais seguro
              </span>
            )}
          </div>

          <div className="rounded-xl bg-[var(--accent-subtle)] border border-[var(--accent)]/25 p-4 text-sm text-[var(--text-primary)] leading-[1.7] max-w-[70ch]">
            <MathText text={resolution.macete.strategy} />
          </div>

          {(resolution.macete.whenToUse || resolution.macete.caution) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {resolution.macete.whenToUse && (
                <div className="rounded-xl border border-[var(--success)]/30 bg-[var(--success-subtle)] p-3.5 space-y-1">
                  <p className="font-semibold text-[var(--success)]">Quando usar</p>
                  <div className="text-[var(--text-secondary)] leading-relaxed">
                    <MathText text={resolution.macete.whenToUse} />
                  </div>
                </div>
              )}

              {resolution.macete.caution && (
                <div className="rounded-xl border border-[var(--warning)]/30 bg-[var(--warning-subtle)] p-3.5 space-y-1">
                  <p className="font-semibold text-[var(--warning)]">
                    Cuidado / limitação
                  </p>
                  <div className="text-[var(--text-secondary)] leading-relaxed">
                    <MathText text={resolution.macete.caution} />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Questões semelhantes */}
      {activeTab === 'semelhantes' && (
        <div
          role="tabpanel"
          data-testid="resolution-tabpanel-semelhantes"
          className="space-y-3.5 pt-1"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-sm font-semibold text-[var(--text-primary)]">
              Treinar o mesmo padrão na prova da UFRR
            </h4>
            <span className="text-xs text-[var(--text-muted)]">
              Prioriza seus erros e assuntos pendentes
            </span>
          </div>

          {relatedMatches.length === 0 ? (
            <p className="text-xs sm:text-sm text-[var(--text-muted)] py-3">
              Nenhuma questão correlata encontrada no acervo atual.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)]">
              {relatedMatches.map((m) => {
                const tag = ADAPTIVE_TAG_LABEL[m.adaptiveTag];
                return (
                  <button
                    key={m.question.id}
                    type="button"
                    data-testid={`related-question-btn-${m.question.id}`}
                    disabled={!onNavigateToQuestion}
                    onClick={() => onNavigateToQuestion?.(m.question.id)}
                    className="w-full min-h-[54px] px-4 py-3 text-left hover:bg-[var(--bg-surface-alt)]/55 transition-colors flex items-center justify-between gap-3 disabled:opacity-60"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-[var(--text-primary)]">
                          {m.question.originalCode}
                        </span>
                        <span className={`text-[11px] font-medium ${tag.toneClass}`}>
                          · {tag.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        {m.reason}
                      </p>
                    </div>
                    {onNavigateToQuestion && (
                      <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
