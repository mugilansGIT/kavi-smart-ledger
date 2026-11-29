import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Edit3,
  History,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  Customer,
  ParsedVoiceCommand,
  SpeechLanguage,
  Transaction,
  TransactionType,
} from '../types/ledger.ts';
import { formatDateTime, formatRupees, translations } from '../i18n/translations.ts';
import { parseVoiceCommand } from '../services/voiceParser.ts';
import {
  getSpeechRecognitionConstructor,
  getVoiceCapabilities,
  mapSpeechError,
  speakText,
  stopSpeaking,
  type SpeechRecognitionInstance,
} from '../services/speechService.ts';
import { ApiClientError, api } from '../services/api.ts';

interface VoiceAssistantProps {
  lang: AppLanguage;
  speechLang: SpeechLanguage;
  customers: Customer[];
  onSpeechLangChange: (lang: SpeechLanguage) => void;
  onLedgerUpdated: () => Promise<void>;
  onOpenCustomer: (customerId: number) => void;
  onOpenHistoryForCustomer: (customerId: number) => void;
}

export function VoiceAssistant({
  lang,
  speechLang,
  customers,
  onSpeechLangChange,
  onLedgerUpdated,
  onOpenCustomer,
  onOpenHistoryForCustomer,
}: VoiceAssistantProps) {
  const t = translations[lang];
  const capabilities = useMemo(() => getVoiceCapabilities(), []);

  const [listening, setListening] = useState<boolean>(false);
  const [transcript, setTranscript] = useState<string>('');
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [ttsEnabled, setTtsEnabled] = useState<boolean>(true);

  const [parsed, setParsed] = useState<ParsedVoiceCommand | null>(null);
  const [editingDraft, setEditingDraft] = useState<boolean>(false);
  const [draftCustomerId, setDraftCustomerId] = useState<string>('');
  const [draftType, setDraftType] = useState<TransactionType>('CREDIT');
  const [draftAmount, setDraftAmount] = useState<string>('');
  const [draftDescription, setDraftDescription] = useState<string>('');
  const [draftIdempotencyKey, setDraftIdempotencyKey] = useState<string>(() => crypto.randomUUID());

  const [saving, setSaving] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [overpaymentInfo, setOverpaymentInfo] = useState<{
    currentBalance: number;
    excessAmount: number;
  } | null>(null);

  const [lastTransactionForUndo, setLastTransactionForUndo] = useState<Transaction | null>(null);
  const [customerHistoryPreview, setCustomerHistoryPreview] = useState<Transaction[]>([]);
  const [resultFeedback, setResultFeedback] = useState<{
    kind: 'success' | 'balance' | 'info';
    headline: string;
    detail?: string;
    amountDisplay?: number;
    customerId?: number;
  } | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const transcriptRef = useRef<string>('');
  const lastSubmittedTranscriptRef = useRef<string>('');

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  const customerMatches = useMemo(
    () =>
      customers.map((c) => ({
        id: c.id,
        name: c.name,
        outstanding_balance: c.outstanding_balance,
      })),
    [customers]
  );

  const syncDraftFieldsFromParsed = (result: ParsedVoiceCommand) => {
    setDraftCustomerId(result.matchedCustomer ? String(result.matchedCustomer.id) : '');
    setDraftType(result.transactionType ?? 'CREDIT');
    setDraftAmount(result.amount !== null ? String(result.amount) : '');
    setDraftDescription(result.description ?? '');
    setDraftIdempotencyKey(crypto.randomUUID());
    setEditingDraft(false);
    setOverpaymentInfo(null);
    setActionError(null);
  };

  const evaluateCommand = async (rawInput: string) => {
    const text = rawInput.trim();
    if (!text) {
      return;
    }

    setResultFeedback(null);
    setActionError(null);
    setOverpaymentInfo(null);
    setCustomerHistoryPreview([]);
    setLastTransactionForUndo(null);

    const previousDraft =
      parsed && (parsed.intent === 'ADD_CREDIT' || parsed.intent === 'ADD_REPAYMENT') ? parsed : null;
    const result = parseVoiceCommand(text, customerMatches, previousDraft);
    setParsed(result);
    syncDraftFieldsFromParsed(result);

    if (result.intent === 'GET_BALANCE' && result.matchedCustomer && !result.needsClarification) {
      const cust = customers.find((c) => c.id === result.matchedCustomer?.id);
      if (cust) {
        const spoken =
          lang === 'ta' || speechLang === 'ta-IN'
            ? `${cust.name} தற்போது ${cust.outstanding_balance} ரூபாய் பாக்கி வைத்திருக்கிறார்.`
            : `${cust.name} currently owes ${cust.outstanding_balance} rupees.`;
        setResultFeedback({
          kind: 'balance',
          headline:
            lang === 'ta'
              ? `${cust.name} — தற்போதைய பாக்கி`
              : `${cust.name} currently owes ${formatRupees(cust.outstanding_balance)}`,
          detail:
            lang === 'ta'
              ? `மொத்த கடன் ${formatRupees(cust.total_credit)} · வரவு ${formatRupees(cust.total_repayments)}`
              : `Total credit ${formatRupees(cust.total_credit)} · Repayments ${formatRupees(cust.total_repayments)}`,
          amountDisplay: cust.outstanding_balance,
          customerId: cust.id,
        });
        speakText(spoken, speechLang, ttsEnabled);
      }
    } else if (
      (result.intent === 'GET_CUSTOMER_HISTORY' || result.intent === 'SEARCH_CUSTOMER') &&
      result.matchedCustomer
    ) {
      try {
        const txs = await api.getCustomerTransactions(result.matchedCustomer.id);
        setCustomerHistoryPreview(txs.slice(0, 5));
        const cust = customers.find((c) => c.id === result.matchedCustomer?.id);
        if (cust) {
          const spoken =
            lang === 'ta' || speechLang === 'ta-IN'
              ? `${cust.name} கணக்கில் ${txs.length} பதிவுகள் உள்ளன. பாக்கி ${cust.outstanding_balance} ரூபாய்.`
              : `Found ${cust.name}. Outstanding balance is ${cust.outstanding_balance} rupees with ${txs.length} entries.`;
          speakText(spoken, speechLang, ttsEnabled);
        }
      } catch (err) {
        setCustomerHistoryPreview([]);
        setActionError(err instanceof Error ? err.message : 'Could not load customer history.');
      }
    } else if (result.intent === 'UNDO_LAST_TRANSACTION') {
      try {
        const last = await api.getLastTransaction();
        setLastTransactionForUndo(last);
        if (!last) {
          setActionError(
            lang === 'ta' ? 'ரத்து செய்யக் கூடிய பதிவுகள் இல்லை.' : 'There are no confirmed transactions available to undo.'
          );
        }
      } catch {
        setActionError(lang === 'ta' ? 'கடைசி பதிவை பெற முடியவில்லை.' : 'Could not load last transaction.');
      }
    }
  };

  const handleToggleListening = () => {
    setSpeechError(null);

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      setSpeechError(
        lang === 'ta'
          ? 'இந்த உலாவியில் குரல் அறிதல் ஆதரவு இல்லை. கீழே தட்டச்சு செய்யலாம்.'
          : 'Speech recognition is not supported in this browser. Type your command below instead.'
      );
      return;
    }

    try {
      stopSpeaking();
      const recognition = new RecognitionCtor();
      recognition.lang = speechLang;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      transcriptRef.current = '';
      lastSubmittedTranscriptRef.current = '';
      setInterimTranscript('');

      recognition.onstart = () => {
        setListening(true);
        setSpeechError(null);
      };

      recognition.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript ?? '';
          if (event.results[i].isFinal) {
            finalChunk += piece + ' ';
          } else {
            interimChunk += piece;
          }
        }

        if (finalChunk.trim()) {
          const combined = `${transcriptRef.current} ${finalChunk}`.trim();
          transcriptRef.current = combined;
          setTranscript(combined);
          setInterimTranscript('');
        } else {
          setInterimTranscript(interimChunk);
        }
      };

      recognition.onerror = (event) => {
        setListening(false);
        setInterimTranscript('');
        if (event.error !== 'aborted') {
          setSpeechError(mapSpeechError(event.error, lang));
        }
      };

      recognition.onend = () => {
        setListening(false);
        setInterimTranscript('');
        const captured = transcriptRef.current.trim();
        if (captured && captured !== lastSubmittedTranscriptRef.current) {
          lastSubmittedTranscriptRef.current = captured;
          void evaluateCommand(captured);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      setSpeechError(
        lang === 'ta'
          ? 'மைக்ரோஃபோனைத் தொடங்க முடியவில்லை. கீழே தட்டச்சு செய்யவும்.'
          : 'Unable to start microphone. Please type your command below.'
      );
    }
  };

  const handleConfirmTransaction = async (allowOverpayment = false) => {
    const customerIdNum = Number(draftCustomerId);
    const amountNum = Number(draftAmount);

    if (!customerIdNum || customerIdNum <= 0) {
      setActionError(lang === 'ta' ? 'வாடிக்கையாளரைத் தேர்ந்தெடுக்கவும்.' : 'Please select a customer.');
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setActionError(t.voice.missingAmountMsg);
      return;
    }

    setSaving(true);
    setActionError(null);

    try {
      const response = await api.createTransaction({
        customer_id: customerIdNum,
        type: draftType,
        amount: amountNum,
        description: draftDescription.trim() || null,
        allow_overpayment: allowOverpayment,
        idempotency_key: draftIdempotencyKey,
      });

      await onLedgerUpdated();

      const successText =
        draftType === 'CREDIT'
          ? lang === 'ta' || speechLang === 'ta-IN'
            ? `${response.customer.name} கணக்கில் ${response.transaction.amount} ரூபாய் கடன் சேர்க்கப்பட்டது.`
            : `${formatRupees(response.transaction.amount)} credit added for ${response.customer.name}.`
          : lang === 'ta' || speechLang === 'ta-IN'
          ? `${response.customer.name} வழங்கிய ${response.transaction.amount} ரூபாய் வரவு சேமிக்கப்பட்டது. மீதி ${response.customer.outstanding_balance} ரூபாய்.`
          : `${formatRupees(response.transaction.amount)} repayment recorded for ${response.customer.name}. Remaining balance: ${formatRupees(response.customer.outstanding_balance)}.`;

      setParsed(null);
      setEditingDraft(false);
      setOverpaymentInfo(null);
      setResultFeedback({
        kind: 'success',
        headline: successText,
        detail:
          lang === 'ta'
            ? `புதிய பாக்கி: ${formatRupees(response.customer.outstanding_balance)}`
            : `Updated balance: ${formatRupees(response.customer.outstanding_balance)}`,
        customerId: response.customer.id,
      });

      speakText(successText, speechLang, ttsEnabled);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'OVERPAYMENT_CONFIRMATION_REQUIRED') {
        setOverpaymentInfo({
          currentBalance: Number(err.details?.current_balance ?? 0),
          excessAmount: Number(err.details?.excess_amount ?? 0),
        });
      } else {
        setActionError(err instanceof Error ? err.message : 'Failed to save transaction.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCreateUnknownCustomer = async () => {
    if (!parsed?.extractedCustomerName) {
      return;
    }
    setSaving(true);
    setActionError(null);
    try {
      const created = await api.createCustomer({ name: parsed.extractedCustomerName });
      await onLedgerUpdated();
      const updatedParsed: ParsedVoiceCommand = {
        ...parsed,
        matchedCustomer: {
          id: created.id,
          name: created.name,
          outstanding_balance: created.outstanding_balance,
        },
        needsClarification: parsed.amount === null && (parsed.intent === 'ADD_CREDIT' || parsed.intent === 'ADD_REPAYMENT'),
        clarificationReason:
          parsed.amount === null && (parsed.intent === 'ADD_CREDIT' || parsed.intent === 'ADD_REPAYMENT')
            ? 'MISSING_AMOUNT'
            : 'NONE',
      };
      setParsed(updatedParsed);
      setDraftCustomerId(String(created.id));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to create customer.');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectDisambiguatedCustomer = async (customer: { id: number; name: string; outstanding_balance?: number }) => {
    if (!parsed) return;
    const updated: ParsedVoiceCommand = {
      ...parsed,
      matchedCustomer: customer,
      ambiguousCustomers: [],
      needsClarification:
        (parsed.intent === 'ADD_CREDIT' || parsed.intent === 'ADD_REPAYMENT') && parsed.amount === null,
      clarificationReason:
        (parsed.intent === 'ADD_CREDIT' || parsed.intent === 'ADD_REPAYMENT') && parsed.amount === null
          ? 'MISSING_AMOUNT'
          : 'NONE',
    };
    setParsed(updated);
    setDraftCustomerId(String(customer.id));

    if (updated.intent === 'GET_BALANCE') {
      const fullCust = customers.find((c) => c.id === customer.id);
      if (fullCust) {
        const msg =
          lang === 'ta'
            ? `${fullCust.name} தற்போது ${formatRupees(fullCust.outstanding_balance)} பாக்கி வைத்திருக்கிறார்.`
            : `${fullCust.name} currently owes ${formatRupees(fullCust.outstanding_balance)}.`;
        setResultFeedback({
          kind: 'balance',
          headline: msg,
          amountDisplay: fullCust.outstanding_balance,
          customerId: fullCust.id,
        });
        speakText(msg, speechLang, ttsEnabled);
      }
    } else if (updated.intent === 'GET_CUSTOMER_HISTORY' || updated.intent === 'SEARCH_CUSTOMER') {
      try {
        const txs = await api.getCustomerTransactions(customer.id);
        setCustomerHistoryPreview(txs.slice(0, 5));
      } catch (err) {
        setCustomerHistoryPreview([]);
        setActionError(err instanceof Error ? err.message : 'Could not load customer history.');
      }
    }
  };

  const handleConfirmUndo = async () => {
    if (!lastTransactionForUndo) return;
    setSaving(true);
    setActionError(null);
    try {
      const res = await api.undoTransaction(lastTransactionForUndo.id, 'Undone via KAVI Voice Assistant');
      await onLedgerUpdated();
      const msg =
        lang === 'ta'
          ? `${res.customer.name} கணக்கின் ${formatRupees(res.transaction.amount)} பதிவு ரத்து செய்யப்பட்டது.`
          : `Undid ${formatRupees(res.transaction.amount)} entry for ${res.customer.name}.`;
      setParsed(null);
      setLastTransactionForUndo(null);
      setResultFeedback({
        kind: 'success',
        headline: msg,
        detail:
          lang === 'ta'
            ? `புதிய பாக்கி: ${formatRupees(res.customer.outstanding_balance)}`
            : `Updated balance: ${formatRupees(res.customer.outstanding_balance)}`,
        customerId: res.customer.id,
      });
      speakText(msg, speechLang, ttsEnabled);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not undo transaction.');
    } finally {
      setSaving(false);
    }
  };

  const sampleCommands =
    speechLang === 'ta-IN'
      ? [
          'ரமேஷ் 500 ரூபாய்க்கு கடன் வாங்கினார்',
          'ரமேஷ் 200 ரூபாய் கொடுத்தார்',
          'ரமேஷ் எவ்வளவு கடன் வைத்திருக்கிறார்?',
          'Ramesh 150 rupees pay pannitar',
        ]
      : [
          'Ramesh bought groceries worth 500 rupees on credit',
          'Ramesh paid 200 rupees',
          'How much does Kumar owe?',
          'Undo the last transaction',
        ];

  const intentLabel = (p: ParsedVoiceCommand): string => {
    switch (p.intent) {
      case 'ADD_CREDIT':
        return t.voice.creditPurchase;
      case 'ADD_REPAYMENT':
        return t.voice.repayment;
      case 'GET_BALANCE':
        return t.voice.balanceQuery;
      case 'GET_CUSTOMER_HISTORY':
        return t.voice.historyQuery;
      case 'SEARCH_CUSTOMER':
        return t.voice.customerLookup;
      case 'UNDO_LAST_TRANSACTION':
        return t.voice.undoLast;
      default:
        return t.voice.clarifyTitle;
    }
  };

  const displayedTranscript = interimTranscript
    ? `${transcript}${transcript ? ' ' : ''}${interimTranscript}`
    : transcript;

  return (
    <section
      className="rounded-2xl border border-[#E5E5E0] bg-white p-5 sm:p-7"
      aria-labelledby="voice-assistant-heading"
    >
      {/* Console Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#EFEFEA]">
        <div>
          <h2 id="voice-assistant-heading" className="text-xl sm:text-2xl font-display font-bold text-[#141C17]">
            {t.voice.title}
          </h2>
          <p className="mt-1 text-sm text-[#525E56]">{t.voice.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Speech Language Switch */}
          <div className="inline-flex items-center rounded-xl bg-[#F2F2EE] p-1" role="group" aria-label="Speech language">
            <button
              type="button"
              onClick={() => onSpeechLangChange('en-IN')}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                speechLang === 'en-IN' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#525E56] hover:text-[#141C17]'
              }`}
            >
              English (IN)
            </button>
            <button
              type="button"
              onClick={() => onSpeechLangChange('ta-IN')}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                speechLang === 'ta-IN' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#525E56] hover:text-[#141C17]'
              }`}
            >
              தமிழ் (ta-IN)
            </button>
          </div>

          {/* Spoken Audio Toggle */}
          <button
            type="button"
            onClick={() => {
              if (ttsEnabled) stopSpeaking();
              setTtsEnabled(!ttsEnabled);
            }}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#E5E5E0] bg-white px-3 py-1.5 text-xs font-medium text-[#141C17] hover:bg-[#F7F7F5] whitespace-nowrap"
            title={ttsEnabled ? t.voice.voiceOn : t.voice.voiceMuted}
          >
            {ttsEnabled ? <Volume2 className="h-4 w-4 text-[#059669]" /> : <VolumeX className="h-4 w-4 text-[#6B7770]" />}
            <span className="hidden sm:inline">{ttsEnabled ? t.voice.voiceOn : t.voice.voiceMuted}</span>
          </button>
        </div>
      </div>

      {/* Main Split: Microphone Hub + Editable Transcript & Confirmation */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Tactile Mic Control */}
        <div className="lg:col-span-4 flex flex-col items-center justify-center rounded-2xl bg-[#F7F7F5] px-5 py-7 text-center">
          <div className="relative flex items-center justify-center">
            {listening && (
              <>
                <span
                  className="kavi-listening-ring absolute h-24 w-24 rounded-full bg-[#059669]/25"
                  aria-hidden="true"
                />
                <span
                  className="kavi-listening-ring absolute h-28 w-28 rounded-full bg-[#059669]/15"
                  aria-hidden="true"
                />
              </>
            )}
            <button
              type="button"
              onClick={handleToggleListening}
              aria-pressed={listening}
              aria-label={listening ? t.voice.tapToStop : t.voice.tapToSpeak}
              className={`relative z-10 flex h-20 w-20 items-center justify-center rounded-full text-white shadow-md transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14532D] ${
                listening
                  ? 'bg-[#059669] hover:bg-[#047857]'
                  : capabilities.recognitionSupported
                  ? 'bg-[#14532D] hover:bg-[#0F3F22]'
                  : 'bg-[#525E56] hover:bg-[#3F4943]'
              }`}
            >
              {capabilities.recognitionSupported ? (
                <Mic className="h-8 w-8" />
              ) : (
                <MicOff className="h-8 w-8" />
              )}
            </button>
          </div>

          <p className="mt-4 text-sm font-semibold text-[#141C17]">
            {listening ? t.voice.listening : t.voice.tapToSpeak}
          </p>
          <p className="mt-1 text-xs text-[#525E56]">
            {listening
              ? t.voice.tapToStop
              : capabilities.recognitionSupported
              ? speechLang === 'ta-IN'
                ? 'தமிழ் & ஆங்கிலம் ஆதரவு'
                : 'Supports English & Tanglish'
              : t.voice.unavailableDesc}
          </p>

          {!capabilities.recognitionSupported && (
            <p className="mt-3 text-xs font-medium text-[#B45309]">
              {t.voice.unavailableTitle}
            </p>
          )}
        </div>

        {/* Right: Editable Transcript + Extraction Card */}
        <div className="lg:col-span-8 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void evaluateCommand(transcript);
            }}
          >
            <label htmlFor="voice-transcript-input" className="block text-xs font-semibold text-[#525E56] mb-1.5">
              {t.voice.transcriptLabel}
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="voice-transcript-input"
                type="text"
                value={displayedTranscript}
                onChange={(e) => {
                  setTranscript(e.target.value);
                  transcriptRef.current = e.target.value;
                  setInterimTranscript('');
                }}
                placeholder={t.voice.transcriptPlaceholder}
                className="flex-1 min-h-[48px] rounded-xl border border-[#D6D6CE] bg-white px-4 text-base text-[#141C17] placeholder:text-[#8A948D] focus:border-[#14532D] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!displayedTranscript.trim()}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                <Send className="h-4 w-4" />
                <span>{t.voice.parseCommand}</span>
              </button>
            </div>
          </form>

          {/* Sample Voice Commands */}
          <div>
            <p className="text-xs font-medium text-[#6B7770] mb-2">{t.voice.tryExamples}</p>
            <div className="flex flex-wrap gap-2">
              {sampleCommands.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => {
                    setTranscript(cmd);
                    transcriptRef.current = cmd;
                    setInterimTranscript('');
                    setSpeechError(null);
                    void evaluateCommand(cmd);
                  }}
                  className="min-h-[36px] rounded-lg border border-[#E5E5E0] bg-[#F7F7F5] px-3 py-1.5 text-xs font-medium text-[#141C17] hover:border-[#14532D] hover:bg-white transition-colors text-left"
                >
                  “{cmd}”
                </button>
              ))}
            </div>
          </div>

          {speechError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#B45309]" />
              <div className="flex-1">
                <p>{speechError}</p>
              </div>
              <button
                type="button"
                onClick={() => setSpeechError(null)}
                className="text-amber-900 hover:text-amber-950"
                aria-label={t.common.close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Result Feedback Banner (Saved / Balance Query) */}
          {resultFeedback && (
            <div
              className={`rounded-2xl border p-4 sm:p-5 ${
                resultFeedback.kind === 'balance'
                  ? 'border-[#14532D]/25 bg-[#F2F7F4]'
                  : 'border-[#059669]/30 bg-[#ECFDF5]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-[#059669] mt-0.5" />
                  <div>
                    <p className="text-base font-bold text-[#141C17]">{resultFeedback.headline}</p>
                    {resultFeedback.detail && (
                      <p className="mt-1 text-sm text-[#525E56]">{resultFeedback.detail}</p>
                    )}
                  </div>
                </div>
                {resultFeedback.amountDisplay !== undefined && (
                  <p className="text-2xl sm:text-3xl font-mono-tabular font-bold text-[#14532D]">
                    {formatRupees(resultFeedback.amountDisplay)}
                  </p>
                )}
              </div>

              {resultFeedback.customerId && (
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenHistoryForCustomer(resultFeedback.customerId!)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#14532D]/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-[#F7F7F5]"
                  >
                    <History className="h-3.5 w-3.5" />
                    <span>{t.voice.viewHistory}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCustomer(resultFeedback.customerId!)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#E5E5E0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141C17] hover:bg-[#F7F7F5]"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>{t.voice.openCustomer}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Confirmation / Clarification Card */}
          {parsed && !resultFeedback && (
            <div className="rounded-2xl border border-[#D6D6CE] bg-[#F7F7F5] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E5E5E0]">
                <div>
                  <p className="text-xs font-semibold text-[#14532D]">
                    {parsed.needsClarification ? t.voice.clarifyTitle : t.voice.kaviUnderstood}
                  </p>
                  <p className="text-base font-bold text-[#141C17] mt-0.5">{intentLabel(parsed)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setParsed(null);
                    setActionError(null);
                    setOverpaymentInfo(null);
                    setCustomerHistoryPreview([]);
                    setLastTransactionForUndo(null);
                  }}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#525E56] hover:bg-white"
                  aria-label={t.common.close}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Clarification: Unclear Intent */}
              {parsed.intent === 'UNKNOWN' && (
                <div className="mt-4 space-y-3">
                  <p className="text-sm text-[#525E56]">{t.voice.unclearIntentMsg}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const updated: ParsedVoiceCommand = {
                          ...parsed,
                          intent: 'ADD_CREDIT',
                          transactionType: 'CREDIT',
                          needsClarification: !parsed.matchedCustomer || parsed.amount === null,
                          clarificationReason: !parsed.matchedCustomer
                            ? parsed.extractedCustomerName
                              ? 'UNKNOWN_CUSTOMER'
                              : 'MISSING_CUSTOMER'
                            : parsed.amount === null
                            ? 'MISSING_AMOUNT'
                            : 'NONE',
                        };
                        setParsed(updated);
                        syncDraftFieldsFromParsed(updated);
                      }}
                      className="min-h-[42px] rounded-xl bg-white border border-[#D6D6CE] px-3.5 py-2 text-xs font-semibold text-[#B45309] hover:border-[#B45309]"
                    >
                      {t.voice.creditPurchase}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const updated: ParsedVoiceCommand = {
                          ...parsed,
                          intent: 'ADD_REPAYMENT',
                          transactionType: 'REPAYMENT',
                          needsClarification: !parsed.matchedCustomer || parsed.amount === null,
                          clarificationReason: !parsed.matchedCustomer
                            ? parsed.extractedCustomerName
                              ? 'UNKNOWN_CUSTOMER'
                              : 'MISSING_CUSTOMER'
                            : parsed.amount === null
                            ? 'MISSING_AMOUNT'
                            : 'NONE',
                        };
                        setParsed(updated);
                        syncDraftFieldsFromParsed(updated);
                      }}
                      className="min-h-[42px] rounded-xl bg-white border border-[#D6D6CE] px-3.5 py-2 text-xs font-semibold text-[#059669] hover:border-[#059669]"
                    >
                      {t.voice.repayment}
                    </button>
                  </div>
                </div>
              )}

              {/* Clarification: Ambiguous Customer */}
              {parsed.clarificationReason === 'AMBIGUOUS_CUSTOMER' && parsed.ambiguousCustomers.length > 0 && (
                <div className="mt-4 space-y-2.5">
                  <p className="text-sm text-[#141C17] font-medium">{t.voice.ambiguousCustomerMsg}</p>
                  <div className="flex flex-wrap gap-2">
                    {parsed.ambiguousCustomers.map((cand) => (
                      <button
                        key={cand.id}
                        type="button"
                        onClick={() => void handleSelectDisambiguatedCustomer(cand)}
                        className="min-h-[42px] rounded-xl border border-[#D6D6CE] bg-white px-3.5 py-2 text-sm font-semibold text-[#141C17] hover:border-[#14532D]"
                      >
                        {cand.name}{' '}
                        {cand.outstanding_balance !== undefined && (
                          <span className="font-mono-tabular text-xs text-[#525E56]">
                            ({formatRupees(cand.outstanding_balance)})
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Clarification: Unknown Customer */}
              {parsed.clarificationReason === 'UNKNOWN_CUSTOMER' && parsed.extractedCustomerName && (
                <div className="mt-4 space-y-3">
                  <p className="text-sm text-[#141C17]">
                    <span className="font-semibold">“{parsed.extractedCustomerName}”</span> — {t.voice.unknownCustomerMsg}
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleCreateUnknownCustomer()}
                      className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
                    >
                      <UserPlus className="h-4 w-4" />
                      <span>
                        {t.voice.createCustomerAndContinue} (“{parsed.extractedCustomerName}”)
                      </span>
                    </button>

                    {customers.length > 0 && (
                      <select
                        value={draftCustomerId}
                        onChange={(e) => {
                          const selected = customers.find((c) => String(c.id) === e.target.value);
                          if (selected) {
                            void handleSelectDisambiguatedCustomer({
                              id: selected.id,
                              name: selected.name,
                              outstanding_balance: selected.outstanding_balance,
                            });
                          }
                        }}
                        className="min-h-[42px] rounded-xl border border-[#D6D6CE] bg-white px-3 text-sm text-[#141C17]"
                      >
                        <option value="">{t.voice.selectCustomer}</option>
                        {customers.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({formatRupees(c.outstanding_balance)})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              )}

              {/* Clarification: Missing Customer */}
              {parsed.clarificationReason === 'MISSING_CUSTOMER' && (
                <div className="mt-4 space-y-2">
                  <label className="block text-sm font-medium text-[#141C17]">{t.voice.selectCustomer}</label>
                  <select
                    value={draftCustomerId}
                    onChange={(e) => {
                      const selected = customers.find((c) => String(c.id) === e.target.value);
                      if (selected) {
                        void handleSelectDisambiguatedCustomer({
                          id: selected.id,
                          name: selected.name,
                          outstanding_balance: selected.outstanding_balance,
                        });
                      }
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-[#D6D6CE] bg-white px-3 text-sm text-[#141C17]"
                  >
                    <option value="">{t.common.selectCustomerPlaceholder}</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({formatRupees(c.outstanding_balance)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Transaction Confirmation Card (ADD_CREDIT / ADD_REPAYMENT) */}
              {(parsed.intent === 'ADD_CREDIT' || parsed.intent === 'ADD_REPAYMENT') &&
                parsed.matchedCustomer && (
                  <div className="mt-4 space-y-4">
                    {!editingDraft && parsed.amount !== null ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-white border border-[#E5E5E0] p-4">
                        <div>
                          <p className="text-xs text-[#6B7770]">{t.voice.customerLabel}</p>
                          <p className="mt-0.5 text-base font-bold text-[#141C17]">
                            {customers.find((c) => String(c.id) === draftCustomerId)?.name ??
                              parsed.matchedCustomer.name}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#6B7770]">{t.voice.transactionLabel}</p>
                          <p
                            className={`mt-0.5 inline-flex items-center gap-1 text-sm font-semibold ${
                              draftType === 'CREDIT' ? 'text-[#B45309]' : 'text-[#059669]'
                            }`}
                          >
                            {draftType === 'CREDIT' ? (
                              <ArrowUpRight className="h-4 w-4" />
                            ) : (
                              <ArrowDownLeft className="h-4 w-4" />
                            )}
                            <span>{draftType === 'CREDIT' ? t.voice.creditPurchase : t.voice.repayment}</span>
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#6B7770]">{t.voice.amountLabel}</p>
                          <p className="mt-0.5 text-xl font-mono-tabular font-bold text-[#141C17]">
                            {formatRupees(Number(draftAmount))}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-white border border-[#E5E5E0] p-4">
                        <div>
                          <label className="block text-xs font-medium text-[#525E56] mb-1">
                            {t.voice.customerLabel}
                          </label>
                          <select
                            value={draftCustomerId}
                            onChange={(e) => setDraftCustomerId(e.target.value)}
                            className="w-full min-h-[42px] rounded-lg border border-[#D6D6CE] px-2.5 text-sm text-[#141C17]"
                          >
                            {customers.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#525E56] mb-1">
                            {t.voice.transactionLabel}
                          </label>
                          <select
                            value={draftType}
                            onChange={(e) => setDraftType(e.target.value as TransactionType)}
                            className="w-full min-h-[42px] rounded-lg border border-[#D6D6CE] px-2.5 text-sm text-[#141C17]"
                          >
                            <option value="CREDIT">{t.voice.creditPurchase}</option>
                            <option value="REPAYMENT">{t.voice.repayment}</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#525E56] mb-1">
                            {t.common.amountRupees}
                          </label>
                          <input
                            type="number"
                            inputMode="decimal"
                            min="1"
                            step="0.01"
                            value={draftAmount}
                            onChange={(e) => setDraftAmount(e.target.value)}
                            placeholder="500"
                            className="w-full min-h-[42px] rounded-lg border border-[#D6D6CE] px-2.5 text-base font-mono-tabular font-semibold text-[#141C17]"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-xs font-medium text-[#525E56] mb-1">
                            {t.voice.notesLabel}
                          </label>
                          <input
                            type="text"
                            value={draftDescription}
                            onChange={(e) => setDraftDescription(e.target.value)}
                            className="w-full min-h-[40px] rounded-lg border border-[#D6D6CE] px-2.5 text-sm text-[#141C17]"
                          />
                        </div>
                      </div>
                    )}

                    {parsed.clarificationReason === 'MISSING_AMOUNT' && !draftAmount && (
                      <p className="text-xs font-medium text-[#B45309]">{t.voice.missingAmountMsg}</p>
                    )}

                    {overpaymentInfo && (
                      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                        <p className="font-semibold">{t.voice.overpaymentTitle}</p>
                        <p className="mt-1">
                          {lang === 'ta'
                            ? `வாடிக்கையாளர் பாக்கி ${formatRupees(overpaymentInfo.currentBalance)}. இந்த வரவு ${formatRupees(overpaymentInfo.excessAmount)} அதிகமாக உள்ளது. முன்பணமாக சேமிக்கவா?`
                            : `Current balance is ${formatRupees(overpaymentInfo.currentBalance)}. Repayment exceeds balance by ${formatRupees(overpaymentInfo.excessAmount)}. Confirm saving anyway?`}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleConfirmTransaction(true)}
                            className="min-h-[40px] rounded-xl bg-[#B45309] px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
                          >
                            {t.voice.confirmOverpayment}
                          </button>
                          <button
                            type="button"
                            onClick={() => setOverpaymentInfo(null)}
                            className="min-h-[40px] rounded-xl border border-amber-300 bg-white px-4 py-1.5 text-xs font-medium text-amber-950"
                          >
                            {t.voice.cancel}
                          </button>
                        </div>
                      </div>
                    )}

                    {!overpaymentInfo && (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleConfirmTransaction(false)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#14532D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-60"
                        >
                          <Check className="h-4 w-4" />
                          <span>{saving ? t.voice.saving : t.voice.confirm}</span>
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => setEditingDraft((prev) => !prev)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#D6D6CE] bg-white px-4 py-2 text-sm font-medium text-[#141C17] hover:bg-[#F2F2EE]"
                        >
                          <Edit3 className="h-4 w-4" />
                          <span>{t.voice.edit}</span>
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => {
                            setParsed(null);
                            setActionError(null);
                          }}
                          className="min-h-[44px] rounded-xl px-3.5 py-2 text-sm font-medium text-[#525E56] hover:text-[#141C17]"
                        >
                          {t.voice.cancel}
                        </button>
                      </div>
                    )}
                  </div>
                )}

              {/* Clarification: Correction without active draft */}
              {parsed.clarificationReason === 'NO_DRAFT_TO_CORRECT' && (
                <div className="mt-4 text-sm text-[#525E56]">
                  {lang === 'ta'
                    ? 'மாற்றுவதற்கு செயலில் உள்ள பதிவு இல்லை. முதலில் கடன் அல்லது பண வரவு கட்டளையைச் சொல்லவும்.'
                    : 'There is no active entry to modify. Speak or type a credit or repayment entry first.'}
                </div>
              )}

              {/* Search Customer Not Found */}
              {parsed.intent === 'SEARCH_CUSTOMER' && !parsed.matchedCustomer && parsed.ambiguousCustomers.length === 0 && (
                <div className="mt-4 space-y-2.5">
                  <p className="text-sm text-[#141C17]">
                    {parsed.extractedCustomerName ? (
                      <>
                        <span className="font-semibold">“{parsed.extractedCustomerName}”</span> — {t.voice.unknownCustomerMsg}
                      </>
                    ) : (
                      t.customers.noCustomers
                    )}
                  </p>
                  {parsed.extractedCustomerName && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleCreateUnknownCustomer()}
                      className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
                    >
                      <UserPlus className="h-4 w-4" />
                      <span>
                        {t.voice.createCustomerAndContinue} (“{parsed.extractedCustomerName}”)
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* History / Search Preview */}
              {(parsed.intent === 'GET_CUSTOMER_HISTORY' || parsed.intent === 'SEARCH_CUSTOMER') &&
                parsed.matchedCustomer && (
                  <div className="mt-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-[#E5E5E0] p-3.5">
                      <div>
                        <p className="text-sm font-bold text-[#141C17]">{parsed.matchedCustomer.name}</p>
                        <p className="text-xs text-[#525E56]">
                          {t.customers.outstandingBalance}:{' '}
                          <span className="font-mono-tabular font-semibold text-[#141C17]">
                            {formatRupees(parsed.matchedCustomer.outstanding_balance ?? 0)}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenCustomer(parsed.matchedCustomer!.id)}
                        className="min-h-[38px] rounded-lg bg-[#14532D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F3F22]"
                      >
                        {t.voice.openCustomer}
                      </button>
                    </div>

                    {customerHistoryPreview.length > 0 && (
                      <ul className="divide-y divide-[#EFEFEA] rounded-xl bg-white border border-[#E5E5E0]">
                        {customerHistoryPreview.map((tx) => (
                          <li key={tx.id} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                            <div>
                              <span className="font-medium text-[#141C17]">
                                {tx.type === 'CREDIT' ? t.transactions.creditGiven : t.transactions.moneyReceived}
                              </span>
                              <span className="mx-2 text-[#A0ABA4]">·</span>
                              <span className="text-xs text-[#6B7770]">{formatDateTime(tx.created_at, lang)}</span>
                            </div>
                            <span
                              className={`font-mono-tabular font-semibold ${
                                tx.status === 'UNDONE'
                                  ? 'line-through text-[#8A948D]'
                                  : tx.type === 'CREDIT'
                                  ? 'text-[#B45309]'
                                  : 'text-[#059669]'
                              }`}
                            >
                              {formatRupees(tx.amount)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

              {/* Undo Last Transaction Confirmation */}
              {parsed.intent === 'UNDO_LAST_TRANSACTION' && lastTransactionForUndo && (
                <div className="mt-4 space-y-3">
                  <div className="rounded-xl bg-white border border-[#E5E5E0] p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-bold text-[#141C17]">{lastTransactionForUndo.customer_name}</p>
                      <p className="text-xs text-[#525E56] mt-0.5">
                        {lastTransactionForUndo.type === 'CREDIT'
                          ? t.transactions.creditGiven
                          : t.transactions.moneyReceived}{' '}
                        · {formatDateTime(lastTransactionForUndo.created_at, lang)}
                      </p>
                    </div>
                    <p className="text-lg font-mono-tabular font-bold text-[#141C17]">
                      {formatRupees(lastTransactionForUndo.amount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleConfirmUndo()}
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>{t.voice.confirmUndo}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setParsed(null);
                        setLastTransactionForUndo(null);
                      }}
                      className="min-h-[44px] rounded-xl border border-[#D6D6CE] bg-white px-4 py-2 text-sm font-medium text-[#141C17]"
                    >
                      {t.voice.cancel}
                    </button>
                  </div>
                </div>
              )}

              {actionError && (
                <div className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-[#B91C1C]">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{actionError}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
