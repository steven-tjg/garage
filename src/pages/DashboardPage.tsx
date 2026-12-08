import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  CalendarClock,
  CalendarPlus,
  Car,
  ChevronRight,
  Clock,
  Gauge,
  Pencil,
  Plus,
  RotateCcw,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ComputedReminder,
  LogCategory,
  LogEntry,
  UserPreferences,
  Vehicle,
} from '../types/models';
import {
  computeFullToFullRefuelSeries,
  computeVehicleReminders,
} from '../utils/calculations';
import {
  addDaysToDateStr,
  addYearsToDateStr,
  formatCostPerKm,
  formatDisplayDate,
  formatIDR,
  formatKmPerLiter,
  formatLitersPerKm,
  formatOdometer,
  getCurrentMonthKey,
  toDateInputValue,
  toLocalDateTimeInputValue,
} from '../utils/format';
import { inferFuelCategory } from '../utils/fuels';
import { downloadReminderIcs } from '../services/calendarExport';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { useToast } from '../hooks/useToast';
import { CATEGORY_META, CategoryIcon } from '../components/common/CategoryBadge';
import { CurrencyInput } from '../components/common/CurrencyInput';
import { ReminderBadge } from '../components/common/ReminderBadge';

interface DashboardPageProps {
  vehicles: Vehicle[];
  activeVehicle: Vehicle | null;
  logs: LogEntry[];
  preferences: UserPreferences;
  onQuickLogCategory: (category: LogCategory) => void;
  onSelectVehicle: (id: string) => void;
  onSaveVehicle: (vehicle: Vehicle, opts?: { silent?: boolean }) => Promise<void>;
  onSaveLog: (log: LogEntry) => Promise<void>;
  onEditLog: (log: LogEntry) => void;
  onDismissReminder: (reminderId: string) => Promise<void>;
  onSnoozeReminder: (reminderId: string, untilDate: string) => Promise<void>;
  onRestoreReminders: () => Promise<void>;
  onOpenHistory: (initialRange?: 'all' | 'month') => void;
  onOpenAnalytics: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onLoadSampleData: () => Promise<void>;
}

