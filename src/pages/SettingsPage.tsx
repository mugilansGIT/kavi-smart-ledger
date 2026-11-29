import React, { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, Trash2 } from 'lucide-react';
import type { AppLanguage, ShopSettings, SpeechLanguage } from '../types/ledger.ts';
import { translations } from '../i18n/translations.ts';
import { getVoiceCapabilities } from '../services/speechService.ts';
import { api } from '../services/api.ts';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';

interface SettingsPageProps {
  settings: ShopSettings;
  hasDemoData: boolean;
  onSettingsUpdated: (settings: ShopSettings) => void;
  onLedgerUpdated: () => Promise<void>;
}

export function SettingsPage({
  settings,
  hasDemoData,
  onSettingsUpdated,
  onLedgerUpdated,
}: SettingsPageProps) {
  const lang = settings.preferred_language;
  const t = translations[lang];
  const capabilities = useMemo(() => getVoiceCapabilities(), []);

  const [shopName, setShopName] = useState<string>(settings.shop_name);
  const [preferredLanguage, setPreferredLanguage] = useState<AppLanguage>(settings.preferred_language);
  const [speechLanguage, setSpeechLanguage] = useState<SpeechLanguage>(settings.speech_language);
  const [saving, setSaving] = useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [confirmResetOpen, setConfirmResetOpen] = useState<boolean>(false);
  const [dataActionBusy, setDataActionBusy] = useState<boolean>(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    setErrorMsg(null);
    try {
      const updated = await api.updateSettings({
        shop_name: shopName.trim(),
        preferred_language: preferredLanguage,
        speech_language: speechLanguage,
      });
      onSettingsUpdated(updated);
      setSavedNotice(translations[updated.preferred_language].settings.savedMessage);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearDemo = async () => {
    setDataActionBusy(true);
    setSavedNotice(null);
    setErrorMsg(null);
    try {
      await api.clearDemoData();
      await onLedgerUpdated();
      setSavedNotice(lang === 'ta' ? 'மாதிரி தரவு நீக்கப்பட்டது.' : 'Sample data cleared.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not clear sample data.');
    } finally {
      setDataActionBusy(false);
    }
  };

  const handleRestoreDemo = async () => {
    setDataActionBusy(true);
    setSavedNotice(null);
    setErrorMsg(null);
    try {
      await api.resetDemoData();
      await onLedgerUpdated();
      setSavedNotice(lang === 'ta' ? 'மாதிரி தரவு மீட்டமைக்கப்பட்டது.' : 'Sample data restored.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not restore sample data.');
    } finally {
      setDataActionBusy(false);
    }
  };

  const handleResetAll = async () => {
    setDataActionBusy(true);
    setSavedNotice(null);
    setErrorMsg(null);
    try {
      await api.resetAllData();
      await onLedgerUpdated();
      setConfirmResetOpen(false);
      setSavedNotice(lang === 'ta' ? 'அனைத்து தரவும் அழிக்கப்பட்டது.' : 'All ledger data has been reset.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not reset ledger data.');
    } finally {
      setDataActionBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-display font-bold text-[#141C17]">{t.settings.title}</h1>
        <p className="mt-1 text-sm text-[#525E56]">{t.settings.subtitle}</p>
      </div>

      {/* Shop & Language Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-[#E5E5E0] bg-white p-5 sm:p-6 space-y-5"
      >
        <div>
          <label htmlFor="shop-name-input" className="block text-sm font-semibold text-[#141C17] mb-1.5">
            {t.settings.shopName}
          </label>
          <input
            id="shop-name-input"
            type="text"
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            className="w-full min-h-[46px] rounded-xl border border-[#D6D6CE] px-3.5 text-base text-[#141C17] focus:border-[#14532D] focus:outline-none"
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pref-lang-select" className="block text-sm font-semibold text-[#141C17] mb-1.5">
              {t.settings.preferredLanguage}
            </label>
            <select
              id="pref-lang-select"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as AppLanguage)}
              className="w-full min-h-[46px] rounded-xl border border-[#D6D6CE] bg-white px-3.5 text-sm text-[#141C17] focus:border-[#14532D] focus:outline-none"
            >
              <option value="en">English</option>
              <option value="ta">தமிழ் (Tamil)</option>
            </select>
          </div>

          <div>
            <label htmlFor="speech-lang-select" className="block text-sm font-semibold text-[#141C17] mb-1.5">
              {t.settings.speechLanguage}
            </label>
            <select
              id="speech-lang-select"
              value={speechLanguage}
              onChange={(e) => setSpeechLanguage(e.target.value as SpeechLanguage)}
              className="w-full min-h-[46px] rounded-xl border border-[#D6D6CE] bg-white px-3.5 text-sm text-[#141C17] focus:border-[#14532D] focus:outline-none"
            >
              <option value="en-IN">English (India · en-IN)</option>
              <option value="ta-IN">தமிழ் (இந்தியா · ta-IN)</option>
            </select>
          </div>
        </div>

        {savedNotice && (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-[#059669]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        {errorMsg && (
          <p role="alert" className="text-sm font-medium text-[#B91C1C]">
            {errorMsg}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] rounded-xl bg-[#14532D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-60"
          >
            {t.settings.saveSettings}
          </button>
        </div>
      </form>

      {/* Voice Support Status */}
      <section className="rounded-2xl border border-[#E5E5E0] bg-white p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-display font-bold text-[#141C17]">{t.settings.voiceSupportTitle}</h2>
        <dl className="divide-y divide-[#EFEFEA] text-sm">
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-[#525E56]">{t.settings.speechRecognition}</dt>
            <dd
              className={`font-semibold ${
                capabilities.recognitionSupported ? 'text-[#059669]' : 'text-[#B45309]'
              }`}
            >
              {capabilities.recognitionSupported ? t.settings.supported : t.settings.fallbackActive}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-[#525E56]">{t.settings.speechSynthesis}</dt>
            <dd
              className={`font-semibold ${
                capabilities.synthesisSupported ? 'text-[#059669]' : 'text-[#525E56]'
              }`}
            >
              {capabilities.synthesisSupported ? t.settings.supported : t.settings.fallbackActive}
            </dd>
          </div>
        </dl>
      </section>

      {/* Data Management */}
      <section className="rounded-2xl border border-[#E5E5E0] bg-white p-5 sm:p-6 space-y-5">
        <h2 className="text-base font-display font-bold text-[#141C17]">{t.settings.dataManagement}</h2>

        <div className="divide-y divide-[#EFEFEA]">
          {hasDemoData && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 first:pt-0">
              <div>
                <p className="text-sm font-semibold text-[#141C17]">{t.settings.clearDemoTitle}</p>
                <p className="text-xs text-[#525E56] mt-0.5">{t.settings.clearDemoDesc}</p>
              </div>
              <button
                type="button"
                disabled={dataActionBusy}
                onClick={() => void handleClearDemo()}
                className="min-h-[42px] self-start sm:self-auto rounded-xl border border-[#D6D6CE] bg-white px-4 py-2 text-xs font-semibold text-[#141C17] hover:bg-[#F7F7F5] whitespace-nowrap shrink-0"
              >
                {t.settings.clearDemoBtn}
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 first:pt-0">
            <div>
              <p className="text-sm font-semibold text-[#141C17]">{t.settings.resetDemoTitle}</p>
              <p className="text-xs text-[#525E56] mt-0.5">{t.settings.resetDemoDesc}</p>
            </div>
            <button
              type="button"
              disabled={dataActionBusy}
              onClick={() => void handleRestoreDemo()}
              className="min-h-[42px] self-start sm:self-auto inline-flex items-center gap-1.5 rounded-xl border border-[#D6D6CE] bg-white px-4 py-2 text-xs font-semibold text-[#141C17] hover:bg-[#F7F7F5] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.settings.resetDemoBtn}</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4">
            <div>
              <p className="text-sm font-semibold text-[#B91C1C]">{t.settings.resetAllTitle}</p>
              <p className="text-xs text-[#525E56] mt-0.5">{t.settings.resetAllDesc}</p>
            </div>
            <button
              type="button"
              disabled={dataActionBusy}
              onClick={() => setConfirmResetOpen(true)}
              className="min-h-[42px] self-start sm:self-auto inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t.settings.resetAllBtn}</span>
            </button>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        title={t.settings.resetAllTitle}
        message={t.settings.resetAllConfirm}
        confirmLabel={t.settings.resetAllBtn}
        cancelLabel={t.common.cancel}
        destructive
        loading={dataActionBusy}
        error={confirmResetOpen ? errorMsg : null}
        onConfirm={() => void handleResetAll()}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}
