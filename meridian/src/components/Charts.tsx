import React, { useMemo, useState } from 'react';
import type { CurrencyCode, TransactionCategory } from '../types/finance';
import { CATEGORY_COLORS, formatMoney } from '../lib/format';

export interface SpendingPeriodPoint {
  key: string;
  label: string;
  income: number;
  expenses: number;
}

interface CashflowTrendChartProps {
  data: SpendingPeriodPoint[];
  currency: CurrencyCode;
  mode: 'bar' | 'line';
}

export const CashflowTrendChart: React.FC<CashflowTrendChartProps> = ({ data, currency, mode }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [showIncome, setShowIncome] = useState(true);
  const [showExpenses, setShowExpenses] = useState(true);

  const width = 660;
  const height = 240;
  const padLeft = 64;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = useMemo(() => {
    let m = 10;
    for (const d of data) {
      if (showIncome && d.income > m) m = d.income;
      if (showExpenses && d.expenses > m) m = d.expenses;
    }
    const raw = m * 1.15;
    const magnitude = Math.pow(10, Math.floor(Math.log10(Math.max(1, raw))));
    const step = magnitude / 2;
    return Math.ceil(raw / step) * step;
  }, [data, showIncome, showExpenses]);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(maxVal * r));

  const getX = (i: number) => {
    if (data.length <= 1) return padLeft + plotW / 2;
    if (mode === 'bar') {
      const slot = plotW / data.length;
      return padLeft + slot * i + slot / 2;
    }
    return padLeft + (i / (data.length - 1)) * plotW;
  };

  const getY = (val: number) => padTop + plotH - (Math.max(0, val) / maxVal) * plotH;

  const buildSmoothPath = (points: { x: number; y: number }[]) => {
    if (points.length === 0) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const curr = points[i];
      const next = points[i + 1];
      const cx = (curr.x + next.x) / 2;
      d += ` C ${cx} ${curr.y}, ${cx} ${next.y}, ${next.x} ${next.y}`;
    }
    return d;
  };

  const incomePoints = data.map((d, i) => ({ x: getX(i), y: getY(d.income) }));
  const expensePoints = data.map((d, i) => ({ x: getX(i), y: getY(d.expenses) }));

  const incomePath = buildSmoothPath(incomePoints);
  const expensePath = buildSmoothPath(expensePoints);
  const incomeArea =
    incomePoints.length > 1
      ? `${incomePath} L ${incomePoints[incomePoints.length - 1].x} ${padTop + plotH} L ${incomePoints[0].x} ${padTop + plotH} Z`
      : '';

  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;
  const barWidth = Math.min(26, Math.max(12, plotW / Math.max(1, data.length * 3.4)));

  if (data.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Add income or expenses to see your spending overview.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-xs">
          <button
            type="button"
            onClick={() => setShowIncome((v) => !v)}
            className={`inline-flex items-center gap-2 font-medium transition-opacity whitespace-nowrap shrink-0 ${
              showIncome ? 'text-slate-800 dark:text-slate-200' : 'text-slate-400 opacity-60'
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600 dark:bg-emerald-500" />
            Income
          </button>
          <button
            type="button"
            onClick={() => setShowExpenses((v) => !v)}
            className={`inline-flex items-center gap-2 font-medium transition-opacity whitespace-nowrap shrink-0 ${
              showExpenses ? 'text-slate-800 dark:text-slate-200' : 'text-slate-400 opacity-60'
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-xs bg-slate-700 dark:bg-slate-400" />
            Expenses
          </button>
        </div>
        {hovered && (
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            <span className="font-sans font-medium text-slate-900 dark:text-slate-100">{hovered.label}</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-700 dark:text-emerald-400">+{formatMoney(hovered.income, currency)}</span>
            <span aria-hidden="true">/</span>
            <span className="text-rose-700 dark:text-rose-400">-{formatMoney(hovered.expenses, currency)}</span>
          </div>
        )}
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-56 w-full overflow-visible select-none"
          role="img"
          aria-label="Income and expenses overview chart"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="spendwiseIncomeFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#059669" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {yTicks.map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono tabular-nums"
                >
                  {formatMoney(tick, currency, true)}
                </text>
              </g>
            );
          })}

          {mode === 'line' ? (
            <>
              {showIncome && incomeArea && (
                <path d={incomeArea} fill="url(#spendwiseIncomeFill)" />
              )}
              {showExpenses && (
                <path
                  d={expensePath}
                  fill="none"
                  className="stroke-slate-700 dark:stroke-slate-400"
                  strokeWidth={2.25}
                  strokeLinecap="round"
                />
              )}
              {showIncome && (
                <path
                  d={incomePath}
                  fill="none"
                  className="stroke-emerald-600 dark:stroke-emerald-500"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
              )}
              {hoveredIdx !== null && (
                <line
                  x1={getX(hoveredIdx)}
                  y1={padTop}
                  x2={getX(hoveredIdx)}
                  y2={padTop + plotH}
                  className="stroke-slate-300 dark:stroke-slate-700"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
              )}
              {data.map((d, i) => (
                <g key={d.key}>
                  {showIncome && (
                    <circle
                      cx={incomePoints[i].x}
                      cy={incomePoints[i].y}
                      r={hoveredIdx === i ? 5 : 3.5}
                      className="fill-emerald-600 dark:fill-emerald-400 stroke-white dark:stroke-slate-900"
                      strokeWidth={1.5}
                    />
                  )}
                  {showExpenses && (
                    <circle
                      cx={expensePoints[i].x}
                      cy={expensePoints[i].y}
                      r={hoveredIdx === i ? 5 : 3.5}
                      className="fill-slate-700 dark:fill-slate-300 stroke-white dark:stroke-slate-900"
                      strokeWidth={1.5}
                    />
                  )}
                </g>
              ))}
            </>
          ) : (
            data.map((d, i) => {
              const cx = getX(i);
              const incH = padTop + plotH - getY(d.income);
              const expH = padTop + plotH - getY(d.expenses);
              const offset = showIncome && showExpenses ? barWidth * 0.58 : 0;
              return (
                <g key={d.key}>
                  {hoveredIdx === i && (
                    <rect
                      x={cx - barWidth * 1.4}
                      y={padTop}
                      width={barWidth * 2.8}
                      height={plotH}
                      rx={4}
                      className="fill-slate-100/70 dark:fill-slate-800/50"
                    />
                  )}
                  {showIncome && (
                    <rect
                      x={cx - offset - (showExpenses ? barWidth * 0.5 : barWidth / 2)}
                      y={getY(d.income)}
                      width={barWidth}
                      height={Math.max(2, incH)}
                      rx={3}
                      className="fill-emerald-600 dark:fill-emerald-500"
                    />
                  )}
                  {showExpenses && (
                    <rect
                      x={cx + (showIncome ? offset - barWidth * 0.5 : -barWidth / 2)}
                      y={getY(d.expenses)}
                      width={barWidth}
                      height={Math.max(2, expH)}
                      rx={3}
                      className="fill-slate-700 dark:fill-slate-400"
                    />
                  )}
                </g>
              );
            })
          )}

          {data.map((d, i) => {
            const cx = getX(i);
            const hitW = plotW / Math.max(1, data.length);
            return (
              <g key={`axis_${d.key}`}>
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  className={`text-[11px] font-medium ${
                    hoveredIdx === i
                      ? 'fill-slate-900 dark:fill-slate-100'
                      : 'fill-slate-500 dark:fill-slate-400'
                  }`}
                >
                  {d.label}
                </text>
                <rect
                  x={cx - hitW / 2}
                  y={padTop}
                  width={hitW}
                  height={plotH + padBottom}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(i)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export interface CategorySlice {
  category: TransactionCategory;
  amount: number;
  percentage: number;
}

interface CategoryBreakdownChartProps {
  slices: CategorySlice[];
  totalExpenses: number;
  currency: CurrencyCode;
  onSelectCategory?: (category: TransactionCategory) => void;
}

export const CategoryBreakdownChart: React.FC<CategoryBreakdownChartProps> = ({
  slices,
  totalExpenses,
  currency,
  onSelectCategory,
}) => {
  const [activeCategory, setActiveCategory] = useState<TransactionCategory | null>(null);

  const radius = 58;
  const strokeWidth = 16;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    let offset = 0;
    return slices.map((s) => {
      const length = totalExpenses > 0 ? (s.amount / totalExpenses) * circumference : 0;
      const seg = { ...s, length, offset };
      offset += length;
      return seg;
    });
  }, [slices, totalExpenses, circumference]);

  const activeSlice = slices.find((s) => s.category === activeCategory) || null;

  if (slices.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        No expenses recorded for this period yet.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <div className="relative flex shrink-0 items-center justify-center">
        <svg width={156} height={156} viewBox="0 0 156 156" className="-rotate-90">
          <circle
            cx={78}
            cy={78}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            className="stroke-slate-100 dark:stroke-slate-800"
          />
          {segments.map((seg) => {
            const color = CATEGORY_COLORS[seg.category] || '#64748B';
            const isDimmed = activeCategory !== null && activeCategory !== seg.category;
            return (
              <circle
                key={seg.category}
                cx={78}
                cy={78}
                r={radius}
                fill="none"
                stroke={color}
                strokeWidth={activeCategory === seg.category ? strokeWidth + 3 : strokeWidth}
                strokeDasharray={`${Math.max(0, seg.length - 1.5)} ${circumference}`}
                strokeDashoffset={-seg.offset}
                className="cursor-pointer transition-all duration-150"
                style={{ opacity: isDimmed ? 0.35 : 1 }}
                onMouseEnter={() => setActiveCategory(seg.category)}
                onMouseLeave={() => setActiveCategory(null)}
                onClick={() => onSelectCategory?.(seg.category)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[96px]">
            {activeSlice ? activeSlice.category : 'Total Spent'}
          </span>
          <span className="mt-0.5 text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatMoney(activeSlice ? activeSlice.amount : totalExpenses, currency, true)}
          </span>
        </div>
      </div>

      <div className="flex-1 space-y-2.5 min-w-0">
        {slices.map((slice) => {
          const color = CATEGORY_COLORS[slice.category] || '#64748B';
          const isActive = activeCategory === slice.category;
          return (
            <button
              key={slice.category}
              type="button"
              onMouseEnter={() => setActiveCategory(slice.category)}
              onMouseLeave={() => setActiveCategory(null)}
              onClick={() => onSelectCategory?.(slice.category)}
              className={`w-full text-left rounded-md px-2 py-1 transition-colors ${
                isActive ? 'bg-slate-100 dark:bg-slate-800/70' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-xs"
                    style={{ backgroundColor: color }}
                  />
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {slice.category}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                  <span className="text-slate-900 dark:text-slate-100 font-medium">
                    {formatMoney(slice.amount, currency)}
                  </span>
                  <span className="w-10 text-right text-slate-400 dark:text-slate-500">
                    {slice.percentage}%
                  </span>
                </div>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{ width: `${Math.max(2, slice.percentage)}%`, backgroundColor: color }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
