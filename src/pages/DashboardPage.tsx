import {
  Bell,
  Car,
  ChevronRight,
  Gauge,
  Plus,
  Settings,
  Sparkles,
} from 'lucide-react';
import type {
  LogCategory,
  LogEntry,
  RefuelDetails,
  Vehicle,
} from '../types/models';
import { computeVehicleReminders } from '../utils/calculations';
import {
  formatCostPerKm,
  formatIDR,
  formatKmPerLiter,
  formatLitersPerKm,
  formatOdometer,
} from '../utils/format';
import { inferFuelCategory } from '../utils/fuels';
import { CATEGORY_META, CategoryIcon } from '../components/common/CategoryBadge';
import { ReminderBadge } from '../components/common/ReminderBadge';

interface DashboardPageProps {
  vehicles: Vehicle[];
  activeVehicle: Vehicle | null;
  logs: LogEntry[];
  onQuickLogCategory: (category: LogCategory) => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onLoadSampleData: () => Promise<void>;
}

export function DashboardPage({
  vehicles,
  activeVehicle,
  logs,
  onQuickLogCategory,
  onOpenGarage,
  onOpenSettings,
  onLoadSampleData,
}: DashboardPageProps) {
  if (!activeVehicle) {
    return (
      <div className="space-y-4">
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-4 shadow-xs">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Car className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Welcome to Garage
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Track fuel economy, oil changes, tire pressure, battery life, STNK tax, and
              expenses for your cars and motorbikes—even offline.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onOpenGarage}
              className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20"
            >
              Add Your First Vehicle
            </button>
            <button
              type="button"
              onClick={onLoadSampleData}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Sparkles className="w-4 h-4 text-amber-500" />
              Load Sample Car & Motorbike
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200"
        >
          <span className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-slate-400" />
            Settings, Backup & Cloud Sync
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>
      </div>
    );
  }

  const vehicleLogs = logs.filter((l) => l.vehicleId === activeVehicle.id);
  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const monthSpend = vehicleLogs
    .filter((l) => l.date.startsWith(currentMonthKey))
    .reduce((sum, l) => sum + (l.totalCost || 0), 0);

  const latestEfficiencyRefuel = vehicleLogs
    .filter((l) => l.category === 'refuel')
    .sort((a, b) => b.date.localeCompare(a.date))
    .find((l) => ((l.details as RefuelDetails).kmPerLiter ?? 0) > 0);
  const latestRefuelDetails = latestEfficiencyRefuel?.details as RefuelDetails | undefined;

  const reminders = computeVehicleReminders(
    vehicles.filter((v) => v.id === activeVehicle.id),
    logs
  );

  return (
    <div className="space-y-4">
      {/* Hero Vehicle Card */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white p-5 shadow-lg relative overflow-hidden">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
              {activeVehicle.type} •{' '}
              {inferFuelCategory(activeVehicle.fuelCategory, activeVehicle.defaultFuelType)} •{' '}
              {activeVehicle.year}
            </span>
            <h2 className="text-lg font-bold mt-1.5 leading-snug">{activeVehicle.name}</h2>
            <p className="text-xs text-slate-300">{activeVehicle.licensePlate}</p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 pt-3.5 border-t border-white/10 flex items-end justify-between">
          <div>
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-emerald-400" />
              Current Odometer
            </p>
            <p className="text-2xl font-extrabold tracking-tight mt-0.5">
              {formatOdometer(activeVehicle.currentOdometer)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-slate-400">Default Fuel</p>
            <p className="text-xs font-semibold text-emerald-300 mt-0.5">
              {activeVehicle.defaultFuelType}
            </p>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Spent This Month
          </p>
          <p className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-1">
            {formatIDR(monthSpend)}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            {vehicleLogs.filter((l) => l.date.startsWith(currentMonthKey)).length} entries
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Latest Fuel Efficiency
          </p>
          <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
            {formatKmPerLiter(latestRefuelDetails?.kmPerLiter)}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            {formatLitersPerKm(latestRefuelDetails?.litersPerKm)} •{' '}
            {formatCostPerKm(latestRefuelDetails?.costPerKm)}
          </p>
        </div>
      </div>

      {/* Quick Log Shortcuts */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Quick Log
          </h3>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {(['refuel', 'oil', 'tire', 'battery', 'service'] as LogCategory[]).map((cat) => {
            const meta = CATEGORY_META[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onQuickLogCategory(cat)}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-2.5 px-1 hover:border-emerald-500/50 active:scale-95 transition-all"
              >
                <span className={`p-2 rounded-xl ${meta.bgClass} ${meta.textClass}`}>
                  <CategoryIcon category={cat} className="w-4 h-4" />
                </span>
                <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-200 leading-none">
                  {meta.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Maintenance, Battery & STNK Reminders */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5" />
            Maintenance, Battery & STNK Reminders
          </h3>
          <button
            type="button"
            onClick={onOpenGarage}
            className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400"
          >
            Edit STNK
          </button>
        </div>

        {reminders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No reminders yet. Log an oil change, tire check, battery replacement, or set STNK
              dates in Garage.
            </p>
            <button
              type="button"
              onClick={() => onQuickLogCategory('oil')}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Maintenance Log
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {reminders.map((rem) => {
              const highlight =
                rem.status === 'overdue'
                  ? 'border-rose-500/40 bg-rose-500/5 dark:bg-rose-500/10'
                  : rem.status === 'due_soon'
                    ? 'border-amber-500/40 bg-amber-500/5 dark:bg-amber-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900';
              return (
                <div
                  key={rem.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-3 ${highlight}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
                      <CategoryIcon category={rem.category} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {rem.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {rem.subtitle}
                      </p>
                    </div>
                  </div>
                  <ReminderBadge status={rem.status} />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
