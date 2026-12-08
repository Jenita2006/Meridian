import type {
  BudgetTarget,
  CurrencyCode,
  Transaction,
  TransactionCategory,
} from '../types/finance';

export const DEFAULT_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 0.92,
  INR: 84.5,
  GBP: 0.79,
  JPY: 150.2,
  CAD: 1.4,
};

export function convertAmount(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  rates: Record<CurrencyCode, number> = DEFAULT_RATES
): number {
  if (from === to) return amount;
  const fromRate = rates[from] || 1;
  const toRate = rates[to] || 1;
  const inUsd = amount / fromRate;
  return inUsd * toRate;
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  compact = false
): string {
  const isJpy = currency === 'JPY';
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  const abs = Math.abs(amount);
  const useCompact = compact && abs >= 10000;

  if (currency === 'CAD') {
    const formatted = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: useCompact ? 0 : 2,
      maximumFractionDigits: useCompact ? 1 : 2,
      notation: useCompact ? 'compact' : 'standard',
    }).format(abs);
    return `${amount < 0 ? '-' : ''}C$${formatted}`;
  }

  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      notation: useCompact ? 'compact' : 'standard',
      minimumFractionDigits: isJpy || useCompact ? 0 : 2,
      maximumFractionDigits: isJpy ? 0 : useCompact ? 1 : 2,
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatMonthLabel(monthStr: string): string {
  if (monthStr === 'all') return 'All Months';
  const [y, m] = monthStr.split('-').map(Number);
  if (!y || !m) return monthStr;
  const dt = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatShortMonth(monthStr: string): string {
  const [y, m] = monthStr.split('-').map(Number);
  if (!y || !m) return monthStr;
  const dt = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  }).format(dt);
}

export function getAvailableMonths(transactions: Transaction[]): string[] {
  const set = new Set<string>(['2026-12', '2026-11', '2026-10']);
  for (const t of transactions) {
    if (t.date && t.date.length >= 7) {
      set.add(t.date.slice(0, 7));
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function getWeekBucketLabel(dateStr: string): { key: string; label: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
  const day = dt.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(dt);
  monday.setUTCDate(dt.getUTCDate() + diffToMonday);
  const key = monday.toISOString().slice(0, 10);
  const label = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(monday);
  return { key, label: `Wk ${label}` };
}

export const CATEGORY_COLORS: Record<TransactionCategory | BudgetTarget, string> = {
  Overall: '#0F172A',
  Food: '#059669',
  Shopping: '#D97706',
  Travel: '#2563EB',
  Education: '#4F46E5',
  Bills: '#0F766E',
  Entertainment: '#7C3AED',
  Salary: '#16A34A',
  Other: '#64748B',
};

export function exportTransactionsCsv(
  transactions: Transaction[],
  displayCurrency: CurrencyCode,
  rates: Record<CurrencyCode, number>
): void {
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const headers = ['Date', 'Type', 'Category', 'Description', `Amount (${displayCurrency})`, 'Original Entry'];
  const rows = transactions.map((t) => {
    const converted = convertAmount(t.amount, t.currency, displayCurrency, rates);
    const signed = t.type === 'expense' ? -converted : converted;
    return [
      t.date,
      t.type,
      escape(t.category),
      escape(t.description),
      displayCurrency === 'JPY' ? signed.toFixed(0) : signed.toFixed(2),
      escape(`${t.amount} ${t.currency}`),
    ];
  });
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `spendwise-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
