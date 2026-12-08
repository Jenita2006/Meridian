import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeftRight,
  LayoutDashboard,
  Moon,
  PiggyBank,
  Plus,
  RefreshCw,
  Sun,
} from 'lucide-react';
import { api } from './lib/api';
import { DEFAULT_RATES, formatMonthLabel, getAvailableMonths } from './lib/format';
import type {
  AppView,
  Budget,
  BudgetTarget,
  CurrencyCode,
  ExchangeRatesInfo,
  SpendWiseState,
  ThemeMode,
  Transaction,
  TransactionCategory,
  TransactionType,
} from './types/finance';
import { CURRENCY_OPTIONS } from './types/finance';
import { DashboardView } from './components/DashboardView';
import { TransactionsView } from './components/TransactionsView';
import { BudgetsView } from './components/BudgetsView';
import { TransactionModal } from './components/TransactionModal';
import { BudgetModal } from './components/BudgetModal';

const NAV_TABS: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'budgets', label: 'Budgets', icon: PiggyBank },
];

export default function App() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [state, setState] = useState<SpendWiseState | null>(null);
  const [ratesInfo, setRatesInfo] = useState<ExchangeRatesInfo>({
    base: 'USD',
    rates: DEFAULT_RATES,
    updatedAt: null,
    status: 'unavailable',
    message: 'Loading exchange rates...',
  });
  const [refreshingRates, setRefreshingRates] = useState(false);

  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-12');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [initialTxFilter, setInitialTxFilter] = useState<{
    category?: TransactionCategory | null;
    type?: 'all' | TransactionType;
  } | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const showToast = (message: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  };

  const applyTheme = (nextTheme: ThemeMode, syncServer = true) => {
    setTheme(nextTheme);
    try {
      localStorage.setItem('spendwise-theme', nextTheme);
    } catch {
      // Ignore storage error
    }
    document.documentElement.classList.toggle('dark', nextTheme === 'dark');
    if (syncServer) {
      api.updatePreferences({ theme: nextTheme }).catch(() => {});
    }
  };

  useEffect(() => {
    let mounted = true;
    Promise.all([api.getData(), api.getExchangeRates(false)])
      .then(([data, rates]) => {
        if (!mounted) return;
        setState(data);
        setRatesInfo(rates);
        const savedLocal = localStorage.getItem('spendwise-theme');
        if (!savedLocal && data.preferences.theme) {
          applyTheme(data.preferences.theme, false);
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to load SpendWise.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const availableMonths = useMemo(() => {
    if (!state) return ['2026-12', '2026-11', '2026-10'];
    return getAvailableMonths(state.transactions);
  }, [state]);

  const handleCurrencyChange = async (nextCurrency: CurrencyCode) => {
    if (!state) return;
    setState((prev) =>
      prev ? { ...prev, preferences: { ...prev.preferences, currency: nextCurrency } } : prev
    );
    try {
      await api.updatePreferences({ currency: nextCurrency });
      const opt = CURRENCY_OPTIONS.find((c) => c.code === nextCurrency);
      showToast(`Display currency switched to ${opt?.label || nextCurrency}.`);
    } catch {
      showToast('Could not save currency preference.', 'err');
    }
  };

  const handleRefreshRates = async () => {
    setRefreshingRates(true);
    try {
      const fresh = await api.getExchangeRates(true);
      setRatesInfo(fresh);
      showToast(
        fresh.status === 'live'
          ? 'Exchange rates updated.'
          : fresh.message || 'Exchange rates could not be refreshed.',
        fresh.status === 'live' ? 'ok' : 'err'
      );
    } catch {
      showToast('Failed to refresh exchange rates.', 'err');
    } finally {
      setRefreshingRates(false);
    }
  };

  const handleNavigate = (
    view: AppView,
    options?: { category?: TransactionCategory | null; type?: 'all' | TransactionType }
  ) => {
    if (options) {
      setInitialTxFilter(options);
    }
    setActiveView(view);
  };

  const handleSaveTransaction = async (
    payload: Omit<Transaction, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    if (existingId) {
      const res = await api.updateTransaction(existingId, payload);
      setState((prev) =>
        prev
          ? {
              ...prev,
              transactions: prev.transactions.map((t) =>
                t.id === existingId ? res.transaction : t
              ),
            }
          : prev
      );
      showToast('Transaction updated.');
    } else {
      const res = await api.createTransaction(payload);
      setState((prev) =>
        prev
          ? {
              ...prev,
              transactions: [res.transaction, ...prev.transactions],
            }
          : prev
      );
      showToast('Transaction saved.');
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    await api.deleteTransaction(id);
    setState((prev) =>
      prev
        ? {
            ...prev,
            transactions: prev.transactions.filter((t) => t.id !== id),
          }
        : prev
    );
    showToast('Transaction deleted.');
  };

  const handleSaveBudget = async (payload: {
    category: BudgetTarget;
    limit: number;
    currency: CurrencyCode;
    month: string;
  }) => {
    const res = await api.saveBudget(payload);
    setState((prev) => {
      if (!prev) return prev;
      const exists = prev.budgets.some((b) => b.id === res.budget.id);
      return {
        ...prev,
        budgets: exists
          ? prev.budgets.map((b) => (b.id === res.budget.id ? res.budget : b))
          : [...prev.budgets, res.budget],
      };
    });
    showToast('Budget limit saved.');
  };

  const handleDeleteBudget = async (id: string) => {
    await api.deleteBudget(id);
    setState((prev) =>
      prev
        ? {
            ...prev,
            budgets: prev.budgets.filter((b) => b.id !== id),
          }
        : prev
    );
    showToast('Budget removed.');
  };

  const handleClearData = async () => {
    const next = await api.clearData();
    setState(next);
    showToast('Cleared sample data. You can now add your own entries.');
  };

  const handleResetDemo = async () => {
    const next = await api.resetDemo();
    setState(next);
    showToast('Sample transactions restored.');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#090D16]">
        <div className="space-y-3 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-emerald-600 dark:border-slate-700 dark:border-t-emerald-500" />
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Loading SpendWise...
          </p>
        </div>
      </div>
    );
  }

  if (loadError || !state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-[#090D16]">
        <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-[#111827]">
          <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Unable to Load SpendWise
          </h1>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {loadError || 'Unexpected startup error.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const activeCurrency = state.preferences.currency;
  const rateTimestampLabel = ratesInfo.updatedAt
    ? new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(ratesInfo.updatedAt))
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-[#090D16] dark:text-slate-100">
      {/* Top Bar Contract: Brand — Clean Nav Links — Primary Action */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-[#0D1320]/95">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            SpendWise
          </button>

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
            {NAV_TABS.map((tab) => {
              const active = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleNavigate(tab.id)}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[19px] h-0.5 bg-emerald-600 dark:bg-emerald-400" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setTxModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Transaction</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Bar */}
        <div className="flex border-t border-slate-100 px-4 md:hidden dark:border-slate-800">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavigate(tab.id)}
                className={`flex flex-1 items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-b-2 border-emerald-600 text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Workspace Controls Bar: Month Selector & Currency Conversion Status */}
      <div className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="period-select" className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Period:
            </label>
            <select
              id="period-select"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-600 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
              <option value="all">All Months</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="currency-select" className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Currency:
              </label>
              <select
                id="currency-select"
                value={activeCurrency}
                onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code} – {c.symbol})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              {ratesInfo.status === 'live' ? (
                <span className="text-emerald-700 dark:text-emerald-400">
                  Live FX rates{rateTimestampLabel ? ` · Updated ${rateTimestampLabel}` : ''}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  {ratesInfo.status === 'outdated'
                    ? 'Exchange rates outdated (cached)'
                    : 'Live exchange rates unavailable (reference rates)'}
                </span>
              )}
              <button
                type="button"
                onClick={handleRefreshRates}
                disabled={refreshingRates}
                aria-label="Refresh exchange rates"
                title="Refresh exchange rates"
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshingRates ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 sm:p-6 lg:p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeView === 'dashboard' && (
              <DashboardView
                transactions={state.transactions}
                budgets={state.budgets}
                currency={activeCurrency}
                rates={ratesInfo.rates}
                selectedMonth={selectedMonth}
                isDemoData={state.isDemoData}
                onNavigate={handleNavigate}
                onAddTransaction={() => {
                  setEditingTx(null);
                  setTxModalOpen(true);
                }}
                onEditTransaction={(tx) => {
                  setEditingTx(tx);
                  setTxModalOpen(true);
                }}
                onSetBudget={() => {
                  setEditingBudget(null);
                  setBudgetModalOpen(true);
                }}
                onClearDemoData={handleClearData}
              />
            )}

            {activeView === 'transactions' && (
              <TransactionsView
                transactions={state.transactions}
                currency={activeCurrency}
                rates={ratesInfo.rates}
                selectedMonth={selectedMonth}
                isDemoData={state.isDemoData}
                initialFilter={initialTxFilter}
                onClearInitialFilter={() => setInitialTxFilter(null)}
                onAdd={() => {
                  setEditingTx(null);
                  setTxModalOpen(true);
                }}
                onEdit={(tx) => {
                  setEditingTx(tx);
                  setTxModalOpen(true);
                }}
                onDelete={handleDeleteTransaction}
                onClearData={handleClearData}
                onResetDemo={handleResetDemo}
              />
            )}

            {activeView === 'budgets' && (
              <BudgetsView
                budgets={state.budgets}
                transactions={state.transactions}
                currency={activeCurrency}
                rates={ratesInfo.rates}
                selectedMonth={selectedMonth}
                onAddBudget={() => {
                  setEditingBudget(null);
                  setBudgetModalOpen(true);
                }}
                onEditBudget={(b) => {
                  setEditingBudget(b);
                  setBudgetModalOpen(true);
                }}
                onDeleteBudget={handleDeleteBudget}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Modals */}
      <TransactionModal
        open={txModalOpen}
        editing={editingTx}
        activeCurrency={activeCurrency}
        defaultMonth={selectedMonth}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTransaction}
      />

      <BudgetModal
        open={budgetModalOpen}
        editing={editingBudget}
        month={selectedMonth}
        activeCurrency={activeCurrency}
        rates={ratesInfo.rates}
        onClose={() => {
          setBudgetModalOpen(false);
          setEditingBudget(null);
        }}
        onSave={handleSaveBudget}
      />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 rounded-lg border px-4 py-2.5 text-xs font-medium shadow-lg ${
            toast.type === 'err'
              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200'
              : 'border-slate-200 bg-slate-900 text-white dark:border-slate-700 dark:bg-slate-800'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
