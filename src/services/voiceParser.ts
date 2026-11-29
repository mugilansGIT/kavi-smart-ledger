import type {
  ClarificationReason,
  CustomerMatch,
  ParsedVoiceCommand,
  TransactionType,
  VoiceIntent,
} from '../types/ledger.ts';

const TAMIL_SCRIPT_REGEX = /[\u0B80-\u0BFF]/;

const ENGLISH_NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  hundred: 100,
  thousand: 1000,
  lakh: 100000,
};

const TAMIL_NUMBER_WORDS: Array<[string, number]> = [
  ['ரெண்டாயிரம்', 2000],
  ['இரண்டாயிரம்', 2000],
  ['மூவாயிரம்', 3000],
  ['நாலாயிரம்', 4000],
  ['ஐயாயிரம்', 5000],
  ['ஆயிரத்து', 1000],
  ['ஆயிரம்', 1000],
  ['தொள்ளாயிரம்', 900],
  ['தொள்ளாயிரத்து', 900],
  ['எண்ணூறு', 800],
  ['எண்ணூற்று', 800],
  ['எழுநூறு', 700],
  ['எழுநூற்று', 700],
  ['அறுநூறு', 600],
  ['அறுநூற்று', 600],
  ['ஐந்நூறு', 500],
  ['ஐநூறு', 500],
  ['ஐந்நூற்று', 500],
  ['ஐநூற்று', 500],
  ['நானூறு', 400],
  ['நானூற்று', 400],
  ['முன்னூறு', 300],
  ['முன்னூற்று', 300],
  ['இருநூறு', 200],
  ['இருநூற்று', 200],
  ['நூற்று', 100],
  ['நூறு', 100],
  ['தொண்ணூறு', 90],
  ['எண்பது', 80],
  ['எழுபது', 70],
  ['அறுபது', 60],
  ['ஐம்பது', 50],
  ['அம்பது', 50],
  ['நாற்பது', 40],
  ['முப்பது', 30],
  ['இருபது', 20],
  ['பத்து', 10],
  ['ஒன்பது', 9],
  ['எட்டு', 8],
  ['ஏழு', 7],
  ['ஆறு', 6],
  ['ஐந்து', 5],
  ['நான்கு', 4],
  ['மூன்று', 3],
  ['இரண்டு', 2],
  ['ரெண்டு', 2],
  ['ஒன்று', 1],
  ['ஒரு', 1],
  // Tanglish numbers
  ['aayiram', 1000],
  ['ainooru', 500],
  ['ainnooru', 500],
  ['irunooru', 200],
  ['munnooru', 300],
  ['naanooru', 400],
  ['aranooru', 600],
  ['ezhunooru', 700],
  ['ennooru', 800],
  ['nooru', 100],
  ['ambathu', 50],
  ['aimbathu', 50],
  ['irubathu', 20],
  ['muppathu', 30],
  ['naappathu', 40],
  ['pathu', 10],
];

