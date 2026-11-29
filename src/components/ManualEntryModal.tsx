import React, { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, AlertCircle, UserPlus, X } from 'lucide-react';
import type { AppLanguage, Customer, TransactionType } from '../types/ledger.ts';
import { formatRupees, translations } from '../i18n/translations.ts';
import { ApiClientError, api } from '../services/api.ts';

interface ManualEntryModalProps {
  open: boolean;
  lang: AppLanguage;
  customers: Customer[];
  initialCustomerId?: number | null;
  initialType?: TransactionType;
  onClose: () => void;
  onSaved: (message: string) => void;
  onCustomerCreated: (customer: Customer) => void;
}

export function ManualEntryModal({
  open,
  lang,
  customers,
  initialCustomerId = null,
  initialType = 'CREDIT',
  onClose,
  onSaved,
  onCustomerCreated,
}: ManualEntryModalProps) {
  const t = translations[lang];

  const [customerId, setCustomerId] = useState<string>(initialCustomerId ? String(initialCustomerId) : '');
  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [overpaymentInfo, setOverpaymentInfo] = useState<{
    currentBalance: number;
    excessAmount: number;
  } | null>(null);

  const [addingCustomer, setAddingCustomer] = useState<boolean>(false);
  const [newCustomerName, setNewCustomerName] = useState<string>('');
  const [newCustomerPhone, setNewCustomerPhone] = useState<string>('');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => crypto.randomUUID());

  useEffect(() => {
    if (open) {
      setCustomerId(initialCustomerId ? String(initialCustomerId) : '');
      setType(initialType);
      setAmount('');
      setDescription('');
      setErrorMsg(null);
      setOverpaymentInfo(null);
      setAddingCustomer(false);
      setNewCustomerName('');
      setNewCustomerPhone('');
      setIdempotencyKey(crypto.randomUUID());
    }
  }, [open, initialCustomerId, initialType]);

  if (!open) {
    return null;
  }

  const selectedCustomer = customers.find((c) => String(c.id) === customerId) ?? null;

  const handleQuickCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerName.trim()) {
      setErrorMsg(lang === 'ta' ? 'வாடிக்கையாளர் பெயரை உள்ளிடவும்.' : 'Please enter a customer name.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await api.createCustomer({
        name: newCustomerName.trim(),
        phone: newCustomerPhone.trim() || null,
      });
      onCustomerCreated(created);
      setCustomerId(String(created.id));
      setAddingCustomer(false);
      setNewCustomerName('');
      setNewCustomerPhone('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create customer.');
    } finally {
      setSubmitting(false);
    }
  };

  const submitTransaction = async (allowOverpayment = false) => {
    const parsedCustomerId = Number(customerId);
    const parsedAmount = Number(amount);

    if (!parsedCustomerId || parsedCustomerId <= 0) {
      setErrorMsg(lang === 'ta' ? 'வாடிக்கையாளரைத் தேர்ந்தெடுக்கவும்.' : 'Please select a customer.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg(lang === 'ta' ? 'பூஜ்ஜியத்தை விட அதிக தொகையை உள்ளிடவும்.' : 'Please enter an amount greater than ₹0.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const result = await api.createTransaction({
        customer_id: parsedCustomerId,
        type,
        amount: parsedAmount,
        description: description.trim() || null,
        allow_overpayment: allowOverpayment,
        idempotency_key: idempotencyKey,
      });

      const msg =
        type === 'CREDIT'
          ? lang === 'ta'
            ? `${result.customer.name} கணக்கில் ${formatRupees(result.transaction.amount)} கடன் சேர்க்கப்பட்டது.`
            : `${formatRupees(result.transaction.amount)} credit added for ${result.customer.name}.`
          : lang === 'ta'
          ? `${result.customer.name} வழங்கிய ${formatRupees(result.transaction.amount)} வரவு சேமிக்கப்பட்டது. மீதி: ${formatRupees(result.customer.outstanding_balance)}.`
          : `${formatRupees(result.transaction.amount)} repayment recorded for ${result.customer.name}. Remaining balance: ${formatRupees(result.customer.outstanding_balance)}.`;

      onSaved(msg);
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'OVERPAYMENT_CONFIRMATION_REQUIRED') {
        const currentBalance = Number(err.details?.current_balance ?? 0);
        const excessAmount = Number(err.details?.excess_amount ?? 0);
        setOverpaymentInfo({ currentBalance, excessAmount });
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Could not save transaction.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-entry-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white border border-[#E5E5E0] p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E5E5E0]">
          <h2 id="manual-entry-title" className="text-lg font-bold text-[#141C17]">
            {t.common.manualEntryTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#525E56] hover:bg-[#F2F2EE]"
            aria-label={t.common.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {addingCustomer ? (
          <form onSubmit={handleQuickCreateCustomer} className="mt-5 space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#141C17] mb-1.5">
                {t.customers.nameLabel}
              </label>
              <input
                type="text"
                value={newCustomerName}
                onChange={(e) => setNewCustomerName(e.target.value)}
                placeholder="e.g. Karthik"
                className="w-full min-h-[46px] rounded-xl border border-[#D6D6CE] px-3.5 text-base text-[#141C17] focus:border-[#14532D] focus:outline-none"
                autoFocus
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#141C17] mb-1.5">
                {t.customers.phoneLabel} <span className="text-[#6B7770] font-normal">({t.customers.optional})</span>
              </label>
              <input
                type="tel"
                value={newCustomerPhone}
                onChange={(e) => setNewCustomerPhone(e.target.value)}
                placeholder="98400 00000"
                className="w-full min-h-[46px] rounded-xl border border-[#D6D6CE] px-3.5 text-base text-[#141C17] focus:border-[#14532D] focus:outline-none"
              />
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-[#B91C1C]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setAddingCustomer(false);
                  setErrorMsg(null);
                }}
                className="min-h-[44px] rounded-xl border border-[#D6D6CE] px-4 py-2 text-sm font-medium text-[#141C17]"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] rounded-xl bg-[#14532D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-60"
              >
                {t.customers.saveCustomer}
              </button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitTransaction(false);
            }}
            className="mt-5 space-y-4"
          >
            {/* Segmented Type Selector */}
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F2F2EE] p-1">
              <button
                type="button"
                onClick={() => {
                  setType('CREDIT');
                  setOverpaymentInfo(null);
                }}
                className={`min-h-[44px] flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                  type === 'CREDIT'
                    ? 'bg-white text-[#B45309] shadow-sm'
                    : 'text-[#525E56] hover:text-[#141C17]'
                }`}
              >
                <ArrowUpRight className="h-4 w-4" />
                <span>{t.voice.creditPurchase}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('REPAYMENT');
                  setOverpaymentInfo(null);
                }}
                className={`min-h-[44px] flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                  type === 'REPAYMENT'
                    ? 'bg-white text-[#059669] shadow-sm'
                    : 'text-[#525E56] hover:text-[#141C17]'
                }`}
              >
                <ArrowDownLeft className="h-4 w-4" />
                <span>{t.voice.repayment}</span>
              </button>
            </div>

            {/* Customer select + quick add */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="manual-customer" className="text-sm font-medium text-[#141C17]">
                  {t.voice.customerLabel}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setAddingCustomer(true);
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D] hover:underline"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>{t.customers.addCustomer}</span>
                </button>
              </div>
              <select
                id="manual-customer"
                value={customerId}
                onChange={(e) => {
                  setCustomerId(e.target.value);
                  setOverpaymentInfo(null);
                }}
                className="w-full min-h-[46px] rounded-xl border border-[#D6D6CE] bg-white px-3.5 text-base text-[#141C17] focus:border-[#14532D] focus:outline-none"
              >
                <option value="">{t.common.selectCustomerPlaceholder}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({formatRupees(c.outstanding_balance)})
                  </option>
                ))}
              </select>
              {selectedCustomer && (
                <p className="mt-1.5 text-xs text-[#525E56]">
                  {t.customers.outstandingBalance}:{' '}
                  <span className="font-mono-tabular font-semibold text-[#141C17]">
                    {formatRupees(selectedCustomer.outstanding_balance)}
                  </span>
                </p>
              )}
            </div>

            {/* Amount */}
            <div>
              <label htmlFor="manual-amount" className="block text-sm font-medium text-[#141C17] mb-1.5">
                {t.common.amountRupees}
              </label>
              <input
                id="manual-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="1"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setOverpaymentInfo(null);
                }}
                placeholder="500"
                className="w-full min-h-[48px] rounded-xl border border-[#D6D6CE] px-3.5 text-lg font-mono-tabular font-semibold text-[#141C17] focus:border-[#14532D] focus:outline-none"
                required
              />
            </div>

            {/* Notes */}
            <div>
              <label htmlFor="manual-desc" className="block text-sm font-medium text-[#141C17] mb-1.5">
                {t.voice.notesLabel} <span className="text-[#6B7770] font-normal">({t.customers.optional})</span>
              </label>
              <input
                id="manual-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={type === 'CREDIT' ? 'Groceries, rice, milk…' : 'Cash or UPI…'}
                className="w-full min-h-[46px] rounded-xl border border-[#D6D6CE] px-3.5 text-base text-[#141C17] focus:border-[#14532D] focus:outline-none"
              />
            </div>

            {overpaymentInfo && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                <p className="font-semibold">{t.voice.overpaymentTitle}</p>
                <p className="mt-1">
                  {lang === 'ta'
                    ? `வாடிக்கையாளர் பாக்கி ${formatRupees(overpaymentInfo.currentBalance)}. இது ${formatRupees(overpaymentInfo.excessAmount)} அதிகம். இதை முன்பணமாகச் சேமிக்கவா?`
                    : `Current balance is ${formatRupees(overpaymentInfo.currentBalance)}. This payment is ${formatRupees(overpaymentInfo.excessAmount)} higher than owed. Save anyway?`}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void submitTransaction(true)}
                    className="min-h-[40px] rounded-lg bg-[#B45309] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
                  >
                    {t.voice.confirmOverpayment}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverpaymentInfo(null)}
                    className="min-h-[40px] rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-950"
                  >
                    {t.common.cancel}
                  </button>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-[#B91C1C]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {!overpaymentInfo && (
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-xl border border-[#D6D6CE] px-4 py-2 text-sm font-medium text-[#141C17] hover:bg-[#F7F7F5]"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] rounded-xl bg-[#14532D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-60"
                >
                  {submitting ? t.voice.saving : t.voice.confirm}
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
