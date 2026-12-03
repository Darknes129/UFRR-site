'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  Flag,
  FolderPlus,
  History,
  PenLine,
  Play,
  Smartphone,
  Star,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { PenCanvas } from './PenCanvas';
import { usePWA } from './PWAComponents';
import { ResolutionCoveragePanel } from './ResolutionCoveragePanel';
import {
  Button,
  Combobox,
  ConfirmDialog,
  EmptyState,
  SegmentedTabs,
  Select,
} from './ui';
import { validateImportPackage } from '@/lib/import-validator';
import { useStudy } from '@/lib/study-store';
import type {
  ImportPackageSchema,
  OfficialAnswerKeyPackage,
  StudyNotebook,
  ValidationReport,
} from '@/lib/types';
import type { BackupPayload } from '@/lib/db';

type MyStudyTab = 'revisao' | 'anotacoes' | 'cadernos' | 'historico' | 'dados';

export const MyStudyView: React.FC = () => {
  const {
    questions,
    exams,
    questionRecords,
    userFlags,
    scratchpads,
    notebooks,
    activeAttempt,
    palmRejectionDefault,
    setPalmRejectionDefault,
    saveScratchpad,
    saveNotebook,
    deleteNotebook,
    importValidatedPackage,
    applyOfficialAnswerKeys,
    exportBackup,
    importBackup,
    setActiveSection,
    setFocusedQuestionId,
    setFocusedNotebookId,
    setResumeAttemptId,
  } = useStudy();

  const { isStandalone, isInstallable, promptInstall } = usePWA();
  const [tab, setTab] = useState<MyStudyTab>('revisao');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  // Custom notebook creation state
  const [nbTitle, setNbTitle] = useState('');
  const [nbDesc, setNbDesc] = useState('');
  const [nbSubjectFilter, setNbSubjectFilter] = useState<string>('ALL');
  const [nbSearch, setNbSearch] = useState('');
  const [nbQuickPickId, setNbQuickPickId] = useState('');
  const [nbSelectedIds, setNbSelectedIds] = useState<string[]>([]);
  const [notebookPendingDelete, setNotebookPendingDelete] =
    useState<StudyNotebook | null>(null);

  // Backup & Import state (with explicit confirmation before overwriting)
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [pendingRestorePayload, setPendingRestorePayload] =
    useState<BackupPayload | null>(null);
  const [pendingRestoreFilename, setPendingRestoreFilename] =
    useState<string>('');
  const [restoreBusy, setRestoreBusy] = useState(false);

  const [importText, setImportText] = useState('');
  const [validationReport, setValidationReport] =
    useState<ValidationReport | null>(null);
  const [parsedPkg, setParsedPkg] = useState<ImportPackageSchema | null>(null);
  const [importStatusMsg, setImportStatusMsg] = useState<string | null>(null);
  const [answerKeyJson, setAnswerKeyJson] = useState('');
  const [answerKeyMsg, setAnswerKeyMsg] = useState<string | null>(null);
  const [answerKeyErr, setAnswerKeyErr] = useState<string | null>(null);

  const favoriteQuestions = useMemo(
    () => questions.filter((q) => userFlags[q.id]?.isFavorite),
    [questions, userFlags]
  );

  const reviewQuestions = useMemo(
    () => questions.filter((q) => userFlags[q.id]?.isFlaggedForReview),
    [questions, userFlags]
  );

  const wrongQuestions = useMemo(() => {
    const latest = new Map<string, boolean>();
    const asc = [...questionRecords].sort((a, b) =>
      a.answeredAt.localeCompare(b.answeredAt)
    );
    for (const r of asc) {
      if (r.hasOfficialKey === false) continue;
      latest.set(r.questionId, r.isCorrect);
    }
    return questions.filter((q) => latest.get(q.id) === false);
  }, [questionRecords, questions]);

  const subjectOptions = useMemo(() => {
    const subjects = Array.from(
      new Set(questions.map((q) => q.classification.subject))
    ).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    return [
      { value: 'ALL', label: 'Todas as disciplinas' },
      ...subjects.map((s) => ({ value: s, label: s })),
    ];
  }, [questions]);

  const filteredNotebookQuestions = useMemo(() => {
    const q = nbSearch.trim().toLowerCase();
    return questions
      .filter((item) => {
        if (
          nbSubjectFilter !== 'ALL' &&
          item.classification.subject !== nbSubjectFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          item.originalCode.toLowerCase().includes(q) ||
          item.classification.subject.toLowerCase().includes(q) ||
          item.classification.topic.toLowerCase().includes(q) ||
          item.stem.toLowerCase().includes(q)
        );
      })
      .slice(0, 80);
  }, [nbSearch, nbSubjectFilter, questions]);

  const quickPickOptions = useMemo(
    () =>
      questions.map((q) => ({
        value: q.id,
        label: `${q.originalCode} · ${q.classification.subject}`,
        hint: q.classification.topic,
      })),
    [questions]
  );

  const savedScratchpadList = useMemo(
    () =>
      Object.values(scratchpads)
        .filter((s) => s.strokes.length > 0)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [scratchpads]
  );

  const activeScratchpad = useMemo(
    () =>
      savedScratchpadList.find((s) => s.id === selectedNoteId) ??
      savedScratchpadList[0] ??
      null,
    [savedScratchpadList, selectedNoteId]
  );

  const openQuestionInBank = (questionId: string) => {
    setFocusedNotebookId(null);
    setFocusedQuestionId(questionId);
    setActiveSection('questoes');
  };

  const handleCreateNotebook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nbTitle.trim() || nbSelectedIds.length === 0) return;
    const now = new Date().toISOString();
    const nb: StudyNotebook = {
      id: `nb-${Date.now()}`,
      title: nbTitle.trim(),
      description:
        nbDesc.trim() || `${nbSelectedIds.length} questões selecionadas`,
      questionIds: nbSelectedIds,
      createdAt: now,
      updatedAt: now,
    };
    await saveNotebook(nb);
    setNbTitle('');
    setNbDesc('');
    setNbSelectedIds([]);
  };

  const handleConfirmDeleteNotebook = async () => {
    if (!notebookPendingDelete) return;
    await deleteNotebook(notebookPendingDelete.id);
    setNotebookPendingDelete(null);
  };

  const handleExportBackup = async () => {
    setBackupError(null);
    setBackupMessage(null);
    const payload = await exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ufrr-study-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage(
      `Backup exportado com ${payload.data.questionRecords.length} respostas e ${payload.data.scratchpads.length} anotações.`
    );
  };

  const handleSelectRestoreFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupError(null);
    setBackupMessage(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !parsed.data ||
        !Array.isArray(parsed.data.questionRecords)
      ) {
        throw new Error(
          'Arquivo de backup inválido. Selecione um arquivo .json exportado pelo UFRR Study.'
        );
      }
      setPendingRestorePayload(parsed);
      setPendingRestoreFilename(file.name);
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'Falha ao ler arquivo de backup.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestorePayload) return;
    setRestoreBusy(true);
    setBackupError(null);
    setBackupMessage(null);
    try {
      await importBackup(pendingRestorePayload);
      setBackupMessage(
        `Backup "${pendingRestoreFilename}" restaurado com sucesso neste dispositivo.`
      );
      setPendingRestorePayload(null);
      setPendingRestoreFilename('');
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'Falha ao restaurar arquivo de backup.'
      );
    } finally {
      setRestoreBusy(false);
    }
  };

  const handleValidateImport = (rawJson: string) => {
    setImportStatusMsg(null);
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      const report = validateImportPackage(parsed, questions, exams);
      setValidationReport(report);
      setParsedPkg(
        report.canImportWithWarnings ? (parsed as ImportPackageSchema) : null
      );
    } catch {
      setValidationReport(validateImportPackage(null, questions, exams));
      setParsedPkg(null);
    }
  };

  const handleUploadImportJson = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportText(text);
    handleValidateImport(text);
    e.target.value = '';
  };

  const handleCommitImport = async () => {
    if (!parsedPkg) return;
    await importValidatedPackage(parsedPkg);
    setImportStatusMsg(
      `Edição "${parsedPkg.exam.name}" importada/atualizada com sucesso no banco local.`
    );
    setValidationReport(null);
    setParsedPkg(null);
    setImportText('');
  };

  const handleUploadAnswerKeyJson = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setAnswerKeyJson(text);
    setAnswerKeyMsg(null);
    setAnswerKeyErr(null);
    e.target.value = '';
  };

  const handleApplyAnswerKeys = async () => {
    setAnswerKeyMsg(null);
    setAnswerKeyErr(null);
    try {
      const parsed = JSON.parse(answerKeyJson) as OfficialAnswerKeyPackage;
      if (
        !parsed ||
        parsed.schemaVersion !== '1.0' ||
        !parsed.examId ||
        !parsed.sourceDocumentName ||
        !Array.isArray(parsed.entries)
      ) {
        throw new Error(
          'JSON inválido. Esperado OfficialAnswerKeyPackage v1.0 com examId, sourceDocumentName e entries[].'
        );
      }
      const res = await applyOfficialAnswerKeys(parsed);
      setAnswerKeyMsg(
        `Gabarito aplicado: ${res.matchedCount} questões atualizadas, ${res.updatedRecordsCount} registros anteriores e ${res.updatedAttemptsCount} simulados recalculados.`
      );
      setAnswerKeyJson('');
    } catch (err) {
      setAnswerKeyErr(
        err instanceof Error ? err.message : 'Falha ao aplicar pacote de gabarito.'
      );
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-2 border-b border-[var(--border-hairline)]">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Meu Estudo
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Revisões pessoais, anotações manuscritas, cadernos, histórico e administração técnica do acervo.
          </p>
        </div>

        <div className="shrink-0">
          <SegmentedTabs<MyStudyTab>
            value={tab}
            onChange={setTab}
            ariaLabel="Seções de Meu Estudo"
            size="sm"
            items={[
              { value: 'revisao', label: 'Revisão' },
              {
                value: 'anotacoes',
                label: 'Anotações',
                count: savedScratchpadList.length,
              },
              {
                value: 'cadernos',
                label: 'Cadernos',
                count: notebooks.length,
              },
              {
                value: 'historico',
                label: 'Histórico',
                count: questionRecords.length,
              },
              { value: 'dados', label: 'Administração' },
            ]}
          />
        </div>
      </header>

      {/* Active Session Continuation Banner */}
      {activeAttempt && (
        <div className="rounded-2xl border border-[var(--accent)]/35 bg-[var(--accent-subtle)] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            <span className="font-semibold text-[var(--text-primary)]">
              Sessão anterior em andamento:
            </span>{' '}
            <span className="text-[var(--text-secondary)]">
              {activeAttempt.examName}
            </span>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setResumeAttemptId(activeAttempt.id);
              setActiveSection('simulados');
            }}
          >
            Continuar sessão
          </Button>
        </div>
      )}

      {/* TAB 1: REVISÃO (3-way queues: Favoritas, Erradas, Marcadas) */}
      {tab === 'revisao' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Favorites */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Star className="w-4 h-4 text-[var(--warning)]" />
                Favoritas
              </h2>
              <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                {favoriteQuestions.length}
              </span>
            </div>
            {favoriteQuestions.length === 0 ? (
              <EmptyState
                compact
                title="Sem favoritas"
                description="Marque questões no leitor com a estrela para acessá-las aqui."
              />
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {favoriteQuestions.map((q) => (
                  <li key={q.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {q.originalCode} · {q.classification.subject}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        {q.classification.topic}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openQuestionInBank(q.id)}
                      className="text-[var(--accent-text)]"
                    >
                      Abrir
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Wrong Questions */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <XCircle className="w-4 h-4 text-[var(--error)]" />
                Questões erradas
              </h2>
              <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                {wrongQuestions.length}
              </span>
            </div>
            {wrongQuestions.length === 0 ? (
              <EmptyState
                compact
                title="Sem erros recentes"
                description="Questões erradas no banco ou simulados aparecem aqui para revisão focada."
              />
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {wrongQuestions.map((q) => (
                  <li key={q.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {q.originalCode} · {q.classification.subject}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        {q.classification.topic}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openQuestionInBank(q.id)}
                      className="text-[var(--accent-text)]"
                    >
                      Refazer
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Flagged for Review */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Flag className="w-4 h-4 text-[var(--accent-text)]" />
                Marcadas para revisar
              </h2>
              <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                {reviewQuestions.length}
              </span>
            </div>
            {reviewQuestions.length === 0 ? (
              <EmptyState
                compact
                title="Sem marcações"
                description="Use a bandeira nas questões que merecem uma segunda leitura."
              />
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {reviewQuestions.map((q) => (
                  <li key={q.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {q.originalCode} · {q.classification.subject}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        {q.classification.topic}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openQuestionInBank(q.id)}
                      className="text-[var(--accent-text)]"
                    >
                      Revisar
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: ANOTAÇÕES MANUSCRITAS */}
      {tab === 'anotacoes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <PenLine className="w-4 h-4 text-[var(--accent-text)]" />
              Anotações salvas ({savedScratchpadList.length})
            </h2>
            {savedScratchpadList.length === 0 ? (
              <EmptyState
                compact
                title="Nenhuma anotação salva"
                description="Seus rascunhos com caneta nas questões, simulados ou folhas de redação aparecerão aqui."
              />
            ) : (
              <div className="space-y-2 max-h-[540px] overflow-y-auto pr-0.5">
                {savedScratchpadList.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => setSelectedNoteId(note.id)}
                    className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                      activeScratchpad?.id === note.id
                        ? 'border-[var(--accent)] bg-[var(--accent-subtle)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-alt)]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {note.title}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                      {note.strokes.length} traços ·{' '}
                      {new Intl.DateTimeFormat('pt-BR', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      }).format(new Date(note.updatedAt))}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </aside>

          <div className="lg:col-span-8">
            {activeScratchpad ? (
              activeScratchpad.scope === 'question-overlay' ? (
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[var(--accent-text)]">
                      Anotação diretamente sobre a questão
                    </p>
                    <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                      {activeScratchpad.title}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">
                      {activeScratchpad.strokes.length}{' '}
                      {activeScratchpad.strokes.length === 1 ? 'traço salvo' : 'traços salvos'}{' '}
                      · Atualizado em{' '}
                      {new Intl.DateTimeFormat('pt-BR', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      }).format(new Date(activeScratchpad.updatedAt))}
                    </p>
                  </div>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    Estes traços estão ancorados diretamente ao texto, às figuras e às alternativas originais desta questão. Abra a questão para visualizar ou continuar editando sobre o conteúdo original.
                  </p>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => openQuestionInBank(activeScratchpad.targetId)}
                  >
                    <Play className="w-4 h-4" />
                    <span>Abrir questão com anotações</span>
                  </Button>
                </div>
              ) : (
                <PenCanvas
                  docId={activeScratchpad.id}
                  scope={activeScratchpad.scope}
                  targetId={activeScratchpad.targetId}
                  title={activeScratchpad.title}
                  initialDoc={activeScratchpad}
                  lined={activeScratchpad.lined}
                  showZoomControls={activeScratchpad.scope === 'essay'}
                  defaultPalmRejection={palmRejectionDefault}
                  onPalmRejectionChange={(enabled) => void setPalmRejectionDefault(enabled)}
                  onSave={saveScratchpad}
                  minHeightClass="h-[520px]"
                  testId="mystudy-scratchpad-viewer"
                />
              )
            ) : (
              <EmptyState
                icon={<PenLine className="w-5 h-5" />}
                title="Selecione uma anotação"
                description="Escolha uma anotação na lista ao lado ou use o botão Desenhar em qualquer questão."
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CADERNOS PERSONALIZADOS */}
      {tab === 'cadernos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <FolderPlus className="w-4 h-4 text-[var(--accent-text)]" />
              Criar caderno personalizado
            </h2>
            <form onSubmit={(e) => void handleCreateNotebook(e)} className="space-y-4">
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">
                  Nome do caderno
                </span>
                <input
                  type="text"
                  required
                  value={nbTitle}
                  onChange={(e) => setNbTitle(e.target.value)}
                  placeholder="Ex.: Revisão Medicina — Bio & Quím"
                  className="w-full min-h-[42px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/55 px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">
                  Descrição (opcional)
                </span>
                <input
                  type="text"
                  value={nbDesc}
                  onChange={(e) => setNbDesc(e.target.value)}
                  placeholder="Objetivo ou foco da sessão"
                  className="w-full min-h-[42px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/55 px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                />
              </label>

              {/* Quick Combobox Picker across all 450 questions */}
              <div className="space-y-1.5">
                <Combobox
                  label="Adicionar questão rapidamente por busca"
                  value={nbQuickPickId}
                  onChange={(id) => {
                    if (!id) return;
                    setNbQuickPickId('');
                    setNbSelectedIds((prev) =>
                      prev.includes(id) ? prev : [...prev, id]
                    );
                  }}
                  options={quickPickOptions}
                  placeholder="Pesquisar código, disciplina ou assunto..."
                  searchPlaceholder="Ex.: UFRR 2025, Estequiometria, Genética..."
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums">
                    Selecionar em lote ({nbSelectedIds.length} marcadas)
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Exibindo até 80 resultados
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Select
                    value={nbSubjectFilter}
                    onChange={setNbSubjectFilter}
                    options={subjectOptions}
                    ariaLabel="Filtrar disciplina para o caderno"
                  />
                  <input
                    type="search"
                    value={nbSearch}
                    onChange={(e) => setNbSearch(e.target.value)}
                    placeholder="Filtrar texto..."
                    aria-label="Filtrar questões para o caderno"
                    className="w-full min-h-[42px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                  />
                </div>

                <div className="max-h-56 overflow-y-auto rounded-xl border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                  {filteredNotebookQuestions.length === 0 ? (
                    <p className="p-3 text-xs text-[var(--text-muted)]">
                      Nenhuma questão encontrada para esse filtro.
                    </p>
                  ) : (
                    filteredNotebookQuestions.map((q) => {
                      const checked = nbSelectedIds.includes(q.id);
                      return (
                        <label
                          key={q.id}
                          className="min-h-[42px] px-3 py-2 flex items-center gap-2.5 text-xs cursor-pointer hover:bg-[var(--bg-surface-alt)]/60"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setNbSelectedIds((prev) =>
                                checked
                                  ? prev.filter((id) => id !== q.id)
                                  : [...prev, q.id]
                              )
                            }
                            className="w-4 h-4 rounded accent-[var(--accent)]"
                          />
                          <span className="font-mono font-semibold text-[var(--text-primary)] shrink-0">
                            {q.originalCode}
                          </span>
                          <span className="text-[var(--text-secondary)] truncate">
                            {q.classification.subject} · {q.classification.topic}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={!nbTitle.trim() || nbSelectedIds.length === 0}
                className="w-full"
              >
                Salvar caderno personalizado
              </Button>
            </form>
          </section>

          <section className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-[var(--text-muted)]" />
              Meus cadernos ({notebooks.length})
            </h2>
            {notebooks.length === 0 ? (
              <EmptyState
                icon={<BookMarked className="w-5 h-5" />}
                title="Nenhum caderno personalizado"
                description="Monte cadernos misturando questões de diferentes disciplinas e assuntos para criar sessões personalizadas de revisão."
              />
            ) : (
              <div className="space-y-3">
                {notebooks.map((nb) => (
                  <article
                    key={nb.id}
                    className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                        {nb.title}
                      </h3>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                        {nb.description} · {nb.questionIds.length}{' '}
                        {nb.questionIds.length === 1 ? 'questão' : 'questões'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setFocusedNotebookId(nb.id);
                          setActiveSection('questoes');
                        }}
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Estudar caderno</span>
                      </Button>
                      <Button
                        variant="danger-outline"
                        size="sm"
                        onClick={() => setNotebookPendingDelete(nb)}
                        aria-label={`Excluir caderno ${nb.title}`}
                        className="px-2.5"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: HISTÓRICO DE RESPOSTAS */}
      {tab === 'historico' && (
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <History className="w-4 h-4 text-[var(--text-muted)]" />
              Histórico de respostas ({questionRecords.length})
            </h2>
            {questionRecords.length > 50 && (
              <span className="text-xs text-[var(--text-muted)] tabular-nums">
                Exibindo as 50 mais recentes
              </span>
            )}
          </div>

          {questionRecords.length === 0 ? (
            <EmptyState
              icon={<History className="w-5 h-5" />}
              title="Nenhuma resposta registrada"
              description="Seu histórico cronológico de respostas no Banco de Questões e Simulados aparecerá aqui."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[var(--border-hairline)]">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[var(--bg-surface-alt)] border-b border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
                    <th className="px-4 py-2.5 text-left font-medium">Data</th>
                    <th className="px-4 py-2.5 text-left font-medium">Disciplina / Assunto</th>
                    <th className="px-4 py-2.5 text-left font-medium">Origem</th>
                    <th className="px-4 py-2.5 text-right font-medium">Escolha</th>
                    <th className="px-4 py-2.5 text-right font-medium">Resultado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {questionRecords.slice(0, 50).map((r) => (
                    <tr
                      key={r.id}
                      className="hover:bg-[var(--bg-surface-alt)]/40 cursor-pointer"
                      onClick={() => openQuestionInBank(r.questionId)}
                    >
                      <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                        {new Intl.DateTimeFormat('pt-BR', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        }).format(new Date(r.answeredAt))}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="font-medium text-[var(--text-primary)]">
                          {r.subject}
                        </span>{' '}
                        <span className="text-xs text-[var(--text-muted)]">
                          · {r.topic}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[var(--text-muted)]">
                        {r.source === 'simulado' ? 'Simulado' : 'Banco'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                        {r.selectedLetter}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right text-xs font-medium whitespace-nowrap ${
                          r.hasOfficialKey === false
                            ? 'text-[var(--accent-text)]'
                            : r.isCorrect
                              ? 'text-[var(--success)]'
                              : 'text-[var(--error)]'
                        }`}
                      >
                        {r.hasOfficialKey === false
                          ? 'Gabarito pendente'
                          : r.wasAnnulled
                            ? 'Anulada'
                            : r.isCorrect
                              ? 'Acerto'
                              : 'Erro'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 5: ADMINISTRAÇÃO, INTEGRIDADE DO ACERVO, BACKUP & IMPORTAÇÃO */}
      {tab === 'dados' && (
        <div className="space-y-6">
          <ResolutionCoveragePanel />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Safe Backup Export + Separate Overwrite Restore */}
            <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5 text-[var(--accent-text)]" />
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Backup local e privacidade (IndexedDB)
                </h2>
              </div>

              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Como a plataforma funciona sem login, todos os seus simulados, estatísticas, cadernos e anotações manuscritas ficam salvos localmente no navegador deste dispositivo.
              </p>

              {/* Safe Non-Destructive Export */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/50 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Exportar cópia de segurança
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Baixa um arquivo .json com todas as respostas, anotações e cadernos.
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void handleExportBackup()}
                >
                  <Download className="w-4 h-4" />
                  <span>Exportar backup (.json)</span>
                </Button>
              </div>

              {/* Destructive Overwrite Restore — Visually Separated */}
              <div className="rounded-xl border border-[var(--error)]/30 bg-[var(--error-subtle)]/35 p-4 space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--error)] shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Restaurar backup completo (sobrescreve dados locais)
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                      Substitui o histórico, cadernos e anotações atuais deste navegador pelo conteúdo do arquivo escolhido. Confirmação obrigatória antes de aplicar.
                    </p>
                  </div>
                </div>

                <label className="min-h-[40px] px-4 rounded-xl border border-[var(--error)]/40 bg-[var(--bg-surface)] hover:bg-[var(--error-subtle)] text-xs font-medium text-[var(--error)] inline-flex items-center gap-2 cursor-pointer transition-colors">
                  <Upload className="w-4 h-4" />
                  <span>Selecionar backup para restaurar...</span>
                  <input
                    type="file"
                    accept="application/json"
                    onChange={(e) => void handleSelectRestoreFile(e)}
                    className="sr-only"
                  />
                </label>
              </div>

              {backupMessage && (
                <p className="text-xs text-[var(--success)] font-medium">
                  {backupMessage}
                </p>
              )}
              {backupError && (
                <p className="text-xs text-[var(--error)] font-medium">
                  {backupError}
                </p>
              )}
            </section>

            {/* PWA & Fullscreen Guide for Xiaomi Pad 8 / Android */}
            <section
              data-testid="pwa-device-card"
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-[var(--accent-text)]" />
                  <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                    Aplicativo PWA e Tela Cheia (Xiaomi Pad 8)
                  </h2>
                </div>
                <span className="text-[11px] font-medium px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)] text-[var(--text-secondary)]">
                  {isStandalone ? 'Modo aplicativo ativo' : 'Modo navegador'}
                </span>
              </div>

              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                No navegador, o botão <strong>Tela cheia</strong> no topo solicita a ocultação da barra de URL via Fullscreen API. Para abrir diretamente sem barra de endereço como aplicativo independente:
              </p>

              <ol className="space-y-1.5 text-xs text-[var(--text-secondary)] leading-relaxed list-decimal list-inside">
                <li>Toque no menu do navegador (⋮) no Xiaomi Pad 8.</li>
                <li>
                  Escolha <strong>Instalar aplicativo</strong> ou{' '}
                  <strong>Adicionar à tela inicial</strong>.
                </li>
                <li>Abra o UFRR Study pelo ícone criado na tela inicial.</li>
              </ol>

              {!isStandalone && isInstallable && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void promptInstall()}
                >
                  <Download className="w-4 h-4" />
                  <span>Instalar aplicativo agora</span>
                </Button>
              )}
            </section>
          </div>

          {/* Phase 2 Import & Integrity Validator */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <FileJson className="w-5 h-5 text-[var(--accent-text)]" />
                  Importação e Validação de Provas (JSON)
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Valida esquema JSON v1.0, integridade A–E, textos compartilhados, recursos gráficos, gabaritos, duplicatas e atualização de edições existentes.
                </p>
              </div>

              <label className="min-h-[40px] px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-alt)] text-xs font-medium text-[var(--text-primary)] flex items-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-[var(--text-muted)]" />
                Selecionar pacote JSON
                <input
                  type="file"
                  accept="application/json"
                  onChange={(e) => void handleUploadImportJson(e)}
                  className="sr-only"
                />
              </label>
            </div>

            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              rows={6}
              placeholder='Cole aqui um pacote estruturado conforme ImportPackageSchema v1.0 ({ "schemaVersion": "1.0", "exam": ..., "provenance": ..., "questions": [...] })'
              aria-label="JSON do pacote de importação da prova"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/55 p-3.5 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />

            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                size="md"
                disabled={!importText.trim()}
                onClick={() => handleValidateImport(importText)}
              >
                Validar integridade do pacote
              </Button>

              {parsedPkg && validationReport?.canImportWithWarnings && (
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => void handleCommitImport()}
                  className="border-[var(--success)]/45 bg-[var(--success-subtle)] text-[var(--success)]"
                >
                  Confirmar importação no dispositivo
                </Button>
              )}
            </div>

            {importStatusMsg && (
              <div className="rounded-xl bg-[var(--success-subtle)] border border-[var(--success)]/35 p-4 text-xs font-medium text-[var(--success)]">
                {importStatusMsg}
              </div>
            )}

            {validationReport && (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/55 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    {validationReport.validForRealSimulation ? (
                      <>
                        <CheckCircle2 className="w-5 h-5 text-[var(--success)]" />
                        <span className="text-[var(--success)]">
                          Apto para Simulado Realista
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-5 h-5 text-[var(--warning)]" />
                        <span className="text-[var(--warning)]">
                          {validationReport.canImportWithWarnings
                            ? 'Importável com pendências (bloqueado para Simulado Realista)'
                            : 'Erros críticos impedem a importação'}
                        </span>
                      </>
                    )}
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                    {validationReport.summary.parsedQuestions}/
                    {validationReport.summary.expectedQuestions} questões ·{' '}
                    {validationReport.duplicates.length} duplicatas
                  </span>
                </div>

                {validationReport.errors.length > 0 && (
                  <ul className="space-y-1 text-xs text-[var(--error)]">
                    {validationReport.errors.map((err, i) => (
                      <li key={i}>
                        [Erro · {err.code}] {err.message}
                      </li>
                    ))}
                  </ul>
                )}

                {validationReport.warnings.length > 0 && (
                  <ul className="space-y-1 text-xs text-[var(--warning)]">
                    {validationReport.warnings.map((w, i) => (
                      <li key={i}>
                        [Aviso · {w.code}] {w.message}
                      </li>
                    ))}
                  </ul>
                )}

                {validationReport.incompleteQuestions.length > 0 && (
                  <p className="text-xs text-[var(--text-secondary)]">
                    Questões incompletas:{' '}
                    {validationReport.incompleteQuestions
                      .map((iq) => `Q${iq.questionNumber} (${iq.missingFields.join(', ')})`)
                      .join(' · ')}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Official Answer Key Batch Linking */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-[var(--accent-text)]" />
                  Vincular Gabarito Oficial (JSON)
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Aplica um gabarito oficial definitivo a uma edição já carregada e recalcula retroativamente suas respostas e simulados anteriores.
                </p>
              </div>
              <label className="min-h-[40px] px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-alt)] text-xs font-medium text-[var(--text-primary)] flex items-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-[var(--text-muted)]" />
                Selecionar gabarito JSON
                <input
                  type="file"
                  accept="application/json"
                  onChange={(e) => void handleUploadAnswerKeyJson(e)}
                  className="sr-only"
                />
              </label>
            </div>

            <textarea
              value={answerKeyJson}
              onChange={(e) => setAnswerKeyJson(e.target.value)}
              rows={4}
              placeholder='{ "schemaVersion": "1.0", "examId": "ufrr-integral-2026", "sourceDocumentName": "Gabarito Definitivo UFRR 2026.pdf", "entries": [{ "originalNumber": 1, "correctLetter": "C" }] }'
              aria-label="JSON do pacote de gabarito oficial"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/55 p-3.5 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />

            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                size="md"
                disabled={!answerKeyJson.trim()}
                onClick={() => void handleApplyAnswerKeys()}
              >
                Vincular gabarito e recalcular desempenho
              </Button>
            </div>

            {answerKeyMsg && (
              <div className="rounded-xl bg-[var(--success-subtle)] border border-[var(--success)]/35 p-4 text-xs font-medium text-[var(--success)]">
                {answerKeyMsg}
              </div>
            )}
            {answerKeyErr && (
              <div className="rounded-xl bg-[var(--error-subtle)] border border-[var(--error)]/35 p-4 text-xs font-medium text-[var(--error)]">
                {answerKeyErr}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Confirmation Dialogs (Notebook Delete & Destructive Backup Restore) */}
      <ConfirmDialog
        open={Boolean(notebookPendingDelete)}
        onClose={() => setNotebookPendingDelete(null)}
        onConfirm={handleConfirmDeleteNotebook}
        tone="danger"
        title="Excluir caderno personalizado?"
        description={
          notebookPendingDelete
            ? `O caderno "${notebookPendingDelete.title}" (${notebookPendingDelete.questionIds.length} questões) será removido. As questões originais do banco e seu histórico de respostas permanecem intactos.`
            : ''
        }
        confirmLabel="Excluir caderno"
        cancelLabel="Cancelar"
      />

      <ConfirmDialog
        open={Boolean(pendingRestorePayload)}
        onClose={() => {
          if (!restoreBusy) {
            setPendingRestorePayload(null);
            setPendingRestoreFilename('');
          }
        }}
        onConfirm={handleConfirmRestore}
        tone="danger"
        busy={restoreBusy}
        title="Sobrescrever todos os dados locais?"
        description={
          pendingRestorePayload
            ? `O arquivo "${pendingRestoreFilename}" contém ${pendingRestorePayload.data.questionRecords.length} respostas, ${pendingRestorePayload.data.scratchpads?.length ?? 0} anotações e ${pendingRestorePayload.data.notebooks?.length ?? 0} cadernos. Confirmar substituirá os dados atuais deste dispositivo.`
            : ''
        }
        confirmLabel="Sim, restaurar e sobrescrever"
        cancelLabel="Cancelar"
      />
    </div>
  );
};
