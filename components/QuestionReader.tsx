'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  Flag,
  FlaskConical,
  Info,
  PenLine,
  PenTool,
  Star,
  XCircle,
} from 'lucide-react';
import { MathText } from './MathText';
import { PenCanvas } from './PenCanvas';
import { PeriodicTableModal } from './PeriodicTableModal';
import { QuestionAnnotationSession } from './QuestionAnnotationLayer';
import { ResolutionPanel } from './ResolutionPanel';
import { Tooltip } from './ui';
import {
  canAccessResolutionInContext,
  evaluateQuestionWithResolution,
  type RelatedBankQuestionMatch,
} from '@/lib/resolutions';
import { getErrorCauseLabel } from '@/lib/university-config';
import type {
  AlternativeLetter,
  AttemptStatus,
  ErrorCauseTag,
  Question,
  QuestionResolution,
  ScratchpadDocument,
  SharedText,
  SimulationMode,
} from '@/lib/types';

const SELECTABLE_ERROR_CAUSES: ErrorCauseTag[] = [
  'lacuna_conceitual',
  'erro_interpretacao',
  'erro_conta_algebrica',
  'troca_sinal_unidade',
  'formula_inadequada',
  'pegadinha_distrator',
  'leitura_apressada',
  'falta_tempo',
];

interface QuestionReaderProps {
  question: Question;
  sharedTexts: SharedText[];
  mode: 'study' | 'exam';
  selectedLetter?: AlternativeLetter;
  isChecked?: boolean;
  isFavorite: boolean;
  isFlaggedForReview: boolean;
  scratchpadDoc?: ScratchpadDocument;
  overlayDoc?: ScratchpadDocument;
  defaultPalmRejection: boolean;
  onPalmRejectionChange: (enabled: boolean) => void;
  onSelectAlternative: (letter: AlternativeLetter) => void;
  onCheckAnswer?: (timeSpentMs: number) => void;
  onToggleFavorite: () => void;
  onToggleReviewFlag: () => void;
  onSaveScratchpad: (doc: ScratchpadDocument) => Promise<void>;
  showScratchpadInitially?: boolean;
  allowResolution?: boolean;
  attemptMode?: SimulationMode;
  attemptStatus?: AttemptStatus;
  resolution?: QuestionResolution | null;
  relatedMatches?: RelatedBankQuestionMatch[];
  onConsultResolution?: (questionId: string) => void;
  onNavigateToQuestion?: (questionId: string) => void;
  selectedErrorCause?: ErrorCauseTag;
  onSelectErrorCause?: (tag: ErrorCauseTag) => void;
}

