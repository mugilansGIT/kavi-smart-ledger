export type TransactionType = 'CREDIT' | 'REPAYMENT';
export type TransactionStatus = 'CONFIRMED' | 'UNDONE';
export type AppLanguage = 'en' | 'ta';
export type SpeechLanguage = 'en-IN' | 'ta-IN';

export interface Customer {
  id: number;
  name: string;
  phone: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  total_credit: number;
  total_repayments: number;
  outstanding_balance: number;
  transaction_count: number;
}

export interface Transaction {
  id: number;
  customer_id: number;
  customer_name: string;
  type: TransactionType;
  amount: number;
  description: string | null;
  created_at: string;
  status: TransactionStatus;
  undo_reference: number | null;
  idempotency_key: string | null;
  is_demo: boolean;
}

export interface ShopSettings {
  id: number;
  shop_name: string;
  preferred_language: AppLanguage;
  speech_language: SpeechLanguage;
  demo_initialized: boolean;
  updated_at: string;
}

export interface DashboardSummary {
  total_outstanding: number;
  total_customers: number;
  today_credit: number;
  today_repayments: number;
  recent_transactions: Transaction[];
  has_demo_data: boolean;
  settings: ShopSettings;
}

export type VoiceIntent =
  | 'ADD_CREDIT'
  | 'ADD_REPAYMENT'
  | 'GET_BALANCE'
  | 'GET_CUSTOMER_HISTORY'
  | 'SEARCH_CUSTOMER'
  | 'UNDO_LAST_TRANSACTION'
  | 'CORRECTION'
  | 'UNKNOWN';

export type ClarificationReason =
  | 'NONE'
  | 'MISSING_AMOUNT'
  | 'MISSING_CUSTOMER'
  | 'UNKNOWN_CUSTOMER'
  | 'AMBIGUOUS_CUSTOMER'
  | 'UNCLEAR_INTENT'
  | 'NO_DRAFT_TO_CORRECT';

export interface CustomerMatch {
  id: number;
  name: string;
  outstanding_balance?: number;
}

export interface ParsedVoiceCommand {
  rawText: string;
  normalizedText: string;
  language: 'en-IN' | 'ta-IN' | 'mixed';
  intent: VoiceIntent;
  transactionType: TransactionType | null;
  amount: number | null;
  extractedCustomerName: string | null;
  matchedCustomer: CustomerMatch | null;
  ambiguousCustomers: CustomerMatch[];
  description: string | null;
  confidence: number;
  needsClarification: boolean;
  clarificationReason: ClarificationReason;
  wasCorrected?: boolean;
}
