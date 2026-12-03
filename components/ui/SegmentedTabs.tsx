'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface SegmentedTabItem<T extends string = string> {
  value: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
  disabled?: boolean;
  testId?: string;
}

export interface SegmentedTabsProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  items: SegmentedTabItem<T>[];
  ariaLabel: string;
  roleMode?: 'tablist' | 'radiogroup';
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
}

export function SegmentedTabs<T extends string = string>({
  value,
  onChange,
  items,
  ariaLabel,
  roleMode = 'tablist',
  size = 'md',
  fullWidth = false,
  className,
}: SegmentedTabsProps<T>) {
  return (
    <div
      role={roleMode}
      aria-label={ariaLabel}
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)] p-1',
        fullWidth && 'w-full flex',
        className
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        const itemRole = roleMode === 'radiogroup' ? 'radio' : 'tab';
        return (
          <button
            key={item.value}
            type="button"
            role={itemRole}
            data-testid={item.testId}
            disabled={item.disabled}
            aria-selected={roleMode === 'tablist' ? active : undefined}
            aria-checked={roleMode === 'radiogroup' ? active : undefined}
            onClick={() => onChange(item.value)}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-all whitespace-nowrap shrink-0 disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
              size === 'sm' ? 'min-h-[34px] px-3 text-xs' : 'min-h-[38px] px-3.5 text-[13px]',
              fullWidth && 'flex-1',
              active
                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-xs border border-[var(--border-hairline)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            )}
          >
            {item.icon}
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span
                className={cn(
                  'text-xs tabular-nums',
                  active ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