const COMMON_TAMIL_NAME_ALIASES: Record<string, string> = {
  'ரமேஷ்': 'ramesh',
  'குமார்': 'kumar',
  'பிரியா': 'priya',
  'லட்சுமி': 'lakshmi',
  'சுரேஷ்': 'suresh',
  'முருகன்': 'murugan',
  'கார்த்திக்': 'karthik',
  'அருண்': 'arun',
  'விஜய்': 'vijay',
  'சரவணன்': 'saravanan',
  'செந்தில்': 'senthil',
  'ராஜா': 'raja',
  'மீனா': 'meena',
  'கவிதா': 'kavitha',
  'மணி': 'mani',
  'பாலா': 'bala',
  'சிவா': 'siva',
  'கண்ணன்': 'kannan',
  'வெங்கட்': 'venkat',
  'அனிதா': 'anitha',
  'தீபா': 'deepa',
  'பிரபு': 'prabhu',
  'ராமு': 'ramu',
  'கணேஷ்': 'ganesh',
  'ஹரி': 'hari',
  'செல்வம்': 'selvam',
  'பாபு': 'babu',
};

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'for', 'from', 'to', 'of', 'on', 'in', 'at', 'by', 'with',
  'worth', 'rupees', 'rupee', 'rs', 'inr', 'credit', 'debit', 'repayment', 'payment',
  'paid', 'pay', 'repaid', 'bought', 'buy', 'purchased', 'purchase', 'took', 'take',
  'gave', 'give', 'received', 'receive', 'settled', 'settle', 'returned', 'return',
  'owe', 'owes', 'owed', 'how', 'much', 'does', 'do', 'is', 'are', 'what', 'whats',
  'balance', 'due', 'outstanding', 'pending', 'remaining', 'total', 'show', 'me',
  'find', 'search', 'lookup', 'look', 'up', 'open', 'get', 'list', 'view', 'check',
  'customer', 'customers', 'transaction', 'transactions', 'history', 'entries', 'ledger',
  'statement', 'account', 'bill', 'groceries', 'grocery', 'items', 'goods', 'provisions',
  'rice', 'milk', 'oil', 'sugar', 'vegetables', 'snacks', 'undo', 'cancel', 'revert',
  'last', 'previous', 'recent', 'change', 'update', 'edit', 'make', 'it', 'amount',
  'pannitar', 'panninar', 'pannanga', 'pannen', 'pannu', 'kuduthar', 'koduthar',
  'kuduthanga', 'vaanginar', 'vaanginanga', 'vaangitaar', 'kattinar', 'kadan', 'baaki',
  'evlo', 'evvalavu', 'kaattu', 'la', 'oda', 'ku', 'kku', 'ukku',
  'ரூபாய்', 'ரூபாய்க்கு', 'ரூ', 'கடன்', 'வாங்கினார்', 'வாங்கினாள்', 'வாங்கினாங்க',
  'வாங்கிட்டு', 'கடனுக்கு', 'கொடுத்தார்', 'கொடுத்தாள்', 'கொடுத்தாங்க', 'கட்டினார்',
  'செலுத்தினார்', 'பணம்', 'எவ்வளவு', 'மீதி', 'பாக்கி', 'வைத்திருக்கிறார்', 'வைத்திருக்கார்',
  'இருக்கு', 'உள்ளது', 'கணக்கு', 'பரிவர்த்தனை', 'வரலாறு', 'காட்டு', 'தேடு',
  'வாடிக்கையாளர்', 'வாடிக்கையாளரை', 'வாடிக்கையாளரைத்', 'கஸ்டமர்', 'பொருள்', 'மளிகை',
  'ரத்து', 'செய்', 'கடைசி', 'மாற்று', 'தொகை', 'வரவு',
]);

