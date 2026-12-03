'use client';

import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Bookmark,
  ClipboardCheck,
  Home,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Sun,
} from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useStudy, type AppSection } from '@/lib/study-store';
import { UNIVERSITY_PROFILES } from '@/lib/university-config';
import type { UniversityId } from '@/lib/types';
import {
  FullscreenToggleButton,
  OfflineIndicator,
  PWAInstallButton,
  PWAProvider,
  ServiceWorkerRegister,
} from './PWAComponents';
import { Select, Tooltip } from './ui';
import { HomeView } from './HomeView';
import { SimuladosView } from './SimuladosView';
import { QuestionBankView } from './QuestionBankView';
import { AnalyticsView } from './AnalyticsView';
import { MyStudyView } from './MyStudyView';

const NAV_ITEMS: Array<{
  id: AppSection;
  label: string;
  shortLabel: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'inicio', label: 'Início', shortLabel: 'Início', shortcut: '1', icon: Home },
  {
    id: 'questoes',
    label: 'Banco de Questões',
    shortLabel: 'Questões',
    shortcut: '2',
    icon: BookOpen,
  },
  {
    id: 'simulados',
    label: 'Simulados',
    shortLabel: 'Simulados',
    shortcut: '3',
    icon: ClipboardCheck,
  },
  {
    id: 'desempenho',
    label: 'Desempenho',
    shortLabel: 'Desempenho',
    shortcut: '4',
    icon: BarChart3,
  },
  {
    id: 'meu-estudo',
    label: 'Meu Estudo',
    shortLabel: 'Estudo',
    shortcut: '5',
    icon: Bookmark,
  },
];

const UNIVERSITY_OPTIONS: Array<{ value: UniversityId; label: string }> = [
  { value: 'UFRR', label: 'UFRR · Medicina 2027' },
  { value: 'UNEMAT', label: 'UNEMAT · Aguard. importação' },
  { value: 'UEMA', label: 'UEMA · Aguard. importação' },
];

