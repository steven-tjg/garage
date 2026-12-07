import { useState } from 'react';
import type { LogCategory, LogEntry } from '../../types/models';
import { formatIDR, formatIDRCompact, formatMonthHeading } from '../../utils/format';
import { CATEGORY_META } from '../common/CategoryBadge';

const CATEGORIES: LogCategory[] = ['refuel', 'oil', 'tire', 'battery', 'service'];

interface MonthlySpendChartProps {
  logs: LogEntry[];
  maxMonths?: number;
}

export function MonthlySpendChart({ logs, maxMonths = 6 }: MonthlySpendChartProps) {
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  const monthMap = new Map<string, Record<LogCategory, number>>();
  for (const log of logs) {
    const monthKey = log.date.slice(0, 7); // YYYY-MM
    if (!monthMap.has(monthKey)) {
      monthMap.set(monthKey, { refuel: 0, oil: 0, tire: 0, battery: 0, service: 0 });
    }
    const bucket = monthMap.get(monthKey)!;
    bucket[log.category] += log.totalCost || 0;
  }

  const months = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-maxMonths);

  if (months.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-center">
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          Monthly Spending Breakdown
        </p>
        <p className="text-xs text-slate-400 mt-3 pb-2">
          Add expense logs to visualize monthly category spending.
        </p>
      </div>
    );
  }

  const totals = months.map(([, cats]) =>
    CATEGORIES.reduce((sum, c) => sum + cats[c], 0)
  );
  const maxTotal = Math.max(...totals, 1);

  const activeMonthEntry =
    selectedMonth ? months.find(([k]) => k === selectedMonth) ?? null : null;

  const categoryTotals: Record<LogCategory, number> = {
    refuel: 0,
    oil: 0,
    tire: 0,
    battery: 0,
    service: 0,
  };

  if (activeMonthEntry) {
    for (const c of CATEGORIES) categoryTotals[c] = activeMonthEntry[1][c];
  } else {
    for (const [, cats] of months) {
      for (const c of CATEGORIES) categoryTotals[c] += cats[c];
    }
  }

  const breakdownTotal = CATEGORIES.reduce((sum, c) => sum + categoryTotals[c], 0);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Monthly Spending by Category
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Last {months.length} active {months.length === 1 ? 'month' : 'months'} • Tap a bar to inspect
          </p>
        </div>
        {activeMonthEntry && (
          <button
            type="button"
            onClick={() => setSelectedMonth(null)}
            className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0"
          >
            Show all
          </button>
        )}
      </div>

      {/* Stacked interactive bars */}
      <div className="flex gap-2 items-end h-36 pt-4 overflow-x-auto no-scrollbar">
        {months.map(([monthKey, cats], idx) => {
          const total = totals[idx];
          const heightPct = Math.max((total / maxTotal) * 100, total > 0 ? 8 : 0);
          const monthLabel = new Intl.DateTimeFormat('en', { month: 'short' }).format(
            new Date(`${monthKey}-01T00:00:00`)
          );
          const isSelected = activeMonthEntry?.[0] === monthKey;
          const isDimmed = Boolean(activeMonthEntry) && !isSelected;

          return (
            <button
              key={monthKey}
              type="button"
              onClick={() =>
                setSelectedMonth((prev) => (prev === monthKey ? null : monthKey))
              }
              className={`flex-1 min-w-[44px] flex flex-col items-center h-full justify-end gap-1 rounded-xl px-1 py-0.5 transition-opacity ${
                isDimmed ? 'opacity-45' : 'opacity-100'
              }`}
              title={`${monthKey}: ${formatIDR(total)}`}
            >
              <span
                className={`text-[9px] font-semibold truncate max-w-full ${
                  isSelected
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {total > 0 ? formatIDRCompact(total).replace('Rp ', '') : '0'}
              </span>
              <div
                className={`w-full max-w-[30px] rounded-t-lg overflow-hidden flex flex-col-reverse bg-slate-100 dark:bg-slate-800 ${
                  isSelected ? 'ring-2 ring-emerald-500 ring-offset-1 dark:ring-offset-slate-900' : ''
                }`}
                style={{ height: `${heightPct}%` }}
              >
                {CATEGORIES.map((c) => {
                  const val = cats[c];
                  if (val <= 0 || total <= 0) return null;
                  const segPct = (val / total) * 100;
                  return (
                    <div
                      key={c}
                      style={{
                        height: `${segPct}%`,
                        backgroundColor: CATEGORY_META[c].chartColor,
                      }}
                    />
                  );
                })}
              </div>
              <span
                className={`text-[10px] font-semibold ${
                  isSelected
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {monthLabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* Interactive Breakdown Legend */}
      <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-slate-600 dark:text-slate-300">
            {activeMonthEntry
              ? formatMonthHeading(activeMonthEntry[0])
              : `All ${months.length} shown months`}
          </span>
          <span className="font-extrabold text-slate-900 dark:text-slate-100">
            {formatIDR(breakdownTotal)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {CATEGORIES.map((c) => {
            const val = categoryTotals[c];
            const pct = breakdownTotal > 0 ? Math.round((val / breakdownTotal) * 100) : 0;
            return (
              <div key={c} className="flex items-center justify-between text-[11px] px-1 gap-1">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: CATEGORY_META[c].chartColor }}
                  />
                  {CATEGORY_META[c].shortLabel}
                </span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 shrink-0">
                  {formatIDRCompact(val)}{' '}
                  <span className="text-[10px] font-normal text-slate-400">({pct}%)</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
