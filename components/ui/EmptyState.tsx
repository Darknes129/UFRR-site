'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  compact = false,
  className,
}) => {
  return (
    <div
      className={cn(
        'rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]/60 text-center flex flex-col items-center justify-center',
        compact ? 'px-5 py-6 gap-2' : 'px-6 py-10 gap-3',
        className
      )}
    >
      {icon && (
        <div className="w-9 h-9 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-muted)]">
          {icon}
        </div>
      )}
      <div className="space-y-1 max-w-md">
        <p className="text-sm font-medium text-[var(--text-primary)]">
          {title}
        </p>
        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          {description}
        </p>
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
};
