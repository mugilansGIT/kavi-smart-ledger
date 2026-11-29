import type { SpeechLanguage } from '../types/ledger.ts';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

export interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

export interface VoiceCapabilities {
  recognitionSupported: boolean;
  synthesisSupported: boolean;
}

export function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function getVoiceCapabilities(): VoiceCapabilities {
  return {
    recognitionSupported: getSpeechRecognitionConstructor() !== null,
    synthesisSupported: typeof window !== 'undefined' && 'speechSynthesis' in window,
  };
}

export function speakText(text: string, lang: SpeechLanguage, enabled = true): void {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.96;
    utterance.pitch = 1;

    const voices = window.speechSynthesis.getVoices();
    const exactVoice = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
    const prefixVoice = voices.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()));
    if (exactVoice) {
      utterance.voice = exactVoice;
    } else if (prefixVoice) {
      utterance.voice = prefixVoice;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Graceful no-op if speech synthesis fails in a restricted browser environment
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export function mapSpeechError(errorCode: string, lang: 'en' | 'ta'): string {
  if (lang === 'ta') {
    switch (errorCode) {
      case 'not-allowed':
      case 'service-not-allowed':
        return 'மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது. கீழே உள்ள பெட்டியில் தட்டச்சு செய்யலாம்.';
      case 'no-speech':
        return 'குரல் எதுவும் கேட்கவில்லை. மீண்டும் முயற்சிக்கவும் அல்லது தட்டச்சு செய்யவும்.';
      case 'audio-capture':
        return 'மைக்ரோஃபோன் கிடைக்கவில்லை. கீழே தட்டச்சு செய்து பதிவு செய்யலாம்.';
      case 'network':
        return 'பேச்சு சேவைக்கு இணைய இணைப்பு தேவை. தட்டச்சு செய்து தொடரலாம்.';
      default:
        return 'குரலைப் புரிந்துகொள்ள முடியவில்லை. மீண்டும் பேசவும் அல்லது தட்டச்சு செய்யவும்.';
    }
  }

  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied. You can type or edit your command below instead.';
    case 'no-speech':
      return 'No speech was detected. Please try speaking closer to the mic or type below.';
    case 'audio-capture':
      return 'No microphone was detected on this device. You can type your entry below.';
    case 'network':
      return 'Speech recognition requires an active connection in this browser. You can type your entry below.';
    default:
      return 'Could not capture speech clearly. Please try again or type your command below.';
  }
}
