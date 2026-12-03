'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  subtitle?: string;
  meta?: React.ReactNode;
  action?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  eyebrow,
  title,
  description,
  subtitle,
  meta,
  action,
  actions,
  className,
}) => {
  const bodyCopy = description ?? subtitle;
  const rightSlot = actions ?? action;

  return (
    <div
      className={cn(
        'flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-3.5 border-b border-[var(--border-hairline)]',
        className
      )}
    >
      <div className="space-y-1 min-w-0">
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-text)]">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-tight text-[var(--text-primary)] leading-tight">
          {title}
        </h1>
        {bodyCopy && (
          <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed max-w-[70ch]">
            {bodyCopy}
          </p>
        )}
      </div>
      {(rightSlot || meta) && (
        <div className="flex flex-col lg:items-end gap-2 shrink-0">
          {rightSlot}
          {meta && (
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              {meta}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
