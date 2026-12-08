import { useEffect, useMemo, useState } from 'react';
import { Copy, Download, Loader2, Pencil, Receipt, RotateCcw, Search, Trash2, X } from 'lucide-react';
import type {
  BatteryDetails,
  LogCategory,
  LogEntry,
  OilChangeDetails,
  RefuelDetails,
  ServiceDetails,
  TireDetails,
  Vehicle,
} from '../types/models';
import { buildRefuelMetricsMap } from '../utils/calculations';
import {
  addMonthsToDateStr,
  formatCostPerKm,
  formatDisplayDateTime,
  formatIDR,
  formatKmPerLiter,
  formatMonthHeading,
  formatOdometer,
  getCurrentMonthKey,
  toDateInputValue,
} from '../utils/format';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { useToast } from '../hooks/useToast';
import { downloadLogsCsv } from '../services/exportCsv';
import { CATEGORY_META, CategoryIcon } from '../components/common/CategoryBadge';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

export type DateRangeKey = 'all' | 'month' | '3m' | '1y';

const PAGE_SIZE = 30;

interface HistoryPageProps {
  vehicles: Vehicle[];
  logs: LogEntry[];
  activeVehicleId: string | null;
  initialDateRange?: DateRangeKey;
  onEditLog: (log: LogEntry) => void;
  onDuplicateLog?: (log: LogEntry) => void;
  onDeleteLog: (id: string) => Promise<void>;
  onLoadReceipt: (log: LogEntry) => Promise<string | undefined>;
}

const DATE_RANGE_OPTIONS: { id: DateRangeKey; label: string }[] = [
  { id: 'all', label: 'All Time' },
  { id: 'month', label: 'This Month' },
  { id: '3m', label: '3M' },
  { id: '1y', label: '1Y' },
];

