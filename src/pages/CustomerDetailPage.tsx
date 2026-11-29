import React, { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Phone, RotateCcw } from 'lucide-react';
import type { AppLanguage, Customer, Transaction, TransactionType } from '../types/ledger.ts';
import { formatDateTime, formatRupees, translations } from '../i18n/translations.ts';
import { api } from '../services/api.ts';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';

interface CustomerDetailPageProps {
  customerId: number;
  lang: AppLanguage;
  refreshToken: number;
  onBack: () => void;
  onOpenManualEntry: (type: TransactionType, customerId: number) => void;
  onLedgerUpdated: () => Promise<void>;
}

export function CustomerDetailPage({
  customerId,
  lang,
  refreshToken,
  onBack,
  onOpenManualEntry,
  onLedgerUpdated,
}: CustomerDetailPageProps) {
  const t = translations[lang];

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [undoTarget, setUndoTarget] = useState<Transaction | null>(null);
  const [undoing, setUndoing] = useState<boolean>(false);
  const [undoError, setUndoError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [cust, txs] = await Promise.all([
          api.getCustomer(customerId),
          api.getCustomerTransactions(customerId),
        ]);
        if (active) {
          setCustomer(cust);
          setTransactions(txs);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load customer details.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [customerId, refreshToken]);

  const handleConfirmUndo = async () => {
    if (!undoTarget) return;
    setUndoing(true);
    setUndoError(null);
    try {
      await api.undoTransaction(undoTarget.id, 'Undone from customer ledger');
      await onLedgerUpdated();
      const [cust, txs] = await Promise.all([
        api.getCustomer(customerId),
        api.getCustomerTransactions(customerId),
      ]);
      setCustomer(cust);
      setTransactions(txs);
      setUndoTarget(null);
    } catch (err) {
      setUndoError(err instanceof Error ? err.message : 'Could not undo transaction.');
    } finally {
      setUndoing(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E5E5E0] bg-white p-8 text-center text-sm text-[#525E56]">
        {t.common.loading}
      </div>
    );
  }

  if (error || !customer) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] inline-flex items-center gap-2 text-sm font-semibold text-[#14532D] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.customers.backToList}</span>
        </button>
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-[#B91C1C]">
          {error ?? 'Customer not found.'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[40px] inline-flex items-center gap-2 text-sm font-semibold text-[#14532D] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{t.customers.backToList}</span>
      </button>

      {/* Customer Profile & Actions */}
      <div className="rounded-2xl border border-[#E5E5E0] bg-white p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#141C17]">
              {customer.name}
            </h1>
            {customer.phone && (
              <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-[#525E56]">
                <Phone className="h-3.5 w-3.5" />
                <span>{customer.phone}</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenManualEntry('CREDIT', customer.id)}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#B45309] bg-amber-50 px-4 py-2 text-sm font-semibold text-[#B45309] hover:bg-amber-100 whitespace-nowrap"
            >
              <ArrowUpRight className="h-4 w-4" />
              <span>{t.customers.recordCredit}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenManualEntry('REPAYMENT', customer.id)}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#14532D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0F3F22] whitespace-nowrap"
            >
              <ArrowDownLeft className="h-4 w-4" />
              <span>{t.customers.recordRepayment}</span>
            </button>
          </div>
        </div>

        {/* 3-Column Balance Summary */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-[#EFEFEA]">
          <div>
            <p className="text-xs font-medium text-[#525E56]">{t.customers.outstandingBalance}</p>
            <p
              className={`mt-1 text-2xl sm:text-3xl font-mono-tabular font-bold ${
                customer.outstanding_balance > 0 ? 'text-[#B45309]' : 'text-[#059669]'
              }`}
            >
              {formatRupees(customer.outstanding_balance)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#525E56]">{t.customers.totalCredit}</p>
            <p className="mt-1 text-xl sm:text-2xl font-mono-tabular font-bold text-[#141C17]">
              {formatRupees(customer.total_credit)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#525E56]">{t.customers.totalRepayments}</p>
            <p className="mt-1 text-xl sm:text-2xl font-mono-tabular font-bold text-[#059669]">
              {formatRupees(customer.total_repayments)}
            </p>
          </div>
        </div>
      </div>

      {/* Transaction History */}
      <section className="rounded-2xl border border-[#E5E5E0] bg-white p-5 sm:p-6">
        <h2 className="text-base font-display font-bold text-[#141C17] pb-3 border-b border-[#EFEFEA]">
          {t.customers.historyTitle}
        </h2>

        {transactions.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#525E56]">{t.dashboard.noTransactions}</div>
        ) : (
          <ul className="divide-y divide-[#EFEFEA]">
            {transactions.map((tx) => {
              const isCredit = tx.type === 'CREDIT';
              const isUndone = tx.status === 'UNDONE';
              return (
                <li
                  key={tx.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4"
                >
                  <div className="flex items-start gap-3">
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
                    <div>
                      <p className="text-sm font-semibold text-[#141C17]">
                        {isCredit ? t.transactions.creditGiven : t.transactions.moneyReceived}
                        {isUndone && (
                          <span className="ml-2 text-xs font-semibold text-[#8A948D]">
                            ({t.transactions.undone})
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#6B7770] mt-0.5">
                        {formatDateTime(tx.created_at, lang)}
                        {tx.description && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span>{tx.description}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    <span
                      className={`text-base font-mono-tabular font-bold ${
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

                    {!isUndone && (
                      <button
                        type="button"
                        onClick={() => setUndoTarget(tx)}
                        className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-[#E5E5E0] px-2.5 py-1 text-xs font-medium text-[#525E56] hover:border-[#B91C1C] hover:text-[#B91C1C]"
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
        )}
      </section>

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