export const AppShell: React.FC = () => {
  const {
    isReady,
    theme,
    toggleTheme,
    activeSection,
    setActiveSection,
    selectedUniversity,
    setSelectedUniversity,
    activeAttempt,
  } = useStudy();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Alt+1..5 section switching (ignored when typing inside inputs)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const match = NAV_ITEMS.find((item) => item.shortcut === e.key);
      if (match) {
        e.preventDefault();
        setActiveSection(match.id);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setActiveSection]);

  const activeNavLabel =
    NAV_ITEMS.find((item) => item.id === activeSection)?.label ?? 'UFRR Study';

  const activeProfile = UNIVERSITY_PROFILES[selectedUniversity];
  const themeLabel = theme === 'light' ? 'Ativar modo escuro' : 'Ativar modo claro';

  return (
    <PWAProvider>
      <MotionConfig reducedMotion="user">
        <ServiceWorkerRegister />
        <OfflineIndicator />

        <div className="min-h-screen min-h-dvh flex flex-col md:flex-row bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          {/* Desktop / Landscape Tablet Sidebar */}
          <aside
            aria-label="Navegação principal"
            className={`hidden md:flex flex-col justify-between border-r border-[var(--border-hairline)] bg-[var(--bg-sidebar)] sticky top-0 h-screen h-dvh pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shrink-0 transition-[width] duration-200 ${
              sidebarCollapsed ? 'w-[68px]' : 'w-[244px]'
            }`}
          >
            <div className="p-3 space-y-5">
              {/* Brand Lockup + Collapse Button */}
              <div
                className={`flex items-center pt-1 ${
                  sidebarCollapsed ? 'justify-center' : 'justify-between gap-2 px-1.5'
                }`}
              >
                {!sidebarCollapsed && (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      aria-hidden="true"
                      className="w-7 h-7 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] flex items-center justify-center font-display text-[11px] font-bold tracking-tight text-[var(--text-primary)] shrink-0"
                    >
                      U
                    </div>
                    <div className="min-w-0">
                      <span className="block font-display text-sm font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
                        UFRR Study
                      </span>
                      <span className="block text-[11px] text-[var(--text-muted)] whitespace-nowrap truncate">
                        Medicina · Ciclo 2027
                      </span>
                    </div>
                  </div>
                )}

                <Tooltip
                  content={
                    sidebarCollapsed
                      ? 'Expandir barra lateral'
                      : 'Recolher barra lateral'
                  }
                  side="right"
                >
                  <button
                    type="button"
                    onClick={() => setSidebarCollapsed((c) => !c)}
                    aria-label={
                      sidebarCollapsed
                        ? 'Expandir barra lateral'
                        : 'Recolher barra lateral'
                    }
                    className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    {sidebarCollapsed ? (
                      <PanelLeftOpen className="w-4 h-4" />
                    ) : (
                      <PanelLeftClose className="w-4 h-4" />
                    )}
                  </button>
                </Tooltip>
              </div>

              {/* Navigation Items */}
              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <Tooltip
                      key={item.id}
                      content={`${item.label} (Alt+${item.shortcut})`}
                      side="right"
                      disabled={!sidebarCollapsed}
                      className="w-full"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveSection(item.id)}
                        aria-current={active ? 'page' : undefined}
                        aria-label={item.label}
                        className={`relative w-full min-h-[40px] rounded-xl text-[13px] flex items-center transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                          sidebarCollapsed
                            ? 'justify-center px-2'
                            : 'px-3 gap-3'
                        } ${
                          active
                            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold border border-[var(--border-hairline)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)]/70 hover:text-[var(--text-primary)] font-medium border border-transparent'
                        }`}
                      >
                        {active && !sidebarCollapsed && (
                          <span
                            aria-hidden="true"
                            className="absolute left-1.5 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full bg-[var(--accent)]"
                          />
                        )}
                        <Icon
                          className={`w-[17px] h-[17px] shrink-0 ${
                            active
                              ? 'text-[var(--accent-text)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                        />
                        {!sidebarCollapsed && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </button>
                    </Tooltip>
                  );
                })}
              </nav>
            </div>

            {/* Sidebar Footer: Active Attempt or Current Target */}
            <div className="p-3 border-t border-[var(--border-hairline)] space-y-2">
              {activeAttempt ? (
                <Tooltip
                  content={`Retomar ${activeAttempt.examName}`}
                  side="right"
                  disabled={!sidebarCollapsed}
                  className="w-full"
                >
                  <button
                    type="button"
                    onClick={() => setActiveSection('simulados')}
                    className={`w-full min-h-[40px] rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-subtle)] text-xs font-semibold text-[var(--accent-text)] hover:opacity-90 transition-opacity flex items-center ${
                      sidebarCollapsed ? 'justify-center px-2' : 'px-3 gap-2 text-left'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 shrink-0" />
                    {!sidebarCollapsed && (
                      <span className="truncate">Retomar simulado</span>
                    )}
                  </button>
                </Tooltip>
              ) : !sidebarCollapsed ? (
                <div className="px-2 py-1 space-y-0.5">
                  <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                    Química · Matemática · Física
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Acervo UFRR 2022–2026
                  </p>
                </div>
              ) : null}
            </div>
          </aside>

          {/* Content Column */}
          <div className="flex-1 min-w-0 flex flex-col">
            {/* Desktop / Landscape Tablet Unified Global Header */}
            <header
              aria-label="Barra superior da plataforma"
              className="hidden md:flex sticky top-0 z-30 min-h-[54px] pt-[env(safe-area-inset-top)] px-4 sm:px-6 lg:px-8 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 backdrop-blur-md items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3 min-w-0 text-xs">
                {sidebarCollapsed && (
                  <>
                    <span className="font-display font-bold text-[var(--text-primary)] whitespace-nowrap">
                      UFRR Study
                    </span>
                    <span className="text-[var(--text-muted)]" aria-hidden="true">
                      /
                    </span>
                  </>
                )}
                <span className="font-medium text-[var(--text-primary)] truncate">
                  {activeNavLabel}
                </span>
                <span className="hidden lg:inline text-[var(--text-muted)]" aria-hidden="true">
                  ·
                </span>
                <span className="hidden lg:inline text-[var(--text-muted)] truncate">
                  {activeProfile.fullName}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="w-[215px]">
                  <Select
                    ariaLabel="Selecionar contexto de vestibular"
                    value={selectedUniversity}
                    onChange={(v) => setSelectedUniversity(v as UniversityId)}
                    options={UNIVERSITY_OPTIONS}
                    align="right"
                    buttonClassName="min-h-[34px] py-1 text-xs"
                  />
                </div>
                <PWAInstallButton />
                <Tooltip content={themeLabel} side="bottom">
                  <button
                    type="button"
                    data-testid="theme-toggle-btn"
                    onClick={toggleTheme}
                    aria-label={themeLabel}
                    className="min-h-[34px] min-w-[34px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    {theme === 'light' ? (
                      <Moon className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Sun className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="hidden xl:inline">
                      {theme === 'light' ? 'Escuro' : 'Claro'}
                    </span>
                  </button>
                </Tooltip>
                <FullscreenToggleButton />
              </div>
            </header>

            {/* Portrait Tablet / Mobile Compact Top Header */}
            <header
              aria-label="Cabeçalho móvel"
              className="md:hidden sticky top-0 z-30 min-h-[calc(50px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-4 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display text-sm font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0">
                  UFRR Study
                </span>
                <span className="text-[var(--text-muted)] text-xs" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs text-[var(--text-secondary)] truncate">
                  {activeNavLabel}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <PWAInstallButton />
                <button
                  type="button"
                  data-testid="mobile-theme-toggle-btn"
                  onClick={toggleTheme}
                  aria-label={themeLabel}
                  title={themeLabel}
                  className="min-h-[36px] min-w-[36px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)] active:scale-[0.98] transition-all"
                >
                  {theme === 'light' ? (
                    <Moon className="w-3.5 h-3.5" />
                  ) : (
                    <Sun className="w-3.5 h-3.5" />
                  )}
                </button>
                <FullscreenToggleButton />
              </div>
            </header>

            {/* Main Scrollable Viewport — view-specific widths handled cleanly per screen */}
            <main className="flex-1 min-w-0 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:px-6 lg:px-8 py-6 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
              {!isReady ? (
                <div className="mx-auto max-w-6xl space-y-6 animate-pulse">
                  <div className="h-24 rounded-2xl bg-[var(--bg-surface-alt)]" />
                  <div className="h-24 rounded-2xl bg-[var(--bg-surface-alt)]" />
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-7 h-72 rounded-2xl bg-[var(--bg-surface-alt)]" />
                    <div className="lg:col-span-5 h-72 rounded-2xl bg-[var(--bg-surface-alt)]" />
                  </div>
                </div>
              ) : (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeSection}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {activeSection === 'inicio' && <HomeView />}
                    {activeSection === 'simulados' && <SimuladosView />}
                    {activeSection === 'questoes' && <QuestionBankView />}
                    {activeSection === 'desempenho' && <AnalyticsView />}
                    {activeSection === 'meu-estudo' && <MyStudyView />}
                  </motion.div>
                </AnimatePresence>
              )}
            </main>
          </div>

          {/* Mobile Bottom Tab Bar */}
          <nav
            aria-label="Navegação inferior"
            className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[calc(3.75rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md grid grid-cols-5 items-center px-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                    active
                      ? 'text-[var(--accent-text)] font-semibold'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" />
                  <span className="truncate max-w-[68px]">{item.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </MotionConfig>
    </PWAProvider>
  );
};
