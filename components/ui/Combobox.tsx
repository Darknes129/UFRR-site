'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ComboboxOption {
  value: string;
  label: string;
  hint?: string;
}

export interface ComboboxProps {
  value: string;
  onChange: (value: string) => void;
  options: ComboboxOption[];
  label?: string;
  ariaLabel?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
  clearValue?: string;
  className?: string;
  triggerClassName?: string;
  align?: 'left' | 'right';
}

function normalizeSearch(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export const Combobox: React.FC<ComboboxProps> = ({
  value,
  onChange,
  options,
  label,
  ariaLabel,
  placeholder = 'Selecionar',
  searchPlaceholder = 'Buscar...',
  emptyLabel = 'Nenhum item encontrado.',
  disabled = false,
  clearValue,
  className,
  triggerClassName,
  align = 'left',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const labelId = useId();
  const listboxId = useId();

  const selectedOption = options.find((o) => o.value === value);

  const filtered = useMemo(() => {
    const q = normalizeSearch(query);
    if (!q) return options;
    return options.filter(
      (o) =>
        normalizeSearch(o.label).includes(q) ||
        (o.hint && normalizeSearch(o.hint).includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleOpen = () => {
    if (disabled) return;
    setQuery('');
    setHighlightedIndex(0);
    setOpen(true);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((i) => Math.min(Math.max(0, filtered.length - 1), i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filtered[highlightedIndex] ?? filtered[0];
      if (target) {
        onChange(target.value);
        setOpen(false);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    }
  };

  const showClear = clearValue !== undefined && value !== clearValue;

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      {label && (
        <span
          id={labelId}
          className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
        >
          {label}
        </span>
      )}
      <div className="relative flex items-center">
        <button
          type="button"
          disabled={disabled}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          aria-labelledby={label && !ariaLabel ? labelId : undefined}
          aria-label={ariaLabel}
          onClick={() => (open ? setOpen(false) : handleOpen())}
          className={cn(
            'w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[13px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors flex items-center justify-between gap-2 text-left disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
            showClear && 'pr-12',
            open && 'border-[var(--accent)] ring-2 ring-[var(--accent-subtle)]',
            triggerClassName
          )}
        >
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {!showClear && (
            <ChevronDown
              className={cn(
                'w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 transition-transform duration-150',
                open && 'rotate-180'
              )}
            />
          )}
        </button>

        {showClear && !disabled && (
          <button
            type="button"
            aria-label="Limpar seleção"
            onClick={(e) => {
              e.stopPropagation();
              onChange(clearValue);
            }}
            className="absolute right-2 min-h-[28px] min-w-[28px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div
          style={{ boxShadow: 'var(--shadow-popover)' }}
          className={cn(
            'absolute z-50 mt-1.5 w-[min(22rem,calc(100vw-2rem))] min-w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] overflow-hidden',
            align === 'right' ? 'right-0' : 'left-0'
          )}
        >
          <div className="p-2 border-b border-[var(--border-hairline)] flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHighlightedIndex(0);
              }}
              onKeyDown={handleInputKeyDown}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setHighlightedIndex(0);
                  inputRef.current?.focus();
                }}
                aria-label="Limpar busca"
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel ?? label ?? 'Lista pesquisável'}
            className="max-h-60 overflow-y-auto p-1"
          >
            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-xs text-center text-[var(--text-muted)]">
                {emptyLabel}
              </p>
            ) : (
              filtered.map((opt, idx) => {
                const selected = opt.value === value;
                const highlighted = idx === highlightedIndex;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={cn(
                      'w-full min-h-[36px] px-2.5 py-1.5 rounded-lg text-left text-[13px] flex items-center justify-between gap-2 transition-colors',
                      highlighted
                        ? 'bg-[var(--bg-surface-alt)] text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)]',
                      selected && 'font-semibold text-[var(--accent-text)]'
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {opt.hint && (
                        <span className="text-xs text-[var(--text-muted)] tabular-nums">
                          {opt.hint}
                        </span>
                      )}
                      {selected && (
                        <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                      )}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
