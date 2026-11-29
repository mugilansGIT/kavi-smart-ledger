import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, RotateCcw, Search, X } from 'lucide-react';
import type { AppLanguage, Customer, Transaction, TransactionType } from '../types/ledger.ts';
import { formatDateTime, formatRupees, translations } from '../i18n/translations.ts';
import { api } from '../services/api.ts';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';

interface TransactionsPageProps {
  transactions: Transaction[];
  customers: Customer[];
  lang: AppLanguage;
  initialCustomerFilter?: number | null;
  onLedgerUpdated: () => Promise<void>;
  onOpenCustomer: (customerId: number) => void;
}

export function TransactionsPage({
  transactions,
  customers,
  lang,
  initialCustomerFilter = null,
  onLedgerUpdated,
  onOpenCustomer,
}: TransactionsPageProps) {
  const t = translations[lang];

  const [search, setSearch] = useState<string>('');
  const [customerFilter, setCustomerFilter] = useState<string>(
    initialCustomerFilter ? String(initialCustomerFilter) : ''
  );

  useEffect(() => {
    setCustomerFilter(initialCustomerFilter ? String(initialCustomerFilter) : '');
  }, [initialCustomerFilter]);
  const [typeFilter, setTypeFilter] = useState<'' | TransactionType>('');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [undoTarget, setUndoTarget] = useState<Transaction | null>(null);
  const [undoing, setUndoing] = useState<boolean>(false);
  const [undoError, setUndoError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
      if (customerFilter && String(tx.customer_id) !== customerFilter) {
        return false;
      }
      if (typeFilter && tx.type !== typeFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchName = tx.customer_name.toLowerCase().includes(q);
        const matchDesc = (tx.description ?? '').toLowerCase().includes(q);
        if (!matchName && !matchDesc) return false;
      }
      if (dateFrom) {
        const txDate = tx.created_at.slice(0, 10);
        if (txDate < dateFrom) return false;
      }
      if (dateTo) {
        const txDate = tx.created_at.slice(0, 10);
        if (txDate > dateTo) return false;
      }
      return true;
    });
  }, [transactions, customerFilter, typeFilter, search, dateFrom, dateTo]);

  const hasFilters = Boolean(search || customerFilter || typeFilter || dateFrom || dateTo);

  const clearFilters = () => {
    setSearch('');
    setCustomerFilter('');
    setTypeFilter('');
    setDateFrom('');
    setDateTo('');
  };

  const handleConfirmUndo = async () => {
    if (!undoTarget) return;
    setUndoing(true);
    setUndoError(null);
    try {
      await api.undoTransaction(undoTarget.id, 'Undone from transactions log');
      await onLedgerUpdated();
      setUndoTarget(null);
      setSelectedTx(null);
    } catch (err) {
      setUndoError(err instanceof Error ? err.message : 'Could not undo transaction.');
    } finally {
      setUndoing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-[#141C17]">{t.transactions.title}</h1>
        <p className="mt-1 text-sm text-[#525E56]">{t.transactions.subtitle}</p>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-[#E5E5E0] bg-white p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7770]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.transactions.searchPlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-[#D6D6CE] bg-white pl-10 pr-3 text-sm text-[#141C17] focus:border-[#14532D] focus:outline-none"
            />
          </div>

          <select
            value={customerFilter}
            onChange={(e) => setCustomerFilter(e.target.value)}
            aria-label={t.transactions.customer}
            className="min-h-[44px] rounded-xl border border-[#D6D6CE] bg-white px-3 text-sm text-[#141C17] focus:border-[#14532D] focus:outline-none"
          >
            <option value="">{t.transactions.allCustomers}</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as '' | TransactionType)}
            aria-label={t.transactions.type}
            className="min-h-[44px] rounded-xl border border-[#D6D6CE] bg-white px-3 text-sm text-[#141C17] focus:border-[#14532D] focus:outline-none"
          >
            <option value="">{t.transactions.allTypes}</option>
            <option value="CREDIT">{t.transactions.creditGiven}</option>
            <option value="REPAYMENT">{t.transactions.moneyReceived}</option>
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label={t.transactions.dateFrom}
              className="min-h-[44px] rounded-xl border border-[#D6D6CE] bg-white px-2.5 text-xs text-[#141C17] focus:border-[#14532D] focus:outline-none"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label={t.transactions.dateTo}
              className="min-h-[44px] rounded-xl border border-[#D6D6CE] bg-white px-2.5 text-xs text-[#141C17] focus:border-[#14532D] focus:outline-none"
            />
          </div>
        </div>

        {hasFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-[#14532D] hover:underline"
            >
              {t.transactions.clearFilters}
            </button>
          </div>
        )}
      </div>

      {/* Transaction Table / List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E5E0] bg-white p-10 text-center">
          <p className="text-base font-semibold text-[#141C17]">{t.transactions.noTransactions}</p>
          <p className="mt-1 text-sm text-[#525E56]">{t.transactions.noTransactionsDesc}</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E5E5E0] bg-white overflow-hidden">
          <ul className="divide-y divide-[#EFEFEA]">
            {filtered.map((tx) => {
              const isCredit = tx.type === 'CREDIT';
              const isUndone = tx.status === 'UNDONE';

              return (
                <li
                  key={tx.id}
                  onClick={() => setSelectedTx(tx)}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 py-4 hover:bg-[#F7F7F5] cursor-pointer transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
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
                      <p className="text-sm sm:text-base font-bold text-[#141C17] truncate">
                        {tx.customer_name}
                      </p>
                      <p className="mt-0.5 text-xs text-[#6B7770]">
                        <span className={isCredit ? 'text-[#B45309] font-medium' : 'text-[#059669] font-medium'}>
                          {isCredit ? t.transactions.creditGiven : t.transactions.moneyReceived}
                        </span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{isCredit ? t.transactions.increasesBalance : t.transactions.decreasesBalance}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-[#6B7770]">
                        <span>{formatDateTime(tx.created_at, lang)}</span>
                        {tx.description && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span>{tx.description}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-left sm:text-right">
                      <p
                        className={`text-base sm:text-lg font-mono-tabular font-bold ${
                          isUndone
                            ? 'line-through text-[#8A948D]'
                            : isCredit
                            ? 'text-[#B45309]'
                            : 'text-[#059669]'
                        }`}
                      >
                        {isCredit ? '+' : '−'}
                        {formatRupees(tx.amount)}
                      </p>
                      <p className="text-xs text-[#6B7770]">
                        {isUndone ? t.transactions.undone : t.transactions.confirmed}
                      </p>
                    </div>

                    {!isUndone && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setUndoTarget(tx);
                        }}
                        className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-[#E5E5E0] bg-white px-2.5 py-1 text-xs font-medium text-[#525E56] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{t.transactions.undo}</span>
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Transaction Detail Modal */}
      {selectedTx && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-[#E5E5E0] p-6 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#EFEFEA]">
              <h2 className="text-lg font-bold text-[#141C17]">{t.transactions.detailsTitle}</h2>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#525E56] hover:bg-[#F2F2EE]"
                aria-label={t.common.close}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[#6B7770]">{t.transactions.customer}</dt>
                <dd className="font-semibold text-[#141C17]">
                  <button
                    type="button"
                    onClick={() => {
                      const cid = selectedTx.customer_id;
                      setSelectedTx(null);
                      onOpenCustomer(cid);
                    }}
                    className="text-[#14532D] hover:underline"
                  >
                    {selectedTx.customer_name}
                  </button>
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#6B7770]">{t.transactions.type}</dt>
                <dd className="font-semibold text-[#141C17]">
                  {selectedTx.type === 'CREDIT'
                    ? t.transactions.creditGiven
                    : t.transactions.moneyReceived}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#6B7770]">{t.transactions.amount}</dt>
                <dd className="font-mono-tabular font-bold text-[#141C17]">
                  {formatRupees(selectedTx.amount)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#6B7770]">{t.transactions.dateTime}</dt>
                <dd className="text-[#141C17]">{formatDateTime(selectedTx.created_at, lang)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#6B7770]">{t.transactions.status}</dt>
                <dd className="font-medium text-[#141C17]">
                  {selectedTx.status === 'UNDONE'
                    ? t.transactions.undone
                    : t.transactions.confirmed}
                </dd>
              </div>
              {selectedTx.description && (
                <div className="flex justify-between gap-4">
                  <dt className="text-[#6B7770]">{t.transactions.descriptionLabel}</dt>
                  <dd className="text-right text-[#141C17]">{selectedTx.description}</dd>
                </div>
              )}
            </dl>

            <div className="mt-6 flex items-center justify-end gap-3">
              {selectedTx.status === 'CONFIRMED' && (
                <button
                  type="button"
                  onClick={() => setUndoTarget(selectedTx)}
                  className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#B91C1C] px-4 py-2 text-sm font-semibold text-[#B91C1C] hover:bg-red-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>{t.transactions.undo}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="min-h-[42px] rounded-xl bg-[#14532D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0F3F22]"
              >
                {t.common.close}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={undoTarget !== null}
        title={t.transactions.undo}
        message={t.transactions.undoConfirm}
        confirmLabel={t.transactions.undo}
        cancelLabel={t.common.cancel}
        destructive
        loading={undoing}
        error={undoError}
        onConfirm={() => void handleConfirmUndo()}
        onCancel={() => {
          setUndoTarget(null);
          setUndoError(null);
        }}
      />
    </div>
  );
}
