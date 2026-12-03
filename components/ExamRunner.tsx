'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  FileEdit,
  Flag,
  Grid,
  Pause,
  PenLine,
  Play,
  Send,
  X,
} from 'lucide-react';
import { QuestionReader } from './QuestionReader';
import { PenCanvas } from './PenCanvas';
import { EssayModule } from './EssayModule';
import { Button, ConfirmDialog, SegmentedTabs } from './ui';
import {
  calculateRemainingSeconds,
  formatDurationClock,
  formatStudyTimeHuman,
} from '@/lib/engine';
import {
  canAccessResolutionInContext,
  evaluateQuestionWithResolution,
  findRelatedBankQuestions,
  scoreAttemptWithResolutions,
} from '@/lib/resolutions';
import type {
  AlternativeLetter,
  EssaySubmission,
  ExamAttempt,
  ExamEdition,
  Question,
  QuestionAnswerRecord,
  QuestionResolution,
  ScratchpadDocument,
  SharedText,
  UserQuestionFlags,
} from '@/lib/types';

interface ExamRunnerProps {
  exam: ExamEdition;
  examQuestions: Question[];
  allQuestions?: Question[];
  sharedTexts: SharedText[];
  attempt: ExamAttempt;
  userFlags: Record<string, UserQuestionFlags>;
  scratchpads: Record<string, ScratchpadDocument>;
  resolutionsById?: Record<string, QuestionResolution>;
  userRecords?: QuestionAnswerRecord[];
  defaultPalmRejection: boolean;
  onPalmRejectionChange: (enabled: boolean) => void;
  onUpdateAttempt: (next: ExamAttempt) => Promise<void>;
  onFinalizeAttempt: (attempt: ExamAttempt, expiredByTimer?: boolean) => Promise<ExamAttempt>;
  onToggleFavorite: (questionId: string) => Promise<void>;
  onSaveScratchpad: (doc: ScratchpadDocument) => Promise<void>;
  onMarkResolutionConsulted?: (attemptId: string, questionId: string) => Promise<void>;
  onOpenBankQuestion?: (questionId: string) => void;
  onExitRunner: () => void;
}

type RunnerTab = 'questoes' | 'redacao' | 'rascunho-geral';

