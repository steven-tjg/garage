import { useMemo, useState } from 'react';
import type { LogEntry, RefuelDetails, Vehicle } from '../types/models';
import { computeFullToFullRefuelSeries } from '../utils/calculations';
import {
  addMonthsToDateStr,
  formatCostPerKm,
  formatIDR,
  formatKmPerLiter,
  formatLitersPerKm,
  formatNumber,
  toDateInputValue,
} from '../utils/format';
import { FuelTrendChart } from '../components/charts/FuelTrendChart';
import { MonthlySpendChart } from '../components/charts/MonthlySpendChart';

type TimeframeKey = '3m' | '6m' | '1y' | 'all';

const TIMEFRAMES: { id: TimeframeKey; label: string; months: number; maxPoints: number }[] = [
  { id: '3m', label: '3M', months: 3, maxPoints: 12 },
  { id: '6m', label: '6M', months: 6, maxPoints: 16 },
  { id: '1y', label: '1Y', months: 12, maxPoints: 24 },
  { id: 'all', label: 'All', months: 12, maxPoints: 24 },
];

interface AnalyticsPageProps {
  vehicles: Vehicle[];
  logs: LogEntry[];
  activeVehicleId: string | null;
}

export function AnalyticsPage({ vehicles, logs, activeVehicleId }: AnalyticsPageProps) {
  const [scopeAll, setScopeAll] = useState(false);
  const [timeframe, setTimeframe] = useState<TimeframeKey>('6m');

  const activeVehicle = useMemo(
    () => vehicles.find((v) => v.id === activeVehicleId) ?? vehicles[0] ?? null,
    [vehicles, activeVehicleId]
  );

  const selectedTimeframeMeta =
    TIMEFRAMES.find((t) => t.id === timeframe) ?? TIMEFRAMES[1];

  const vehicleScopedLogs = useMemo(() => {
    if (scopeAll || !activeVehicle) return logs;
    return logs.filter((l) => l.vehicleId === activeVehicle.id);
  }, [logs, scopeAll, activeVehicle]);

  const scopedLogs = useMemo(() => {
    if (timeframe === 'all') return vehicleScopedLogs;
    const cutoff = addMonthsToDateStr(toDateInputValue(), -selectedTimeframeMeta.months);
    return vehicleScopedLogs.filter((l) => l.date.slice(0, 10) >= cutoff);
  }, [vehicleScopedLogs, timeframe, selectedTimeframeMeta.months]);

  const refuelLogs = useMemo(
    () => scopedLogs.filter((l) => l.category === 'refuel'),
    [scopedLogs]
  );

  // Compute full-to-full on full vehicle history first so boundary partial fills still chain cleanly,
  // then filter points into the chosen timeframe.
  const f2fPoints = useMemo(() => {
    const allVehicleRefuels = vehicleScopedLogs.filter((l) => l.category === 'refuel');
    const allPoints = computeFullToFullRefuelSeries(allVehicleRefuels);
    if (timeframe === 'all') return allPoints;
    const cutoff = addMonthsToDateStr(toDateInputValue(), -selectedTimeframeMeta.months);
    return allPoints.filter((p) => p.date.slice(0, 10) >= cutoff);
  }, [vehicleScopedLogs, timeframe, selectedTimeframeMeta.months]);

  const summary = useMemo(() => {
    let totalSpent = 0;
    const activeMonths = new Set<string>();
    for (const l of scopedLogs) {
      totalSpent += l.totalCost || 0;
      activeMonths.add(l.date.slice(0, 7));
    }

    // Sum ALL fuel liters in timeframe (fixing prior bug that dropped fills with distance <= 0)
    let totalLitersLogged = 0;
    for (const r of refuelLogs) {
      totalLitersLogged += (r.details as RefuelDetails).liters || 0;
    }

    // Full-to-full efficiency totals
    let trackedDistance = 0;
    let trackedFuelLiters = 0;
    let trackedFuelCost = 0;
    for (const p of f2fPoints) {
      trackedDistance += p.distanceDriven;
      trackedFuelLiters += p.liters;
      trackedFuelCost += p.totalCost;
    }

    const avgKmPerLiter =
      trackedFuelLiters > 0 ? trackedDistance / trackedFuelLiters : undefined;
    const avgLitersPerKm =
      trackedDistance > 0 ? trackedFuelLiters / trackedDistance : undefined;
    const avgFuelCostPerKm =
      trackedDistance > 0 ? trackedFuelCost / trackedDistance : undefined;
    const totalCostPerKm =
      trackedDistance > 0 ? totalSpent / trackedDistance : undefined;
    const avgMonthlySpend =
      activeMonths.size > 0 ? totalSpent / activeMonths.size : 0;

    return {
      totalSpent,
      trackedDistance,
      totalLitersLogged,
      avgKmPerLiter,
      avgLitersPerKm,
      avgFuelCostPerKm,
      totalCostPerKm,
      avgMonthlySpend,
      activeMonthCount: activeMonths.size,
    };
  }, [scopedLogs, refuelLogs, f2fPoints]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Analytics & Insights
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {scopeAll || !activeVehicle ? 'All vehicles combined' : activeVehicle.name}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {vehicles.length > 1 && (
            <button
              type="button"
              onClick={() => setScopeAll((v) => !v)}
              className={`rounded-xl px-2.5 py-1.5 text-[11px] font-semibold border transition-colors ${
                scopeAll
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
              }`}
            >
              {scopeAll ? 'All Vehicles' : 'Compare All'}
            </button>
          )}
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => setTimeframe(tf.id)}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                  timeframe === tf.id
                    ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Summary KPI Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Avg Efficiency</p>
          <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
            {formatKmPerLiter(summary.avgKmPerLiter)}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            {formatLitersPerKm(summary.avgLitersPerKm)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Fuel Cost / km</p>
          <p className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatCostPerKm(summary.avgFuelCostPerKm)}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Over {formatNumber(summary.trackedDistance)} km tracked
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Total Cost / km</p>
          <p className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatCostPerKm(summary.totalCostPerKm)}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">Fuel + maintenance</p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Avg Monthly Spend</p>
          <p className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatIDR(summary.avgMonthlySpend)}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Across {summary.activeMonthCount}{' '}
            {summary.activeMonthCount === 1 ? 'month' : 'months'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Total Spent ({selectedTimeframeMeta.label})
          </p>
          <p className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatIDR(summary.totalSpent)}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">{scopedLogs.length} logs</p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Total Fuel Logged</p>
          <p className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
            {summary.totalLitersLogged.toFixed(1)} L
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">{refuelLogs.length} refuels</p>
        </div>
      </div>

      <FuelTrendChart points={f2fPoints} maxPoints={selectedTimeframeMeta.maxPoints} />
      <MonthlySpendChart logs={scopedLogs} maxMonths={selectedTimeframeMeta.months} />
    </div>
  );
}
