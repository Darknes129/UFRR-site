'use client';

import React, { useMemo, useState } from 'react';
import {
  FileText,
  Keyboard,
  PenTool,
  Plus,
  Sparkles,
} from 'lucide-react';
import { MathText } from './MathText';
import { PenCanvas } from './PenCanvas';
import { Button, SegmentedTabs } from './ui';
import type { EssayPrompt, EssaySubmission, ScratchpadDocument } from '@/lib/types';

interface EssayModuleProps {
  attemptId: string;
  prompt?: EssayPrompt;
  submission: EssaySubmission;
  scratchpads: Record<string, ScratchpadDocument>;
  defaultPalmRejection: boolean;
  onPalmRejectionChange: (enabled: boolean) => void;
  onUpdateSubmission: (next: EssaySubmission) => void;
  onSaveScratchpad: (doc: ScratchpadDocument) => Promise<void>;
  readOnly?: boolean;
}

export const EssayModule: React.FC<EssayModuleProps> = ({
  attemptId,
  prompt,
  submission,
  scratchpads,
  defaultPalmRejection,
  onPalmRejectionChange,
  onUpdateSubmission,
  onSaveScratchpad,
  readOnly = false,
}) => {
  const [activePageIndex, setActivePageIndex] = useState(0);

  const themes = prompt?.themes && prompt.themes.length > 0 ? prompt.themes : null;
  const activeTheme = useMemo(() => {
    if (!themes) return null;
    return themes.find((t) => t.id === submission.selectedThemeId) ?? themes[0];
  }, [submission.selectedThemeId, themes]);

  const displayedThemeTitle =
    activeTheme?.theme ?? prompt?.theme ?? 'Proposta oficial vinculada à edição';
  const displayedInstructions =
    activeTheme?.instructions ??
    prompt?.instructions ??
    'Produza seu texto dissertativo-argumentativo na modalidade digitada ou manuscrita.';
  const displayedTexts =
    activeTheme?.supportingTexts ?? prompt?.supportingTexts ?? [];
  const minLines = activeTheme?.minLines ?? prompt?.minLines ?? 15;
  const maxLines = activeTheme?.maxLines ?? prompt?.maxLines ?? 30;

  const pageIds =
    submission.handwrittenPageIds.length > 0
      ? submission.handwrittenPageIds
      : [`essay-${attemptId}-p1`];

  const activePageId = pageIds[activePageIndex] ?? pageIds[0];

  const { wordCount, estimatedLines } = useMemo(() => {
    const trimmed = submission.typedText.trim();
    if (!trimmed) return { wordCount: 0, estimatedLines: 0 };
    const words = trimmed.split(/\s+/).length;
    const paragraphs = trimmed.split(/\n/);
    const lines = paragraphs.reduce(
      (acc, p) => acc + Math.max(1, Math.ceil(p.length / 78)),
      0
    );
    return { wordCount: words, estimatedLines: lines };
  }, [submission.typedText]);

  const handleModeSwitch = (mode: 'typed' | 'handwritten') => {
    if (readOnly) return;
    onUpdateSubmission({
      ...submission,
      mode,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleThemeSelect = (themeId: string) => {
    if (readOnly) return;
    onUpdateSubmission({
      ...submission,
      selectedThemeId: themeId,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddHandwrittenPage = () => {
    if (readOnly || pageIds.length >= 4) return;
    const nextId = `essay-${attemptId}-p${pageIds.length + 1}`;
    const nextPages = [...pageIds, nextId];
    onUpdateSubmission({
      ...submission,
      handwrittenPageIds: nextPages,
      updatedAt: new Date().toISOString(),
    });
    setActivePageIndex(nextPages.length - 1);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Proposal & Motivating Texts */}
      <section className="xl:col-span-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[var(--accent-text)]">
            Proposta de Redação · Oficial UFRR
          </p>
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            {displayedThemeTitle}
          </h2>
        </div>

        {themes && themes.length > 1 && (
          <SegmentedTabs
            value={activeTheme?.id ?? themes[0].id}
            onChange={handleThemeSelect}
            ariaLabel="Selecionar proposta de redação"
            size="sm"
            fullWidth
            items={themes.map((t) => ({
              value: t.id,
              label: t.label,
              disabled: readOnly,
            }))}
          />
        )}

        <div className="text-sm text-[var(--text-secondary)] leading-relaxed">
          <MathText text={displayedInstructions} />
        </div>

        {prompt && (
          <p className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
            Extensão sugerida: {minLines} a {maxLines} linhas
          </p>
        )}

        {displayedTexts.length > 0 && (
          <div className="space-y-3 pt-3 border-t border-[var(--border-hairline)]">
            {displayedTexts.map((st) => (
              <div
                key={st.label}
                className="rounded-xl bg-[var(--bg-surface-alt)]/60 border border-[var(--border-hairline)] p-4 space-y-1.5"
              >
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  {st.label}
                </p>
                <div className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  <MathText text={st.content} />
                </div>
                {st.source && (
                  <p className="text-[11px] text-[var(--text-muted)] italic">
                    {st.source}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Future AI Estimation Slot — Explicitly non-official */}
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-alt)]/30 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Sparkles className="w-4 h-4 text-[var(--text-muted)]" />
            <span>Avaliação assistida (módulo futuro)</span>
          </div>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            {submission.aiEstimateSlot?.disclaimer ??
              'Nenhuma nota automática é gerada nesta etapa. A futura função de correção assistida por IA será claramente identificada como estimativa, separada da banca oficial da UFRR.'}
          </p>
        </div>
      </section>

      {/* Writing Workspace (Typed or Handwritten Lined Sheet) */}
      <section className="xl:col-span-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
          <SegmentedTabs<'typed' | 'handwritten'>
            value={submission.mode}
            onChange={handleModeSwitch}
            roleMode="radiogroup"
            ariaLabel="Modalidade da redação"
            size="sm"
            items={[
              {
                value: 'typed',
                label: 'Redação digitada',
                icon: <Keyboard className="w-3.5 h-3.5" />,
                disabled: readOnly,
              },
              {
                value: 'handwritten',
                label: 'Redação manuscrita (Caneta)',
                icon: <PenTool className="w-3.5 h-3.5" />,
                disabled: readOnly,
              },
            ]}
          />

          {submission.mode === 'typed' ? (
            <div className="flex items-center gap-3 px-2 text-xs font-mono tabular-nums text-[var(--text-muted)]">
              <span>{wordCount} palavras</span>
              <span aria-hidden="true">·</span>
              <span>~{estimatedLines} linhas</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {pageIds.map((pid, idx) => (
                <Button
                  key={pid}
                  variant={activePageIndex === idx ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setActivePageIndex(idx)}
                >
                  Página {idx + 1}
                </Button>
              ))}
              {!readOnly && pageIds.length < 4 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleAddHandwrittenPage}
                  aria-label="Adicionar folha de redação"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Folha</span>
                </Button>
              )}
            </div>
          )}
        </div>

        {submission.mode === 'typed' ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mb-3">
              <FileText className="w-4 h-4" />
              <span>Folha de Redação Digitada — salvamento automático</span>
            </div>
            <textarea
              value={submission.typedText}
              readOnly={readOnly}
              onChange={(e) =>
                onUpdateSubmission({
                  ...submission,
                  typedText: e.target.value,
                  updatedAt: new Date().toISOString(),
                })
              }
              rows={18}
              placeholder="Escreva sua redação aqui em norma-padrão da língua portuguesa..."
              aria-label="Texto da redação"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/55 p-4 text-[15px] leading-[1.85] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] resize-y"
            />
          </div>
        ) : (
          <PenCanvas
            docId={activePageId}
            scope="essay"
            targetId={attemptId}
            title={`Folha de Redação · Página ${activePageIndex + 1}`}
            initialDoc={scratchpads[activePageId]}
            lined={true}
            showZoomControls={true}
            defaultPalmRejection={defaultPalmRejection}
            onPalmRejectionChange={onPalmRejectionChange}
            onSave={onSaveScratchpad}
            minHeightClass="h-[580px]"
            testId={`essay-canvas-p${activePageIndex + 1}`}
          />
        )}
      </section>
    </div>
  );
};