export const ExamRunner: React.FC<ExamRunnerProps> = ({
  exam,
  examQuestions,
  allQuestions,
  sharedTexts,
  attempt,
  userFlags,
  scratchpads,
  resolutionsById = {},
  userRecords = [],
  defaultPalmRejection,
  onPalmRejectionChange,
  onUpdateAttempt,
  onFinalizeAttempt,
  onToggleFavorite,
  onSaveScratchpad,
  onMarkResolutionConsulted,
  onOpenBankQuestion,
  onExitRunner,
}) => {
  const [activeTab, setActiveTab] = useState<RunnerTab>('questoes');
  const [showAnswerSheetModal, setShowAnswerSheetModal] = useState(false);
  const [showConfirmFinish, setShowConfirmFinish] = useState(false);
  const [showNavDrawer, setShowNavDrawer] = useState(false);
  const [treinoPaused, setTreinoPaused] = useState(false);
  const [reviewQuestionIndex, setReviewQuestionIndex] = useState<number | null>(null);

  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    attempt.mode === 'real'
      ? calculateRemainingSeconds(attempt.endsAt)
      : Math.max(0, attempt.durationSecondsConfigured - attempt.elapsedSeconds)
  );
  const [treinoElapsed, setTreinoElapsed] = useState<number>(attempt.elapsedSeconds);

  const attemptRef = useRef<ExamAttempt>(attempt);
  useEffect(() => {
    attemptRef.current = attempt;
  }, [attempt]);

  const isCompleted =
    attempt.status === 'completed' || attempt.status === 'expired';

  const currentIndex = Math.min(
    Math.max(0, attempt.currentQuestionIndex),
    Math.max(0, examQuestions.length - 1)
  );
  const currentQuestion = examQuestions[currentIndex];

  // Track time spent per question
  const questionEnterRef = useRef<number>(0);
  useEffect(() => {
    questionEnterRef.current = Date.now();
  }, [currentQuestion?.id]);

  // Real-mode persisted countdown ticker & auto-finalization
  useEffect(() => {
    if (isCompleted) return;

    const interval = setInterval(() => {
      const latest = attemptRef.current;
      if (latest.mode === 'real') {
        const rem = calculateRemainingSeconds(latest.endsAt, Date.now());
        setRemainingSeconds(rem);
        if (rem <= 0) {
          clearInterval(interval);
          void onFinalizeAttempt(latest, true);
        }
      } else if (!treinoPaused) {
        setTreinoElapsed((prev) => {
          const next = prev + 1;
          if (next % 10 === 0) {
            void onUpdateAttempt({ ...latest, elapsedSeconds: next });
          }
          return next;
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isCompleted, onFinalizeAttempt, onUpdateAttempt, treinoPaused]);

  const flushQuestionTime = useCallback(
    (baseAttempt: ExamAttempt, questionId?: string): ExamAttempt => {
      if (!questionId) return baseAttempt;
      const deltaMs = Math.max(0, Date.now() - questionEnterRef.current);
      questionEnterRef.current = Date.now();
      return {
        ...baseAttempt,
        questionTimeSpentMs: {
          ...baseAttempt.questionTimeSpentMs,
          [questionId]: (baseAttempt.questionTimeSpentMs[questionId] ?? 0) + deltaMs,
        },
      };
    },
    []
  );

  const handleSelectAnswer = async (letter: AlternativeLetter) => {
    if (isCompleted || !currentQuestion) return;
    const withTime = flushQuestionTime(attempt, currentQuestion.id);
    await onUpdateAttempt({
      ...withTime,
      answers: {
        ...withTime.answers,
        [currentQuestion.id]: letter,
      },
    });
  };

  const handleToggleExamFlag = async (questionId: string) => {
    if (isCompleted) return;
    const exists = attempt.flaggedQuestionIds.includes(questionId);
    const nextFlags = exists
      ? attempt.flaggedQuestionIds.filter((id) => id !== questionId)
      : [...attempt.flaggedQuestionIds, questionId];
    await onUpdateAttempt({
      ...attempt,
      flaggedQuestionIds: nextFlags,
    });
  };

  const goToQuestion = async (index: number) => {
    if (index < 0 || index >= examQuestions.length) return;
    const withTime = flushQuestionTime(attempt, currentQuestion?.id);
    await onUpdateAttempt({
      ...withTime,
      currentQuestionIndex: index,
    });
    setActiveTab('questoes');
    setShowAnswerSheetModal(false);
    setShowNavDrawer(false);
  };

  const handleUpdateEssay = async (nextSubmission: EssaySubmission) => {
    await onUpdateAttempt({
      ...attempt,
      essaySubmission: nextSubmission,
    });
  };

  const handleConfirmFinalize = async () => {
    const withTime = flushQuestionTime(attempt, currentQuestion?.id);
    const updated = {
      ...withTime,
      elapsedSeconds:
        attempt.mode === 'treino' ? treinoElapsed : attempt.elapsedSeconds,
    };
    setShowConfirmFinish(false);
    await onFinalizeAttempt(updated, false);
  };

  const answeredCount = useMemo(
    () => examQuestions.filter((q) => Boolean(attempt.answers[q.id])).length,
    [attempt.answers, examQuestions]
  );

  const flaggedSet = useMemo(
    () => new Set(attempt.flaggedQuestionIds),
    [attempt.flaggedQuestionIds]
  );

  const bankCatalogQuestions = allQuestions ?? examQuestions;
  const resolutionsMap = useMemo(
    () => new Map(Object.entries(resolutionsById)),
    [resolutionsById]
  );

  const resolutionAccess = canAccessResolutionInContext({
    mode: 'exam',
    attemptMode: attempt.mode,
    attemptStatus: attempt.status,
  });

  const reviewedQuestion =
    isCompleted && reviewQuestionIndex !== null
      ? examQuestions[reviewQuestionIndex] ?? null
      : null;

  const reviewedRelatedMatches = useMemo(() => {
    if (!reviewedQuestion) return [];
    return findRelatedBankQuestions(
      reviewedQuestion,
      bankCatalogQuestions,
      resolutionsMap,
      5,
      userRecords
    );
  }, [bankCatalogQuestions, resolutionsMap, reviewedQuestion, userRecords]);

  const liveSummary = useMemo(
    () =>
      scoreAttemptWithResolutions(
        attempt.answers,
        examQuestions,
        resolutionsById
      ),
    [attempt.answers, examQuestions, resolutionsById]
  );

  // Escape key dismissal for Answer Sheet modal
  useEffect(() => {
    if (!showAnswerSheetModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAnswerSheetModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAnswerSheetModal]);

  // Completed / Expired Result Screen
  if (isCompleted) {
    const summary = liveSummary;
    const isAllPending =
      summary.gradedCount === 0 && summary.pendingKeyCount === summary.totalQuestions;

    if (reviewedQuestion && reviewQuestionIndex !== null) {
      return (
        <div className="mx-auto max-w-5xl space-y-5 pb-12">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReviewQuestionIndex(null)}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Voltar ao resumo do simulado</span>
              </Button>
              <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                Revisando {reviewQuestionIndex + 1}/{examQuestions.length}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={reviewQuestionIndex <= 0}
                onClick={() => setReviewQuestionIndex((i) => Math.max(0, (i ?? 0) - 1))}
              >
                Anterior
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={reviewQuestionIndex >= examQuestions.length - 1}
                onClick={() =>
                  setReviewQuestionIndex((i) =>
                    Math.min(examQuestions.length - 1, (i ?? 0) + 1)
                  )
                }
              >
                Próxima
              </Button>
            </div>
          </div>

          <QuestionReader
            question={reviewedQuestion}
            sharedTexts={sharedTexts}
            mode="study"
            selectedLetter={attempt.answers[reviewedQuestion.id]}
            isChecked={Boolean(attempt.answers[reviewedQuestion.id])}
            isFavorite={Boolean(userFlags[reviewedQuestion.id]?.isFavorite)}
            isFlaggedForReview={flaggedSet.has(reviewedQuestion.id)}
            scratchpadDoc={scratchpads[`q-note-${reviewedQuestion.id}`]}
            overlayDoc={scratchpads[`q-overlay-${reviewedQuestion.id}`]}
            defaultPalmRejection={defaultPalmRejection}
            onPalmRejectionChange={onPalmRejectionChange}
            onSelectAlternative={() => {}}
            onToggleFavorite={() => void onToggleFavorite(reviewedQuestion.id)}
            onToggleReviewFlag={() => {}}
            onSaveScratchpad={onSaveScratchpad}
            allowResolution={true}
            attemptMode={attempt.mode}
            attemptStatus={attempt.status}
            resolution={resolutionsById[reviewedQuestion.id] ?? null}
            relatedMatches={reviewedRelatedMatches}
            onConsultResolution={(qId) =>
              void onMarkResolutionConsulted?.(attempt.id, qId)
            }
            onNavigateToQuestion={onOpenBankQuestion}
          />
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-5xl space-y-6 pb-12">
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
            <div>
              <p className="text-xs font-medium text-[var(--accent-text)]">
                {attempt.status === 'expired'
                  ? 'Finalizado automaticamente ao término do tempo'
                  : 'Simulado concluído'}
                {' · '}
                {attempt.mode === 'real' ? 'Modo Realista' : 'Modo Treino'}
                {attempt.selectedLanguage ? ` · ${attempt.selectedLanguage}` : ''}
              </p>
              <h1 className="font-display text-2xl font-semibold text-[var(--text-primary)] mt-1">
                {exam.name}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {examQuestions.length > 0 && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => setReviewQuestionIndex(0)}
                >
                  Revisar questões e resoluções
                </Button>
              )}
              <Button variant="outline" size="md" onClick={onExitRunner}>
                Voltar aos simulados
              </Button>
            </div>
          </div>

          {!isAllPending && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/60 px-4 py-3 text-xs text-[var(--text-secondary)] flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
              <span className="font-semibold text-[var(--text-primary)]">
                Base da correção:
              </span>
              <span>Oficial / preliminar: {summary.officialGradedCount}</span>
              <span aria-hidden="true">·</span>
              <span>Resolução independente revisada: {summary.independentGradedCount}</span>
              {summary.pendingKeyCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Em verificação: {summary.pendingKeyCount}</span>
                </>
              )}
            </div>
          )}

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/40 grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)]">
            <div className="p-4 border-r sm:border-r-0 border-[var(--border-hairline)]">
              <p className="text-xs text-[var(--text-muted)]">Pontuação</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
                {isAllPending
                  ? 'Pendente'
                  : `${summary.correctCount}/${summary.gradedCount}`}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-[var(--text-muted)]">Aproveitamento</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[var(--accent-text)] tabular-nums">
                {isAllPending ? '—' : `${summary.accuracyPercent}%`}
              </p>
            </div>
            <div className="p-4 border-r sm:border-r-0 border-[var(--border-hairline)]">
              <p className="text-xs text-[var(--text-muted)]">Respondidas</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
                {summary.answeredCount}/{summary.totalQuestions}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-[var(--text-muted)]">Tempo decorrido</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
                {formatStudyTimeHuman(attempt.elapsedSeconds)}
              </p>
            </div>
          </div>

          {/* Subject Breakdown */}
          {summary && summary.bySubject.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                {isAllPending
                  ? 'Resumo de preenchimento por disciplina'
                  : 'Desempenho por disciplina'}
              </h2>
              <div className="overflow-x-auto rounded-xl border border-[var(--border-hairline)]">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[var(--bg-surface-alt)] text-xs text-[var(--text-muted)] border-b border-[var(--border-hairline)]">
                      <th className="px-4 py-2.5 text-left font-medium">Disciplina</th>
                      <th className="px-4 py-2.5 text-right font-medium">
                        {isAllPending ? 'Respondidas' : 'Acertos'}
                      </th>
                      <th className="px-4 py-2.5 text-right font-medium">Total</th>
                      <th className="px-4 py-2.5 text-right font-medium">Taxa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {summary.bySubject.map((row) => {
                      const subjPending = (row.pendingKeyCount ?? 0) === row.total;
                      return (
                        <tr key={row.subject} className="hover:bg-[var(--bg-surface-alt)]/40">
                          <td className="px-4 py-2.5 font-medium text-[var(--text-primary)]">
                            {row.subject}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--text-primary)]">
                            {subjPending ? row.answered : row.correct}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--text-muted)]">
                            {row.total}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium text-[var(--text-primary)]">
                            {subjPending ? 'Pendente' : `${row.accuracyPercent}%`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Gabarito Detalhado (clique para revisar questão e resolução) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Conferência do cartão de respostas
              </h2>
              <span className="text-xs text-[var(--text-muted)]">
                Clique em qualquer questão para abrir o gabarito comentado e macetes
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {examQuestions.map((q, idx) => {
                const chosen = attempt.answers[q.id];
                const res = resolutionsById[q.id] ?? null;
                const probe = evaluateQuestionWithResolution(
                  chosen ?? 'A',
                  q,
                  res
                );
                const hasKey = probe.hasVerifiedKey;
                const isRight = Boolean(chosen) && probe.isCorrect;
                const hasStructuredResolution = Boolean(res);
                const keyText = probe.wasAnnulled
                  ? 'Anulada'
                  : probe.expectedLetter ?? 'Em verificação';
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setReviewQuestionIndex(idx)}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 flex items-center justify-between text-left text-xs hover:border-[var(--accent)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <div className="min-w-0">
                      <p className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                        Q{String(q.originalNumber).padStart(2, '0')} · {q.classification.subject}
                      </p>
                      <p className="text-[var(--text-muted)] mt-0.5 tabular-nums">
                        Sua: {chosen ?? '—'} · Gabarito: {keyText}
                      </p>
                      {hasStructuredResolution && (
                        <p className="text-[11px] font-medium text-[var(--accent-text)] mt-0.5">
                          Revisar resolução →
                        </p>
                      )}
                    </div>
                    <span
                      className={`font-medium shrink-0 ${
                        probe.wasAnnulled
                          ? 'text-[var(--warning)]'
                          : !chosen
                            ? 'text-[var(--text-muted)]'
                            : !hasKey
                              ? 'text-[var(--accent-text)]'
                              : isRight
                                ? 'text-[var(--success)]'
                                : 'text-[var(--error)]'
                      }`}
                    >
                      {probe.wasAnnulled
                        ? 'Anulada'
                        : !chosen
                          ? 'Em branco'
                          : !hasKey
                            ? 'Registrada'
                            : isRight
                              ? 'Acerto'
                              : 'Erro'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const workspaceTabItems: Array<{
    value: RunnerTab;
    label: string;
    icon?: React.ReactNode;
  }> = [
    { value: 'questoes', label: 'Questões' },
    ...(exam.hasEssay
      ? [
          {
            value: 'redacao' as RunnerTab,
            label: 'Redação',
            icon: <FileEdit className="w-3.5 h-3.5" />,
          },
        ]
      : []),
    {
      value: 'rascunho-geral',
      label: 'Rascunho geral',
      icon: <PenLine className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="min-h-[calc(100dvh-5rem)] flex flex-col gap-4 pb-12">
      {/* Sticky Exam Top Bar (aligned below global 52px header) */}
      <header className="sticky top-[calc(50px+env(safe-area-inset-top)+0.25rem)] md:top-[calc(52px+env(safe-area-inset-top)+0.5rem)] z-20 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExitRunner}
            aria-label="Sair temporariamente da tela do simulado"
            className="min-h-[38px] min-w-[38px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
              {exam.shortName}
            </p>
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              {attempt.mode === 'real' ? 'Modo Realista' : 'Modo Treino'}
              {attempt.selectedLanguage ? ` · ${attempt.selectedLanguage}` : ''} ·{' '}
              {answeredCount}/{examQuestions.length} respondidas
            </p>
          </div>
        </div>

        {/* Workspace Mode Tabs */}
        <SegmentedTabs<RunnerTab>
          value={activeTab}
          onChange={setActiveTab}
          items={workspaceTabItems}
          ariaLabel="Alternar área do simulado"
          size="sm"
        />

        {/* Timer & Answer Sheet / Finish */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            data-testid="exam-timer"
            className={`min-h-[38px] px-3 rounded-xl border flex items-center gap-2 font-mono text-sm font-semibold tabular-nums ${
              attempt.mode === 'real' && remainingSeconds <= 600
                ? 'border-[var(--error)]/45 bg-[var(--error-subtle)] text-[var(--error)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface-alt)] text-[var(--text-primary)]'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>
              {attempt.mode === 'real'
                ? formatDurationClock(remainingSeconds)
                : formatDurationClock(treinoElapsed)}
            </span>
          </div>

          {attempt.mode === 'treino' && (
            <button
              type="button"
              onClick={() => setTreinoPaused((p) => !p)}
              aria-label={treinoPaused ? 'Retomar cronômetro treino' : 'Pausar cronômetro treino'}
              className="min-h-[38px] min-w-[38px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)] transition-colors"
            >
              {treinoPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAnswerSheetModal(true)}
            className="min-h-[38px]"
          >
            <Grid className="w-4 h-4 text-[var(--text-muted)]" />
            <span className="hidden sm:inline">Cartão</span>
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowConfirmFinish(true)}
            className="min-h-[38px]"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Finalizar</span>
          </Button>
        </div>
      </header>

      {/* Main Content by Tab */}
      {activeTab === 'questoes' && currentQuestion && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Tablet Landscape Question Grid Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-4 sticky top-[calc(52px+env(safe-area-inset-top)+5.75rem)] max-h-[calc(100dvh-52px-env(safe-area-inset-top)-6.5rem)] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-[var(--text-primary)]">
                Navegação rápida
              </h2>
              <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                {currentIndex + 1}/{examQuestions.length}
              </span>
            </div>

            <div className="grid grid-cols-4 xl:grid-cols-5 gap-2">
              {examQuestions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered = Boolean(attempt.answers[q.id]);
                const isFlagged = flaggedSet.has(q.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => void goToQuestion(idx)}
                    aria-label={`Ir para questão ${q.originalNumber}${isAnswered ? ', respondida' : ''}${isFlagged ? ', marcada para revisão' : ''}`}
                    className={`relative min-h-[40px] rounded-xl font-mono text-xs font-semibold tabular-nums border transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                      isCurrent
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : isAnswered
                          ? 'border-[var(--success)]/40 bg-[var(--success-subtle)] text-[var(--success)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {String(q.originalNumber).padStart(2, '0')}
                    {isFlagged && (
                      <Flag className="w-2.5 h-2.5 text-[var(--warning)] fill-[var(--warning)] absolute top-1 right-1" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[var(--border-hairline)] space-y-1 text-[11px] text-[var(--text-muted)] tabular-nums">
              <p>Verde: respondida ({answeredCount})</p>
              <p>Bandeira: revisão ({attempt.flaggedQuestionIds.length})</p>
              <p>Neutra: em branco ({examQuestions.length - answeredCount})</p>
            </div>
          </aside>

          {/* Active Question Area */}
          <div className="lg:col-span-9 space-y-4">
            {/* Portrait/Mobile Question Strip Trigger */}
            <div className="lg:hidden flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5">
              <span className="text-xs font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                Questão {currentIndex + 1} de {examQuestions.length}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowNavDrawer((v) => !v)}
              >
                {showNavDrawer ? 'Ocultar grade' : 'Ver todas as questões'}
              </Button>
            </div>

            {showNavDrawer && (
              <div className="lg:hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 grid grid-cols-5 sm:grid-cols-8 gap-2">
                {examQuestions.map((q, idx) => {
                  const isCurrent = idx === currentIndex;
                  const isAnswered = Boolean(attempt.answers[q.id]);
                  const isFlagged = flaggedSet.has(q.id);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => void goToQuestion(idx)}
                      className={`relative min-h-[40px] rounded-xl font-mono text-xs font-semibold tabular-nums border flex items-center justify-center ${
                        isCurrent
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                          : isAnswered
                            ? 'border-[var(--success)]/40 bg-[var(--success-subtle)] text-[var(--success)]'
                            : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {String(q.originalNumber).padStart(2, '0')}
                      {isFlagged && (
                        <Flag className="w-2.5 h-2.5 text-[var(--warning)] fill-[var(--warning)] absolute top-1 right-1" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <QuestionReader
              question={currentQuestion}
              sharedTexts={sharedTexts}
              mode="exam"
              selectedLetter={attempt.answers[currentQuestion.id]}
              isFavorite={Boolean(userFlags[currentQuestion.id]?.isFavorite)}
              isFlaggedForReview={flaggedSet.has(currentQuestion.id)}
              scratchpadDoc={scratchpads[`q-note-${currentQuestion.id}`]}
              overlayDoc={scratchpads[`q-overlay-${currentQuestion.id}`]}
              defaultPalmRejection={defaultPalmRejection}
              onPalmRejectionChange={onPalmRejectionChange}
              onSelectAlternative={handleSelectAnswer}
              onToggleFavorite={() => void onToggleFavorite(currentQuestion.id)}
              onToggleReviewFlag={() => void handleToggleExamFlag(currentQuestion.id)}
              onSaveScratchpad={onSaveScratchpad}
              allowResolution={resolutionAccess.allowed}
              attemptMode={attempt.mode}
              attemptStatus={attempt.status}
              resolution={null}
              relatedMatches={[]}
            />

            {/* Previous / Skip / Next Footer */}
            <div className="flex items-center justify-between gap-3 pt-2">
              <Button
                variant="outline"
                size="md"
                disabled={currentIndex === 0}
                onClick={() => void goToQuestion(currentIndex - 1)}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Anterior</span>
              </Button>

              <Button
                variant="primary"
                size="md"
                disabled={currentIndex >= examQuestions.length - 1}
                onClick={() => void goToQuestion(currentIndex + 1)}
              >
                <span>{attempt.answers[currentQuestion.id] ? 'Próxima' : 'Pular / Próxima'}</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'redacao' && exam.hasEssay && attempt.essaySubmission && (
        <EssayModule
          attemptId={attempt.id}
          prompt={exam.essayPrompt}
          submission={attempt.essaySubmission}
          scratchpads={scratchpads}
          defaultPalmRejection={defaultPalmRejection}
          onPalmRejectionChange={onPalmRejectionChange}
          onUpdateSubmission={(next) => void handleUpdateEssay(next)}
          onSaveScratchpad={onSaveScratchpad}
        />
      )}

      {activeTab === 'rascunho-geral' && (
        <div className="max-w-5xl w-full mx-auto">
          <PenCanvas
            docId={`exam-note-${attempt.id}`}
            scope="exam"
            targetId={attempt.id}
            title={`Rascunho Geral · ${exam.shortName}`}
            initialDoc={scratchpads[`exam-note-${attempt.id}`]}
            defaultPalmRejection={defaultPalmRejection}
            onPalmRejectionChange={onPalmRejectionChange}
            onSave={onSaveScratchpad}
            minHeightClass="h-[580px]"
            testId="exam-general-scratchpad"
          />
        </div>
      )}

      {/* Answer Card Review Modal */}
      {showAnswerSheetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          onClick={() => setShowAnswerSheetModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Revisar cartão de respostas"
            style={{ boxShadow: 'var(--shadow-popover)' }}
            className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-hairline)]">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Cartão de Respostas
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                  {answeredCount} respondidas · {examQuestions.length - answeredCount} em branco ·{' '}
                  {attempt.flaggedQuestionIds.length} marcadas para revisão
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAnswerSheetModal(false)}
                aria-label="Fechar cartão de respostas"
                className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 gap-3">
              {examQuestions.map((q, idx) => {
                const chosen = attempt.answers[q.id];
                const flagged = flaggedSet.has(q.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => void goToQuestion(idx)}
                    className={`min-h-[54px] p-3 rounded-xl border text-left flex items-center justify-between transition-colors ${
                      chosen
                        ? 'border-[var(--success)]/45 bg-[var(--success-subtle)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-alt)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                        Q{String(q.originalNumber).padStart(2, '0')}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate max-w-[90px]">
                        {q.classification.subject}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {flagged && (
                        <Flag className="w-3.5 h-3.5 text-[var(--warning)] fill-[var(--warning)]" />
                      )}
                      <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
                        {chosen ?? '—'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="px-6 py-4 border-t border-[var(--border-hairline)] flex items-center justify-end gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowAnswerSheetModal(false)}
              >
                Continuar prova
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setShowAnswerSheetModal(false);
                  setShowConfirmFinish(true);
                }}
              >
                Finalizar simulado
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Early Finalization Confirmation Dialog */}
      <ConfirmDialog
        open={showConfirmFinish}
        onClose={() => setShowConfirmFinish(false)}
        onConfirm={handleConfirmFinalize}
        tone="warning"
        title="Finalizar simulado agora?"
        description={`Você respondeu ${answeredCount} de ${examQuestions.length} questões.${
          examQuestions.length - answeredCount > 0
            ? ` Ainda há ${examQuestions.length - answeredCount} questões em branco.`
            : ''
        }`}
        confirmLabel="Confirmar entrega"
        cancelLabel="Voltar à prova"
      />
    </div>
  );
};
