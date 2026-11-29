import React from 'react';
import { History, Home, Plus, Settings, Users } from 'lucide-react';
import { KaviLogo } from './KaviLogo.tsx';
import type { AppLanguage } from '../types/ledger.ts';
import { translations } from '../i18n/translations.ts';

export type ActiveRoute = 'dashboard' | 'customers' | 'customer-detail' | 'transactions' | 'settings';

interface TopBarProps {
  activeRoute: ActiveRoute;
  lang: AppLanguage;
  onNavigate: (route: ActiveRoute) => void;
  onNewEntry: () => void;
}

export function TopBar({ activeRoute, lang, onNavigate, onNewEntry }: TopBarProps) {
  const t = translations[lang];

  const navItems: Array<{ id: ActiveRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: Home },
    { id: 'customers', label: t.nav.customers, icon: Users },
    { id: 'transactions', label: t.nav.transactions, icon: History },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const isRouteActive = (id: ActiveRoute) => {
    if (id === 'customers' && activeRoute === 'customer-detail') {
      return true;
    }
    return activeRoute === id;
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[#E5E5E0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 md:h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="min-h-[44px] flex items-center focus-visible:outline-2 focus-visible:outline-[#14532D] rounded-lg"
            aria-label="KAVI Dashboard"
          >
            <KaviLogo />
          </button>

          {/* Zone 2: Primary Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = isRouteActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#14532D] rounded ${
                    active ? 'text-[#14532D]' : 'text-[#525E56] hover:text-[#141C17]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#14532D]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onNewEntry}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#14532D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0F3F22] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532D]"
            >
              <Plus className="h-4 w-4" />
              <span>{t.nav.newEntry}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[#E5E5E0] bg-white/95 backdrop-blur-md"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`h-full flex flex-col items-center justify-center gap-1 px-1 transition-colors ${
                  active ? 'text-[#14532D]' : 'text-[#6B7770]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
