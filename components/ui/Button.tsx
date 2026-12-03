'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'danger-outline';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--accent-solid)] hover:bg-[var(--accent-hover)] text-white border border-transparent',
  secondary:
    'bg-[var(--bg-surface-alt)] hover:bg-[var(--border-hairline)] text-[var(--text-primary)] border border-[var(--border-hairline)]',
  outline:
    'bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-alt)] text-[var(--text-primary)] border border-[var(--border-hairline)]',
  ghost:
    'bg-transparent hover:bg-[var(--bg-surface-alt)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent',
  danger:
    'bg-[var(--error)] hover:opacity-90 text-white border border-transparent',
  'danger-outline':
    'bg-[var(--bg-surface)] hover:bg-[var(--error-subtle)] text-[var(--error)] border border-[var(--border-hairline)] hover:border-[var(--error)]/40',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3 text-xs rounded-lg gap-1.5',
  md: 'min-h-[42px] px-4 text-sm rounded-xl gap-2',
  lg: 'min-h-[48px] px-5 text-sm rounded-xl gap-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'outline',
      size = 'md',
      className,
      type = 'button',
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center font-medium transition-colors whitespace-nowrap shrink-0 active:scale-[0.99] disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--bg-surface)]',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
