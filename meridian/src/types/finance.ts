export type TransactionType = 'income' | 'expense';

export type TransactionCategory =
  | 'Food'
  | 'Shopping'
  | 'Travel'
  | 'Education'
  | 'Bills'
  | 'Entertainment'
  | 'Salary'
  | 'Other';

export type BudgetTarget = 'Overall' | Exclude<TransactionCategory, 'Salary'>;

export type CurrencyCode = 'USD' | 'EUR' | 'INR' | 'GBP' | 'JPY' | 'CAD';

export type ThemeMode = 'light' | 'dark';

export interface CurrencyOption {
  code: CurrencyCode;
  name: string;
  symbol: string;
  label: string;
}

export const CURRENCY_OPTIONS: CurrencyOption[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$', label: 'USD ($)' },
  { code: 'EUR', name: 'Euro', symbol: '€', label: 'EUR (€)' },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', label: 'INR (₹)' },
  { code: 'GBP', name: 'British Pound', symbol: '£', label: 'GBP (£)' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', label: 'JPY (¥)' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', label: 'CAD (C$)' },
];

export const TRANSACTION_CATEGORIES: TransactionCategory[] = [
  'Food',
  'Shopping',
  'Travel',
  'Education',
  'Bills',
  'Entertainment',
  'Salary',
  'Other',
];

export const EXPENSE_CATEGORIES: Exclude<TransactionCategory, 'Salary'>[] = [
  'Food',
  'Shopping',
  'Travel',
  'Education',
  'Bills',
  'Entertainment',
  'Other',
];

export const INCOME_CATEGORIES: TransactionCategory[] = [
  'Salary',
  'Other',
  'Education',
  'Travel',
];

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  currency: CurrencyCode;
  category: TransactionCategory;
  date: string; // YYYY-MM-DD
  description: string;
  createdAt: string;
}

export interface Budget {
  id: string;
  category: BudgetTarget;
  limit: number;
  currency: CurrencyCode;
  month: string; // YYYY-MM
}

export interface UserPreferences {
  currency: CurrencyCode;
  theme: ThemeMode;
}

export type ExchangeRateStatus = 'live' | 'outdated' | 'unavailable';

export interface ExchangeRatesInfo {
  base: 'USD';
  rates: Record<CurrencyCode, number>;
  updatedAt: string | null;
  status: ExchangeRateStatus;
  message?: string;
}

export interface SpendWiseState {
  transactions: Transaction[];
  budgets: Budget[];
  preferences: UserPreferences;
  isDemoData: boolean;
}

export type AppView = 'dashboard' | 'transactions' | 'budgets';
