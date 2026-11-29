import type {
  AppLanguage,
  Customer,
  DashboardSummary,
  ShopSettings,
  SpeechLanguage,
  Transaction,
  TransactionStatus,
  TransactionType,
} from '../types/ledger.ts';

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload || payload.ok === false) {
    const code = payload?.error?.code ?? 'REQUEST_FAILED';
    const message = payload?.error?.message ?? 'Could not complete request. Please try again.';
    const details = payload?.error?.details;
    throw new ApiClientError(response.status, code, message, details);
  }

  return payload.data as T;
}

export const api = {
  getDashboard(): Promise<DashboardSummary> {
    return requestJson<DashboardSummary>('/api/dashboard');
  },

  listCustomers(search?: string): Promise<Customer[]> {
    const params = new URLSearchParams();
    if (search && search.trim()) {
      params.set('search', search.trim());
    }
    const qs = params.toString();
    return requestJson<Customer[]>(`/api/customers${qs ? `?${qs}` : ''}`);
  },

  getCustomer(id: number): Promise<Customer> {
    return requestJson<Customer>(`/api/customers/${id}`);
  },

  createCustomer(input: { name: string; phone?: string | null }): Promise<Customer> {
    return requestJson<Customer>('/api/customers', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateCustomer(id: number, input: { name?: string; phone?: string | null }): Promise<Customer> {
    return requestJson<Customer>(`/api/customers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },

  deleteCustomer(id: number): Promise<{ deleted: boolean; id: number }> {
    return requestJson<{ deleted: boolean; id: number }>(`/api/customers/${id}`, {
      method: 'DELETE',
    });
  },

  getCustomerTransactions(id: number): Promise<Transaction[]> {
    return requestJson<Transaction[]>(`/api/customers/${id}/transactions`);
  },

  listTransactions(filters: {
    customerId?: number;
    type?: TransactionType;
    status?: TransactionStatus;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    limit?: number;
  } = {}): Promise<Transaction[]> {
    const params = new URLSearchParams();
    if (filters.customerId) params.set('customerId', String(filters.customerId));
    if (filters.type) params.set('type', filters.type);
    if (filters.status) params.set('status', filters.status);
    if (filters.search) params.set('search', filters.search);
    if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.set('dateTo', filters.dateTo);
    if (filters.limit) params.set('limit', String(filters.limit));
    const qs = params.toString();
    return requestJson<Transaction[]>(`/api/transactions${qs ? `?${qs}` : ''}`);
  },

  getLastTransaction(): Promise<Transaction | null> {
    return requestJson<Transaction | null>('/api/transactions/last');
  },

  createTransaction(input: {
    customer_id: number;
    type: TransactionType;
    amount: number;
    description?: string | null;
    allow_overpayment?: boolean;
    idempotency_key?: string;
  }): Promise<{ transaction: Transaction; customer: Customer; duplicate_prevented: boolean }> {
    return requestJson<{ transaction: Transaction; customer: Customer; duplicate_prevented: boolean }>(
      '/api/transactions',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
  },

  undoTransaction(id: number, note?: string): Promise<{ transaction: Transaction; customer: Customer }> {
    return requestJson<{ transaction: Transaction; customer: Customer }>(`/api/transactions/${id}/undo`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    });
  },

  getSettings(): Promise<ShopSettings> {
    return requestJson<ShopSettings>('/api/settings');
  },

  updateSettings(input: {
    shop_name?: string;
    preferred_language?: AppLanguage;
    speech_language?: SpeechLanguage;
  }): Promise<ShopSettings> {
    return requestJson<ShopSettings>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },

  resetDemoData(): Promise<DashboardSummary> {
    return requestJson<DashboardSummary>('/api/demo/reset', { method: 'POST' });
  },

  clearDemoData(): Promise<DashboardSummary> {
    return requestJson<DashboardSummary>('/api/demo/clear', { method: 'POST' });
  },

  resetAllData(): Promise<DashboardSummary> {
    return requestJson<DashboardSummary>('/api/reset', { method: 'POST' });
  },
};
