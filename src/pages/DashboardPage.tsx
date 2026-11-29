import React from 'react';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Plus, UserPlus } from 'lucide-react';
import type {
  AppLanguage,
  Customer,
  DashboardSummary,
  SpeechLanguage,
  TransactionType,
} from '../types/ledger.ts';
import { formatDateTime, formatRupees, formatTodayHeader, translations } from '../i18n/translations.ts';
import { VoiceAssistant } from '../components/VoiceAssistant.tsx';

interface DashboardPageProps {
  summary: DashboardSummary;
  customers: Customer[];
  lang: AppLanguage;
  speechLang: SpeechLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
  onSpeechLangChange: (lang: SpeechLanguage) => void;
  onLedgerUpdated: () => Promise<void>;
  onClearDemo: () => Promise<void>;
  onOpenManualEntry: (type: TransactionType, customerId?: number | null) => void;
  onOpenCustomer: (customerId: number) => void;
  onOpenCustomersPage: () => void;
  onOpenTransactionsPage: (customerId?: number) => void;
}

export function DashboardPage({
  summary,
  customers,
  lang,
  speechLang,
  onLanguageChange,
  onSpeechLangChange,
  onLedgerUpdated,
  onClearDemo,
  onOpenManualEntry,
  onOpenCustomer,
  onOpenCustomersPage,
  onOpenTransactionsPage,
}: DashboardPageProps) {
  const t = translations[lang];

  return (
    <div className="space-y-6">
      {/* Workspace Header Bar */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#525E56]">
            {formatTodayHeader(lang)}
            <span className="mx-2 text-[#A0ABA4]" aria-hidden="true">·</span>
            <span>{t.dashboard.welcome}</span>
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-display font-bold tracking-tight text-[#141C17]">
            {summary.settings.shop_name}
          </h1>
          <p className="mt-1 text-sm text-[#525E56]">{t.tagline}</p>
        </div>

        {/* Workspace Controls: Language Switch & Quick Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex items-center rounded-xl border border-[#E5E5E0] bg-white p-1"
            role="group"
            aria-label="Interface language"
          >
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                lang === 'en' ? 'bg-[#14532D] text-white' : 'text-[#525E56] hover:text-[#141C17]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('ta')}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                lang === 'ta' ? 'bg-[#14532D] text-white' : 'text-[#525E56] hover:text-[#141C17]'
              }`}
            >
              தமிழ்
            </button>
          </div>
        </div>
      </div>

      {/* Clear Sample Data Notice */}
      {summary.has_demo_data && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-[#E5E5E0] bg-white px-4 py-3 text-sm">
          <p className="text-[#525E56]">{t.dashboard.sampleNotice}</p>
          <button
            type="button"
            onClick={() => void onClearDemo()}
            className="min-h-[36px] self-start sm:self-auto text-xs font-semibold text-[#14532D] hover:underline whitespace-nowrap"
          >
            {t.dashboard.clearSample}
          </button>
        </div>
      )}

      {/* Dominant Focal Anchor: Voice Assistant Console */}
      <VoiceAssistant
        lang={lang}
        speechLang={speechLang}
        customers={customers}
        onSpeechLangChange={onSpeechLangChange}
        onLedgerUpdated={onLedgerUpdated}
        onOpenCustomer={onOpenCustomer}
        onOpenHistoryForCustomer={(customerId) => onOpenTransactionsPage(customerId)}
      />

      {/* 4-Column KPI Summary Strip */}
      <section aria-label="Ledger summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="rounded-2xl border border-[#E5E5E0] bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-[#525E56]">{t.dashboard.totalOutstanding}</p>
          <p className="mt-2 text-2xl sm:text-3xl font-mono-tabular font-bold text-[#141C17]">
            {formatRupees(summary.total_outstanding)}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCustomersPage}
          className="rounded-2xl border border-[#E5E5E0] bg-white p-4 sm:p-5 text-left hover:border-[#14532D]/40 transition-colors"
        >
          <p className="text-xs font-medium text-[#525E56]">{t.dashboard.customers}</p>
          <p className="mt-2 text-2xl sm:text-3xl font-mono-tabular font-bold text-[#141C17]">
            {summary.total_customers}
          </p>
        </button>

        <div className="rounded-2xl border border-[#E5E5E0] bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-[#525E56]">{t.dashboard.todayCredit}</p>
          <p className="mt-2 text-2xl sm:text-3xl font-mono-tabular font-bold text-[#B45309]">
            {formatRupees(summary.today_credit)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5E5E0] bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-[#525E56]">{t.dashboard.todayCollections}</p>
          <p className="mt-2 text-2xl sm:text-3xl font-mono-tabular font-bold text-[#059669]">
            {formatRupees(summary.today_repayments)}
          </p>
        </div>
      </section>

      {/* Bottom Split: Quick Manual Fallback Actions + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Quick Actions */}
        <section className="lg:col-span-4 rounded-2xl border border-[#E5E5E0] bg-white p-5 space-y-3">
          <h2 className="text-base font-display font-bold text-[#141C17]">
            {t.common.manualEntryTitle}
          </h2>
          <div className="grid grid-cols-1 gap-2.5">
            <button
              type="button"
              onClick={() => onOpenManualEntry('CREDIT', null)}
              className="min-h-[48px] flex items-center justify-between rounded-xl border border-[#E5E5E0] bg-[#F7F7F5] px-4 py-3 text-sm font-semibold text-[#141C17] hover:border-[#B45309] hover:bg-white transition-colors"
            >
              <span className="inline-flex items-center gap-2.5">
                <ArrowUpRight className="h-4 w-4 text-[#B45309]" />
                <span>{t.dashboard.quickCredit}</span>
              </span>
              <Plus className="h-4 w-4 text-[#6B7770]" />
            </button>

            <button
              type="button"
              onClick={() => onOpenManualEntry('REPAYMENT', null)}
              className="min-h-[48px] flex items-center justify-between rounded-xl border border-[#E5E5E0] bg-[#F7F7F5] px-4 py-3 text-sm font-semibold text-[#141C17] hover:border-[#059669] hover:bg-white transition-colors"
            >
              <span className="inline-flex items-center gap-2.5">
                <ArrowDownLeft className="h-4 w-4 text-[#059669]" />
                <span>{t.dashboard.quickRepayment}</span>
              </span>
              <Plus className="h-4 w-4 text-[#6B7770]" />
            </button>

            <button
              type="button"
              onClick={onOpenCustomersPage}
              className="min-h-[48px] flex items-center justify-between rounded-xl border border-[#E5E5E0] bg-[#F7F7F5] px-4 py-3 text-sm font-semibold text-[#141C17] hover:border-[#14532D] hover:bg-white transition-colors"
            >
              <span className="inline-flex items-center gap-2.5">
                <UserPlus className="h-4 w-4 text-[#14532D]" />
                <span>{t.dashboard.quickCustomer}</span>
              </span>
              <ArrowRight className="h-4 w-4 text-[#6B7770]" />
            </button>
          </div>
        </section>

        {/* Recent Activity */}
        <section className="lg:col-span-8 rounded-2xl border border-[#E5E5E0] bg-white p-5">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#EFEFEA]">
            <h2 className="text-base font-display font-bold text-[#141C17]">
              {t.dashboard.recentTransactions}
            </h2>
            <button
              type="button"
              onClick={() => onOpenTransactionsPage()}
              className="min-h-[36px] inline-flex items-center gap-1 text-xs font-semibold text-[#14532D] hover:underline whitespace-nowrap"
            >
              <span>{t.dashboard.viewAll}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {summary.recent_transactions.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[#525E56]">{t.dashboard.noTransactions}</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EFEFEA]">
              {summary.recent_transactions.map((tx) => {
                const isCredit = tx.type === 'CREDIT';
                const isUndone = tx.status === 'UNDONE';
                return (
                  <li key={tx.id}>
                    <button
                      type="button"
                      onClick={() => onOpenCustomer(tx.customer_id)}
                      className="w-full min-h-[60px] flex items-center justify-between gap-4 py-3 text-left hover:bg-[#F7F7F5] px-2 -mx-2 rounded-xl transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            isUndone
                              ? 'bg-[#F2F2EE] text-[#8A948D]'
                              : isCredit
                              ? 'bg-amber-50 text-[#B45309]'
                              : 'bg-emerald-50 text-[#059669]'
                          }`}
                        >
                          {isCredit ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#141C17] truncate">
                            {tx.customer_name}
                          </p>
                          <p className="text-xs text-[#6B7770] truncate">
                            <span>{isCredit ? t.transactions.creditGiven : t.transactions.moneyReceived}</span>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span>{formatDateTime(tx.created_at, lang)}</span>
                            {isUndone && (
                              <>
                                <span className="mx-1.5" aria-hidden="true">·</span>
                                <span className="font-semibold text-[#8A948D]">{t.transactions.undone}</span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`text-sm sm:text-base font-mono-tabular font-bold shrink-0 ${
                          isUndone
                            ? 'line-through text-[#8A948D]'
                            : isCredit
                            ? 'text-[#B45309]'
                            : 'text-[#059669]'
                        }`}
                      >
                        {isCredit ? '+' : '−'}
                        {formatRupees(tx.amount)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
