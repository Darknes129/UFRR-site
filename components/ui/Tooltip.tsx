'use client';

import React, { useState } from 'react';
import { cn } from '@/lib/utils';

export interface TooltipProps {
  content: string;
  side?: 'top' | 'bottom' | 'right';
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  side = 'top',
  disabled = false,
  children,
  className,
}) => {
  const [visible, setVisible] = useState(false);

  if (disabled || !content) {
    return <>{children}</>;
  }

  const posClass =
    side === 'right'
      ? 'left-full top-1/2 -translate-y-1/2 ml-2'
      : side === 'bottom'
        ? 'top-full left-1/2 -translate-x-1/2 mt-1.5'
        : 'bottom-full left-1/2 -translate-x-1/2 mb-1.5';

  return (
    <div
      className={cn('relative inline-flex', className)}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onPointerDown={() => setVisible(false)}
      onClick={() => setVisible(false)}
      onFocus={(e) => {
        if ((e.target as HTMLElement | null)?.matches?.(':focus-visible')) {
          setVisible(true);
        }
      }}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && (
        <div
          role="tooltip"
          style={{ boxShadow: 'var(--shadow-popover)' }}
          className={cn(
            'pointer-events-none absolute z-50 px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-primary)] whitespace-nowrap',
            posClass
          )}
        >
          {content}
        </div>
      )}
    </div>
  );
};
