'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flag,
  Image as ImageIcon,
  LayoutList,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import { QuestionReader } from './QuestionReader';
import { filterQuestions, getQuestionTopicParts } from '@/lib/engine';
import { findRelatedBankQuestions } from '@/lib/resolutions';
import { useStudy } from '@/lib/study-store';
import { UNIVERSITY_PROFILES } from '@/lib/university-config';
import type {
  AlternativeLetter,
  BankTrainingMode,
  DifficultyLevel,
  ExamModality,
  ForeignLanguageOption,
  QuestionFilters,
  SubjectName,
} from '@/lib/types';
import { Button, Combobox, EmptyState, SegmentedTabs, Select } from './ui';

const INITIAL_SUBJECTS: SubjectName[] = [
  'Biologia',
  'Química',
  'Física',
  'Matemática',
  'Língua Portuguesa',
  'Literatura',
  'História',
  'Geografia',
  'Língua Estrangeira',
];

const DEFAULT_FILTERS: QuestionFilters = {
  universityId: 'Todas',
  trainingMode: 'todas',
  subject: 'Todas',
  foreignLanguage: 'Todas',
  topic: 'Todos',
  subtopic: 'Todos',
  yearFrom: null,
  yearTo: null,
  edition: 'Todas',
  modality: 'Todas',
  examId: 'Todas',
  difficulty: 'Todas',
  status: 'Todas',
  onlyWithImages: false,
  keyword: '',
};

const TRAINING_MODE_LABELS: Record<BankTrainingMode, string> = {
  todas: 'Acervo completo',
  nucleo_ufrr: 'Núcleo UFRR',
  dificuldades: 'Minhas dificuldades',
  ineditas: 'Inéditas',
  revisao_erros: 'Revisão de erros',
};

type BankViewMode = 'list' | 'reader';
type PageSizeOption = 30 | 90 | 'all';

const BANK_SESSION_KEY = 'ufrr-study-bank-state-v1';

interface PersistedBankState {
  filters: QuestionFilters;
  showAdvancedFilters: boolean;
  pageSize: PageSizeOption;
  listPage: number;
}

