import type {
  Budget,
  BudgetTarget,
  CurrencyCode,
  ExchangeRatesInfo,
  SpendWiseState,
  Transaction,
  UserPreferences,
} from '../types/finance';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getData: () => request<SpendWiseState>('/api/data'),

  getExchangeRates: (refresh = false) =>
    request<ExchangeRatesInfo>(`/api/exchange-rates${refresh ? '?refresh=1' : ''}`),

  updatePreferences: (payload: Partial<UserPreferences>) =>
    request<{ preferences: UserPreferences }>('/api/preferences', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  createTransaction: (payload: Omit<Transaction, 'id' | 'createdAt'>) =>
    request<{ transaction: Transaction }>('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTransaction: (id: string, payload: Omit<Transaction, 'id' | 'createdAt'>) =>
    request<{ transaction: Transaction }>(`/api/transactions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteTransaction: (id: string) =>
    request<{ ok: boolean }>(`/api/transactions/${id}`, {
      method: 'DELETE',
    }),

  saveBudget: (payload: {
    category: BudgetTarget;
    limit: number;
    currency: CurrencyCode;
    month: string;
  }) =>
    request<{ budget: Budget }>('/api/budgets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteBudget: (id: string) =>
    request<{ ok: boolean }>(`/api/budgets/${id}`, {
      method: 'DELETE',
    }),

  clearData: () =>
    request<SpendWiseState>('/api/data/clear', {
      method: 'POST',
    }),

  resetDemo: () =>
    request<SpendWiseState>('/api/data/reset-demo', {
      method: 'POST',
    }),
};
