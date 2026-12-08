import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Budget, BudgetTarget, CurrencyCode } from '../types/finance';
import { CURRENCY_OPTIONS, EXPENSE_CATEGORIES } from '../types/finance';
import { convertAmount } from '../lib/format';

interface BudgetModalProps {
  open: boolean;
  editing?: Budget | null;
  month: string;
  activeCurrency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  onClose: () => void;
  onSave: (payload: {
    category: BudgetTarget;
    limit: number;
    currency: CurrencyCode;
    month: string;
  }) => Promise<void>;
}

export const BudgetModal: React.FC<BudgetModalProps> = ({
  open,
  editing,
  month,
  activeCurrency,
  rates,
  onClose,
  onSave,
}) => {
  const [category, setCategory] = useState<BudgetTarget>('Overall');
  const [limit, setLimit] = useState('');
  const [budgetMonth, setBudgetMonth] = useState('2026-12');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setCategory(editing.category);
      const converted = convertAmount(editing.limit, editing.currency, activeCurrency, rates);
      setLimit(
        activeCurrency === 'JPY' ? Math.round(converted).toString() : converted.toFixed(2)
      );
      setBudgetMonth(editing.month);
    } else {
      setCategory('Overall');
      setLimit('');
      setBudgetMonth(month === 'all' ? '2026-12' : month);
    }
  }, [open, editing, month, activeCurrency, rates]);

  if (!open) return null;

  const currencyLabel = CURRENCY_OPTIONS.find((c) => c.code === activeCurrency)?.label || activeCurrency;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericLimit = Number(limit);
    if (!Number.isFinite(numericLimit) || numericLimit <= 0) {
      setError('Please enter a budget limit greater than zero.');
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(budgetMonth)) {
      setError('Please choose a valid month.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onSave({
        category,
        limit: Math.round(numericLimit * 100) / 100,
        currency: activeCurrency,
        month: budgetMonth,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save budget.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="budget-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <h2 id="budget-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {editing ? 'Edit Spending Budget' : 'Set Spending Budget'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="bdg-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Budget For
            </label>
            <select
              id="bdg-category"
              value={category}
              disabled={Boolean(editing)}
              onChange={(e) => setCategory(e.target.value as BudgetTarget)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 disabled:opacity-60 focus:border-emerald-600 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="Overall">Overall Monthly Spending</option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bdg-limit" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Spending Limit ({currencyLabel})
              </label>
              <input
                id="bdg-limit"
                type="number"
                min="1"
                step={activeCurrency === 'JPY' ? '1' : '0.01'}
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                placeholder="500"
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="bdg-month" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Month
              </label>
              <input
                id="bdg-month"
                type="month"
                value={budgetMonth}
                disabled={Boolean(editing)}
                onChange={(e) => setBudgetMonth(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono text-slate-900 disabled:opacity-60 focus:border-emerald-600 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap"
            >
              {submitting ? 'Saving...' : 'Save Budget'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