function loadInitialBankState(): PersistedBankState {
  if (typeof window === 'undefined') {
    return {
      filters: DEFAULT_FILTERS,
      showAdvancedFilters: false,
      pageSize: 30,
      listPage: 1,
    };
  }
  try {
    const raw = window.sessionStorage.getItem(BANK_SESSION_KEY);
    if (!raw) {
      return {
        filters: DEFAULT_FILTERS,
        showAdvancedFilters: false,
        pageSize: 30,
        listPage: 1,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedBankState>;
    return {
      filters: { ...DEFAULT_FILTERS, ...(parsed.filters ?? {}) },
      showAdvancedFilters: Boolean(parsed.showAdvancedFilters),
      pageSize:
        parsed.pageSize === 90 || parsed.pageSize === 'all' ? parsed.pageSize : 30,
      listPage:
        typeof parsed.listPage === 'number' && parsed.listPage >= 1
          ? parsed.listPage
          : 1,
    };
  } catch {
    return {
      filters: DEFAULT_FILTERS,
      showAdvancedFilters: false,
      pageSize: 30,
      listPage: 1,
    };
  }
}

function formatStemPreview(stem: string, maxLength = 210): string {
  const cleaned = stem
    .replace(/\$\$([\s\S]*?)\$\$/g, ' $1 ')
    .replace(/\$([^$]+)\$/g, ' $1 ')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1/$2')
    .replace(/\\operatorname\{([^}]+)\}/g, '$1')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\mathbb\{R\}/g, 'ℝ')
    .replace(/\\mathbb\{N\}/g, 'ℕ')
    .replace(/\\mathbb\{Z\}/g, 'ℤ')
    .replace(/\\mathbb\{Q\}/g, 'ℚ')
    .replace(/\\overline\{([^}]+)\}/g, '$1')
    .replace(/\\widehat\{([^}]+)\}/g, '$1')
    .replace(/\\hat\{([^}]+)\}/g, '$1')
    .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
    .replace(/\\cdots|\\ldots|\\dots/g, '…')
    .replace(/\\times\b/g, '×')
    .replace(/\\cdot\b/g, '·')
    .replace(/\\circ\b/g, '∘')
    .replace(/\\to\b|\\rightarrow\b/g, '→')
    .replace(/\\in\b/g, '∈')
    .replace(/\\cap\b/g, '∩')
    .replace(/\\cup\b/g, '∪')
    .replace(/\\perp\b/g, '⊥')
    .replace(/\\triangle\b/g, '△')
    .replace(/\\Omega\b/g, 'Ω')
    .replace(/\\alpha\b/g, 'α')
    .replace(/\\beta\b/g, 'β')
    .replace(/\\theta\b/g, 'θ')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\(left|right)\b/g, '')
    .replace(/\\(sin|cos|tan|sen)\b/g, '$1')
    .replace(/\\le\b/g, '≤')
    .replace(/\\ge\b/g, '≥')
    .replace(/\\neq\b/g, '≠')
    .replace(/\\approx\b/g, '≈')
    .replace(/\\([{}_])/g, '$1')
    .replace(/[{}]/g, '')
    .replace(/\*\*/g, '')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength).trimEnd()}…`;
}

function buildPaginationItems(
  currentPage: number,
  totalPages: number
): Array<number | 'ellipsis-left' | 'ellipsis-right'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const items: Array<number | 'ellipsis-left' | 'ellipsis-right'> = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) items.push('ellipsis-left');
  for (let p = start; p <= end; p++) items.push(p);
  if (end < totalPages - 1) items.push('ellipsis-right');
  items.push(totalPages);
  return items;
}

export const QuestionBankView: React.FC = () => {
  const {
    questions,
    sharedTexts,
    exams,
    questionRecords,
    userFlags,
    scratchpads,
    palmRejectionDefault,
    setPalmRejectionDefault,
    recordBankAnswer,
    updateRecordErrorCause,
    toggleFavorite,
    toggleReviewFlag,
    saveScratchpad,
    focusedQuestionId,
    setFocusedQuestionId,
    focusedNotebookId,
    setFocusedNotebookId,
    focusedBankPreset,
    setFocusedBankPreset,
    selectedUniversity,
    setSelectedUniversity,
    setActiveSection,
    notebooks,
    resolutionsById,
    adaptiveSummary,
  } = useStudy();

  const initialPersisted = useMemo(() => loadInitialBankState(), []);
  const catalogScrollYRef = useRef(0);

  const [filters, setFilters] = useState<QuestionFilters>(initialPersisted.filters);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(
    initialPersisted.showAdvancedFilters
  );
  const [viewMode, setViewMode] = useState<BankViewMode>('list');
  const [pageSize, setPageSize] = useState<PageSizeOption>(initialPersisted.pageSize);
  const [listPage, setListPage] = useState<number>(initialPersisted.listPage);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [draftSelections, setDraftSelections] = useState<
    Record<string, AlternativeLetter>
  >({});
  const [checkedQuestions, setCheckedQuestions] = useState<Record<string, boolean>>({});
  const [checkedRecordIds, setCheckedRecordIds] = useState<Record<string, string>>({});
  const [consultedQuestions, setConsultedQuestions] = useState<
    Record<string, boolean>
  >({});
  const [questionHistoryStack, setQuestionHistoryStack] = useState<string[]>([]);

  // Apply deep-linked presets from Home or Analytics cleanly without sync setState in effect
  useEffect(() => {
    if (!focusedBankPreset) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setFilters({
        ...DEFAULT_FILTERS,
        subject: focusedBankPreset.subject ?? 'Todas',
        topic: focusedBankPreset.topic ?? 'Todos',
        trainingMode: focusedBankPreset.trainingMode ?? 'todas',
      });
      setListPage(1);
      setSelectedIndex(0);
      setViewMode('list');
      if (focusedQuestionId) setFocusedQuestionId(null);
      setFocusedBankPreset(null);
    });
    return () => {
      active = false;
    };
  }, [
    focusedBankPreset,
    focusedQuestionId,
    setFocusedBankPreset,
    setFocusedQuestionId,
  ]);

  useEffect(() => {
    try {
      const payload: PersistedBankState = {
        filters,
        showAdvancedFilters,
        pageSize,
        listPage,
      };
      window.sessionStorage.setItem(BANK_SESSION_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage failures
    }
  }, [filters, listPage, pageSize, showAdvancedFilters]);

  const effectiveViewMode: BankViewMode = focusedQuestionId ? 'reader' : viewMode;

  const updateFilters = (updater: (prev: QuestionFilters) => QuestionFilters) => {
    if (focusedQuestionId) setFocusedQuestionId(null);
    setSelectedIndex(0);
    setListPage(1);
    setFilters(updater);
  };

  // Cascading filter options derived from loaded catalog questions
  const availableTopics = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of questions) {
      if (filters.subject !== 'Todas') {
        const matchSub =
          q.classification.subject === filters.subject ||
          (filters.subject === 'Literatura' &&
            q.classification.subSubjectGroup === 'Literatura');
        if (!matchSub) continue;
      }
      if (
        filters.foreignLanguage &&
        filters.foreignLanguage !== 'Todas' &&
        q.foreignLanguage !== filters.foreignLanguage
      ) {
        continue;
      }
      const { topic } = getQuestionTopicParts(q);
      if (topic) map.set(topic, (map.get(topic) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
      .map(([topic, count]) => ({ topic, count }));
  }, [filters.foreignLanguage, filters.subject, questions]);

  const availableSubtopics = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of questions) {
      if (filters.subject !== 'Todas') {
        const matchSub =
          q.classification.subject === filters.subject ||
          (filters.subject === 'Literatura' &&
            q.classification.subSubjectGroup === 'Literatura');
        if (!matchSub) continue;
      }
      if (
        filters.foreignLanguage &&
        filters.foreignLanguage !== 'Todas' &&
        q.foreignLanguage !== filters.foreignLanguage
      ) {
        continue;
      }
      const parts = getQuestionTopicParts(q);
      if (
        filters.topic !== 'Todos' &&
        q.classification.topic !== filters.topic &&
        parts.topic !== filters.topic
      ) {
        continue;
      }
      if (parts.subtopic) map.set(parts.subtopic, (map.get(parts.subtopic) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
      .map(([subtopic, count]) => ({ subtopic, count }));
  }, [filters.foreignLanguage, filters.subject, filters.topic, questions]);

  const availableYears = useMemo(() => {
    const set = new Set<number>(questions.map((q) => q.year));
    exams.forEach((e) => set.add(e.year));
    return Array.from(set).sort((a, b) => b - a);
  }, [exams, questions]);

  const availableEditions = useMemo(() => {
    const set = new Set<string>(questions.map((q) => q.edition));
    return Array.from(set).sort((a, b) => b.localeCompare(a, 'pt-BR'));
  }, [questions]);

  const availableModalities = useMemo(() => {
    const set = new Set<ExamModality>(questions.map((q) => q.modality));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [questions]);

  const activeNotebook = useMemo(
    () => notebooks.find((n) => n.id === focusedNotebookId) ?? null,
    [focusedNotebookId, notebooks]
  );

  const notebookBaseQuestions = useMemo(() => {
    if (!activeNotebook) return questions;
    const idSet = new Set(activeNotebook.questionIds);
    return questions.filter((q) => idSet.has(q.id));
  }, [activeNotebook, questions]);

  const activeUniversityProfile = UNIVERSITY_PROFILES[selectedUniversity];

  const effectiveFilters = useMemo<QuestionFilters>(
    () => ({
      ...filters,
      universityId: activeNotebook ? 'Todas' : selectedUniversity,
    }),
    [activeNotebook, filters, selectedUniversity]
  );

  const universityBaseQuestions = useMemo(() => {
    if (activeNotebook) return notebookBaseQuestions;
    return notebookBaseQuestions.filter(
      (q) => (q.universityId ?? 'UFRR') === selectedUniversity
    );
  }, [activeNotebook, notebookBaseQuestions, selectedUniversity]);

  const filteredQuestions = useMemo(
    () =>
      filterQuestions(
        notebookBaseQuestions,
        effectiveFilters,
        questionRecords,
        userFlags
      ),
    [effectiveFilters, notebookBaseQuestions, questionRecords, userFlags]
  );

  const editionCounts = useMemo(() => {
    const nonYearMatches = filterQuestions(
      notebookBaseQuestions,
      {
        ...effectiveFilters,
        yearFrom: null,
        yearTo: null,
        edition: 'Todas',
      },
      questionRecords,
      userFlags
    );
    const byYear = new Map<number, number>();
    for (const q of nonYearMatches) {
      byYear.set(q.year, (byYear.get(q.year) ?? 0) + 1);
    }
    return {
      totalAllEditions: nonYearMatches.length,
      years: availableYears
        .filter((y) => (byYear.get(y) ?? 0) > 0 || selectedUniversity === 'UFRR')
        .map((y) => ({
          year: y,
          editionLabel: `${selectedUniversity} ${y}`,
          count: byYear.get(y) ?? 0,
        })),
    };
  }, [
    availableYears,
    effectiveFilters,
    notebookBaseQuestions,
    questionRecords,
    selectedUniversity,
    userFlags,
  ]);

  const latestRecordByQuestion = useMemo(() => {
    const map = new Map<
      string,
      { isCorrect: boolean; hasOfficialKey: boolean; selectedLetter: AlternativeLetter }
    >();
    const sorted = [...questionRecords].sort((a, b) =>
      b.answeredAt.localeCompare(a.answeredAt)
    );
    for (const rec of sorted) {
      if (!map.has(rec.questionId)) {
        map.set(rec.questionId, {
          isCorrect: rec.isCorrect,
          hasOfficialKey: rec.hasOfficialKey !== false,
          selectedLetter: rec.selectedLetter,
        });
      }
    }
    return map;
  }, [questionRecords]);

  // Pagination for catalog list
  const effectivePageSize =
    pageSize === 'all' ? Math.max(1, filteredQuestions.length) : pageSize;
  const totalPages = Math.max(
    1,
    Math.ceil(filteredQuestions.length / effectivePageSize)
  );
  const safeListPage = Math.min(listPage, totalPages);
  const pageStartIndex = (safeListPage - 1) * effectivePageSize;
  const pageEndIndex = Math.min(
    filteredQuestions.length,
    pageStartIndex + effectivePageSize
  );
  const paginatedQuestions = useMemo(
    () => filteredQuestions.slice(pageStartIndex, pageEndIndex),
    [filteredQuestions, pageEndIndex, pageStartIndex]
  );

  const safeSelectedIndex = useMemo(() => {
    if (focusedQuestionId) {
      const idx = filteredQuestions.findIndex((q) => q.id === focusedQuestionId);
      if (idx >= 0) return idx;
    }
    if (selectedIndex >= filteredQuestions.length) return 0;
    return selectedIndex;
  }, [filteredQuestions, focusedQuestionId, selectedIndex]);

  const currentQuestion = filteredQuestions[safeSelectedIndex] ?? null;

  const resolutionsMap = useMemo(
    () => new Map(Object.entries(resolutionsById)),
    [resolutionsById]
  );

  const currentResolution = currentQuestion
    ? resolutionsById[currentQuestion.id] ?? null
    : null;

  const currentRelatedMatches = useMemo(() => {
    if (!currentQuestion) return [];
    return findRelatedBankQuestions(
      currentQuestion,
      questions,
      resolutionsMap,
      5,
      questionRecords
    );
  }, [currentQuestion, questionRecords, questions, resolutionsMap]);

  const resetQuestionAttemptState = (questionId?: string) => {
    if (!questionId) return;
    setCheckedQuestions((prev) => {
      if (!prev[questionId]) return prev;
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
    setCheckedRecordIds((prev) => {
      if (!prev[questionId]) return prev;
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
    setDraftSelections((prev) => {
      if (!prev[questionId]) return prev;
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
  };

  const openQuestionAt = (index: number) => {
    if (effectiveViewMode === 'list' && typeof window !== 'undefined') {
      catalogScrollYRef.current = window.scrollY;
    }
    if (focusedQuestionId) setFocusedQuestionId(null);
    const targetQ = filteredQuestions[index];
    resetQuestionAttemptState(targetQ?.id);
    setSelectedIndex(index);
    setViewMode('reader');
    if (effectiveViewMode === 'list' && typeof window !== 'undefined') {
      window.requestAnimationFrame(() =>
        window.scrollTo({ top: 0, behavior: 'auto' })
      );
    }
  };

  const navigateDirectToQuestionId = (
    targetQuestionId: string,
    pushCurrentToHistory: boolean
  ) => {
    if (effectiveViewMode === 'list' && typeof window !== 'undefined') {
      catalogScrollYRef.current = window.scrollY;
    }
    if (pushCurrentToHistory && currentQuestion && currentQuestion.id !== targetQuestionId) {
      setQuestionHistoryStack((prev) => [...prev, currentQuestion.id]);
    }
    resetQuestionAttemptState(targetQuestionId);
    const existingIdx = filteredQuestions.findIndex(
      (q) => q.id === targetQuestionId
    );
    if (existingIdx >= 0) {
      if (focusedQuestionId) setFocusedQuestionId(null);
      setSelectedIndex(existingIdx);
      setViewMode('reader');
      return;
    }
    if (
      activeNotebook &&
      !activeNotebook.questionIds.includes(targetQuestionId)
    ) {
      setFocusedNotebookId(null);
    }
    setFilters(DEFAULT_FILTERS);
    setListPage(1);
    setSelectedIndex(0);
    setFocusedQuestionId(targetQuestionId);
    setViewMode('reader');
  };

  const handleNavigateToRelatedQuestion = (targetQuestionId: string) => {
    navigateDirectToQuestionId(targetQuestionId, true);
  };

  const handleNavigateBackInHistory = () => {
    if (questionHistoryStack.length === 0) return;
    const prevId = questionHistoryStack[questionHistoryStack.length - 1];
    setQuestionHistoryStack((prev) => prev.slice(0, -1));
    navigateDirectToQuestionId(prevId, false);
  };

  const handleConsultResolution = (questionId: string) => {
    setConsultedQuestions((prev) =>
      prev[questionId] ? prev : { ...prev, [questionId]: true }
    );
  };

  const backToCatalog = () => {
    if (focusedQuestionId) setFocusedQuestionId(null);
    setQuestionHistoryStack([]);
    const targetPage = Math.floor(safeSelectedIndex / effectivePageSize) + 1;
    setListPage(targetPage);
    setViewMode('list');
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() =>
        window.scrollTo({ top: catalogScrollYRef.current, behavior: 'auto' })
      );
    }
  };

  const handleSelectAlternative = (letter: AlternativeLetter) => {
    if (!currentQuestion) return;
    setDraftSelections((prev) => ({ ...prev, [currentQuestion.id]: letter }));
    setCheckedQuestions((prev) => ({ ...prev, [currentQuestion.id]: false }));
  };

  const handleCheckAnswer = async (timeSpentMs: number) => {
    if (!currentQuestion) return;
    const chosen = draftSelections[currentQuestion.id];
    if (!chosen) return;
    const saved = await recordBankAnswer(currentQuestion, chosen, timeSpentMs, {
      resolutionConsulted: Boolean(consultedQuestions[currentQuestion.id]),
    });
    setCheckedRecordIds((prev) => ({ ...prev, [currentQuestion.id]: saved.id }));
    setCheckedQuestions((prev) => ({ ...prev, [currentQuestion.id]: true }));
  };

  // Safe keyboard shortcuts in Reader mode (A-E / F select, Enter check, Arrows navigate)
  useEffect(() => {
    if (effectiveViewMode !== 'reader' || !currentQuestion) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl) {
        const tag = activeEl.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          activeEl.isContentEditable ||
          activeEl.closest('[role="dialog"], [role="listbox"], [role="combobox"]')
        ) {
          return;
        }
      }
      if (document.querySelector('[data-drawing-active="true"]')) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

      const keyUpper = e.key.toUpperCase();
      if (['A', 'B', 'C', 'D', 'E', 'F'].includes(keyUpper)) {
        const hasLetter = currentQuestion.alternatives.some(
          (alt) => alt.letter === keyUpper
        );
        if (hasLetter) {
          e.preventDefault();
          setDraftSelections((prev) => ({
            ...prev,
            [currentQuestion.id]: keyUpper as AlternativeLetter,
          }));
          setCheckedQuestions((prev) => ({
            ...prev,
            [currentQuestion.id]: false,
          }));
        }
        return;
      }

      if (e.key === 'Enter') {
        const chosen = draftSelections[currentQuestion.id];
        const alreadyChecked = Boolean(checkedQuestions[currentQuestion.id]);
        if (chosen && !alreadyChecked) {
          e.preventDefault();
          void recordBankAnswer(currentQuestion, chosen, 15000, {
            resolutionConsulted: Boolean(consultedQuestions[currentQuestion.id]),
          }).then((saved) => {
            setCheckedRecordIds((prev) => ({
              ...prev,
              [currentQuestion.id]: saved.id,
            }));
            setCheckedQuestions((prev) => ({
              ...prev,
              [currentQuestion.id]: true,
            }));
          });
        }
        return;
      }

      if (e.key === 'ArrowLeft' && safeSelectedIndex > 0) {
        e.preventDefault();
        const prevIdx = Math.max(0, safeSelectedIndex - 1);
        if (focusedQuestionId) setFocusedQuestionId(null);
        resetQuestionAttemptState(filteredQuestions[prevIdx]?.id);
        setSelectedIndex(prevIdx);
      } else if (
        e.key === 'ArrowRight' &&
        safeSelectedIndex < filteredQuestions.length - 1
      ) {
        e.preventDefault();
        const nextIdx = Math.min(filteredQuestions.length - 1, safeSelectedIndex + 1);
        if (focusedQuestionId) setFocusedQuestionId(null);
        resetQuestionAttemptState(filteredQuestions[nextIdx]?.id);
        setSelectedIndex(nextIdx);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    checkedQuestions,
    consultedQuestions,
    currentQuestion,
    draftSelections,
    effectiveViewMode,
    filteredQuestions,
    focusedQuestionId,
    recordBankAnswer,
    safeSelectedIndex,
    setFocusedQuestionId,
  ]);

  const advancedFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.yearFrom !== null || filters.yearTo !== null) count++;
    if (filters.edition !== 'Todas') count++;
    if (filters.modality !== 'Todas') count++;
    if (filters.foreignLanguage && filters.foreignLanguage !== 'Todas') count++;
    if (filters.difficulty !== 'Todas') count++;
    if (filters.examId !== 'Todas') count++;
    if (filters.onlyWithImages) count++;
    return count;
  }, [filters]);

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onClear: () => void }> = [];
    if (filters.trainingMode && filters.trainingMode !== 'todas') {
      chips.push({
        key: 'trainingMode',
        label: `Modo: ${TRAINING_MODE_LABELS[filters.trainingMode]}`,
        onClear: () => updateFilters((p) => ({ ...p, trainingMode: 'todas' })),
      });
    }
    if (filters.keyword.trim()) {
      chips.push({
        key: 'keyword',
        label: `Busca: "${filters.keyword.trim()}"`,
        onClear: () => updateFilters((p) => ({ ...p, keyword: '' })),
      });
    }
    if (filters.subject !== 'Todas') {
      chips.push({
        key: 'subject',
        label: `Disciplina: ${filters.subject}`,
        onClear: () =>
          updateFilters((p) => ({
            ...p,
            subject: 'Todas',
            topic: 'Todos',
            subtopic: 'Todos',
          })),
      });
    }
    if (filters.topic !== 'Todos') {
      chips.push({
        key: 'topic',
        label: `Assunto: ${filters.topic}`,
        onClear: () =>
          updateFilters((p) => ({ ...p, topic: 'Todos', subtopic: 'Todos' })),
      });
    }
    if (filters.subtopic !== 'Todos') {
      chips.push({
        key: 'subtopic',
        label: `Subassunto: ${filters.subtopic}`,
        onClear: () => updateFilters((p) => ({ ...p, subtopic: 'Todos' })),
      });
    }
    if (filters.status !== 'Todas') {
      chips.push({
        key: 'status',
        label: `Situação: ${filters.status}`,
        onClear: () => updateFilters((p) => ({ ...p, status: 'Todas' })),
      });
    }
    if (filters.edition !== 'Todas') {
      chips.push({
        key: 'edition',
        label: `Edição: ${filters.edition}`,
        onClear: () => updateFilters((p) => ({ ...p, edition: 'Todas' })),
      });
    }
    if (filters.yearFrom !== null || filters.yearTo !== null) {
      chips.push({
        key: 'yearRange',
        label: `Anos: ${filters.yearFrom ?? '…'}–${filters.yearTo ?? '…'}`,
        onClear: () =>
          updateFilters((p) => ({ ...p, yearFrom: null, yearTo: null })),
      });
    }
    if (filters.modality !== 'Todas') {
      chips.push({
        key: 'modality',
        label: `Modalidade: ${filters.modality}`,
        onClear: () => updateFilters((p) => ({ ...p, modality: 'Todas' })),
      });
    }
    if (filters.foreignLanguage && filters.foreignLanguage !== 'Todas') {
      chips.push({
        key: 'lang',
        label: `Idioma: ${filters.foreignLanguage}`,
        onClear: () =>
          updateFilters((p) => ({ ...p, foreignLanguage: 'Todas' })),
      });
    }
    if (filters.difficulty !== 'Todas') {
      chips.push({
        key: 'difficulty',
        label: `Dificuldade: ${filters.difficulty}`,
        onClear: () => updateFilters((p) => ({ ...p, difficulty: 'Todas' })),
      });
    }
    if (filters.examId !== 'Todas') {
      const exName =
        exams.find((e) => e.id === filters.examId)?.shortName ?? filters.examId;
      chips.push({
        key: 'examId',
        label: `Caderno: ${exName}`,
        onClear: () => updateFilters((p) => ({ ...p, examId: 'Todas' })),
      });
    }
    if (filters.onlyWithImages) {
      chips.push({
        key: 'onlyWithImages',
        label: 'Com figuras ou gráficos',
        onClear: () => updateFilters((p) => ({ ...p, onlyWithImages: false })),
      });
    }
    return chips;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exams, filters]);

  const paginationItems = useMemo(
    () => buildPaginationItems(safeListPage, totalPages),
    [safeListPage, totalPages]
  );

  const isAllYearsSelected =
    filters.edition === 'Todas' &&
    filters.yearFrom === null &&
    filters.yearTo === null;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Header & View Mode Switcher */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-[var(--border-hairline)]">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Banco de Questões
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            {activeNotebook
              ? `Caderno em estudo: ${activeNotebook.title} (${activeNotebook.questionIds.length} questões)`
              : activeUniversityProfile.status === 'active'
                ? `${activeUniversityProfile.shortName} · ${universityBaseQuestions.length} questões oficiais carregadas (2022–2026: 63 gerais + 27 de idioma por prova).`
                : `${activeUniversityProfile.fullName} · ${activeUniversityProfile.plannedPeriodLabel}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {activeNotebook && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setFocusedNotebookId(null)}
              className="border-[var(--accent)]/40 text-[var(--accent-text)]"
            >
              <X className="w-3.5 h-3.5" />
              <span>Sair do caderno</span>
            </Button>
          )}

          <SegmentedTabs
            ariaLabel="Modo de visualização do banco"
            value={effectiveViewMode}
            onChange={(m) => (m === 'list' ? backToCatalog() : setViewMode('reader'))}
            items={[
              {
                value: 'list',
                label: 'Catálogo',
                icon: <LayoutList className="w-3.5 h-3.5" />,
              },
              {
                value: 'reader',
                label: 'Resolução',
                icon: <BookOpen className="w-3.5 h-3.5" />,
                disabled: filteredQuestions.length === 0,
              },
            ]}
          />
        </div>
      </header>

      {/* Training Mode Bar */}
      {effectiveViewMode === 'list' && !activeNotebook && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedTabs<BankTrainingMode>
            ariaLabel="Modo de treinamento do banco"
            size="sm"
            value={filters.trainingMode ?? 'todas'}
            onChange={(mode) =>
              updateFilters((prev) => ({ ...prev, trainingMode: mode }))
            }
            items={[
              { value: 'todas', label: 'Acervo completo' },
              { value: 'nucleo_ufrr', label: 'Núcleo UFRR' },
              { value: 'dificuldades', label: 'Minhas dificuldades' },
              { value: 'ineditas', label: 'Inéditas' },
              { value: 'revisao_erros', label: 'Revisão de erros' },
            ]}
          />
        </div>
      )}

      {/* Tiered Filter Bar */}
      {effectiveViewMode === 'list' && (
        <section
          aria-label="Filtros combinados de questões"
          className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4"
        >
          {/* Primary Row: Search + Subject + Searchable Assunto + Searchable Subassunto + Status + Advanced Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
            {/* Keyword */}
            <div className="lg:col-span-3">
              <span className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                Palavra-chave ou código
              </span>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={filters.keyword}
                  onChange={(e) =>
                    updateFilters((prev) => ({ ...prev, keyword: e.target.value }))
                  }
                  placeholder="Ex.: estequiometria, Q14..."
                  aria-label="Buscar questões por palavras-chave"
                  className="w-full min-h-[42px] pl-9 pr-8 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] hover:border-[var(--border-strong)] focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-subtle)]"
                />
                {filters.keyword && (
                  <button
                    type="button"
                    aria-label="Limpar busca por palavra-chave"
                    onClick={() => updateFilters((p) => ({ ...p, keyword: '' }))}
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[26px] min-w-[26px] rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Disciplina */}
            <div className="lg:col-span-2">
              <Select
                label="Disciplina"
                value={filters.subject}
                onChange={(val) =>
                  updateFilters((prev) => ({
                    ...prev,
                    subject: val as QuestionFilters['subject'],
                    topic: 'Todos',
                    subtopic: 'Todos',
                  }))
                }
                options={[
                  { value: 'Todas', label: 'Todas as disciplinas' },
                  ...INITIAL_SUBJECTS.map((s) => ({ value: s, label: s })),
                ]}
              />
            </div>

            {/* Assunto (Searchable Combobox) */}
            <div className="lg:col-span-3">
              <Combobox
                label="Assunto"
                value={filters.topic}
                clearValue="Todos"
                searchPlaceholder="Pesquisar assunto..."
                onChange={(val) =>
                  updateFilters((prev) => ({
                    ...prev,
                    topic: val,
                    subtopic: 'Todos',
                  }))
                }
                options={[
                  {
                    value: 'Todos',
                    label: `Todos os assuntos (${availableTopics.length})`,
                  },
                  ...availableTopics.map((t) => ({
                    value: t.topic,
                    label: t.topic,
                    hint: `${t.count}`,
                  })),
                ]}
              />
            </div>

            {/* Subassunto (Searchable Combobox) */}
            <div className="lg:col-span-2">
              <Combobox
                label="Subassunto"
                value={filters.subtopic}
                clearValue="Todos"
                searchPlaceholder="Pesquisar subassunto..."
                disabled={availableSubtopics.length === 0}
                onChange={(val) =>
                  updateFilters((prev) => ({ ...prev, subtopic: val }))
                }
                options={[
                  {
                    value: 'Todos',
                    label:
                      availableSubtopics.length > 0
                        ? `Todos (${availableSubtopics.length})`
                        : 'Sem subassuntos',
                  },
                  ...availableSubtopics.map((st) => ({
                    value: st.subtopic,
                    label: st.subtopic,
                    hint: `${st.count}`,
                  })),
                ]}
              />
            </div>

            {/* Situação pessoal */}
            <div className="lg:col-span-2 flex items-end gap-2">
              <Select
                label="Situação"
                className="flex-1 min-w-0"
                value={filters.status}
                onChange={(val) =>
                  updateFilters((prev) => ({
                    ...prev,
                    status: val as QuestionFilters['status'],
                  }))
                }
                align="right"
                options={[
                  { value: 'Todas', label: 'Todas' },
                  { value: 'Não resolvidas', label: 'Não resolvidas' },
                  { value: 'Resolvidas', label: 'Já resolvidas' },
                  { value: 'Erradas', label: 'Erradas' },
                  { value: 'Favoritas', label: 'Favoritas' },
                  { value: 'Para revisar', label: 'Para revisar' },
                ]}
              />
            </div>
          </div>

          {/* Collapsible Advanced Filters Row */}
          {showAdvancedFilters && (
            <div className="pt-3 border-t border-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
              <Select
                label="Ano inicial"
                value={filters.yearFrom !== null ? String(filters.yearFrom) : ''}
                onChange={(val) => {
                  const nextFrom = val ? Number(val) : null;
                  updateFilters((prev) => ({
                    ...prev,
                    edition: 'Todas',
                    yearFrom: nextFrom,
                    yearTo:
                      nextFrom !== null &&
                      prev.yearTo !== null &&
                      prev.yearTo < nextFrom
                        ? nextFrom
                        : prev.yearTo,
                  }));
                }}
                options={[
                  { value: '', label: 'Qualquer' },
                  ...availableYears.map((y) => ({
                    value: String(y),
                    label: String(y),
                  })),
                ]}
              />

              <Select
                label="Ano final"
                value={filters.yearTo !== null ? String(filters.yearTo) : ''}
                onChange={(val) => {
                  const nextTo = val ? Number(val) : null;
                  updateFilters((prev) => ({
                    ...prev,
                    edition: 'Todas',
                    yearTo: nextTo,
                    yearFrom:
                      nextTo !== null &&
                      prev.yearFrom !== null &&
                      prev.yearFrom > nextTo
                        ? nextTo
                        : prev.yearFrom,
                  }));
                }}
                options={[
                  { value: '', label: 'Qualquer' },
                  ...availableYears.map((y) => ({
                    value: String(y),
                    label: String(y),
                  })),
                ]}
              />

              <Select
                label="Edição"
                value={filters.edition}
                onChange={(val) =>
                  updateFilters((prev) => ({
                    ...prev,
                    edition: val,
                    yearFrom: null,
                    yearTo: null,
                  }))
                }
                options={[
                  { value: 'Todas', label: 'Todas as edições' },
                  ...availableEditions.map((ed) => ({ value: ed, label: ed })),
                ]}
              />

              <Select
                label="Modalidade"
                value={filters.modality}
                onChange={(val) =>
                  updateFilters((prev) => ({
                    ...prev,
                    modality: val as QuestionFilters['modality'],
                  }))
                }
                options={[
                  { value: 'Todas', label: 'Todas' },
                  ...availableModalities.map((m) => ({ value: m, label: m })),
                ]}
              />

              <Select
                label="Língua Estrangeira"
                value={filters.foreignLanguage ?? 'Todas'}
                onChange={(val) =>
                  updateFilters((prev) => ({
                    ...prev,
                    foreignLanguage: val as ForeignLanguageOption | 'Todas',
                    topic: 'Todos',
                    subtopic: 'Todos',
                  }))
                }
                options={[
                  { value: 'Todas', label: 'Todos os idiomas' },
                  { value: 'Inglês', label: 'Inglês' },
                  { value: 'Espanhol', label: 'Espanhol' },
                  { value: 'Francês', label: 'Francês' },
                ]}
              />

              <Select
                label="Dificuldade"
                value={filters.difficulty}
                onChange={(val) =>
                  updateFilters((prev) => ({
                    ...prev,
                    difficulty: val as DifficultyLevel | 'Todas',
                  }))
                }
                align="right"
                options={[
                  { value: 'Todas', label: 'Todas' },
                  { value: 'Fácil', label: 'Fácil' },
                  { value: 'Média', label: 'Média' },
                  { value: 'Difícil', label: 'Difícil' },
                  { value: 'Não classificada', label: 'Não classificada' },
                ]}
              />

              {exams.length > 1 && (
                <Select
                  label="Caderno específico"
                  value={filters.examId}
                  onChange={(val) =>
                    updateFilters((prev) => ({ ...prev, examId: val }))
                  }
                  options={[
                    { value: 'Todas', label: 'Todos os cadernos' },
                    ...exams.map((ex) => ({
                      value: ex.id,
                      label: ex.shortName,
                    })),
                  ]}
                />
              )}

              <label className="lg:col-span-2 min-h-[42px] inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer select-none pt-3">
                <input
                  type="checkbox"
                  checked={filters.onlyWithImages}
                  onChange={(e) =>
                    updateFilters((prev) => ({
                      ...prev,
                      onlyWithImages: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 rounded accent-[var(--accent)]"
                />
                <ImageIcon className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>Apenas com imagens ou gráficos</span>
              </label>
            </div>
          )}

          {/* Footer Bar: Advanced Toggle + Active Filter Chips + Result Count */}
          <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAdvancedFilters((v) => !v)}
                aria-expanded={showAdvancedFilters}
                className="min-h-[34px] px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/70 hover:bg-[var(--bg-surface-alt)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>
                  Filtros avançados
                  {advancedFiltersCount > 0 ? ` (${advancedFiltersCount})` : ''}
                </span>
                {showAdvancedFilters ? (
                  <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                )}
              </button>

              {activeFilterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onClear}
                  className="min-h-[30px] px-2.5 rounded-lg border border-[var(--accent)]/30 bg-[var(--accent-subtle)] text-[11px] font-medium text-[var(--accent-text)] hover:opacity-85 inline-flex items-center gap-1.5 transition-opacity"
                >
                  <span>{chip.label}</span>
                  <X className="w-3 h-3" />
                </button>
              ))}

              {activeFilterChips.length > 0 && (
                <button
                  type="button"
                  onClick={() => updateFilters(() => DEFAULT_FILTERS)}
                  className="min-h-[30px] px-2.5 rounded-lg text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Limpar tudo</span>
                </button>
              )}
            </div>

            <span
              data-testid="bank-results-count"
              className="text-xs tabular-nums font-medium text-[var(--text-secondary)]"
            >
              {filteredQuestions.length}{' '}
              {filteredQuestions.length === 1
                ? 'questão encontrada'
                : 'questões encontradas'}
            </span>
          </div>
        </section>
      )}

      {/* Edition Quick-Access Strip */}
      {effectiveViewMode === 'list' && (
        <nav
          aria-label="Acesso rápido por edição"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            onClick={() =>
              updateFilters((prev) => ({
                ...prev,
                edition: 'Todas',
                yearFrom: null,
                yearTo: null,
              }))
            }
            className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 border ${
              isAllYearsSelected
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
            }`}
          >
            <span>Todas as edições</span>
            <span
              className={`font-mono tabular-nums text-[11px] ${
                isAllYearsSelected ? 'text-white/85' : 'text-[var(--text-muted)]'
              }`}
            >
              {editionCounts.totalAllEditions}
            </span>
          </button>

          {editionCounts.years.map(({ year, editionLabel, count }) => {
            const isActive =
              filters.edition === editionLabel ||
              (filters.yearFrom === year && filters.yearTo === year);
            return (
              <button
                key={year}
                type="button"
                onClick={() =>
                  updateFilters((prev) => ({
                    ...prev,
                    edition: isActive ? 'Todas' : editionLabel,
                    yearFrom: null,
                    yearTo: null,
                  }))
                }
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 border ${
                  isActive
                    ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span>UFRR {year}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    isActive ? 'text-white/85' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Adaptive Study Strip */}
      {effectiveViewMode === 'list' &&
        (adaptiveSummary.weakTopics.length > 0 ||
          adaptiveSummary.recommendedQuestions.length > 0) && (
          <section
            data-testid="adaptive-recommendations-strip"
            aria-label="Recomendações de reforço com base nos seus erros"
            className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3.5 sm:px-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <Sparkles className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                <span>Prioridades para revisar agora</span>
              </div>
              {adaptiveSummary.weakTopics.length > 0 && (
                <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  Pontos de atenção:{' '}
                  {adaptiveSummary.weakTopics
                    .slice(0, 2)
                    .map(
                      (wt) =>
                        `${wt.subtopic ?? wt.topic} (${wt.recentAccuracy}%)`
                    )
                    .join(' · ')}
                </p>
              )}
            </div>

            {adaptiveSummary.recommendedQuestions.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {adaptiveSummary.recommendedQuestions.slice(0, 3).map((rec) => (
                  <button
                    key={rec.question.id}
                    type="button"
                    data-testid={`adaptive-rec-${rec.question.id}`}
                    onClick={() => navigateDirectToQuestionId(rec.question.id, false)}
                    className="min-h-[52px] px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/55 text-left hover:border-[var(--accent)] hover:bg-[var(--bg-surface)] transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                        {rec.question.originalCode} · {rec.question.classification.subject}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        {rec.priorityReason}
                      </p>
                    </div>
                    <span className="text-[11px] font-medium text-[var(--accent-text)] shrink-0">
                      Praticar →
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

      {/* Main Content: Empty State | Catalog List | Reader */}
      {filteredQuestions.length === 0 ? (
        <EmptyState
          title={
            universityBaseQuestions.length === 0 && activeUniversityProfile.status === 'planned'
              ? `${activeUniversityProfile.shortName} · Acervo aguardando importação`
              : filters.trainingMode === 'revisao_erros'
                ? 'Sem erros ou marcações pendentes para revisar'
                : filters.trainingMode === 'dificuldades'
                  ? 'Nenhuma dificuldade mapeada ainda'
                  : 'Nenhuma questão corresponde aos filtros atuais'
          }
          description={
            universityBaseQuestions.length === 0 && activeUniversityProfile.status === 'planned'
              ? `${activeUniversityProfile.strategicRoleNote} Volte para a UFRR ou importe um pacote JSON oficial em Administração & Integridade.`
              : filters.trainingMode === 'revisao_erros' || filters.trainingMode === 'dificuldades'
                ? 'Responda questões no banco ou marque itens para revisar; suas lacunas reais aparecerão automaticamente neste modo.'
                : questions.length === 0
                  ? 'Ainda não há questões importadas neste banco. Importe cadernos na seção Meu Estudo.'
                  : 'Ajuste ou remova os filtros combinados para visualizar outras questões do acervo.'
          }
          action={
            universityBaseQuestions.length === 0 && selectedUniversity !== 'UFRR' ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => setSelectedUniversity('UFRR')}
                >
                  Voltar para UFRR
                </Button>
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => setActiveSection('meu-estudo')}
                >
                  Importar JSON
                </Button>
              </div>
            ) : activeFilterChips.length > 0 ? (
              <Button
                variant="primary"
                size="md"
                onClick={() => updateFilters(() => DEFAULT_FILTERS)}
              >
                Limpar todos os filtros
              </Button>
            ) : undefined
          }
        />
      ) : effectiveViewMode === 'list' ? (
        <div className="space-y-4">
          {/* Catalog List Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs tabular-nums text-[var(--text-secondary)]">
                Exibindo {pageStartIndex + 1}–{pageEndIndex} de{' '}
                <strong className="font-semibold text-[var(--text-primary)]">
                  {filteredQuestions.length}
                </strong>{' '}
                questões
              </span>

              <div className="w-44">
                <Select
                  ariaLabel="Questões por página"
                  value={String(pageSize)}
                  onChange={(val) => {
                    setPageSize(val === 'all' ? 'all' : (Number(val) as 30 | 90));
                    setListPage(1);
                  }}
                  options={[
                    { value: '30', label: '30 por página' },
                    { value: '90', label: '90 (1 prova)' },
                    { value: 'all', label: `Todas (${filteredQuestions.length})` },
                  ]}
                />
              </div>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  disabled={safeListPage <= 1}
                  onClick={() => setListPage((p) => Math.max(1, p - 1))}
                  aria-label="Página anterior"
                  className="min-h-[36px] min-w-[36px] rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] flex items-center justify-center disabled:opacity-35 hover:bg-[var(--bg-surface-alt)]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {paginationItems.map((item) =>
                  typeof item === 'number' ? (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setListPage(item)}
                      aria-current={item === safeListPage ? 'page' : undefined}
                      className={`min-h-[36px] min-w-[36px] px-2 rounded-lg font-mono text-xs font-medium tabular-nums transition-colors ${
                        item === safeListPage
                          ? 'bg-[var(--accent)] text-white'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)]'
                      }`}
                    >
                      {item}
                    </button>
                  ) : (
                    <span
                      key={item}
                      className="px-1.5 text-xs text-[var(--text-muted)] select-none"
                    >
                      …
                    </span>
                  )
                )}
                <button
                  type="button"
                  disabled={safeListPage >= totalPages}
                  onClick={() => setListPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Próxima página"
                  className="min-h-[36px] min-w-[36px] rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] flex items-center justify-center disabled:opacity-35 hover:bg-[var(--bg-surface-alt)]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Question Catalog Rows */}
          <div className="divide-y divide-[var(--border-hairline)] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
            {paginatedQuestions.map((q, localIdx) => {
              const absIdx = pageStartIndex + localIdx;
              const topicParts = getQuestionTopicParts(q);
              const flag = userFlags[q.id];
              const rec = latestRecordByQuestion.get(q.id);
              const previewText = formatStemPreview(q.stem);

              return (
                <article
                  key={q.id}
                  className="group p-4 sm:px-5 sm:py-4 hover:bg-[var(--bg-surface-alt)]/55 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                    <button
                      type="button"
                      onClick={() => openQuestionAt(absIdx)}
                      className="flex-1 min-w-0 text-left space-y-1.5 focus:outline-none"
                    >
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                          {q.originalCode}
                        </span>
                        <span className="text-[var(--border-strong)]">·</span>
                        <span className="font-medium text-[var(--accent-text)]">
                          {q.classification.subject}
                        </span>
                        {q.foreignLanguage && (
                          <>
                            <span className="text-[var(--border-strong)]">·</span>
                            <span className="font-medium text-[var(--text-secondary)]">
                              {q.foreignLanguage}
                            </span>
                          </>
                        )}
                        <span className="text-[var(--border-strong)]">·</span>
                        <span className="text-[var(--text-secondary)]">
                          {topicParts.topic}
                          {topicParts.subtopic ? ` › ${topicParts.subtopic}` : ''}
                        </span>
                        {q.graphics.length > 0 && (
                          <span
                            title="Contém imagem ou gráfico"
                            className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>Figura</span>
                          </span>
                        )}
                        {q.tableHtml && (
                          <span
                            title="Contém tabela"
                            className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]"
                          >
                            <Table2 className="w-3.5 h-3.5" />
                            <span>Tabela</span>
                          </span>
                        )}
                        {rec && (
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                              !rec.hasOfficialKey
                                ? 'text-[var(--text-muted)]'
                                : rec.isCorrect
                                  ? 'text-[var(--success)]'
                                  : 'text-[var(--error)]'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              {!rec.hasOfficialKey
                                ? 'Registrada'
                                : rec.isCorrect
                                  ? 'Acertada'
                                  : 'Errou anteriormente'}
                            </span>
                          </span>
                        )}
                        {resolutionsById[q.id] && (
                          <span
                            title="Resolução comentada e macete disponíveis"
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-text)]"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Resolução + Macete</span>
                          </span>
                        )}
                        {flag?.isFavorite && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--warning)]">
                            <Bookmark className="w-3.5 h-3.5 fill-current" />
                            <span>Favorita</span>
                          </span>
                        )}
                        {flag?.isFlaggedForReview && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--error)]">
                            <Flag className="w-3.5 h-3.5 fill-current" />
                            <span>Revisar</span>
                          </span>
                        )}
                      </div>

                      <p className="text-sm leading-relaxed text-[var(--text-secondary)] line-clamp-2">
                        {previewText}
                      </p>
                    </button>

                    <div className="flex items-center justify-end shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openQuestionAt(absIdx)}
                        className="group-hover:border-[var(--accent)] group-hover:text-[var(--accent-text)]"
                      >
                        Resolver
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Bottom Pagination Bar */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
              <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                Página {safeListPage} de {totalPages}
              </span>
              <div className="flex items-center gap-1 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safeListPage <= 1}
                  onClick={() => setListPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Anterior</span>
                </Button>
                {paginationItems.map((item) =>
                  typeof item === 'number' ? (
                    <button
                      key={`bottom-${item}`}
                      type="button"
                      onClick={() => setListPage(item)}
                      className={`min-h-[36px] min-w-[36px] px-2 rounded-lg font-mono text-xs font-medium tabular-nums transition-colors ${
                        item === safeListPage
                          ? 'bg-[var(--accent)] text-white'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)]'
                      }`}
                    >
                      {item}
                    </button>
                  ) : (
                    <span
                      key={`bottom-${item}`}
                      className="px-1.5 text-xs text-[var(--text-muted)] select-none"
                    >
                      …
                    </span>
                  )
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safeListPage >= totalPages}
                  onClick={() => setListPage((p) => Math.min(totalPages, p + 1))}
                >
                  <span>Próxima</span>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Reader Top Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <Button variant="outline" size="sm" onClick={backToCatalog}>
                <ArrowLeft className="w-4 h-4" />
                <span>Voltar ao catálogo ({filteredQuestions.length})</span>
              </Button>

              {questionHistoryStack.length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="back-to-previous-question-btn"
                  onClick={handleNavigateBackInHistory}
                  className="text-[var(--accent-text)]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Questão anterior</span>
                </Button>
              )}

              <div className="w-64 max-w-full">
                <Combobox
                  ariaLabel="Ir diretamente para questão filtrada"
                  searchPlaceholder="Buscar código ou disciplina..."
                  value={String(safeSelectedIndex)}
                  onChange={(val) => openQuestionAt(Number(val))}
                  options={filteredQuestions.map((q, idx) => ({
                    value: String(idx),
                    label: `${q.originalCode} — ${q.classification.subject}${
                      q.foreignLanguage ? ` (${q.foreignLanguage})` : ''
                    }`,
                  }))}
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={safeSelectedIndex === 0}
                onClick={() => openQuestionAt(Math.max(0, safeSelectedIndex - 1))}
                aria-label="Questão anterior"
                className="min-h-[38px] min-w-[38px] rounded-xl border border-[var(--border-hairline)] flex items-center justify-center disabled:opacity-35 hover:bg-[var(--bg-surface-alt)]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums text-[var(--text-secondary)] px-2">
                {safeSelectedIndex + 1}/{filteredQuestions.length}
              </span>
              <button
                type="button"
                disabled={safeSelectedIndex >= filteredQuestions.length - 1}
                onClick={() =>
                  openQuestionAt(
                    Math.min(filteredQuestions.length - 1, safeSelectedIndex + 1)
                  )
                }
                aria-label="Próxima questão"
                className="min-h-[38px] min-w-[38px] rounded-xl border border-[var(--border-hairline)] flex items-center justify-center disabled:opacity-35 hover:bg-[var(--bg-surface-alt)]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {currentQuestion && (
            <QuestionReader
              question={currentQuestion}
              sharedTexts={sharedTexts}
              mode="study"
              selectedLetter={draftSelections[currentQuestion.id]}
              isChecked={Boolean(checkedQuestions[currentQuestion.id])}
              isFavorite={Boolean(userFlags[currentQuestion.id]?.isFavorite)}
              isFlaggedForReview={Boolean(
                userFlags[currentQuestion.id]?.isFlaggedForReview
              )}
              scratchpadDoc={scratchpads[`q-note-${currentQuestion.id}`]}
              overlayDoc={scratchpads[`q-overlay-${currentQuestion.id}`]}
              defaultPalmRejection={palmRejectionDefault}
              onPalmRejectionChange={(enabled) => void setPalmRejectionDefault(enabled)}
              onSelectAlternative={handleSelectAlternative}
              onCheckAnswer={(ms) => void handleCheckAnswer(ms)}
              onToggleFavorite={() => void toggleFavorite(currentQuestion.id)}
              onToggleReviewFlag={() => void toggleReviewFlag(currentQuestion.id)}
              onSaveScratchpad={saveScratchpad}
              allowResolution={true}
              resolution={currentResolution}
              relatedMatches={currentRelatedMatches}
              onConsultResolution={handleConsultResolution}
              onNavigateToQuestion={handleNavigateToRelatedQuestion}
              selectedErrorCause={
                checkedRecordIds[currentQuestion.id]
                  ? questionRecords.find(
                      (r) => r.id === checkedRecordIds[currentQuestion.id]
                    )?.errorCauseTag
                  : undefined
              }
              onSelectErrorCause={
                checkedRecordIds[currentQuestion.id]
                  ? (tag) =>
                      void updateRecordErrorCause(
                        checkedRecordIds[currentQuestion.id],
                        tag
                      )
                  : undefined
              }
            />
          )}

          {/* Reader Bottom Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
            <Button
              variant="outline"
              size="md"
              disabled={safeSelectedIndex === 0}
              onClick={() => openQuestionAt(Math.max(0, safeSelectedIndex - 1))}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Questão anterior</span>
            </Button>

            <span className="hidden md:inline text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
              Atalhos: A–E selecionar · Enter confirmar · ←/→ navegar
            </span>

            <Button
              variant="primary"
              size="md"
              disabled={safeSelectedIndex >= filteredQuestions.length - 1}
              onClick={() =>
                openQuestionAt(
                  Math.min(filteredQuestions.length - 1, safeSelectedIndex + 1)
                )
              }
            >
              <span>Próxima questão</span>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
