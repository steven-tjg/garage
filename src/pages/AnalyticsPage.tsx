import { useMemo, useState } from 'react';
import type { LogEntry, RefuelDetails, Vehicle } from '../types/models';
import {
  formatCostPerKm,
  formatIDR,
  formatKmPerLiter,
  formatLitersPerKm,
  formatNumber,
} from '../utils/format';
import { FuelTrendChart } from '../components/charts/FuelTrendChart';
import { MonthlySpendChart } from '../components/charts/MonthlySpendChart';

interface AnalyticsPageProps {
  vehicles: Vehicle[];
  logs: LogEntry[];
  activeVehicleId: string | null;
}

export function AnalyticsPage({ vehicles, logs, activeVehicleId }: AnalyticsPageProps) {
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    activeVehicleId ?? vehicles[0]?.id ?? 'all'
  );

  const scopedLogs = useMemo(
    () =>
      selectedVehicleId === 'all'
        ? logs
        : logs.filter((l) => l.vehicleId === selectedVehicleId),
    [logs, selectedVehicleId]
  );

  const refuelLogs = useMemo(
    () => scopedLogs.filter((l) => l.category === 'refuel'),
    [scopedLogs]
  );

  const summary = useMemo(() => {
    let totalSpent = 0;
    for (const l of scopedLogs) totalSpent += l.totalCost || 0;

    let totalDistance = 0;
    let totalLiters = 0;
    let totalFuelCostWithDistance = 0;

    for (const r of refuelLogs) {
      const d = r.details as RefuelDetails;
      if (d.distanceDriven && d.distanceDriven > 0) {
        totalDistance += d.distanceDriven;
        totalLiters += d.liters || 0;
        totalFuelCostWithDistance += r.totalCost || 0;
      }
    }

    const avgKmPerLiter = totalLiters > 0 ? totalDistance / totalLiters : undefined;
    const avgLitersPerKm = totalDistance > 0 ? totalLiters / totalDistance : undefined;
    const avgCostPerKm =
      totalDistance > 0 ? totalFuelCostWithDistance / totalDistance : undefined;

    return {
      totalSpent,
      totalDistance,
      totalLiters,
      avgKmPerLiter,
      avgLitersPerKm,
      avgCostPerKm,
    };
  }, [scopedLogs, refuelLogs]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Analytics & Insights
        </h2>
        <select
          value={selectedVehicleId}
          onChange={(e) => setSelectedVehicleId(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
        >
          <option value="all">All Vehicles</option>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </div>

      {/* Summary KPI Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Avg Fuel Cost / km</p>
          <p className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatCostPerKm(summary.avgCostPerKm)}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Over {formatNumber(summary.totalDistance)} km tracked
          </p>
        </div>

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
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Total Spent (All Time)</p>
          <p className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatIDR(summary.totalSpent)}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">{scopedLogs.length} total logs</p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Total Fuel Logged</p>
          <p className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
            {summary.totalLiters.toFixed(1)} L
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">{refuelLogs.length} refuels</p>
        </div>
      </div>

      <FuelTrendChart refuelLogs={refuelLogs} />
      <MonthlySpendChart logs={scopedLogs} />
    </div>
  );
}