export function DashboardPage({
  vehicles,
  activeVehicle,
  logs,
  preferences,
  onQuickLogCategory,
  onSelectVehicle,
  onSaveVehicle,
  onSaveLog,
  onEditLog,
  onDismissReminder,
  onSnoozeReminder,
  onRestoreReminders,
  onOpenHistory,
  onOpenAnalytics,
  onOpenGarage,
  onOpenSettings,
  onLoadSampleData,
}: DashboardPageProps) {
  const { showToast } = useToast();

  // Quick Odometer Modal
  const [odoModalOpen, setOdoModalOpen] = useState(false);
  const [quickOdoVal, setQuickOdoVal] = useState<number>(0);
  const [savingOdo, setSavingOdo] = useState(false);

  // Quick Renew STNK Modal
  const [stnkModalType, setStnkModalType] = useState<'stnk_annual' | 'stnk_plate' | null>(null);
  const [nextStnkDate, setNextStnkDate] = useState('');
  const [stnkCost, setStnkCost] = useState<number>(0);
  const [savingStnk, setSavingStnk] = useState(false);

  useModalBehavior(odoModalOpen, () => setOdoModalOpen(false));
  useModalBehavior(Boolean(stnkModalType), () => setStnkModalType(null));

  const reminderFilters = useMemo(
    () => ({
      dismissedIds: preferences.dismissedReminderIds,
      snoozedUntil: preferences.snoozedReminders,
    }),
    [preferences.dismissedReminderIds, preferences.snoozedReminders]
  );

  const hasHiddenReminders =
    (preferences.dismissedReminderIds?.length ?? 0) > 0 ||
    Object.values(preferences.snoozedReminders ?? {}).some((d) => d > toDateInputValue());

  const vehicleLogs = useMemo(
    () =>
      activeVehicle
        ? logs
            .filter((l) => l.vehicleId === activeVehicle.id)
            .sort((a, b) => b.date.localeCompare(a.date))
        : [],
    [logs, activeVehicle]
  );

  const otherVehicleAlerts = useMemo(() => {
    if (!activeVehicle || vehicles.length <= 1) return [];
    const others = vehicles.filter((v) => v.id !== activeVehicle.id);
    const otherReminders = computeVehicleReminders(others, logs, new Date(), reminderFilters).filter(
      (r) => r.status === 'overdue' || r.status === 'due_soon'
    );
    const grouped = new Map<
      string,
      { vehicleId: string; vehicleName: string; overdue: number; dueSoon: number }
    >();
    for (const r of otherReminders) {
      const existing = grouped.get(r.vehicleId) ?? {
        vehicleId: r.vehicleId,
        vehicleName: r.vehicleName,
        overdue: 0,
        dueSoon: 0,
      };
      if (r.status === 'overdue') existing.overdue += 1;
      else existing.dueSoon += 1;
      grouped.set(r.vehicleId, existing);
    }
    return Array.from(grouped.values());
  }, [vehicles, activeVehicle, logs, reminderFilters]);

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

  const currentMonthKey = getCurrentMonthKey();
  const monthLogs = vehicleLogs.filter((l) => l.date.startsWith(currentMonthKey));
  const monthSpend = monthLogs.reduce((sum, l) => sum + (l.totalCost || 0), 0);

  const f2fPoints = computeFullToFullRefuelSeries(vehicleLogs);
  const latestEfficiencyPoint = f2fPoints[f2fPoints.length - 1];

  const reminders = computeVehicleReminders([activeVehicle], logs, new Date(), reminderFilters);
  const recentLogs = vehicleLogs.slice(0, 3);

  const openQuickOdometer = () => {
    setQuickOdoVal(activeVehicle.currentOdometer);
    setOdoModalOpen(true);
  };

  const handleSaveQuickOdometer = async (e: FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(quickOdoVal) || quickOdoVal < 0) return;
    setSavingOdo(true);
    try {
      await onSaveVehicle({
        ...activeVehicle,
        currentOdometer: Math.round(quickOdoVal),
        updatedAt: new Date().toISOString(),
      });
      setOdoModalOpen(false);
    } catch {
      // Error toast is displayed by parent handler
    } finally {
      setSavingOdo(false);
    }
  };

  const openStnkRenew = (kind: 'stnk_annual' | 'stnk_plate') => {
    const base =
      kind === 'stnk_annual'
        ? activeVehicle.stnkAnnualDueDate || toDateInputValue()
        : activeVehicle.stnkPlateRenewalDate || toDateInputValue();
    setNextStnkDate(addYearsToDateStr(base, kind === 'stnk_annual' ? 1 : 5));
    setStnkCost(0);
    setStnkModalType(kind);
  };

  const handleSaveStnkRenew = async (e: FormEvent) => {
    e.preventDefault();
    if (!stnkModalType || !nextStnkDate) return;
    setSavingStnk(true);
    try {
      const now = new Date().toISOString();
      const updatedVehicle: Vehicle = {
        ...activeVehicle,
        stnkAnnualDueDate:
          stnkModalType === 'stnk_annual' ? nextStnkDate : activeVehicle.stnkAnnualDueDate,
        stnkPlateRenewalDate:
          stnkModalType === 'stnk_plate' ? nextStnkDate : activeVehicle.stnkPlateRenewalDate,
        updatedAt: now,
      };
      await onSaveVehicle(updatedVehicle, { silent: true });

      if (stnkCost > 0) {
        await onSaveLog({
          id: crypto.randomUUID(),
          vehicleId: activeVehicle.id,
          category: 'service',
          date: toLocalDateTimeInputValue(),
          odometer: activeVehicle.currentOdometer,
          totalCost: stnkCost,
          notes:
            stnkModalType === 'stnk_annual'
              ? 'Annual STNK Tax Renewal'
              : '5-Year Plate & STNK Renewal',
          details: {
            serviceCategory: 'Other',
            workshopName: 'Samsat',
          },
          isSample: false,
          createdAt: now,
          updatedAt: now,
        });
      }

      showToast({
        message:
          stnkModalType === 'stnk_annual'
            ? `STNK Tax renewed until ${nextStnkDate}`
            : `5-Year Plate renewed until ${nextStnkDate}`,
      });
      setStnkModalType(null);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Failed to renew STNK',
        variant: 'error',
      });
    } finally {
      setSavingStnk(false);
    }
  };

  const handleReminderClick = (rem: ComputedReminder) => {
    if (rem.category === 'stnk_annual' || rem.category === 'stnk_plate') {
      openStnkRenew(rem.category);
    } else {
      onQuickLogCategory(rem.category);
    }
  };

  const handleExportCalendar = (rem: ComputedReminder) => {
    downloadReminderIcs(rem);
    showToast({ message: `Calendar event downloaded for ${rem.title}` });
  };

  const handleSnooze = async (rem: ComputedReminder) => {
    const until = addDaysToDateStr(toDateInputValue(), 7);
    try {
      await onSnoozeReminder(rem.id, until);
      showToast({ message: `Snoozed "${rem.title}" for 7 days`, variant: 'info' });
    } catch {
      showToast({ message: 'Could not snooze reminder', variant: 'error' });
    }
  };

  const handleDismiss = async (rem: ComputedReminder) => {
    try {
      await onDismissReminder(rem.id);
      showToast({ message: `Dismissed "${rem.title}"`, variant: 'info' });
    } catch {
      showToast({ message: 'Could not dismiss reminder', variant: 'error' });
    }
  };

  return (
    <div className="space-y-4">
      {/* Cross-vehicle overdue / due-soon alert pills */}
      {otherVehicleAlerts.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {otherVehicleAlerts.map((alert) => {
            const isOverdue = alert.overdue > 0;
            const summaryText = isOverdue
              ? `${alert.overdue} overdue`
              : `${alert.dueSoon} due soon`;
            return (
              <button
                key={alert.vehicleId}
                type="button"
                onClick={() => onSelectVehicle(alert.vehicleId)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                  isOverdue
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                }`}
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {summaryText} on {alert.vehicleName}
                </span>
                <ChevronRight className="w-3 h-3 shrink-0" />
              </button>
            );
          })}
        </div>
      )}

      {/* Hero Vehicle Card */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white p-5 shadow-lg relative overflow-hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {activeVehicle.photoDataUrl && (
              <img
                src={activeVehicle.photoDataUrl}
                alt={activeVehicle.name}
                className="w-12 h-12 rounded-2xl object-cover border border-white/15 shrink-0"
              />
            )}
            <div className="min-w-0">
              <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                {activeVehicle.type} •{' '}
                {inferFuelCategory(activeVehicle.fuelCategory, activeVehicle.defaultFuelType)} •{' '}
                {activeVehicle.year}
              </span>
              <h2 className="text-lg font-bold mt-1.5 leading-snug truncate">
                {activeVehicle.name}
              </h2>
              <p className="text-xs text-slate-300">{activeVehicle.licensePlate}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 shrink-0"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 pt-3.5 border-t border-white/10 flex items-end justify-between gap-2">
          <button
            type="button"
            onClick={openQuickOdometer}
            className="text-left group rounded-xl -m-1.5 p-1.5 hover:bg-white/5 transition-colors"
            title="Tap to update odometer"
          >
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-emerald-400" />
              Current Odometer
              <Pencil className="w-3 h-3 text-slate-500 group-hover:text-emerald-300 ml-0.5 transition-colors" />
            </p>
            <p className="text-2xl font-extrabold tracking-tight mt-0.5">
              {formatOdometer(activeVehicle.currentOdometer)}
            </p>
          </button>
          <div className="text-right">
            <p className="text-[11px] text-slate-400">Default Fuel</p>
            <p className="text-xs font-semibold text-emerald-300 mt-0.5">
              {activeVehicle.defaultFuelType}
            </p>
          </div>
        </div>
      </div>

      {/* Interactive KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => onOpenHistory('month')}
          className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-emerald-500/40 active:scale-[0.99] transition-all"
        >
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Spent This Month</span>
            <ChevronRight className="w-3 h-3 text-slate-400" />
          </p>
          <p className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-1">
            {formatIDR(monthSpend)}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            {monthLogs.length} {monthLogs.length === 1 ? 'entry' : 'entries'}
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenAnalytics}
          className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-emerald-500/40 active:scale-[0.99] transition-all"
        >
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Latest Efficiency</span>
            <ChevronRight className="w-3 h-3 text-slate-400" />
          </p>
          <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
            {formatKmPerLiter(latestEfficiencyPoint?.kmPerLiter)}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5 truncate">
            {formatLitersPerKm(latestEfficiencyPoint?.litersPerKm)} •{' '}
            {formatCostPerKm(latestEfficiencyPoint?.costPerKm)}
          </p>
        </button>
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

      {/* Actionable Maintenance, Battery & STNK Reminders */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5" />
            Reminders (Tap to Act)
          </h3>
          <div className="flex items-center gap-2.5">
            {hasHiddenReminders && (
              <button
                type="button"
                onClick={() => {
                  void onRestoreReminders().then(() =>
                    showToast({ message: 'Hidden reminders restored', variant: 'info' })
                  );
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-emerald-600"
              >
                <RotateCcw className="w-3 h-3" />
                Restore
              </button>
            )}
            <button
              type="button"
              onClick={onOpenGarage}
              className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400"
            >
              Edit STNK
            </button>
          </div>
        </div>

        {reminders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No active reminders. Log an oil change, tire check, battery replacement, or set STNK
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
                  className={`rounded-2xl border overflow-hidden transition-colors ${highlight}`}
                >
                  <button
                    type="button"
                    onClick={() => handleReminderClick(rem)}
                    className="w-full text-left flex items-center justify-between gap-2 p-3 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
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
                    <div className="flex items-center gap-1.5 shrink-0">
                      <ReminderBadge status={rem.status} />
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                  </button>
                  <div className="flex items-center justify-end gap-1 px-3 py-1.5 border-t border-slate-200/60 dark:border-slate-800/80 text-[10px]">
                    {(rem.nextDate || rem.estimatedDueDate) && (
                      <button
                        type="button"
                        onClick={() => handleExportCalendar(rem)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
                        title="Add reminder to calendar (.ics)"
                      >
                        <CalendarPlus className="w-3 h-3 text-emerald-500" />
                        Calendar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleSnooze(rem)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
                      title="Snooze for 7 days"
                    >
                      <Clock className="w-3 h-3" />
                      7d
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDismiss(rem)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-semibold text-slate-500 dark:text-slate-400 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                      title="Dismiss reminder"
                    >
                      <BellOff className="w-3 h-3" />
                      Dismiss
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Activity Strip */}
      {recentLogs.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Recent Activity
            </h3>
            <button
              type="button"
              onClick={() => onOpenHistory('all')}
              className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-0.5"
            >
              View all
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
            {recentLogs.map((log) => {
              const meta = CATEGORY_META[log.category];
              return (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => onEditLog(log)}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`p-1.5 rounded-lg shrink-0 ${meta.bgClass} ${meta.textClass}`}>
                      <CategoryIcon category={log.category} className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {meta.label}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {formatDisplayDate(log.date)} • {formatOdometer(log.odometer)}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 shrink-0">
                    {formatIDR(log.totalCost)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Update Odometer Modal */}
      {odoModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Update Odometer"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setOdoModalOpen(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Update Odometer
              </h3>
              <button
                type="button"
                onClick={() => setOdoModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveQuickOdometer} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  {activeVehicle.name} (km)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  autoFocus
                  value={quickOdoVal}
                  onChange={(e) => setQuickOdoVal(Number(e.target.value) || 0)}
                  required
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-base font-bold text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOdoModalOpen(false)}
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOdo}
                  className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 py-2 text-xs font-bold text-white"
                >
                  {savingOdo ? 'Saving...' : 'Save km'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Renew STNK Modal */}
      {stnkModalType && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Renew STNK"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setStnkModalType(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-2xl space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-emerald-500" />
                {stnkModalType === 'stnk_annual'
                  ? 'Renew Annual STNK Tax'
                  : 'Renew 5-Year Plate & STNK'}
              </h3>
              <button
                type="button"
                onClick={() => setStnkModalType(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStnkRenew} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Next Due Date ({stnkModalType === 'stnk_annual' ? '+1 Year' : '+5 Years'})
                </label>
                <input
                  type="date"
                  value={nextStnkDate}
                  onChange={(e) => setNextStnkDate(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <CurrencyInput
                label="Tax / Renewal Cost (Optional)"
                value={stnkCost}
                onChange={setStnkCost}
                placeholder="0"
                helperText="Enter an amount to also record this payment in your expense history."
              />

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStnkModalType(null)}
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingStnk}
                  className="flex-[2] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 py-2.5 text-xs font-bold text-white"
                >
                  {savingStnk ? 'Updating...' : 'Mark Renewed'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
