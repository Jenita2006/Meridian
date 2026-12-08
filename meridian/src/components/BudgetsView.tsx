import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { Budget, CurrencyCode, Transaction } from '../types/finance';
import {
  CATEGORY_COLORS,
  convertAmount,
  formatMoney,
  formatMonthLabel,
} from '../lib/format';

interface BudgetsViewProps {
  budgets: Budget[];
  transactions: Transaction[];
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  selectedMonth: string;
  onAddBudget: () => void;
  onEditBudget: (budget: Budget) => void;
  onDeleteBudget: (id: string) => Promise<void>;
}

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  budgets,
  transactions,
  currency,
  rates,
  selectedMonth,
  onAddBudget,
  onEditBudget,
  onDeleteBudget,
}) => {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const activeMonth = selectedMonth === 'all' ? '2026-12' : selectedMonth;

  const { rows, totalMonthExpenses } = useMemo(() => {
    const monthBudgets = budgets.filter((b) => b.month === activeMonth);
    const monthExpenses = transactions.filter(
      (t) => t.type === 'expense' && t.date.startsWith(activeMonth)
    );
    const spendByCat: Record<string, number> = {};
    let totalAllExp = 0;

    for (const t of monthExpenses) {
      const converted = convertAmount(t.amount, t.currency, currency, rates);
      spendByCat[t.category] = (spendByCat[t.category] || 0) + converted;
      totalAllExp += converted;
    }

    const enriched = monthBudgets
      .map((b) => {
        const limit = convertAmount(b.limit, b.currency, currency, rates);
        const spent = b.category === 'Overall' ? totalAllExp : spendByCat[b.category] || 0;
        const remaining = limit - spent;
        const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
        const status =
          pct >= 100 ? 'Over Budget' : pct >= 80 ? 'Near Limit' : 'On Track';
        return { raw: b, limit, spent, remaining, pct, status };
      })
      .sort((a, b) =>
        a.raw.category === 'Overall' ? -1 : b.raw.category === 'Overall' ? 1 : b.pct - a.pct
      );

    return {
      rows: enriched,
      totalMonthExpenses: totalAllExp,
    };
  }, [budgets, transactions, activeMonth, currency, rates]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {formatMonthLabel(activeMonth)} Budgets
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Total spent this month:{' '}
              <span className="font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                {formatMoney(totalMonthExpenses, currency)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onAddBudget}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Set Budget
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No budgets configured for {formatMonthLabel(activeMonth)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Set a simple overall monthly limit or category limits like Food and Shopping to track your progress.
          </p>
          <button
            type="button"
            onClick={onAddBudget}
            className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
          >
            Create First Budget
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {rows.map(({ raw, limit, spent, remaining, pct, status }) => {
            const catColor = CATEGORY_COLORS[raw.category] || '#059669';
            return (
              <div
                key={raw.id}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 shrink-0 rounded-xs"
                      style={{ backgroundColor: catColor }}
                    />
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {raw.category === 'Overall' ? 'Monthly Overall Budget' : raw.category}
                      </h3>
                      <p
                        className={`text-xs font-medium ${
                          status === 'Over Budget'
                            ? 'text-rose-700 dark:text-rose-400'
                            : status === 'Near Limit'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {status} · {pct}% used
                      </p>
                    </div>
                  </div>

                  {confirmId === raw.id ? (
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteBudget(raw.id);
                          setConfirmId(null);
                        }}
                        className="font-semibold text-rose-700 dark:text-rose-400"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="text-slate-500 dark:text-slate-400"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditBudget(raw)}
                        aria-label={`Edit ${raw.category} budget`}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(raw.id)}
                        aria-label={`Delete ${raw.category} budget`}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      status === 'Over Budget'
                        ? 'bg-rose-600'
                        : status === 'Near Limit'
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                    }`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-slate-600 dark:text-slate-400">
                    Spent:{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {formatMoney(spent, currency)}
                    </strong>
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    Limit:{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {formatMoney(limit, currency)}
                    </strong>
                  </span>
                  <span
                    className={
                      remaining >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }
                  >
                    {remaining >= 0
                      ? `${formatMoney(remaining, currency)} left`
                      : `${formatMoney(Math.abs(remaining), currency)} over`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
