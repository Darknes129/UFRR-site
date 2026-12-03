'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from './Button';

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary' | 'warning';
  busy?: boolean;
  children?: React.ReactNode;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'primary',
  busy = false,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        style={{ boxShadow: 'var(--shadow-popover)' }}
        className="w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {tone !== 'primary' && (
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  tone === 'danger'
                    ? 'bg-[var(--error-subtle)] text-[var(--error)]'
                    : 'bg-[var(--warning-subtle)] text-[var(--warning)]'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
              </div>
            )}
            <div className="space-y-1">
              <h3
                id="confirm-dialog-title"
                className="font-display text-base font-semibold text-[var(--text-primary)]"
              >
                {title}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Fechar caixa de confirmação"
            className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {children}

        <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
          <Button
            variant="outline"
            size="md"
            disabled={busy}
            onClick={onClose}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            size="md"
            disabled={busy}
            onClick={() => void onConfirm()}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};
