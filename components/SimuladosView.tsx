'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Globe,
  Layers,
  Lock,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import { ExamRunner } from './ExamRunner';
import {
  canStartRealExam,
  formatStudyTimeHuman,
  getQuestionsForAttempt,
} from '@/lib/engine';
import { scoreAttemptWithResolutions } from '@/lib/resolutions';
import { useStudy } from '@/lib/study-store';
import {
  UNIVERSITY_PROFILES,
  getHistoricalTierLabel,
  resolveExamHistoricalTier,
} from '@/lib/university-config';
import type {
  ExamEdition,
  ForeignLanguageOption,
  HistoricalTier,
  SimulationMode,
  UniversityId,
} from '@/lib/types';
import { Button, EmptyState, SectionHeader, SegmentedTabs, Select } from './ui';

const LANGUAGE_OPTIONS: ForeignLanguageOption[] = [
  'Inglês',
  'Espanhol',
  'Francês',
];

const UNIVERSITY_IDS: UniversityId[] = ['UFRR', 'UNEMAT', 'UEMA'];

export const SimuladosView: React.FC = () => {
  const {
    exams,
    questions,
    sharedTexts,
    attempts,
    activeAttempt,
    resumeAttemptId,
    setResumeAttemptId,
    userFlags,
    scratchpads,
    palmRejectionDefault,
    setPalmRejectionDefault,
    startExamAttempt,
    updateAttemptState,
    finalizeAttempt,
    toggleFavorite,
    saveScratchpad,
    resolutionsById,
    resolutionCoverage,
    questionRecords,
    markAttemptResolutionConsulted,
    setFocusedQuestionId,
    setActiveSection,
    selectedUniversity,
    setSelectedUniversity,
  } = useStudy();

  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [selectedMode, setSelectedMode] = useState<SimulationMode>('real');
  const [selectedLanguage, setSelectedLanguage] =
    useState<ForeignLanguageOption>('Inglês');
  const [treinoMinutes, setTreinoMinutes] = useState<number>(60);
  const [tierFilter, setTierFilter] = useState<'all' | HistoricalTier>('all');
  const [yearFilter, setYearFilter] = useState<string>('Todos');
  const [modalityFilter, setModalityFilter] = useState<string>('Todas');
  const [runnerAttemptId, setRunnerAttemptId] = useState<string | null>(null);

  const activeOrFocusedAttempt = useMemo(() => {
    const targetId = runnerAttemptId ?? resumeAttemptId;
    if (!targetId) return null;
    return attempts.find((a) => a.id === targetId) ?? null;
  }, [attempts, resumeAttemptId, runnerAttemptId]);

  const universityExams = useMemo(() => {
    return exams.filter((e) => (e.universityId ?? 'UFRR') === selectedUniversity);
  }, [exams, selectedUniversity]);

  const years = useMemo(() => {
    const set = new Set(universityExams.map((e) => e.year));
    return Array.from(set).sort((a, b) => b - a);
  }, [universityExams]);

  const modalities = useMemo(() => {
    const set = new Set(universityExams.map((e) => e.modality));
    return Array.from(set);
  }, [universityExams]);

  const filteredExams = useMemo(() => {
    return universityExams.filter((e) => {
      const tier = e.historicalTier ?? resolveExamHistoricalTier(e.year);
      if (tierFilter !== 'all' && tier !== tierFilter) return false;
      if (yearFilter !== 'Todos' && String(e.year) !== yearFilter) return false;
      if (modalityFilter !== 'Todas' && e.modality !== modalityFilter)
        return false;
      return true;
    });
  }, [modalityFilter, tierFilter, universityExams, yearFilter]);

  const selectedExam = useMemo(
    () => exams.find((e) => e.id === selectedExamId) ?? null,
    [exams, selectedExamId]
  );

  // If an attempt is currently open in the runner, render ExamRunner exclusively
  if (activeOrFocusedAttempt) {
    const runnerExam = exams.find((e) => e.id === activeOrFocusedAttempt.examId);
    if (runnerExam) {
      const examQuestions = getQuestionsForAttempt(
        questions,
        runnerExam.id,
        activeOrFocusedAttempt.selectedLanguage ?? 'Inglês'
      );
      return (
        <ExamRunner
          exam={runnerExam}
          examQuestions={examQuestions}
          allQuestions={questions}
          sharedTexts={sharedTexts}
          attempt={activeOrFocusedAttempt}
          userFlags={userFlags}
          scratchpads={scratchpads}
          resolutionsById={resolutionsById}
          userRecords={questionRecords}
          defaultPalmRejection={palmRejectionDefault}
          onPalmRejectionChange={(enabled) =>
            void setPalmRejectionDefault(enabled)
          }
          onUpdateAttempt={updateAttemptState}
          onFinalizeAttempt={finalizeAttempt}
          onToggleFavorite={toggleFavorite}
          onSaveScratchpad={saveScratchpad}
          onMarkResolutionConsulted={markAttemptResolutionConsulted}
          onOpenBankQuestion={(questionId) => {
            setRunnerAttemptId(null);
            setResumeAttemptId(null);
            setFocusedQuestionId(questionId);
            setActiveSection('questoes');
          }}
          onExitRunner={() => {
            setRunnerAttemptId(null);
            setResumeAttemptId(null);
          }}
        />
      );
    }
  }

  const getExamCoverageSummary = (exam: ExamEdition) => {
    const loadedCount = questions.filter((q) => q.examId === exam.id).length;
    const cov = resolutionCoverage.byEdition.find((b) => b.examId === exam.id);
    if (!cov) {
      return {
        loadedCount,
        verifiedCount: 0,
        officialCount: 0,
        annulledCount: 0,
        pendingCount: loadedCount,
      };
    }
    const verifiedCount =
      cov.officialDefinitive +
      cov.officialPreliminary +
      cov.verifiedIndependent +
      cov.annulled +
      cov.divergences;
    return {
      loadedCount,
      verifiedCount,
      officialCount: cov.officialDefinitive + cov.officialPreliminary,
      annulledCount: cov.annulled,
      pendingCount: cov.pending,
    };
  };

  const getExamStats = (exam: ExamEdition) => {
    const examAttempts = attempts.filter((a) => a.examId === exam.id);
    const completed = examAttempts.filter(
      (a) => a.status === 'completed' || a.status === 'expired'
    );
    const inProgress = examAttempts.find((a) => a.status === 'in_progress');
    const best = completed.reduce<number | null>((max, a) => {
      const attQuestions = getQuestionsForAttempt(
        questions,
        exam.id,
        a.selectedLanguage ?? 'Inglês'
      );
      const live = scoreAttemptWithResolutions(
        a.answers,
        attQuestions,
        resolutionsById
      );
      if (live.gradedCount === 0) return max;
      return max === null
        ? live.accuracyPercent
        : Math.max(max, live.accuracyPercent);
    }, null);
    const lastAttempt = examAttempts[0];
    return {
      statusLabel: inProgress
        ? 'Em andamento'
        : completed.length > 0
          ? `Realizado (${completed.length}×)`
          : 'Não iniciado',
      bestScore: best,
      lastDate: lastAttempt
        ? new Intl.DateTimeFormat('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
          }).format(new Date(lastAttempt.startedAt))
        : null,
      inProgress,
      completed,
    };
  };

  // Exam Detail Screen
  if (selectedExam) {
    const hasLanguageTracks = questions.some(
      (q) => q.examId === selectedExam.id && Boolean(q.foreignLanguage)
    );
    const examQuestionsCount = getQuestionsForAttempt(
      questions,
      selectedExam.id,
      selectedLanguage
    ).length;
    const realEligibility = canStartRealExam(selectedExam, examQuestionsCount);
    const stats = getExamStats(selectedExam);
    const coverage = getExamCoverageSummary(selectedExam);
    const canStartTreino = examQuestionsCount > 0;
    const tier =
      selectedExam.historicalTier ??
      resolveExamHistoricalTier(selectedExam.year);

    const handleLaunch = async () => {
      if (selectedMode === 'real' && !realEligibility.allowed) return;
      if (selectedMode === 'treino' && !canStartTreino) return;
      const created = await startExamAttempt(
        selectedExam,
        selectedMode,
        selectedMode === 'treino' ? treinoMinutes : undefined,
        selectedLanguage
      );
      setRunnerAttemptId(created.id);
    };

    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setSelectedExamId(null)}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar ao catálogo de simulados</span>
        </Button>

        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
          <div className="space-y-2 border-b border-[var(--border-hairline)] pb-5">
            <p className="text-xs font-medium text-[var(--accent-text)]">
              {selectedExam.universityId ?? 'UFRR'} · {selectedExam.edition} ·{' '}
              {selectedExam.modality} · {getHistoricalTierLabel(tier)}
            </p>
            <h1 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              {selectedExam.name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-[var(--text-secondary)] tabular-nums">
              <span>
                {selectedExam.totalQuestions} questões aplicadas (63 gerais + 9 de idioma)
              </span>
              <span aria-hidden="true">·</span>
              <span>{coverage.loadedCount} questões no acervo</span>
              <span aria-hidden="true">·</span>
              <span>
                Duração oficial:{' '}
                {formatStudyTimeHuman(selectedExam.officialDurationSeconds)}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {selectedExam.hasEssay
                  ? 'Inclui Redação (Tema 1 e Tema 2)'
                  : 'Sem redação'}
              </span>
            </div>
          </div>

          {!realEligibility.allowed ? (
            <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-subtle)] p-4 flex items-start gap-3">
              <Lock className="w-5 h-5 text-[var(--warning)] shrink-0 mt-0.5" />
              <div className="space-y-1 text-sm">
                <p className="font-semibold text-[var(--text-primary)]">
                  Prova oficial aguardando importação
                </p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {realEligibility.reason}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/60 p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[var(--success)] shrink-0 mt-0.5" />
              <div className="space-y-1 text-sm">
                <p className="font-semibold text-[var(--text-primary)] tabular-nums">
                  Caderno completo pronto · {coverage.verifiedCount}/
                  {coverage.loadedCount} questões com resolução revisada ou gabarito
                </p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Ao finalizar o simulado, a correção considera{' '}
                  {coverage.officialCount > 0
                    ? `${coverage.officialCount} com gabarito oficial/preliminar vinculado e `
                    : ''}
                  resoluções independentes revisadas
                  {coverage.pendingCount > 0
                    ? `, restando ${coverage.pendingCount} ${coverage.pendingCount === 1 ? 'questão' : 'questões'} em verificação`
                    : ''}
                  . Para vincular gabarito oficial em lote, acesse Meu Estudo → Administração &amp; Integridade.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Regras da edição
              </h2>
              <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
                {selectedExam.rulesSummary.map((rule, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {idx + 1}. {rule}
                  </li>
                ))}
              </ul>
              {selectedExam.scoringRulesNote && (
                <p className="text-xs text-[var(--text-muted)] pt-1">
                  {selectedExam.scoringRulesNote}
                </p>
              )}
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Distribuição na prova aplicada ({selectedExam.totalQuestions} Q)
              </h2>
              <div className="rounded-xl border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                {selectedExam.subjectBreakdown.map((sb) => (
                  <div
                    key={sb.subject}
                    className="px-3.5 py-2 flex items-center justify-between text-xs"
                  >
                    <span className="font-medium text-[var(--text-primary)]">
                      {sb.subject}
                    </span>
                    <span className="tabular-nums text-[var(--text-muted)]">
                      {sb.questionCount}{' '}
                      {sb.questionCount === 1 ? 'questão' : 'questões'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {hasLanguageTracks && (
            <div className="pt-4 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-xs">
                <Globe className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    Língua Estrangeira (Questões 64 a 72)
                  </p>
                  <p className="text-[var(--text-muted)]">
                    Selecione o idioma aplicado nesta tentativa de simulado.
                  </p>
                </div>
              </div>

              <SegmentedTabs
                roleMode="radiogroup"
                ariaLabel="Selecionar idioma da prova de Língua Estrangeira"
                value={selectedLanguage}
                onChange={(v) => setSelectedLanguage(v)}
                items={LANGUAGE_OPTIONS.map((lang) => ({
                  value: lang,
                  label: lang,
                }))}
              />
            </div>
          )}

          <div className="pt-4 border-t border-[var(--border-hairline)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <SegmentedTabs
                roleMode="radiogroup"
                ariaLabel="Selecionar modo do simulado"
                value={selectedMode}
                onChange={(v) => setSelectedMode(v)}
                items={[
                  { value: 'real', label: 'Simulado Realista' },
                  { value: 'treino', label: 'Modo Treino (flexível)' },
                ]}
              />

              {selectedMode === 'treino' && (
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <SlidersHorizontal className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Tempo referência (min):</span>
                  <input
                    type="number"
                    min={10}
                    max={360}
                    value={treinoMinutes}
                    onChange={(e) =>
                      setTreinoMinutes(Math.max(10, Number(e.target.value) || 60))
                    }
                    className="w-20 min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                  />
                </label>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-[var(--text-muted)] max-w-lg leading-relaxed">
                {selectedMode === 'real'
                  ? 'Cronômetro regressivo sem pausa e término persistido. Ao encerrar o prazo, a prova é finalizada automaticamente.'
                  : 'Permite pausar o cronômetro e ajustar o ritmo de resolução sem perder seu rascunho.'}
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                {stats.inProgress && (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => setRunnerAttemptId(stats.inProgress!.id)}
                    className="border-[var(--accent)]/50 text-[var(--accent-text)]"
                  >
                    Retomar tentativa em curso
                  </Button>
                )}

                <Button
                  variant="primary"
                  size="lg"
                  disabled={
                    selectedMode === 'real'
                      ? !realEligibility.allowed
                      : !canStartTreino
                  }
                  onClick={() => void handleLaunch()}
                >
                  <Play className="w-4 h-4" />
                  <span>Iniciar simulado</span>
                </Button>
              </div>
            </div>
          </div>

          {stats.completed.length > 0 && (
            <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3">
              <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Tentativas anteriores nesta edição
              </h2>
              <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)]">
                {stats.completed.map((att) => {
                  const attQuestions = getQuestionsForAttempt(
                    questions,
                    selectedExam.id,
                    att.selectedLanguage ?? 'Inglês'
                  );
                  const live = scoreAttemptWithResolutions(
                    att.answers,
                    attQuestions,
                    resolutionsById
                  );
                  const isPending = live.gradedCount === 0;
                  return (
                    <div
                      key={att.id}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[var(--text-primary)]">
                          {att.mode === 'real' ? 'Modo Realista' : 'Modo Treino'}
                          {att.selectedLanguage ? ` · ${att.selectedLanguage}` : ''} ·{' '}
                          {new Intl.DateTimeFormat('pt-BR', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          }).format(new Date(att.finishedAt ?? att.startedAt))}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] tabular-nums mt-0.5">
                          {isPending
                            ? `${live.answeredCount}/${live.totalQuestions} respondidas (em verificação)`
                            : `${live.correctCount}/${live.gradedCount} acertos (${live.accuracyPercent}%)`}
                          {' · '}
                          <span className="font-mono">
                            {formatStudyTimeHuman(att.elapsedSeconds)}
                          </span>
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setRunnerAttemptId(att.id)}
                        className="text-[var(--accent-text)]"
                      >
                        Ver resultado
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    );
  }

  const activeProfile = UNIVERSITY_PROFILES[selectedUniversity];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <SectionHeader
        eyebrow="Catálogo de provas oficiais"
        title={`Simulados e Provas · ${activeProfile.shortName}`}
        description={activeProfile.strategicRoleNote}
        actions={
          <SegmentedTabs
            ariaLabel="Selecionar banca universitária"
            value={selectedUniversity}
            onChange={(v) => {
              setSelectedUniversity(v as UniversityId);
              setYearFilter('Todos');
              setModalityFilter('Todas');
              setTierFilter('all');
            }}
            items={UNIVERSITY_IDS.map((uId) => {
              const prof = UNIVERSITY_PROFILES[uId];
              const count = exams.filter(
                (e) => (e.universityId ?? 'UFRR') === uId
              ).length;
              return {
                value: uId,
                label:
                  count > 0
                    ? `${prof.shortName} (${count})`
                    : `${prof.shortName} · Previsto`,
              };
            })}
          />
        }
      />

      {/* Active In-Progress Banner */}
      {activeAttempt && (
        <div className="rounded-2xl border border-[var(--accent)]/35 bg-[var(--accent-subtle)] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-[var(--accent-text)]">
              Tentativa em andamento recuperada
            </p>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {activeAttempt.examName} (
              {activeAttempt.mode === 'real' ? 'Modo Realista' : 'Modo Treino'}
              {activeAttempt.selectedLanguage
                ? ` · ${activeAttempt.selectedLanguage}`
                : ''}
              )
            </p>
          </div>
          <Button
            variant="primary"
            size="md"
            onClick={() => setRunnerAttemptId(activeAttempt.id)}
          >
            Retomar prova agora
          </Button>
        </div>
      )}

      {/* Honest Roadmap State for Planned Universities (UNEMAT / UEMA) */}
      {universityExams.length === 0 ? (
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <Layers className="w-5 h-5 text-[var(--accent-text)] shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                {activeProfile.fullName} — Aguardando importação oficial
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                {activeProfile.plannedPeriodLabel}. Nenhuma prova falsa é exibida aqui: regras específicas de caderno, pesos e gabaritos serão habilitados somente após a importação de pacotes JSON oficiais validados.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              variant="primary"
              size="md"
              onClick={() => setSelectedUniversity('UFRR')}
            >
              <span>Voltar às provas ativas da UFRR</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="md"
              onClick={() => setActiveSection('meu-estudo')}
            >
              <span>Importar pacote em Administração</span>
            </Button>
          </div>
        </section>
      ) : (
        <>
          {/* Filter Controls Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <SegmentedTabs
              ariaLabel="Filtrar por bloco histórico"
              value={tierFilter}
              onChange={(v) => setTierFilter(v as 'all' | HistoricalTier)}
              items={[
                { value: 'all', label: `Todas (${universityExams.length})` },
                { value: 'nucleo_obrigatorio', label: 'Núcleo 2020–2027' },
                { value: 'complementar', label: 'Complementares' },
              ]}
            />

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="w-36">
                <Select
                  ariaLabel="Filtrar simulados por ano"
                  value={yearFilter}
                  onChange={setYearFilter}
                  options={[
                    { value: 'Todos', label: 'Todos os anos' },
                    ...years.map((y) => ({
                      value: String(y),
                      label: `Ano ${y}`,
                    })),
                  ]}
                />
              </div>

              <div className="w-48">
                <Select
                  ariaLabel="Filtrar simulados por modalidade"
                  value={modalityFilter}
                  onChange={setModalityFilter}
                  align="right"
                  options={[
                    { value: 'Todas', label: 'Todas as modalidades' },
                    ...modalities.map((m) => ({ value: m, label: m })),
                  ]}
                />
              </div>
            </div>
          </div>

          {/* Scalable Editorial Rows (designed for 5–33+ editions cleanly) */}
          {filteredExams.length === 0 ? (
            <EmptyState
              title="Nenhuma edição corresponde ao filtro selecionado"
              description="Ajuste o bloco histórico, ano ou modalidade para visualizar as provas disponíveis."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setYearFilter('Todos');
                    setModalityFilter('Todas');
                    setTierFilter('all');
                  }}
                >
                  Limpar filtros
                </Button>
              }
            />
          ) : (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
              <div className="hidden md:grid grid-cols-12 gap-4 px-5 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/50 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                <div className="col-span-4">Edição</div>
                <div className="col-span-3">Estrutura</div>
                <div className="col-span-3">Verificação &amp; status</div>
                <div className="col-span-2 text-right">Ação</div>
              </div>

              <ul className="divide-y divide-[var(--border-hairline)]">
                {filteredExams.map((exam) => {
                  const stats = getExamStats(exam);
                  const coverage = getExamCoverageSummary(exam);
                  const isReadyForReal =
                    exam.importStatus === 'validated' ||
                    exam.importStatus === 'demo_fixture';
                  const tier =
                    exam.historicalTier ?? resolveExamHistoricalTier(exam.year);

                  return (
                    <li
                      key={exam.id}
                      className="px-5 py-4 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-center hover:bg-[var(--bg-surface-alt)]/35 transition-colors"
                    >
                      {/* Edition + Modality */}
                      <div className="md:col-span-4 min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                          <span>
                            {exam.universityId ?? 'UFRR'} · {exam.year}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{exam.modality}</span>
                        </div>
                        <h2 className="font-display text-base font-semibold text-[var(--text-primary)] truncate">
                          {exam.name}
                        </h2>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {getHistoricalTierLabel(tier)}
                        </p>
                      </div>

                      {/* Structure */}
                      <div className="md:col-span-3 text-xs text-[var(--text-secondary)] space-y-1 tabular-nums">
                        <p>
                          <span className="font-medium text-[var(--text-primary)]">
                            {exam.totalQuestions} aplicadas
                          </span>{' '}
                          ({coverage.loadedCount} acervo)
                        </p>
                        <p className="text-[var(--text-muted)]">
                          <span className="font-mono">
                            {formatStudyTimeHuman(exam.officialDurationSeconds)}
                          </span>{' '}
                          · {exam.hasEssay ? 'Com redação' : 'Objetiva'}
                        </p>
                      </div>

                      {/* Coverage & User Status */}
                      <div className="md:col-span-3 text-xs space-y-1 tabular-nums">
                        <p className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                          {isReadyForReal ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)] shrink-0" />
                              <span>
                                {coverage.verifiedCount}/{coverage.loadedCount} revisadas
                                {coverage.pendingCount > 0
                                  ? ` · ${coverage.pendingCount} pendentes`
                                  : ''}
                              </span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5 text-[var(--warning)] shrink-0" />
                              <span>Aguardando importação</span>
                            </>
                          )}
                        </p>
                        <p
                          className={
                            stats.inProgress
                              ? 'text-[var(--accent-text)] font-medium'
                              : stats.completed.length > 0
                                ? 'text-[var(--success)] font-medium'
                                : 'text-[var(--text-muted)]'
                          }
                        >
                          {stats.statusLabel}
                          {stats.bestScore !== null
                            ? ` · Melhor: ${stats.bestScore}%`
                            : ''}
                        </p>
                      </div>

                      {/* Action */}
                      <div className="md:col-span-2 flex md:justify-end">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setSelectedExamId(exam.id)}
                        >
                          <span>Abrir</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
};
