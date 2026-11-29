import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import type {
  AppLanguage,
  Customer,
  DashboardSummary,
  ShopSettings,
  SpeechLanguage,
  Transaction,
  TransactionType,
} from './types/ledger.ts';
import { api } from './services/api.ts';
import { TopBar, type ActiveRoute } from './components/TopBar.tsx';
import { ManualEntryModal } from './components/ManualEntryModal.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { CustomersPage } from './pages/CustomersPage.tsx';
import { CustomerDetailPage } from './pages/CustomerDetailPage.tsx';
import { TransactionsPage } from './pages/TransactionsPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';

export default function App() {
  const [route, setRoute] = useState<ActiveRoute>('dashboard');
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [txCustomerFilter, setTxCustomerFilter] = useState<number | null>(null);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<number>(0);

  const [manualModalOpen, setManualModalOpen] = useState<boolean>(false);
  const [manualModalType, setManualModalType] = useState<TransactionType>('CREDIT');
  const [manualModalCustomerId, setManualModalCustomerId] = useState<number | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastError, setToastError] = useState<boolean>(false);

  const loadAll = useCallback(async () => {
    try {
      const [dashboardData, customerList, txList] = await Promise.all([
        api.getDashboard(),
        api.listCustomers(),
        api.listTransactions({ limit: 300 }),
      ]);
      setSummary(dashboardData);
      setCustomers(customerList);
      setTransactions(txList);
      setLoadError(null);
      setRefreshToken((prev) => prev + 1);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to connect to KAVI ledger server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const lang: AppLanguage = summary?.settings.preferred_language ?? 'en';
  const speechLang: SpeechLanguage = summary?.settings.speech_language ?? 'en-IN';

  const handleLanguageChange = async (newLang: AppLanguage) => {
    const matchingSpeech: SpeechLanguage = newLang === 'ta' ? 'ta-IN' : 'en-IN';
    try {
      const updated = await api.updateSettings({
        preferred_language: newLang,
        speech_language: matchingSpeech,
      });
      setSummary((prev) => (prev ? { ...prev, settings: updated } : prev));
    } catch (err) {
      setToastError(true);
      setToastMessage(err instanceof Error ? err.message : 'Could not save language settings.');
    }
  };

  const handleSpeechLangChange = async (newSpeech: SpeechLanguage) => {
    try {
      const updated = await api.updateSettings({ speech_language: newSpeech });
      setSummary((prev) => (prev ? { ...prev, settings: updated } : prev));
    } catch (err) {
      setToastError(true);
      setToastMessage(err instanceof Error ? err.message : 'Could not save speech language.');
    }
  };

  const handleClearDemo = async () => {
    try {
      const updated = await api.clearDemoData();
      setSummary(updated);
      await loadAll();
      setToastError(false);
      setToastMessage(lang === 'ta' ? 'மாதிரி தரவு நீக்கப்பட்டது.' : 'Sample data cleared.');
    } catch (err) {
      setToastError(true);
      setToastMessage(err instanceof Error ? err.message : 'Could not clear sample data.');
    }
  };

  const handleOpenManualEntry = (type: TransactionType = 'CREDIT', customerId: number | null = null) => {
    setManualModalType(type);
    setManualModalCustomerId(customerId);
    setManualModalOpen(true);
  };

  const handleOpenCustomer = (customerId: number) => {
    setSelectedCustomerId(customerId);
    setRoute('customer-detail');
  };

  const handleOpenTransactions = (customerId?: number) => {
    setTxCustomerFilter(customerId ?? null);
    setRoute('transactions');
  };

  const handleSettingsUpdated = (updated: ShopSettings) => {
    setSummary((prev) => (prev ? { ...prev, settings: updated } : prev));
  };

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#141C17] pb-24 md:pb-12">
      <TopBar
        activeRoute={route}
        lang={lang}
        onNavigate={(target) => {
          if (target === 'transactions') {
            setTxCustomerFilter(null);
          }
          setRoute(target);
        }}
        onNewEntry={() => handleOpenManualEntry('CREDIT', null)}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role={toastError ? 'alert' : 'status'}
          className={`fixed top-18 right-4 z-40 max-w-sm rounded-xl border bg-white px-4 py-3 shadow-lg flex items-center gap-2.5 ${
            toastError ? 'border-red-200' : 'border-[#059669]/30'
          }`}
        >
          {toastError ? (
            <AlertCircle className="h-5 w-5 shrink-0 text-[#B91C1C]" />
          ) : (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#059669]" />
          )}
          <p className="text-sm font-medium text-[#141C17]">{toastMessage}</p>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 sm:pt-8">
        {loading ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-10 w-64 rounded-xl bg-[#E5E5E0]" />
            <div className="h-64 rounded-2xl bg-white border border-[#E5E5E0]" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="h-24 rounded-2xl bg-white border border-[#E5E5E0]" />
              <div className="h-24 rounded-2xl bg-white border border-[#E5E5E0]" />
              <div className="h-24 rounded-2xl bg-white border border-[#E5E5E0]" />
              <div className="h-24 rounded-2xl bg-white border border-[#E5E5E0]" />
            </div>
          </div>
        ) : loadError || !summary ? (
          <div className="rounded-2xl border border-red-200 bg-white p-8 text-center max-w-lg mx-auto">
            <AlertCircle className="h-8 w-8 text-[#B91C1C] mx-auto" />
            <h2 className="mt-3 text-lg font-bold text-[#141C17]">Unable to load KAVI</h2>
            <p className="mt-1 text-sm text-[#525E56]">{loadError}</p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadAll();
              }}
              className="mt-5 min-h-[44px] rounded-xl bg-[#14532D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0F3F22]"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {route === 'dashboard' && (
              <DashboardPage
                summary={summary}
                customers={customers}
                lang={lang}
                speechLang={speechLang}
                onLanguageChange={(l) => void handleLanguageChange(l)}
                onSpeechLangChange={(s) => void handleSpeechLangChange(s)}
                onLedgerUpdated={loadAll}
                onClearDemo={handleClearDemo}
                onOpenManualEntry={handleOpenManualEntry}
                onOpenCustomer={handleOpenCustomer}
                onOpenCustomersPage={() => setRoute('customers')}
                onOpenTransactionsPage={handleOpenTransactions}
              />
            )}

            {route === 'customers' && (
              <CustomersPage
                customers={customers}
                lang={lang}
                onSelectCustomer={handleOpenCustomer}
                onLedgerUpdated={loadAll}
              />
            )}

            {route === 'customer-detail' && selectedCustomerId !== null && (
              <CustomerDetailPage
                customerId={selectedCustomerId}
                lang={lang}
                refreshToken={refreshToken}
                onBack={() => setRoute('customers')}
                onOpenManualEntry={(type, cid) => handleOpenManualEntry(type, cid)}
                onLedgerUpdated={loadAll}
              />
            )}

            {route === 'transactions' && (
              <TransactionsPage
                transactions={transactions}
                customers={customers}
                lang={lang}
                initialCustomerFilter={txCustomerFilter}
                onLedgerUpdated={loadAll}
                onOpenCustomer={handleOpenCustomer}
              />
            )}

            {route === 'settings' && (
              <SettingsPage
                settings={summary.settings}
                hasDemoData={summary.has_demo_data}
                onSettingsUpdated={handleSettingsUpdated}
                onLedgerUpdated={loadAll}
              />
            )}
          </>
        )}
      </main>

      <ManualEntryModal
        open={manualModalOpen}
        lang={lang}
        customers={customers}
        initialCustomerId={manualModalCustomerId}
        initialType={manualModalType}
        onClose={() => setManualModalOpen(false)}
        onSaved={(msg) => {
          setToastMessage(msg);
          void loadAll();
        }}
        onCustomerCreated={() => {
          void loadAll();
        }}
      />
    </div>
  );
}
