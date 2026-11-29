import React, { useMemo, useState } from 'react';
import { ChevronRight, Edit2, Phone, Plus, Search, Trash2, X } from 'lucide-react';
import type { AppLanguage, Customer } from '../types/ledger.ts';
import { formatRupees, translations } from '../i18n/translations.ts';
import { api } from '../services/api.ts';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';

interface CustomersPageProps {
  customers: Customer[];
  lang: AppLanguage;
  onSelectCustomer: (customerId: number) => void;
  onLedgerUpdated: () => Promise<void>;
}

export function CustomersPage({
  customers,
  lang,
  onSelectCustomer,
  onLedgerUpdated,
}: CustomersPageProps) {
  const t = translations[lang];

  const [search, setSearch] = useState<string>('');
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [nameInput, setNameInput] = useState<string>('');
  const [phoneInput, setPhoneInput] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.toLowerCase().includes(q))
    );
  }, [customers, search]);

  const openAddModal = () => {
    setEditingCustomer(null);
    setNameInput('');
    setPhoneInput('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (customer: Customer, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingCustomer(customer);
    setNameInput(customer.name);
    setPhoneInput(customer.phone ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) {
      setFormError(lang === 'ta' ? 'பெயரை உள்ளிடவும்.' : 'Customer name is required.');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      if (editingCustomer) {
        await api.updateCustomer(editingCustomer.id, {
          name: nameInput.trim(),
          phone: phoneInput.trim() || null,
        });
      } else {
        await api.createCustomer({
          name: nameInput.trim(),
          phone: phoneInput.trim() || null,
        });
      }
      await onLedgerUpdated();
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save customer.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteCustomer(deleteTarget.id);
      await onLedgerUpdated();
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not delete customer.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#141C17]">{t.customers.title}</h1>
          <p className="mt-1 text-sm text-[#525E56]">{t.customers.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#14532D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0F3F22] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{t.customers.addCustomer}</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7770]" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.customers.searchPlaceholder}
          className="w-full min-h-[48px] rounded-xl border border-[#E5E5E0] bg-white pl-10 pr-4 text-base text-[#141C17] placeholder:text-[#8A948D] focus:border-[#14532D] focus:outline-none"
        />
      </div>

      {/* Customer List */}
      {filteredCustomers.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E5E0] bg-white p-10 text-center">
          <p className="text-base font-semibold text-[#141C17]">{t.customers.noCustomers}</p>
          <p className="mt-1 text-sm text-[#525E56]">{t.customers.noCustomersDesc}</p>
          <button
            type="button"
            onClick={openAddModal}
            className="mt-5 min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#14532D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0F3F22]"
          >
            <Plus className="h-4 w-4" />
            <span>{t.customers.addCustomer}</span>
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E5E5E0] bg-white overflow-hidden">
          <ul className="divide-y divide-[#EFEFEA]">
            {filteredCustomers.map((customer) => (
              <li
                key={customer.id}
                onClick={() => onSelectCustomer(customer.id)}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 py-4 hover:bg-[#F7F7F5] cursor-pointer transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <p className="text-base font-bold text-[#141C17] truncate">{customer.name}</p>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B7770]">
                    {customer.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        <span>{customer.phone}</span>
                      </span>
                    )}
                    <span>
                      {t.customers.totalCredit}:{' '}
                      <span className="font-mono-tabular font-medium text-[#141C17]">
                        {formatRupees(customer.total_credit)}
                      </span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t.customers.totalRepayments}:{' '}
                      <span className="font-mono-tabular font-medium text-[#141C17]">
                        {formatRupees(customer.total_repayments)}
                      </span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-[#6B7770]">
                      {customer.outstanding_balance === 0 ? t.customers.settled : t.customers.outstandingBalance}
                    </p>
                    <p
                      className={`text-lg font-mono-tabular font-bold ${
                        customer.outstanding_balance > 0 ? 'text-[#B45309]' : 'text-[#059669]'
                      }`}
                    >
                      {formatRupees(customer.outstanding_balance)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => openEditModal(customer, e)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#525E56] hover:bg-white hover:text-[#141C17]"
                      aria-label={`${t.customers.editCustomer} ${customer.name}`}
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteError(null);
                        setDeleteTarget(customer);
                      }}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#525E56] hover:bg-red-50 hover:text-[#B91C1C]"
                      aria-label={`${t.customers.deleteCustomer} ${customer.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <ChevronRight className="h-4 w-4 text-[#8A948D] hidden sm:block" />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Add / Edit Customer Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-[#E5E5E0] p-6 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#EFEFEA]">
              <h2 className="text-lg font-bold text-[#141C17]">
                {editingCustomer ? t.customers.editCustomer : t.customers.addCustomer}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#525E56] hover:bg-[#F2F2EE]"
                aria-label={t.common.close}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#141C17] mb-1.5">
                  {t.customers.nameLabel}
                </label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Ramesh"
                  className="w-full min-h-[46px] rounded-xl border border-[#D6D6CE] px-3.5 text-base text-[#141C17] focus:border-[#14532D] focus:outline-none"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#141C17] mb-1.5">
                  {t.customers.phoneLabel}{' '}
                  <span className="text-[#6B7770] font-normal">({t.customers.optional})</span>
                </label>
                <input
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="98401 22310"
                  className="w-full min-h-[46px] rounded-xl border border-[#D6D6CE] px-3.5 text-base text-[#141C17] focus:border-[#14532D] focus:outline-none"
                />
              </div>

              {formError && <p className="text-sm font-medium text-[#B91C1C]">{formError}</p>}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] rounded-xl border border-[#D6D6CE] px-4 py-2 text-sm font-medium text-[#141C17]"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] rounded-xl bg-[#14532D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-60"
                >
                  {t.customers.saveCustomer}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title={t.customers.deleteCustomer}
        message={`${deleteTarget?.name ?? ''}: ${t.customers.deleteConfirm}`}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        destructive
        loading={deleting}
        error={deleteError}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
      />
    </div>
  );
}
