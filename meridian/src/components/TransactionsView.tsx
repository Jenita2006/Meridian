import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CurrencyCode,
  Transaction,
  TransactionCategory,
  TransactionType,
} from '../types/finance';
import { TRANSACTION_CATEGORIES } from '../types/finance';
import {
  convertAmount,
  exportTransactionsCsv,
  formatMoney,
  formatShortDate,
} from '../lib/format';

interface TransactionsViewProps {
  transactions: Transaction[];
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  selectedMonth: string;
  isDemoData: boolean;
  initialFilter?: { category?: TransactionCategory | null; type?: 'all' | TransactionType } | null;
  onClearInitialFilter?: () => void;
  onAdd: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => Promise<void>;
  onClearData: () => Promise<void>;
  onResetDemo: () => Promise<void>;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions,
  currency,
  rates,
  selectedMonth,
  isDemoData,
  initialFilter,
  onClearInitialFilter,
  onAdd,
  onEdit,
  onDelete,
  onClearData,
  onResetDemo,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TransactionCategory>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'amount' | 'description'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  useEffect(() => {
    if (!initialFilter) return;
    if (initialFilter.type) setTypeFilter(initialFilter.type);
    if (initialFilter.category !== undefined) {
      setCategoryFilter(initialFilter.category ?? 'all');
    }
  }, [initialFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((t) => {
        if (!dateFrom && !dateTo && selectedMonth !== 'all' && !t.date.startsWith(selectedMonth)) {
          return false;
        }
        if (dateFrom && t.date < dateFrom) return false;
        if (dateTo && t.date > dateTo) return false;
        if (typeFilter !== 'all' && t.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
        if (q) {
          const hay = `${t.description} ${t.category} ${t.date}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortBy === 'date') {
          cmp = a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
        } else if (sortBy === 'amount') {
          const aConv = convertAmount(a.amount, a.currency, currency, rates);
          const bConv = convertAmount(b.amount, b.currency, currency, rates);
          cmp = aConv - bConv;
        } else {
          cmp = a.description.localeCompare(b.description);
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [transactions, selectedMonth, dateFrom, dateTo, typeFilter, categoryFilter, search, sortBy, sortDir, currency, rates]);

  const totals = useMemo(() => {
    let income = 0;
    let expenses = 0;
    for (const t of filtered) {
      const amt = convertAmount(t.amount, t.currency, currency, rates);
      if (t.type === 'income') income += amt;
      else expenses += amt;
    }
    return { income, expenses, net: income - expenses };
  }, [filtered, currency, rates]);

  const toggleSort = (col: 'date' | 'amount' | 'description') => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setDateFrom('');
    setDateTo('');
    onClearInitialFilter?.();
  };

  const hasActiveFilter =
    search !== '' ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '';

  return (
    <div className="space-y-5">
      {/* Search & Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search description or category..."
                aria-label="Search transactions"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
              {(['all', 'expense', 'income'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                    typeFilter === t
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  {t === 'all' ? 'All' : t === 'expense' ? 'Expenses' : 'Income'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="Filter from date"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-emerald-600 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="Filter to date"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-emerald-600 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              />
            </div>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 whitespace-nowrap"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {transactions.length > 0 && (
              <button
                type="button"
                onClick={() => exportTransactionsCsv(filtered, currency, rates)}
                disabled={filtered.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            )}
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Transaction
            </button>
          </div>
        </div>

        {/* Clickable Category Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <span className="mr-1 text-[11px] font-medium text-slate-400">Category:</span>
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              categoryFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-emerald-600'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            All
          </button>
          {TRANSACTION_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                categoryFilter === cat
                  ? 'bg-slate-900 text-white dark:bg-emerald-600'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Summary & Data Management Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              Showing <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{filtered.length}</strong> entries
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Income:{' '}
              <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                +{formatMoney(totals.income, currency)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Expenses:{' '}
              <strong className="font-mono tabular-nums text-rose-700 dark:text-rose-400">
                -{formatMoney(totals.expenses, currency)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Net:{' '}
              <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {totals.net >= 0 ? '+' : ''}
                {formatMoney(totals.net, currency)}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-3">
            {!isDemoData && transactions.length === 0 && (
              <button
                type="button"
                onClick={onResetDemo}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400"
              >
                <RotateCcw className="h-3 w-3" />
                Load Sample Data
              </button>
            )}
            {transactions.length > 0 && (
              confirmClearAll ? (
                <div className="inline-flex items-center gap-2">
                  <span className="text-amber-700 dark:text-amber-400">Clear all entries?</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await onClearData();
                      setConfirmClearAll(false);
                    }}
                    className="font-semibold text-rose-700 dark:text-rose-400"
                  >
                    Yes, Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="text-slate-500"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="text-xs font-medium text-slate-500 hover:text-rose-700 dark:text-slate-400 dark:hover:text-rose-400"
                >
                  Clear All Data
                </button>
              )
            )}
          </div>
        </div>
      </div>

      {/* Transaction History Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {transactions.length === 0
                ? 'Your transaction history is empty'
                : 'No transactions match these filters'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {transactions.length === 0
                ? 'Add your first income or expense, or load sample transactions to explore.'
                : 'Try adjusting your search, category, or date range.'}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Clear Filters
                </button>
              )}
              {transactions.length === 0 && (
                <button
                  type="button"
                  onClick={onResetDemo}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Load Sample Data
                </button>
              )}
              <button
                type="button"
                onClick={onAdd}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Add Transaction
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('date')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200"
                    >
                      Date
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('description')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200"
                    >
                      Description
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('amount')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200"
                    >
                      Amount
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map((tx) => {
                  const converted = convertAmount(tx.amount, tx.currency, currency, rates);
                  return (
                    <tr
                      key={tx.id}
                      className="h-12 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {formatShortDate(tx.date)}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                        {tx.description}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => setCategoryFilter(tx.category)}
                          className="font-medium text-slate-700 hover:text-emerald-700 hover:underline dark:text-slate-300 dark:hover:text-emerald-400"
                        >
                          {tx.category}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">
                        <span
                          className={`font-semibold ${
                            tx.type === 'income'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatMoney(converted, currency)}
                        </span>
                        {tx.currency !== currency && (
                          <span className="ml-2 text-[11px] text-slate-400">
                            ({formatMoney(tx.amount, tx.currency)})
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        {confirmDeleteId === tx.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={deletingId === tx.id}
                              onClick={() => handleConfirmDelete(tx.id)}
                              className="font-semibold text-rose-700 hover:text-rose-800 dark:text-rose-400"
                            >
                              {deletingId === tx.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-slate-500 hover:text-slate-700 dark:text-slate-400"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEdit(tx)}
                              aria-label={`Edit ${tx.description}`}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(tx.id)}
                              aria-label={`Delete ${tx.description}`}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