export function HistoryPage({
  vehicles,
  logs,
  activeVehicleId,
  initialDateRange = 'all',
  onEditLog,
  onDuplicateLog,
  onDeleteLog,
  onLoadReceipt,
}: HistoryPageProps) {
  const { showToast } = useToast();

  const [vehicleFilter, setVehicleFilter] = useState<string>(activeVehicleId ?? 'all');
  const [categoryFilter, setCategoryFilter] = useState<LogCategory | 'all'>('all');
  const [dateRange, setDateRange] = useState<DateRangeKey>(initialDateRange);
  const [search, setSearch] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [receiptModalUrl, setReceiptModalUrl] = useState<string | null>(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null);

  useModalBehavior(Boolean(receiptModalUrl), () => setReceiptModalUrl(null));

  useEffect(() => {
    setDateRange(initialDateRange);
  }, [initialDateRange]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [vehicleFilter, categoryFilter, dateRange, search]);

  // Keep vehicleFilter synced if activeVehicleId changes (unless user explicitly chose 'all')
  useEffect(() => {
    if (vehicleFilter === 'all') return;
    const exists = vehicles.some((v) => v.id === vehicleFilter);
    if (!exists) {
      setVehicleFilter(activeVehicleId ?? 'all');
    } else if (activeVehicleId && vehicleFilter !== activeVehicleId) {
      setVehicleFilter(activeVehicleId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeVehicleId, vehicles]);

  const vehicleMap = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles]);

  // Dynamically recomputed full-to-full metrics so History matches Analytics even after edits/deletes
  const refuelMetricsMap = useMemo(() => buildRefuelMetricsMap(logs), [logs]);

  // Scoped by vehicle + date range (used for accurate category counts)
  const vehicleAndDateScoped = useMemo(() => {
    const todayStr = toDateInputValue();
    const currentMonthKey = getCurrentMonthKey();
    const cutoff3m = addMonthsToDateStr(todayStr, -3);
    const cutoff1y = addMonthsToDateStr(todayStr, -12);

    return logs
      .filter((l) => (vehicleFilter === 'all' ? true : l.vehicleId === vehicleFilter))
      .filter((l) => {
        if (dateRange === 'all') return true;
        if (dateRange === 'month') return l.date.startsWith(currentMonthKey);
        if (dateRange === '3m') return l.date.slice(0, 10) >= cutoff3m;
        if (dateRange === '1y') return l.date.slice(0, 10) >= cutoff1y;
        return true;
      });
  }, [logs, vehicleFilter, dateRange]);

  const categoryCounts = useMemo(() => {
    const counts: Record<LogCategory, number> = {
      refuel: 0,
      oil: 0,
      tire: 0,
      battery: 0,
      service: 0,
    };
    for (const l of vehicleAndDateScoped) {
      counts[l.category] += 1;
    }
    return counts;
  }, [vehicleAndDateScoped]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicleAndDateScoped
      .filter((l) => (categoryFilter === 'all' ? true : l.category === categoryFilter))
      .filter((l) => {
        if (!q) return true;
        const detailsText = JSON.stringify(l.details).toLowerCase();
        const notesText = (l.notes ?? '').toLowerCase();
        const vName = (vehicleMap.get(l.vehicleId)?.name ?? '').toLowerCase();
        const plate = (vehicleMap.get(l.vehicleId)?.licensePlate ?? '').toLowerCase();
        return (
          detailsText.includes(q) ||
          notesText.includes(q) ||
          vName.includes(q) ||
          plate.includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [vehicleAndDateScoped, categoryFilter, search, vehicleMap]);

  const filteredSummary = useMemo(() => {
    let totalSpend = 0;
    let totalLiters = 0;
    for (const l of filtered) {
      totalSpend += l.totalCost || 0;
      if (l.category === 'refuel') {
        totalLiters += (l.details as RefuelDetails).liters || 0;
      }
    }
    return { totalSpend, totalLiters };
  }, [filtered]);

  const visibleLogs = useMemo(() => filtered.slice(0, visibleLimit), [filtered, visibleLimit]);
  const remainingCount = Math.max(0, filtered.length - visibleLogs.length);

  const groupedByMonth = useMemo(() => {
    const groups: { monthKey: string; totalSpend: number; items: LogEntry[] }[] = [];
    const map = new Map<string, { monthKey: string; totalSpend: number; items: LogEntry[] }>();
    for (const log of visibleLogs) {
      const monthKey = log.date.slice(0, 7);
      let bucket = map.get(monthKey);
      if (!bucket) {
        bucket = { monthKey, totalSpend: 0, items: [] };
        map.set(monthKey, bucket);
        groups.push(bucket);
      }
      bucket.totalSpend += log.totalCost || 0;
      bucket.items.push(log);
    }
    return groups;
  }, [visibleLogs]);

  const hasActiveFilters =
    search.trim().length > 0 || categoryFilter !== 'all' || dateRange !== 'all';

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setDateRange('all');
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) return;
    downloadLogsCsv(vehicles, filtered, 'garage-history');
    showToast({ message: `Exported ${filtered.length} logs to CSV` });
  };

  const handleOpenReceipt = async (log: LogEntry) => {
    if (log.receiptPhotoDataUrl) {
      setReceiptModalUrl(log.receiptPhotoDataUrl);
      return;
    }
    setLoadingReceiptId(log.id);
    try {
      const url = await onLoadReceipt(log);
      if (url) {
        setReceiptModalUrl(url);
      } else {
        showToast({ message: 'Receipt image not found.', variant: 'error' });
      }
    } catch {
      showToast({
        message: 'Could not load receipt (check your connection).',
        variant: 'error',
      });
    } finally {
      setLoadingReceiptId(null);
    }
  };

  const renderDetailsSummary = (log: LogEntry): string => {
    switch (log.category) {
      case 'refuel': {
        const d = log.details as RefuelDetails;
        const dynamic = refuelMetricsMap.get(log.id);
        const kmPerLiter = dynamic?.kmPerLiter ?? (d.isFullTank !== false ? d.kmPerLiter : undefined);
        const costPerKm = dynamic?.costPerKm ?? (d.isFullTank !== false ? d.costPerKm : undefined);
        const eff = kmPerLiter ? ` • ${formatKmPerLiter(kmPerLiter)}` : '';
        const cpk = costPerKm ? ` (${formatCostPerKm(costPerKm)})` : '';
        const partial = d.isFullTank === false ? ' • Partial' : '';
        return `${d.fuelType} • ${d.liters} L${eff}${cpk}${partial}`;
      }
      case 'oil': {
        const d = log.details as OilChangeDetails;
        return `${d.brandAndViscosity}${d.filterReplaced ? ' • +Filter' : ''}${
          d.workshopName ? ` • ${d.workshopName}` : ''
        }`;
      }
      case 'tire': {
        const d = log.details as TireDetails;
        const psi =
          d.frontPsi || d.rearPsi ? ` • ${d.frontPsi ?? '-'}/${d.rearPsi ?? '-'} PSI` : '';
        return `${d.serviceType}${psi}`;
      }
      case 'battery': {
        const d = log.details as BatteryDetails;
        return `${d.brandAndSpec} (${d.batteryType})${
          d.warrantyMonths ? ` • ${d.warrantyMonths}m warranty` : ''
        }`;
      }
      case 'service': {
        const d = log.details as ServiceDetails;
        return `${d.serviceCategory}${d.workshopName ? ` • ${d.workshopName}` : ''}`;
      }
    }
  };

  return (
    <div className="space-y-3">
      {/* Filters */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes, workshop, parts, fuel, battery..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-8 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <select
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <option value="all">All Vehicles</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} ({v.licensePlate})
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5">
            {DATE_RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateRange(opt.id)}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                  dateRange === opt.id
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold border ${
              categoryFilter === 'all'
                ? 'bg-slate-900 dark:bg-emerald-600 text-white border-transparent'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
            }`}
          >
            All ({vehicleAndDateScoped.length})
          </button>
          {(['refuel', 'oil', 'tire', 'battery', 'service'] as LogCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold border ${
                categoryFilter === cat
                  ? 'bg-slate-900 dark:bg-emerald-600 text-white border-transparent'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
              }`}
            >
              {CATEGORY_META[cat].shortLabel} ({categoryCounts[cat]})
            </button>
          ))}
        </div>
      </div>

      {/* Filtered Summary Bar + CSV Export */}
      {filtered.length > 0 && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {formatIDR(filteredSummary.totalSpend)}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
              {filteredSummary.totalLiters > 0
                ? ` • ${filteredSummary.totalLiters.toFixed(1)} L fuel`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-500/50 shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-emerald-500" />
            Export CSV
          </button>
        </div>
      )}

      {/* Feed Grouped by Month */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {hasActiveFilters
              ? 'No log entries match your current filters.'
              : 'No matching log entries found. Tap the + button below to record an activity.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByMonth.map((group) => (
            <div key={group.monthKey} className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {formatMonthHeading(group.monthKey)}
                </h3>
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {formatIDR(group.totalSpend)} • {group.items.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {group.items.map((log) => {
                  const meta = CATEGORY_META[log.category];
                  const vehicle = vehicleMap.get(log.vehicleId);
                  const serviceItems =
                    log.category === 'service' ? (log.details as ServiceDetails).items : undefined;
                  const hasReceipt = Boolean(log.hasReceipt || log.receiptPhotoDataUrl);
                  const isLoadingReceipt = loadingReceiptId === log.id;

                  return (
                    <div
                      key={log.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className={`p-2 rounded-xl shrink-0 ${meta.bgClass} ${meta.textClass}`}>
                            <CategoryIcon category={log.category} className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                {meta.label}
                              </span>
                              {vehicle && (
                                <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                                  {vehicle.name}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {formatDisplayDateTime(log.date)} • {formatOdometer(log.odometer)}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                            {formatIDR(log.totalCost)}
                          </p>
                        </div>
                      </div>

                      <p className="text-xs text-slate-700 dark:text-slate-200 font-medium">
                        {renderDetailsSummary(log)}
                      </p>

                      {serviceItems && serviceItems.length > 0 && (
                        <ul className="rounded-xl bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 space-y-1 text-[11px]">
                          {serviceItems.map((item, idx) => (
                            <li
                              key={idx}
                              className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300"
                            >
                              <span className="truncate">• {item.name}</span>
                              {item.cost ? (
                                <span className="font-semibold shrink-0">
                                  {formatIDR(item.cost)}
                                </span>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      )}

                      {log.notes && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {log.notes}
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800">
                        <div>
                          {hasReceipt && (
                            <button
                              type="button"
                              disabled={isLoadingReceipt}
                              onClick={() => void handleOpenReceipt(log)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 disabled:opacity-60"
                            >
                              {isLoadingReceipt ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Receipt className="w-3.5 h-3.5" />
                              )}
                              {isLoadingReceipt ? 'Loading...' : 'Receipt'}
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          {onDuplicateLog && (
                            <button
                              type="button"
                              onClick={() => onDuplicateLog(log)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Log again with these details"
                            >
                              <Copy className="w-3 h-3" />
                              Again
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditLog(log)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingId(log.id)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {remainingCount > 0 && (
            <button
              type="button"
              onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-2.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:border-emerald-500/40"
            >
              Show More ({remainingCount} remaining)
            </button>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingId)}
        title="Delete Log Entry"
        message="This record will be removed from your history and analytics. You can undo right after deleting."
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeletingId(null)}
        onConfirm={async () => {
          if (deletingId) {
            await onDeleteLog(deletingId);
            setDeletingId(null);
          }
        }}
      />

      {receiptModalUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Receipt Preview"
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setReceiptModalUrl(null)}
        >
          <button
            type="button"
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white"
            onClick={() => setReceiptModalUrl(null)}
            aria-label="Close receipt preview"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={receiptModalUrl}
            alt="Receipt"
            className="max-h-[85vh] max-w-full rounded-xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
