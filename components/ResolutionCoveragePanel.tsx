'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useStudy } from '@/lib/study-store';
import { Button } from './ui';

export const ResolutionCoveragePanel: React.FC = () => {
  const { resolutionCoverage } = useStudy();
  const [showMethodsList, setShowMethodsList] = useState(false);

  const percentResolved =
    resolutionCoverage.totalQuestions > 0
      ? Math.round(
          (resolutionCoverage.resolvedCount / resolutionCoverage.totalQuestions) *
            1000
        ) / 10
      : 0;

  const officialCount =
    resolutionCoverage.officialDefinitiveCount +
    resolutionCoverage.officialPreliminaryCount;

  return (
    <section
      data-testid="resolution-coverage-panel"
      aria-label="Cobertura e auditoria das resoluções inteligentes"
      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <BookOpenCheck className="w-5 h-5 text-[var(--accent-text)]" />
            Integridade do Acervo e Resoluções
          </h2>
          <p className="text-xs text-[var(--text-muted)] max-w-2xl leading-relaxed">
            Auditoria técnica sobre as {resolutionCoverage.totalQuestions}{' '}
            questões armazenadas localmente (5 provas UFRR × 90 itens no acervo completo com Inglês, Espanhol e Francês; 72 itens por caderno aplicado).
          </p>
        </div>

        <div className="text-right font-mono tabular-nums">
          <p className="text-2xl font-semibold text-[var(--accent-text)]">
            {resolutionCoverage.resolvedCount}/{resolutionCoverage.totalQuestions}
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            {percentResolved}% com resolução disponível
          </p>
        </div>
      </div>

      {/* Main Coverage KPI Hairline Strip */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/40 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)]">
        <div className="p-4 space-y-1 border-r lg:border-r-0 border-[var(--border-hairline)]">
          <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)]" />
            Oficiais / preliminares
          </p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
            {officialCount}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
            {resolutionCoverage.officialDefinitiveCount} def. ·{' '}
            {resolutionCoverage.officialPreliminaryCount} prelim.
          </p>
        </div>

        <div className="p-4 space-y-1">
          <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            Independentes revisadas
          </p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
            {resolutionCoverage.verifiedIndependentCount}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Resolução e conferência técnica independentes
          </p>
        </div>

        <div className="p-4 space-y-1 border-r lg:border-r-0 border-[var(--border-hairline)]">
          <p className="text-xs text-[var(--warning)] flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            Divergências detectadas
          </p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
            {resolutionCoverage.divergenceCount}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Resolução técnica vs. preliminar
          </p>
        </div>

        <div className="p-4 space-y-1">
          <p className="text-xs text-[var(--error)] flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            Anuladas / Em verificação
          </p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
            {resolutionCoverage.annulledCount}{' '}
            <span className="text-sm font-normal text-[var(--text-muted)]">
              / {resolutionCoverage.pendingVerificationCount} verif.
            </span>
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Transparência sem gabarito inventado
          </p>
        </div>
      </div>

      {/* Shortcuts & Generalizable Methods Strip */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/55 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
              <Zap className="w-4 h-4 text-[var(--accent-text)]" />
              <span>
                <strong className="font-mono tabular-nums">
                  {resolutionCoverage.macetesCount}
                </strong>{' '}
                macetes práticos com condição de uso e cuidado
              </span>
            </span>
            <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
              <Layers className="w-4 h-4 text-[var(--accent-text)]" />
              <span>
                <strong className="font-mono tabular-nums">
                  {resolutionCoverage.distinctMethodsCount}
                </strong>{' '}
                habilidades mapeadas para questões semelhantes
              </span>
            </span>
          </div>

          <Button
            variant="outline"
            size="sm"
            aria-expanded={showMethodsList}
            onClick={() => setShowMethodsList((v) => !v)}
          >
            <span>
              {showMethodsList
                ? 'Ocultar catálogo'
                : `Ver ${resolutionCoverage.distinctMethodsCount} padrões`}
            </span>
            {showMethodsList ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </Button>
        </div>

        {showMethodsList && (
          <div className="pt-3 border-t border-[var(--border-hairline)] grid grid-cols-1 md:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
            {resolutionCoverage.methodsList.map((m) => (
              <div
                key={m.questionType}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[var(--text-primary)] truncate">
                    {m.methodTitle}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">{m.subject}</p>
                </div>
                <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                  {m.questionCount}×
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Subject & Edition Breakdown Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Cobertura por disciplina
          </h3>
          <div className="overflow-x-auto rounded-xl border border-[var(--border-hairline)]">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[var(--bg-surface-alt)] text-[var(--text-muted)] border-b border-[var(--border-hairline)]">
                  <th className="px-3.5 py-2 text-left font-medium">Disciplina</th>
                  <th className="px-3.5 py-2 text-right font-medium">Verif.</th>
                  <th className="px-3.5 py-2 text-right font-medium">Em verif.</th>
                  <th className="px-3.5 py-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {resolutionCoverage.bySubject.map((row) => (
                  <tr key={row.subject}>
                    <td className="px-3.5 py-2 font-medium text-[var(--text-primary)]">
                      {row.subject}
                    </td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums font-semibold text-[var(--accent-text)]">
                      {row.resolved}
                    </td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums text-[var(--text-muted)]">
                      {row.pending}
                    </td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums text-[var(--text-muted)]">
                      {row.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Cobertura por edição (acervo completo 90q / 72q aplicadas)
          </h3>
          <div className="overflow-x-auto rounded-xl border border-[var(--border-hairline)]">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[var(--bg-surface-alt)] text-[var(--text-muted)] border-b border-[var(--border-hairline)]">
                  <th className="px-3.5 py-2 text-left font-medium">Edição</th>
                  <th className="px-3.5 py-2 text-right font-medium">Verif.</th>
                  <th className="px-3.5 py-2 text-right font-medium">Div. / Anul.</th>
                  <th className="px-3.5 py-2 text-right font-medium">Em verif.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {resolutionCoverage.byEdition.map((row) => (
                  <tr key={row.examId}>
                    <td className="px-3.5 py-2 font-medium text-[var(--text-primary)]">
                      {row.edition} ({row.total}q acervo)
                    </td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums font-semibold text-[var(--accent-text)]">
                      {row.resolved}
                    </td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums text-[var(--warning)]">
                      {row.divergences + row.annulled}
                    </td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums text-[var(--text-muted)]">
                      {row.pending}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