export const QuestionReader: React.FC<QuestionReaderProps> = ({
  question,
  sharedTexts,
  mode,
  selectedLetter,
  isChecked = false,
  isFavorite,
  isFlaggedForReview,
  scratchpadDoc,
  overlayDoc,
  defaultPalmRejection,
  onPalmRejectionChange,
  onSelectAlternative,
  onCheckAnswer,
  onToggleFavorite,
  onToggleReviewFlag,
  onSaveScratchpad,
  showScratchpadInitially = false,
  allowResolution = true,
  attemptMode,
  attemptStatus,
  resolution = null,
  relatedMatches = [],
  onConsultResolution,
  onNavigateToQuestion,
  selectedErrorCause,
  onSelectErrorCause,
}) => {
  const [showSharedTexts, setShowSharedTexts] = useState(true);
  const [showScratchpad, setShowScratchpad] = useState(showScratchpadInitially);
  const [showPeriodicTable, setShowPeriodicTable] = useState(false);
  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [annotationsVisible, setAnnotationsVisible] = useState(true);
  const [resolutionState, setResolutionState] = useState<{
    questionId: string;
    open: boolean;
  } | null>(null);
  const [annotationStrokeCount, setAnnotationStrokeCount] = useState(
    overlayDoc?.strokes.length ?? 0
  );
  const questionStartRef = useRef<number>(0);

  // Reset per-question transient resolution toggle cleanly when switching questions or unchecking
  const [lastQuestionId, setLastQuestionId] = useState(question.id);
  const [lastCheckedState, setLastCheckedState] = useState(isChecked);
  if (lastQuestionId !== question.id) {
    setLastQuestionId(question.id);
    setLastCheckedState(isChecked);
    setResolutionState(null);
  } else if (lastCheckedState !== isChecked) {
    setLastCheckedState(isChecked);
    if (!isChecked) {
      setResolutionState(null);
    }
  }

  const resolutionAccess = canAccessResolutionInContext({
    mode,
    attemptMode,
    attemptStatus,
  });

  const hasAttemptedInSession = mode === 'study' && isChecked;
  const canShowResolution =
    allowResolution && resolutionAccess.allowed && hasAttemptedInSession;

  const evaluation = useMemo(() => {
    if (!hasAttemptedInSession || !selectedLetter) return null;
    return evaluateQuestionWithResolution(selectedLetter, question, resolution);
  }, [hasAttemptedInSession, question, resolution, selectedLetter]);

  const isWrongVerified =
    Boolean(evaluation) &&
    evaluation!.hasVerifiedKey &&
    !evaluation!.wasAnnulled &&
    !evaluation!.isCorrect;

  const isResolutionOpen = useMemo(() => {
    if (!canShowResolution) return false;
    if (resolutionState?.questionId === question.id) {
      return resolutionState.open;
    }
    return isWrongVerified;
  }, [canShowResolution, isWrongVerified, question.id, resolutionState]);

  const handleToggleResolution = () => {
    if (!canShowResolution) return;
    const nextOpen = !isResolutionOpen;
    setResolutionState({ questionId: question.id, open: nextOpen });
    if (nextOpen) {
      onConsultResolution?.(question.id);
    }
  };

  const handleAnnotationsStateChange = React.useCallback(
    (info: { strokeCount: number; saveState: 'idle' | 'saving' | 'saved' }) => {
      setAnnotationStrokeCount((prev) =>
        prev === info.strokeCount ? prev : info.strokeCount
      );
    },
    []
  );

  useEffect(() => {
    questionStartRef.current = Date.now();
  }, [question.id]);

  const linkedTexts = useMemo(() => {
    if (!question.sharedTextIds || question.sharedTextIds.length === 0) return [];
    const set = new Set(question.sharedTextIds);
    return sharedTexts.filter((st) => set.has(st.id));
  }, [question.sharedTextIds, sharedTexts]);

  const { graphicsMap, stemGraphics } = useMemo(() => {
    const map = new Map<string, Question['graphics'][number]>();
    const altReferencedIds = new Set<string>();
    for (const alt of question.alternatives) {
      if (alt.graphicId) altReferencedIds.add(alt.graphicId);
    }
    for (const g of question.graphics) {
      map.set(g.id, g);
    }
    const stemOnly = question.graphics.filter((g) => !altReferencedIds.has(g.id));
    return { graphicsMap: map, stemGraphics: stemOnly };
  }, [question.alternatives, question.graphics]);

  const handleCheck = () => {
    if (!onCheckAnswer) return;
    const elapsed = Math.max(1000, Date.now() - questionStartRef.current);
    onCheckAnswer(elapsed);
  };

  const showAnswerHighlights =
    mode === 'study' && isChecked && Boolean(evaluation?.hasVerifiedKey);

  const isCorrectOption = (letter: AlternativeLetter): boolean => {
    if (!evaluation || !evaluation.hasVerifiedKey) return false;
    if (evaluation.wasAnnulled) return true;
    if (
      question.answerKey.acceptedLetters &&
      question.answerKey.acceptedLetters.length > 0
    ) {
      return question.answerKey.acceptedLetters.includes(letter);
    }
    return evaluation.expectedLetter === letter;
  };

  const hasSavedAnnotations =
    annotationStrokeCount > 0 || (overlayDoc?.strokes.length ?? 0) > 0;

  const hasRichReferenceMedia =
    linkedTexts.length > 0 ||
    stemGraphics.length > 0 ||
    Boolean(question.tableHtml);

  const useTwoColumnReferenceSplit = !showScratchpad && hasRichReferenceMedia;

  const referenceMediaBlocks = (
    <div className="space-y-4">
      {/* Shared Base Texts */}
      {linkedTexts.length > 0 && (
        <div className="rounded-xl bg-[var(--bg-surface-alt)]/55 border border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={() => setShowSharedTexts((v) => !v)}
            aria-expanded={showSharedTexts}
            className="w-full min-h-[42px] px-4 py-2.5 flex items-center justify-between text-left text-xs font-semibold text-[var(--text-primary)]"
          >
            <span className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[var(--accent-text)]" />
              {linkedTexts.map((t) => t.referenceLabel).join(' / ')}
            </span>
            {showSharedTexts ? (
              <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
            )}
          </button>
          {showSharedTexts && (
            <div className="px-4 pb-4 pt-2 space-y-4 border-t border-[var(--border-hairline)] text-[14.5px] leading-[1.7] text-[var(--text-secondary)]">
              {linkedTexts.map((st) => (
                <div
                  key={st.id}
                  data-annotation-block={`shared-text-${st.id}`}
                  className="space-y-1.5"
                >
                  {st.title && (
                    <h4 className="font-semibold text-[var(--text-primary)]">
                      {st.title}
                    </h4>
                  )}
                  <MathText text={st.content} />
                  {st.sourceCitation && (
                    <p className="text-xs text-[var(--text-muted)] italic">
                      {st.sourceCitation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Native Structured Table */}
      {question.tableHtml && (
        <div
          data-annotation-block="table"
          className="overflow-x-auto rounded-xl border border-[var(--border-hairline)] [&_table]:w-full [&_table]:text-sm [&_th]:bg-[var(--bg-surface-alt)] [&_th]:px-3.5 [&_th]:py-2.5 [&_th]:text-left [&_th]:font-semibold [&_th]:text-[var(--text-primary)] [&_td]:px-3.5 [&_td]:py-2.5 [&_td]:border-t [&_td]:border-[var(--border-hairline)] [&_td]:text-[var(--text-secondary)]"
          dangerouslySetInnerHTML={{ __html: question.tableHtml }}
        />
      )}

      {/* Stem Graphic Resources */}
      {stemGraphics.length > 0 && (
        <div className="space-y-4">
          {stemGraphics.map((g) => (
            <figure
              key={g.id}
              data-annotation-block={`figure-${g.id}`}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/35 p-4 flex flex-col items-center"
            >
              {g.type === 'svg' && g.svgContent ? (
                <div
                  role="img"
                  aria-label={g.altText}
                  className="w-full flex justify-center text-[var(--text-primary)] max-w-full overflow-x-auto"
                  dangerouslySetInnerHTML={{ __html: g.svgContent }}
                />
              ) : g.imageUrl ? (
                <div className="rounded-lg bg-white p-2 inline-block shadow-xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={g.imageUrl}
                    alt={g.altText}
                    referrerPolicy="no-referrer"
                    className="max-h-80 w-auto rounded object-contain"
                  />
                </div>
              ) : (
                <div className="py-6 text-xs text-[var(--text-muted)]">
                  Recurso visual: {g.altText}
                </div>
              )}
              {g.caption && (
                <figcaption className="mt-2 text-xs text-[var(--text-muted)] text-center">
                  {g.caption}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      )}
    </div>
  );

  const mainStemAndAlternatives = (
    <div>
      {/* Question Stem */}
      <div
        data-annotation-block="stem"
        className="text-[17px] sm:text-[18px] text-[var(--text-primary)] leading-[1.72] max-w-[68ch]"
      >
        <MathText text={question.stem} />
      </div>

      {/* Alternatives (A–E or A–F when official quirk) */}
      <div
        className="mt-7 space-y-2.5"
        role="radiogroup"
        aria-label={`Alternativas da questão ${question.originalCode}`}
      >
        {question.alternatives.map((alt) => {
          const isSelected = selectedLetter === alt.letter;
          const rightOption = isCorrectOption(alt.letter);
          const altGraphic = alt.graphicId
            ? graphicsMap.get(alt.graphicId)
            : undefined;

          let borderStyle =
            'border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-alt)]/55';
          let badgeStyle =
            'bg-[var(--bg-surface-alt)] text-[var(--text-secondary)] border border-[var(--border-hairline)]';

          if (showAnswerHighlights) {
            if (rightOption) {
              borderStyle =
                'border-[var(--success)]/70 bg-[var(--success-subtle)]';
              badgeStyle = 'bg-[var(--success)] text-white border-transparent';
            } else if (isSelected && !rightOption) {
              borderStyle =
                'border-[var(--error)]/70 bg-[var(--error-subtle)]';
              badgeStyle = 'bg-[var(--error)] text-white border-transparent';
            }
          } else if (isSelected) {
            borderStyle = 'border-[var(--accent)] bg-[var(--accent-subtle)]';
            badgeStyle = 'bg-[var(--accent-solid)] text-white border-transparent';
          }

          return (
            <button
              key={alt.letter}
              type="button"
              role="radio"
              aria-checked={isSelected}
              data-testid={`alt-option-${alt.letter}`}
              data-annotation-block={`alt-${alt.letter}`}
              onClick={() => onSelectAlternative(alt.letter)}
              className={`w-full min-h-[54px] px-4 py-3.5 rounded-xl border text-left flex items-start gap-3.5 transition-all duration-150 active:scale-[0.997] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${borderStyle}`}
            >
              <span
                className={`mt-0.5 w-7 h-7 rounded-lg text-xs font-mono font-semibold flex items-center justify-center shrink-0 transition-colors ${badgeStyle}`}
              >
                {alt.letter}
              </span>
              <div className="flex-1 min-w-0 text-[15.5px] sm:text-[16px] text-[var(--text-primary)] leading-[1.65] space-y-2">
                {alt.text && <MathText text={alt.text} />}
                {altGraphic && (
                  <div className="pt-1">
                    {altGraphic.type === 'svg' && altGraphic.svgContent ? (
                      <div
                        role="img"
                        aria-label={altGraphic.altText}
                        className="text-[var(--text-primary)] max-w-[260px]"
                        dangerouslySetInnerHTML={{
                          __html: altGraphic.svgContent,
                        }}
                      />
                    ) : altGraphic.imageUrl ? (
                      <div className="rounded-lg bg-white p-1.5 inline-block">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={altGraphic.imageUrl}
                          alt={altGraphic.altText}
                          referrerPolicy="no-referrer"
                          className="max-h-36 w-auto object-contain"
                        />
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
              {showAnswerHighlights && rightOption && (
                <CheckCircle2 className="w-5 h-5 text-[var(--success)] shrink-0 mt-1" />
              )}
              {showAnswerHighlights && isSelected && !rightOption && (
                <XCircle className="w-5 h-5 text-[var(--error)] shrink-0 mt-1" />
              )}
            </button>
          );
        })}
      </div>

      {/* Editorial Note for Official PDF Quirks */}
      {question.editorialNote && (
        <div
          data-annotation-block="footer"
          className="mt-4 rounded-xl bg-[var(--bg-surface-alt)]/60 border border-[var(--border-hairline)] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[var(--text-secondary)]"
        >
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--text-muted)]" />
          <span>{question.editorialNote}</span>
        </div>
      )}

      {/* Study Mode Check Answer & Immediate Diagnostic Feedback */}
      {mode === 'study' && (
        <div
          data-annotation-block="study-footer"
          className="mt-6 pt-5 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-4"
        >
          {!isChecked ? (
            <button
              type="button"
              data-testid="check-answer-btn"
              disabled={!selectedLetter}
              onClick={handleCheck}
              className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent-solid)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
            >
              Conferir resposta
            </button>
          ) : evaluation ? (
            <div className="w-full space-y-3">
              {evaluation.wasAnnulled ? (
                <div
                  data-testid="answer-feedback-annulled"
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-[var(--warning-subtle)] border border-[var(--warning)]/35 p-4 text-sm text-[var(--text-primary)]"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[var(--warning)]" />
                    <div className="space-y-1">
                      <p className="font-semibold">
                        Questão anulada no gabarito oficial
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {question.answerKey.specialRuleNote ??
                          'A pontuação desta questão foi atribuída integralmente conforme critério oficial.'}
                      </p>
                    </div>
                  </div>
                  {canShowResolution && !isResolutionOpen && (
                    <button
                      type="button"
                      onClick={handleToggleResolution}
                      className="min-h-[38px] px-3.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]"
                    >
                      Ver resolução e semelhantes
                    </button>
                  )}
                </div>
              ) : !evaluation.hasVerifiedKey ? (
                <div
                  data-testid="answer-feedback-pending"
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-[var(--bg-surface-alt)] border border-[var(--border-hairline)] p-4 text-sm text-[var(--text-primary)]"
                >
                  <div className="flex items-start gap-2.5">
                    <Clock className="w-5 h-5 shrink-0 mt-0.5 text-[var(--accent-text)]" />
                    <div className="space-y-1">
                      <p className="font-semibold">
                        Resposta registrada ({selectedLetter}) · Verificação de gabarito pendente
                      </p>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed max-w-[65ch]">
                        Esta questão segue com gabarito em verificação para evitar resposta imprecisa.
                      </p>
                    </div>
                  </div>
                  {canShowResolution && !isResolutionOpen && (
                    <button
                      type="button"
                      onClick={handleToggleResolution}
                      className="min-h-[38px] px-3.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]"
                    >
                      Abrir notas e semelhantes
                    </button>
                  )}
                </div>
              ) : evaluation.isCorrect ? (
                <div
                  data-testid="answer-feedback-correct"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--success-subtle)] border border-[var(--success)]/35 px-4 py-3.5 text-sm text-[var(--text-primary)]"
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-5 h-5 shrink-0 text-[var(--success)]" />
                    <div>
                      <p className="font-semibold">
                        Resposta correta ({selectedLetter})
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {evaluation.verificationLabel}
                      </p>
                    </div>
                  </div>

                  {canShowResolution && !isResolutionOpen && (
                    <button
                      type="button"
                      data-testid="open-resolution-from-correct-btn"
                      onClick={handleToggleResolution}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] transition-colors"
                    >
                      Ver como resolver, macete e semelhantes
                    </button>
                  )}
                </div>
              ) : (
                <div
                  data-testid="answer-feedback-incorrect"
                  className="rounded-xl bg-[var(--error-subtle)] border border-[var(--error)]/35 p-4 sm:p-5 space-y-3 text-sm text-[var(--text-primary)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[var(--error)] font-semibold">
                      <XCircle className="w-5 h-5 shrink-0" />
                      <span>
                        Você marcou {selectedLetter} · Alternativa correta:{' '}
                        {evaluation.expectedLetter}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      {evaluation.verificationLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
                    {evaluation.chosenFeedback && (
                      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--error)]/25 p-3.5 space-y-1">
                        <p className="text-xs font-semibold text-[var(--error)]">
                          Por que a {selectedLetter} não resolve
                        </p>
                        <div className="text-[var(--text-secondary)] leading-relaxed">
                          <MathText text={evaluation.chosenFeedback.explanation} />
                        </div>
                      </div>
                    )}

                    {evaluation.correctFeedback && (
                      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--success)]/25 p-3.5 space-y-1">
                        <p className="text-xs font-semibold text-[var(--success)]">
                          Por que a {evaluation.expectedLetter} é a correta
                        </p>
                        <div className="text-[var(--text-secondary)] leading-relaxed">
                          <MathText text={evaluation.correctFeedback.explanation} />
                        </div>
                      </div>
                    )}
                  </div>

                  {(evaluation.missingConcept ||
                    resolution?.decisiveConcept) && (
                    <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-3.5 py-2.5 text-xs space-y-1">
                      <p className="font-semibold text-[var(--text-primary)]">
                        Conceito decisivo
                      </p>
                      <div className="text-[var(--text-secondary)] leading-relaxed">
                        <MathText
                          text={
                            evaluation.missingConcept ??
                            resolution!.decisiveConcept
                          }
                        />
                      </div>
                    </div>
                  )}

                  {onSelectErrorCause && (
                    <div className="pt-2 border-t border-[var(--error)]/20 space-y-2">
                      <p className="text-xs font-medium text-[var(--text-secondary)]">
                        O que causou este erro? (opcional, alimenta seu diagnóstico):
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {SELECTABLE_ERROR_CAUSES.map((tag) => {
                          const active = selectedErrorCause === tag;
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => onSelectErrorCause(tag)}
                              className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-medium border transition-colors ${
                                active
                                  ? 'border-[var(--accent)] bg-[var(--accent-solid)] text-white'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {getErrorCauseLabel(tag)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {evaluation.divergenceNote && (
                    <p className="text-xs text-[var(--warning)]">
                      {evaluation.divergenceNote}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );

  return (
    <div
      data-drawing-active={isDrawingMode ? 'true' : 'false'}
      className={`grid gap-6 ${
        showScratchpad ? 'grid-cols-1 xl:grid-cols-12 items-start' : 'grid-cols-1'
      }`}
    >
      <PeriodicTableModal
        open={showPeriodicTable}
        onClose={() => setShowPeriodicTable(false)}
      />

      {/* Question Reading Surface */}
      <article
        className={`${
          showScratchpad
            ? 'xl:col-span-7'
            : useTwoColumnReferenceSplit
              ? 'w-full'
              : 'max-w-[780px] w-full mx-auto'
        } rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-8`}
      >
        {/* Editorial Metadata & Toolbar Header */}
        <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)] min-w-0">
              <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                {question.originalCode}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[var(--accent-text)]">
                {question.classification.subject}
              </span>
              {question.foreignLanguage && (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {question.foreignLanguage}
                  </span>
                </>
              )}
              {question.classification.subSubjectGroup && (
                <>
                  <span aria-hidden="true">/</span>
                  <span>{question.classification.subSubjectGroup}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="text-[var(--text-secondary)]">
                {question.classification.topic}
              </span>
              {question.classification.subtopic && (
                <>
                  <span aria-hidden="true">›</span>
                  <span className="text-[var(--text-secondary)]">
                    {question.classification.subtopic}
                  </span>
                </>
              )}
            </div>
            <p className="text-[11px] text-[var(--text-muted)] shrink-0">
              {question.examName} ({question.year})
              {question.difficulty !== 'Não classificada' && (
                <> · {question.difficulty}</>
              )}
            </p>
          </div>

          {/* Action Controls */}
          <div className="flex flex-wrap items-center gap-1.5 max-w-full">
            {question.classification.subject === 'Química' && (
              <Tooltip content="Tabela Periódica oficial da UFRR" side="bottom">
                <button
                  type="button"
                  onClick={() => setShowPeriodicTable(true)}
                  aria-label="Abrir Tabela Periódica oficial da UFRR"
                  className="min-h-[40px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] transition-colors whitespace-nowrap shrink-0"
                >
                  <FlaskConical className="w-4 h-4 text-[var(--accent-text)]" />
                  <span className="hidden sm:inline">Tabela Periódica</span>
                </button>
              </Tooltip>
            )}

            <Tooltip
              content={isFavorite ? 'Remover das favoritas' : 'Favoritar questão'}
              side="bottom"
            >
              <button
                type="button"
                onClick={onToggleFavorite}
                aria-label={
                  isFavorite
                    ? `Remover ${question.originalCode} das favoritas`
                    : `Favoritar ${question.originalCode}`
                }
                aria-pressed={isFavorite}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                  isFavorite
                    ? 'border-[var(--warning)]/40 bg-[var(--warning-subtle)] text-[var(--warning)]'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                }`}
              >
                <Star className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
                <span className="hidden sm:inline">Favoritar</span>
              </button>
            </Tooltip>

            <Tooltip
              content={
                isFlaggedForReview
                  ? 'Remover de revisão'
                  : 'Marcar para revisar'
              }
              side="bottom"
            >
              <button
                type="button"
                onClick={onToggleReviewFlag}
                aria-label={
                  isFlaggedForReview
                    ? `Remover ${question.originalCode} de revisão`
                    : `Marcar ${question.originalCode} para revisar`
                }
                aria-pressed={isFlaggedForReview}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                  isFlaggedForReview
                    ? 'border-[var(--accent)]/40 bg-[var(--accent-subtle)] text-[var(--accent-text)]'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                }`}
              >
                <Flag
                  className={`w-4 h-4 ${isFlaggedForReview ? 'fill-current' : ''}`}
                />
                <span className="hidden sm:inline">Revisar</span>
              </button>
            </Tooltip>

            <Tooltip
              content={
                isDrawingMode
                  ? 'Concluir anotações na questão'
                  : 'Desenhar sobre a questão com caneta'
              }
              side="bottom"
            >
              <button
                type="button"
                onClick={() => {
                  setIsDrawingMode((v) => {
                    const next = !v;
                    if (next) setAnnotationsVisible(true);
                    return next;
                  });
                }}
                aria-label={
                  isDrawingMode
                    ? 'Sair do modo de desenho sobre a questão'
                    : 'Desenhar diretamente sobre a questão'
                }
                aria-pressed={isDrawingMode}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                  isDrawingMode
                    ? 'border-[var(--accent-solid)] bg-[var(--accent-solid)] text-white'
                    : 'border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                }`}
              >
                <PenTool className="w-4 h-4" />
                <span>Desenhar</span>
                {!isDrawingMode && hasSavedAnnotations && (
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]"
                  />
                )}
              </button>
            </Tooltip>

            {(isDrawingMode || hasSavedAnnotations) && (
              <Tooltip
                content={
                  annotationsVisible
                    ? 'Ocultar anotações da questão'
                    : 'Exibir anotações da questão'
                }
                side="bottom"
              >
                <button
                  type="button"
                  onClick={() => setAnnotationsVisible((v) => !v)}
                  aria-label={
                    annotationsVisible
                      ? 'Ocultar anotações da questão'
                      : 'Exibir anotações da questão'
                  }
                  aria-pressed={!annotationsVisible}
                  className={`min-h-[40px] min-w-[40px] px-2.5 rounded-xl text-xs font-medium flex items-center justify-center border transition-colors whitespace-nowrap shrink-0 ${
                    !annotationsVisible
                      ? 'border-[var(--warning)]/40 bg-[var(--warning-subtle)] text-[var(--warning)]'
                      : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)]'
                  }`}
                >
                  {annotationsVisible ? (
                    <Eye className="w-4 h-4" />
                  ) : (
                    <EyeOff className="w-4 h-4" />
                  )}
                </button>
              </Tooltip>
            )}

            <button
              type="button"
              onClick={() => setShowScratchpad((v) => !v)}
              aria-label="Alternar área de rascunho com caneta"
              aria-expanded={showScratchpad}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                showScratchpad
                  ? 'border-[var(--accent-solid)] bg-[var(--accent-solid)] text-white'
                  : 'border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
              }`}
            >
              <PenLine className="w-4 h-4" />
              <span>Rascunho</span>
            </button>

            {canShowResolution && (
              <button
                type="button"
                data-testid="toggle-resolution-btn"
                onClick={handleToggleResolution}
                aria-label={
                  isResolutionOpen
                    ? `Ocultar resolução comentada de ${question.originalCode}`
                    : `Ver resolução comentada e macete de ${question.originalCode}`
                }
                aria-expanded={isResolutionOpen}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                  isResolutionOpen
                    ? 'border-[var(--accent-solid)] bg-[var(--accent-solid)] text-white'
                    : 'border-[var(--accent)]/35 bg-[var(--accent-subtle)] text-[var(--accent-text)] hover:opacity-90'
                }`}
              >
                <BookOpenCheck className="w-4 h-4" />
                <span>
                  {isResolutionOpen ? 'Ocultar resolução' : 'Ver resolução'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Annotatable Question Content Surface */}
        <QuestionAnnotationSession
          key={question.id}
          question={question}
          mode={mode}
          initialDoc={overlayDoc}
          isDrawingMode={isDrawingMode}
          annotationsVisible={annotationsVisible}
          palmRejection={defaultPalmRejection}
          onPalmRejectionChange={onPalmRejectionChange}
          onSave={onSaveScratchpad}
          onAnnotationsStateChange={handleAnnotationsStateChange}
          onExitDrawingMode={() => setIsDrawingMode(false)}
        >
          {useTwoColumnReferenceSplit ? (
            <div className="pt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              <div className="lg:col-span-5 lg:sticky lg:top-[76px] lg:max-h-[calc(100vh-110px)] lg:overflow-y-auto lg:pr-2">
                {referenceMediaBlocks}
              </div>
              <div className="lg:col-span-7 min-w-0">
                {mainStemAndAlternatives}
                {isResolutionOpen && (
                  <ResolutionPanel
                    question={question}
                    resolution={resolution}
                    relatedMatches={relatedMatches}
                    selectedLetter={selectedLetter}
                    onNavigateToQuestion={onNavigateToQuestion}
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="pt-5 space-y-5">
              {hasRichReferenceMedia && referenceMediaBlocks}
              {mainStemAndAlternatives}
              {isResolutionOpen && (
                <ResolutionPanel
                  question={question}
                  resolution={resolution}
                  relatedMatches={relatedMatches}
                  selectedLetter={selectedLetter}
                  onNavigateToQuestion={onNavigateToQuestion}
                />
              )}
            </div>
          )}
        </QuestionAnnotationSession>
      </article>

      {/* Collapsible / Split Pen Scratchpad */}
      {showScratchpad && (
        <aside className="xl:col-span-5 xl:sticky xl:top-16">
          <PenCanvas
            docId={`q-note-${question.id}`}
            scope="question"
            targetId={question.id}
            title={`Rascunho · ${question.originalCode}`}
            initialDoc={scratchpadDoc}
            defaultPalmRejection={defaultPalmRejection}
            onPalmRejectionChange={onPalmRejectionChange}
            onSave={onSaveScratchpad}
            minHeightClass="h-[420px] xl:h-[520px]"
            testId={`scratchpad-${question.id}`}
          />
        </aside>
      )}
    </div>
  );
};
