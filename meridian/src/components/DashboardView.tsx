import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  Plus,
  Wallet,
} from 'lucide-react';
import type {
  AppView,
  Budget,
  CurrencyCode,
  Transaction,
  TransactionCategory,
  TransactionType,
} from '../types/finance';
import {
  convertAmount,
  formatMoney,
  formatMonthLabel,
  formatShortDate,
  formatShortMonth,
  getWeekBucketLabel,
} from '../lib/format';
import {
  CashflowTrendChart,
  CategoryBreakdownChart,
  type CategorySlice,
  type SpendingPeriodPoint,
} from './Charts';

interface DashboardViewProps {
  transactions: Transaction[];
  budgets: Budget[];
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  selectedMonth: string;
  isDemoData: boolean;
  onNavigate: (
    view: AppView,
    options?: { category?: TransactionCategory | null; type?: 'all' | TransactionType }
  ) => void;
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onSetBudget: () => void;
  onClearDemoData: () => Promise<void>;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  transactions,
  budgets,
  currency,
  rates,
  selectedMonth,
  isDemoData,
  onNavigate,
  onAddTransaction,
  onEditTransaction,
  onSetBudget,
  onClearDemoData,
}) => {
  const [chartGranularity, setChartGranularity] = useState<'monthly' | 'weekly'>('monthly');
  const [chartStyle, setChartStyle] = useState<'bar' | 'line'>('bar');
  const [clearingDemo, setClearingDemo] = useState(false);

  const periodTransactions = useMemo(() => {
    if (selectedMonth === 'all') return transactions;
    return transactions.filter((t) => t.date.startsWith(selectedMonth));
  }, [transactions, selectedMonth]);

  const metrics = useMemo(() => {
    let totalBalance = 0;
    for (const t of transactions) {
      const converted = convertAmount(t.amount, t.currency, currency, rates);
      totalBalance += t.type === 'income' ? converted : -converted;
    }

    let periodIncome = 0;
    let periodExpenses = 0;
    for (const t of periodTransactions) {
      const converted = convertAmount(t.amount, t.currency, currency, rates);
      if (t.type === 'income') {
        periodIncome += converted;
      } else {
        periodExpenses += converted;
      }
    }

    // Weekly summary (last 7 days relative to 2026-12-05 or latest tx)
    const refMs = Date.UTC(2026, 11, 5);
    let weekExpenses = 0;
    let weekIncome = 0;
    for (const t of transactions) {
      const [y, m, d] = t.date.split('-').map(Number);
      const txMs = Date.UTC(y || 2026, (m || 1) - 1, d || 1);
      const diffDays = (refMs - txMs) / 86_400_000;
      if (diffDays >= 0 && diffDays <= 6) {
        const converted = convertAmount(t.amount, t.currency, currency, rates);
        if (t.type === 'expense') weekExpenses += converted;
        else weekIncome += converted;
      }
    }

    return {
      totalBalance,
      periodIncome,
      periodExpenses,
      periodNet: periodIncome - periodExpenses,
      weekExpenses,
      weekIncome,
    };
  }, [transactions, periodTransactions, currency, rates]);

  const chartData: SpendingPeriodPoint[] = useMemo(() => {
    if (chartGranularity === 'monthly') {
      const monthsSet = new Set<string>(['2026-10', '2026-11', '2026-12']);
      for (const t of transactions) {
        if (t.date.length >= 7) monthsSet.add(t.date.slice(0, 7));
      }
      const sorted = Array.from(monthsSet).sort().slice(-6);
      return sorted.map((m) => {
        let inc = 0;
        let exp = 0;
        for (const t of transactions) {
          if (!t.date.startsWith(m)) continue;
          const amt = convertAmount(t.amount, t.currency, currency, rates);
          if (t.type === 'income') inc += amt;
          else exp += amt;
        }
        return {
          key: m,
          label: formatShortMonth(m),
          income: inc,
          expenses: exp,
        };
      });
    }

    // Weekly buckets
    const buckets = new Map<string, { label: string; income: number; expenses: number }>();
    for (const t of transactions) {
      const { key, label } = getWeekBucketLabel(t.date);
      const current = buckets.get(key) || { label, income: 0, expenses: 0 };
      const amt = convertAmount(t.amount, t.currency, currency, rates);
      if (t.type === 'income') current.income += amt;
      else current.expenses += amt;
      buckets.set(key, current);
    }
    return Array.from(buckets.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-6)
      .map(([key, val]) => ({
        key,
        label: val.label,
        income: val.income,
        expenses: val.expenses,
      }));
  }, [transactions, chartGranularity, currency, rates]);

  const categorySlices: CategorySlice[] = useMemo(() => {
    const map = new Map<TransactionCategory, number>();
    let total = 0;
    for (const t of periodTransactions) {
      if (t.type !== 'expense') continue;
      const amt = convertAmount(t.amount, t.currency, currency, rates);
      map.set(t.category, (map.get(t.category) || 0) + amt);
      total += amt;
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([category, amount]) => ({
        category,
        amount,
        percentage: total > 0 ? Math.round((amount / total) * 100) : 0,
      }));
  }, [periodTransactions, currency, rates]);

  const activeBudgetMonth = selectedMonth === 'all' ? '2026-12' : selectedMonth;
  const budgetProgress = useMemo(() => {
    const monthBudgets = budgets.filter((b) => b.month === activeBudgetMonth);
    const monthExpenses = transactions.filter(
      (t) => t.type === 'expense' && t.date.startsWith(activeBudgetMonth)
    );

    let totalMonthExp = 0;
    const catTotals: Record<string, number> = {};
    for (const t of monthExpenses) {
      const amt = convertAmount(t.amount, t.currency, currency, rates);
      totalMonthExp += amt;
      catTotals[t.category] = (catTotals[t.category] || 0) + amt;
    }

    return monthBudgets
      .map((b) => {
        const limit = convertAmount(b.limit, b.currency, currency, rates);
        const spent = b.category === 'Overall' ? totalMonthExp : catTotals[b.category] || 0;
        const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
        const status =
          pct >= 100 ? 'Over Budget' : pct >= 80 ? 'Near Limit' : 'On Track';
        return { ...b, limit, spent, pct, status };
      })
      .sort((a, b) => (a.category === 'Overall' ? -1 : b.category === 'Overall' ? 1 : b.pct - a.pct));
  }, [budgets, transactions, activeBudgetMonth, currency, rates]);

  const recentTransactions = useMemo(() => {
    return [...periodTransactions]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6);
  }, [periodTransactions]);

  const handleClearDemo = async () => {
    setClearingDemo(true);
    try {
      await onClearDemoData();
    } finally {
      setClearingDemo(false);
    }
  };

  return (
    <div className="space-y-6">
      {isDemoData && transactions.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-xs dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-slate-600 dark:text-slate-300">
            Showing realistic sample transactions so you can explore SpendWise. Ready to track your own finances?
          </p>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleClearDemo}
              disabled={clearingDemo}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {clearingDemo ? 'Clearing...' : 'Start with Clean Slate'}
            </button>
          </div>
        </div>
      )}

      {/* Interactive KPI Cards */}
      <section aria-label="Key financial totals" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigate('transactions', { type: 'all', category: null })}
          className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-all hover:border-slate-300 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-slate-700"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Balance</span>
            <Wallet className="h-4 w-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold tracking-tight font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatMoney(metrics.totalBalance, currency)}
          </p>
          <p className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Remaining across all entries</span>
            <span className="font-medium text-emerald-700 opacity-0 transition-opacity group-hover:opacity-100 dark:text-emerald-400">
              View history →
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('transactions', { type: 'income', category: null })}
          className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-all hover:border-emerald-300 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-emerald-800"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Income ({formatMonthLabel(selectedMonth)})</span>
            <ArrowUpRight className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold tracking-tight font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            +{formatMoney(metrics.periodIncome, currency)}
          </p>
          <p className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>This week: +{formatMoney(metrics.weekIncome, currency)}</span>
            <span className="font-medium text-emerald-700 opacity-0 transition-opacity group-hover:opacity-100 dark:text-emerald-400">
              Filter income →
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('transactions', { type: 'expense', category: null })}
          className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-all hover:border-rose-300 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-rose-900"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Expenses ({formatMonthLabel(selectedMonth)})</span>
            <ArrowDownRight className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold tracking-tight font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatMoney(metrics.periodExpenses, currency)}
          </p>
          <p className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>This week: {formatMoney(metrics.weekExpenses, currency)}</span>
            <span className="font-medium text-rose-700 opacity-0 transition-opacity group-hover:opacity-100 dark:text-rose-400">
              Filter expenses →
            </span>
          </p>
        </button>
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827] lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {chartGranularity === 'monthly' ? 'Monthly Spending Overview' : 'Weekly Spending Overview'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Compare income and expenses over time
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
                <button
                  type="button"
                  onClick={() => setChartGranularity('monthly')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    chartGranularity === 'monthly'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setChartGranularity('weekly')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    chartGranularity === 'weekly'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Weekly
                </button>
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
                <button
                  type="button"
                  onClick={() => setChartStyle('bar')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    chartStyle === 'bar'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Bars
                </button>
                <button
                  type="button"
                  onClick={() => setChartStyle('line')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    chartStyle === 'line'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Trend
                </button>
              </div>
            </div>
          </div>
          <CashflowTrendChart data={chartData} currency={currency} mode={chartStyle} />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827] lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Spending by Category
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any category to view matching transactions
              </p>
            </div>
          </div>
          <CategoryBreakdownChart
            slices={categorySlices}
            totalExpenses={metrics.periodExpenses}
            currency={currency}
            onSelectCategory={(cat) =>
              onNavigate('transactions', { type: 'expense', category: cat })
            }
          />
        </div>
      </section>

      {/* Recent Transactions & Budget Progress */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827] lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent Transactions
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {formatMonthLabel(selectedMonth)} · Click a category to filter or click an item to edit
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onAddTransaction}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add New
              </button>
              <button
                type="button"
                onClick={() => onNavigate('transactions')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 whitespace-nowrap"
              >
                All History
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No transactions yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Record your first income or expense to start seeing your balance and charts.
              </p>
              <button
                type="button"
                onClick={onAddTransaction}
                className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Add First Transaction
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {recentTransactions.map((tx) => {
                const converted = convertAmount(tx.amount, tx.currency, currency, rates);
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        className="block truncate text-left text-sm font-medium text-slate-900 hover:text-emerald-700 dark:text-slate-100 dark:hover:text-emerald-400"
                      >
                        {tx.description}
                      </button>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate('transactions', { type: tx.type, category: tx.category })
                          }
                          className="font-medium text-slate-700 hover:text-emerald-700 hover:underline dark:text-slate-300 dark:hover:text-emerald-400"
                        >
                          {tx.category}
                        </button>
                        <span aria-hidden="true">·</span>
                        <span>{formatShortDate(tx.date)}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`block text-sm font-semibold font-mono tabular-nums ${
                          tx.type === 'income'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatMoney(converted, currency)}
                      </span>
                      {tx.currency !== currency && (
                        <span className="text-[11px] font-mono tabular-nums text-slate-400">
                          {formatMoney(tx.amount, tx.currency)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Budget Limits Progress */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827] lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Budget Progress
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {formatMonthLabel(activeBudgetMonth)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onSetBudget}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 whitespace-nowrap"
              >
                + Set Budget
              </button>
              <button
                type="button"
                onClick={() => onNavigate('budgets')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 whitespace-nowrap"
              >
                Manage
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {budgetProgress.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No spending budgets set for {formatMonthLabel(activeBudgetMonth)}.
              </p>
              <button
                type="button"
                onClick={onSetBudget}
                className="mt-3 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Set Monthly Budget
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {budgetProgress.slice(0, 5).map((b) => (
                <div key={b.id}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {b.category === 'Overall' ? 'Monthly Overall' : b.category}
                    </span>
                    <div className="flex items-center gap-2 font-mono tabular-nums">
                      <span className="text-slate-600 dark:text-slate-400">
                        {formatMoney(b.spent, currency)} / {formatMoney(b.limit, currency)}
                      </span>
                      <span
                        className={`font-sans font-medium ${
                          b.status === 'Over Budget'
                            ? 'text-rose-700 dark:text-rose-400'
                            : b.status === 'Near Limit'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        b.status === 'Over Budget'
                          ? 'bg-rose-600'
                          : b.status === 'Near Limit'
                          ? 'bg-amber-500'
                          : 'bg-emerald-600'
                      }`}
                      style={{ width: `${Math.min(100, b.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