export function normalizeSpeech(text: string): string {
  if (!text || typeof text !== 'string') {
    return '';
  }
  return text
    .replace(/₹/g, ' rupees ')
    .replace(/\bRs\.?\s*/gi, ' rupees ')
    .replace(/\/-/g, ' ')
    .replace(/['’]s\b/gi, '')
    .replace(/(?<=\d),(?=\d)/g, '')
    .replace(/(?<!\d)[.,]|[.,](?!\d)/g, ' ')
    .replace(/[!?;:"()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectLanguage(text: string): 'en-IN' | 'ta-IN' | 'mixed' {
  const hasTamil = TAMIL_SCRIPT_REGEX.test(text);
  const hasLatin = /[a-zA-Z]/.test(text);
  if (hasTamil && hasLatin) {
    return 'mixed';
  }
  if (hasTamil) {
    return 'ta-IN';
  }
  return 'en-IN';
}

function parseEnglishNumberWords(text: string): number | null {
  const tokens = text.toLowerCase().split(/\s+/);
  let best = 0;
  let current = 0;
  let inNumber = false;

  for (const rawToken of tokens) {
    const token = rawToken.replace(/[^a-z]/g, '');
    if (token === 'and' && inNumber) {
      continue;
    }
    const val = ENGLISH_NUMBER_WORDS[token];
    if (val !== undefined) {
      inNumber = true;
      if (val === 100) {
        current = (current === 0 ? 1 : current) * 100;
      } else if (val >= 1000) {
        current = (current === 0 ? 1 : current) * val;
        best += current;
        current = 0;
      } else {
        current += val;
      }
    } else if (inNumber) {
      best += current;
      if (best > 0) {
        return best;
      }
      current = 0;
      inNumber = false;
    }
  }

  const total = best + current;
  return inNumber && total > 0 ? total : null;
}

function parseTamilNumberWords(text: string): number | null {
  const lower = text.toLowerCase();
  let sum = 0;
  let matched = false;

  // Scan tokens in order to add composite Tamil amounts like "ஆயிரத்து ஐநூறு" (1500) or "இருநூற்று ஐம்பது" (250)
  const words = lower.split(/\s+/);
  for (const word of words) {
    for (const [key, num] of TAMIL_NUMBER_WORDS) {
      if (word === key || word.includes(key)) {
        sum += num;
        matched = true;
        break;
      }
    }
  }

  return matched && sum > 0 ? sum : null;
}

export function extractAmount(text: string): number | null {
  const normalized = normalizeSpeech(text);
  if (!normalized) {
    return null;
  }

  // Prefer digits (handle commas like 1,500 or decimals like 250.50)
  const digitMatches = normalized.match(/\b\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?\b|\b\d+(?:\.\d{1,2})?\b/g);
  if (digitMatches && digitMatches.length > 0) {
    for (const raw of digitMatches) {
      const cleaned = Number(raw.replace(/,/g, ''));
      if (Number.isFinite(cleaned) && cleaned > 0 && cleaned <= 10000000) {
        return Math.round(cleaned * 100) / 100;
      }
    }
  }

  const tamilNum = parseTamilNumberWords(normalized);
  if (tamilNum !== null) {
    return tamilNum;
  }

  const englishNum = parseEnglishNumberWords(normalized);
  if (englishNum !== null) {
    return englishNum;
  }

  return null;
}

export function detectTransactionType(text: string): TransactionType | null {
  const lower = normalizeSpeech(text).toLowerCase();

  const repaymentPatterns = [
    /\b(paid|pay|repaid|repayment|payment|gave|received|settled|settle|returned|cleared|clear)\b/,
    /\b(pay\s+pann\w*|kuduth\w*|koduth\w*|kattin\w*|paid\s+pann\w*)\b/,
    /(கொடுத்தார்|கொடுத்தாள்|கொடுத்தாங்க|கட்டினார்|கட்டினாள்|செலுத்தினார்|திருப்பி|வரவு)/,
  ];

  const creditPatterns = [
    /\b(credit|on\s+credit|bought|buy|purchased|purchase|took|udhar|kadan|account\s*la)\b/,
    /\b(vaangin\w*|vaangit\w*|vaangi)\b/,
    /(கடன்\s*வாங்|கடனுக்கு|கடன்\s*எழுது|வாங்கினார்|வாங்கினாள்|வாங்கினாங்க|வாங்கிட்டு)/,
  ];

  const isRepayment = repaymentPatterns.some((rx) => rx.test(lower));
  const isCredit = creditPatterns.some((rx) => rx.test(lower));

  // Balance query often mentions "கடன் வைத்திருக்கிறார்" or "owe" — avoid misclassifying balance queries as credit
  const isBalanceQuestion =
    /\b(how\s+much|balance|owe|owes|due|outstanding|evlo|evvalavu|baaki)\b/.test(lower) ||
    /(எவ்வளவு|மீதி|பாக்கி|வைத்திருக்கிறார்|வைத்திருக்கார்|என்ன)/.test(lower);

  if (isBalanceQuestion && !isRepayment && !/\b(bought|purchased|took)\b/.test(lower) && !/(வாங்கினார்|வாங்கினாள்|வாங்கினாங்க)/.test(lower)) {
    return null;
  }

  if (isRepayment && !isCredit) {
    return 'REPAYMENT';
  }
  if (isCredit && !isRepayment) {
    return 'CREDIT';
  }
  if (isRepayment && isCredit) {
    // e.g. "paid off credit"
    return 'REPAYMENT';
  }
  return null;
}

export function detectIntent(text: string, typeHint: TransactionType | null = null): VoiceIntent {
  const lower = normalizeSpeech(text).toLowerCase();
  if (!lower) {
    return 'UNKNOWN';
  }

  if (
    /\b(undo|revert|reverse)\b/.test(lower) ||
    /\bcancel\s+(?:the\s+)?last\b/.test(lower) ||
    /(ரத்து\s*செய்|கடைசி\s*பதிவை|அன்டூ|திரும்பப்\s*பெறு)/.test(lower)
  ) {
    return 'UNDO_LAST_TRANSACTION';
  }

  if (
    /\b(change|update|edit|correct)\b.*\b(amount|to)\b/.test(lower) ||
    /^(?:make\s+it|no,?\s+make\s+it|change\s+to)\b/.test(lower) ||
    /(தொகையை.*மாற்று|மாற்று)/.test(lower)
  ) {
    return 'CORRECTION';
  }

  if (
    /\b(transactions|history|entries|statement|ledger)\b/.test(lower) ||
    /(பரிவர்த்தனை|வரலாறு|விவரம்)/.test(lower)
  ) {
    return 'GET_CUSTOMER_HISTORY';
  }

  if (
    /\b(how\s+much|owe|owes|balance|due|outstanding|evlo|evvalavu|baaki)\b/.test(lower) ||
    /(எவ்வளவு|மீதி|பாக்கி|வைத்திருக்கிறார்|வைத்திருக்கார்)/.test(lower)
  ) {
    return 'GET_BALANCE';
  }

  if (
    /\b(find|search|lookup|look\s+up|open)\s+(?:customer\s+)?[a-z\u0B80-\u0BFF]+/.test(lower) ||
    /(வாடிக்கையாளரை|கஸ்டமர்\s*தேடு|கண்டுபிடி)/.test(lower)
  ) {
    return 'SEARCH_CUSTOMER';
  }

  const effectiveType = typeHint ?? detectTransactionType(lower);
  if (effectiveType === 'CREDIT') {
    return 'ADD_CREDIT';
  }
  if (effectiveType === 'REPAYMENT') {
    return 'ADD_REPAYMENT';
  }

  return 'UNKNOWN';
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function transliterateTamilWord(word: string): string {
  const cleaned = word.replace(/(க்கு|உக்கு|க்குத்|ஆக|இடம்|உடன்|ஐ)$/u, '');
  if (COMMON_TAMIL_NAME_ALIASES[cleaned]) {
    return COMMON_TAMIL_NAME_ALIASES[cleaned];
  }
  if (COMMON_TAMIL_NAME_ALIASES[word]) {
    return COMMON_TAMIL_NAME_ALIASES[word];
  }
  return cleaned;
}

function extractCandidateNamePhrase(text: string): string | null {
  const normalized = normalizeSpeech(text);
  if (!normalized) {
    return null;
  }

  // Strip numbers and number words
  const tokens = normalized.split(/\s+/);
  const candidateTokens: string[] = [];

  for (const raw of tokens) {
    const lower = raw.toLowerCase();
    if (/^\d+(?:\.\d+)?$/.test(lower)) {
      continue;
    }
    if (ENGLISH_NUMBER_WORDS[lower] !== undefined) {
      continue;
    }
    const isTamilNumber = TAMIL_NUMBER_WORDS.some(([k]) => lower === k || lower.includes(k));
    if (isTamilNumber) {
      continue;
    }
    if (STOP_WORDS.has(lower)) {
      continue;
    }
    // Check Tamil suffix-stripped stop words
    const tamilStripped = lower.replace(/(க்கு|ஆக|இல்|உக்கு)$/u, '');
    if (STOP_WORDS.has(tamilStripped)) {
      continue;
    }
    candidateTokens.push(raw);
  }

  if (candidateTokens.length === 0) {
    return null;
  }

  // Usually customer name appears as 1-3 words; preserve casing or capitalize cleanly
  const phrase = candidateTokens.slice(0, 3).join(' ').trim();
  if (!phrase) {
    return null;
  }

  // If Tamil script matches known alias, keep readable English or Tamil display
  return phrase;
}

export function extractCustomerName(
  text: string,
  knownCustomers: CustomerMatch[] = []
): {
  name: string | null;
  matchedCustomer: CustomerMatch | null;
  ambiguousCustomers: CustomerMatch[];
  confidence: number;
} {
  const normalized = normalizeSpeech(text);
  if (!normalized) {
    return { name: null, matchedCustomer: null, ambiguousCustomers: [], confidence: 0 };
  }

  const lowerNorm = normalized.toLowerCase();
  const words = lowerNorm.split(/\s+/).map((w) => transliterateTamilWord(w));
  const transliteratedFull = words.join(' ');

  // 1. Direct / multi-word customer name match against knownCustomers
  const sortedCustomers = [...knownCustomers].sort((a, b) => b.name.length - a.name.length);
  const exactMatches: CustomerMatch[] = [];

  for (const cust of sortedCustomers) {
    const custLower = cust.name.toLowerCase().trim();
    const escaped = custLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wordBoundaryRegex = new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`, 'i');
    if (wordBoundaryRegex.test(lowerNorm) || wordBoundaryRegex.test(transliteratedFull)) {
      exactMatches.push(cust);
    }
  }

  if (exactMatches.length === 1) {
    return {
      name: exactMatches[0].name,
      matchedCustomer: exactMatches[0],
      ambiguousCustomers: [],
      confidence: 0.96,
    };
  }

  // If multiple exact substring matches (e.g. "Ramesh" matches "Ramesh" AND "Ramesh Babu"), prefer the exact single-word match if "Ramesh Babu" isn't in text; if "Ramesh" is first name of multiple customers and neither full name was spoken, flag ambiguous
  if (exactMatches.length > 1) {
    // Longest match is first because sortedCustomers is sorted descending by length
    const longest = exactMatches[0];
    const hasLongerInText = new RegExp(`\\b${longest.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(transliteratedFull);
    if (hasLongerInText && !exactMatches.every((c) => c.name.toLowerCase() === longest.name.toLowerCase())) {
      return {
        name: longest.name,
        matchedCustomer: longest,
        ambiguousCustomers: [],
        confidence: 0.92,
      };
    }
    return {
      name: longest.name,
      matchedCustomer: null,
      ambiguousCustomers: exactMatches,
      confidence: 0.65,
    };
  }

  // 2. Prefix / partial token match (e.g., user says "Ramesh", DB has "Ramesh K" and "Ramesh S")
  const candidatePhrase = extractCandidateNamePhrase(normalized);
  if (!candidatePhrase) {
    return { name: null, matchedCustomer: null, ambiguousCustomers: [], confidence: 0 };
  }

  const candidateWords = candidatePhrase
    .toLowerCase()
    .split(/\s+/)
    .map((w) => transliterateTamilWord(w));
  const candidateTranslit = candidateWords.join(' ');

  const tokenMatches = knownCustomers.filter((cust) => {
    const custParts = cust.name.toLowerCase().split(/\s+/);
    return candidateWords.some(
      (cw) => cw.length >= 3 && custParts.some((cp) => cp === cw || cp.startsWith(cw))
    );
  });

  if (tokenMatches.length === 1) {
    return {
      name: tokenMatches[0].name,
      matchedCustomer: tokenMatches[0],
      ambiguousCustomers: [],
      confidence: 0.85,
    };
  }

  if (tokenMatches.length > 1) {
    return {
      name: candidatePhrase,
      matchedCustomer: null,
      ambiguousCustomers: tokenMatches,
      confidence: 0.6,
    };
  }

  // 3. Mild phonetic / typo match (Levenshtein <= 1 for short names, <= 2 for >=5 chars)
  const fuzzyMatches = knownCustomers.filter((cust) => {
    const custLower = cust.name.toLowerCase();
    return candidateWords.some((cw) => {
      if (cw.length < 3) return false;
      const dist = levenshtein(cw, custLower);
      const maxDist = custLower.length >= 5 ? 2 : 1;
      return dist <= maxDist;
    });
  });

  if (fuzzyMatches.length === 1) {
    return {
      name: fuzzyMatches[0].name,
      matchedCustomer: fuzzyMatches[0],
      ambiguousCustomers: [],
      confidence: 0.78,
    };
  }

  if (fuzzyMatches.length > 1) {
    return {
      name: candidatePhrase,
      matchedCustomer: null,
      ambiguousCustomers: fuzzyMatches,
      confidence: 0.55,
    };
  }

  // Format extracted unknown name nicely
  const formattedUnknown = candidateTranslit
    .split(/\s+/)
    .map((w) => (TAMIL_SCRIPT_REGEX.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');

  return {
    name: formattedUnknown,
    matchedCustomer: null,
    ambiguousCustomers: [],
    confidence: 0.6,
  };
}

function extractDescription(text: string, intent: VoiceIntent): string | null {
  const lower = normalizeSpeech(text).toLowerCase();
  if (intent === 'ADD_CREDIT') {
    if (lower.includes('grocer')) return 'Groceries';
    if (lower.includes('rice')) return 'Rice & provisions';
    if (lower.includes('milk')) return 'Milk & dairy';
    if (lower.includes('oil')) return 'Cooking oil';
    if (lower.includes('vegetable')) return 'Vegetables';
    if (lower.includes('மளிகை')) return 'மளிகை பொருட்கள்';
    return 'Credit purchase';
  }
  if (intent === 'ADD_REPAYMENT') {
    if (lower.includes('upi')) return 'UPI repayment';
    if (lower.includes('cash')) return 'Cash repayment';
    return 'Repayment received';
  }
  return null;
}

export function parseVoiceCommand(
  text: string,
  knownCustomers: CustomerMatch[] = [],
  previousDraft: ParsedVoiceCommand | null = null
): ParsedVoiceCommand {
  const normalizedText = normalizeSpeech(text);
  const language = detectLanguage(text);
  const detectedType = detectTransactionType(text);
  const intent = detectIntent(text, detectedType);
  const amount = extractAmount(text);

  // Handle correction against an active draft (e.g., "Change the amount to 600 rupees.")
  if (intent === 'CORRECTION') {
    if (!previousDraft) {
      return {
        rawText: text,
        normalizedText,
        language,
        intent: 'CORRECTION',
        transactionType: null,
        amount,
        extractedCustomerName: null,
        matchedCustomer: null,
        ambiguousCustomers: [],
        description: null,
        confidence: 0.4,
        needsClarification: true,
        clarificationReason: 'NO_DRAFT_TO_CORRECT',
      };
    }

    if (amount === null) {
      return {
        ...previousDraft,
        rawText: text,
        normalizedText,
        needsClarification: true,
        clarificationReason: 'MISSING_AMOUNT',
      };
    }

    return {
      ...previousDraft,
      rawText: text,
      normalizedText,
      amount,
      needsClarification: !previousDraft.matchedCustomer,
      clarificationReason: previousDraft.matchedCustomer ? 'NONE' : previousDraft.clarificationReason,
      wasCorrected: true,
    };
  }

  if (intent === 'UNDO_LAST_TRANSACTION') {
    return {
      rawText: text,
      normalizedText,
      language,
      intent,
      transactionType: null,
      amount: null,
      extractedCustomerName: null,
      matchedCustomer: null,
      ambiguousCustomers: [],
      description: null,
      confidence: 0.92,
      needsClarification: false,
      clarificationReason: 'NONE',
    };
  }

  const customerExtraction = extractCustomerName(text, knownCustomers);
  const description = extractDescription(text, intent);

  let clarificationReason: ClarificationReason = 'NONE';
  let needsClarification = false;

  if (intent === 'UNKNOWN') {
    needsClarification = true;
    clarificationReason = 'UNCLEAR_INTENT';
  } else if (customerExtraction.ambiguousCustomers.length > 1) {
    needsClarification = true;
    clarificationReason = 'AMBIGUOUS_CUSTOMER';
  } else if (!customerExtraction.name) {
    needsClarification = true;
    clarificationReason = 'MISSING_CUSTOMER';
  } else if (!customerExtraction.matchedCustomer && intent !== 'SEARCH_CUSTOMER') {
    needsClarification = true;
    clarificationReason = 'UNKNOWN_CUSTOMER';
  } else if ((intent === 'ADD_CREDIT' || intent === 'ADD_REPAYMENT') && amount === null) {
    needsClarification = true;
    clarificationReason = 'MISSING_AMOUNT';
  }

  const confidence =
    intent === 'UNKNOWN'
      ? 0.2
      : needsClarification
      ? 0.55
      : Math.min(0.98, customerExtraction.confidence);

  return {
    rawText: text,
    normalizedText,
    language,
    intent,
    transactionType:
      intent === 'ADD_CREDIT' ? 'CREDIT' : intent === 'ADD_REPAYMENT' ? 'REPAYMENT' : detectedType,
    amount,
    extractedCustomerName: customerExtraction.name,
    matchedCustomer: customerExtraction.matchedCustomer,
    ambiguousCustomers: customerExtraction.ambiguousCustomers,
    description,
    confidence,
    needsClarification,
    clarificationReason,
  };
}
