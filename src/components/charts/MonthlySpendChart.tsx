import type { LogCategory, LogEntry } from '../../types/models';
import { formatIDR, formatIDRCompact } from '../../utils/format';
import { CATEGORY_META } from '../common/CategoryBadge';

const CATEGORIES: LogCategory[] = ['refuel', 'oil', 'tire', 'battery', 'service'];

interface MonthlySpendChartProps {
  logs: LogEntry[];
}

export function MonthlySpendChart({ logs }: MonthlySpendChartProps) {
  // Group last 6 months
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
    .slice(-6);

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

  const categoryTotals: Record<LogCategory, number> = {
    refuel: 0,
    oil: 0,
    tire: 0,
    battery: 0,
    service: 0,
  };
  for (const [, cats] of months) {
    for (const c of CATEGORIES) categoryTotals[c] += cats[c];
  }

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3.5">
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Monthly Spending by Category
        </h3>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Last {months.length} active months (IDR)
        </p>
      </div>

      {/* Stacked bars */}
      <div className="grid grid-cols-6 gap-2 items-end h-36 pt-4">
        {months.map(([monthKey, cats], idx) => {
          const total = totals[idx];
          const heightPct = Math.max((total / maxTotal) * 100, total > 0 ? 6 : 0);
          const monthLabel = new Intl.DateTimeFormat('en', { month: 'short' }).format(
            new Date(`${monthKey}-01T00:00:00`)
          );
          return (
            <div key={monthKey} className="flex flex-col items-center h-full justify-end gap-1">
              <span className="text-[9px] font-semibold text-slate-500 dark:text-slate-400 truncate max-w-full">
                {total > 0 ? formatIDRCompact(total).replace('Rp ', '') : '0'}
              </span>
              <div
                className="w-full max-w-[30px] rounded-t-lg overflow-hidden flex flex-col-reverse bg-slate-100 dark:bg-slate-800"
                style={{ height: `${heightPct}%` }}
                title={`${monthKey}: ${formatIDR(total)}`}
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
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                {monthLabel}
              </span>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
        {CATEGORIES.map((c) => (
          <div key={c} className="flex items-center justify-between text-[11px] px-1">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: CATEGORY_META[c].chartColor }}
              />
              {CATEGORY_META[c].shortLabel}
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {formatIDR(categoryTotals[c])}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
