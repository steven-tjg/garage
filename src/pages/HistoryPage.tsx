import { useMemo, useState } from 'react';
import { Pencil, Receipt, Search, Trash2, X } from 'lucide-react';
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
import {
  formatCostPerKm,
  formatDisplayDateTime,
  formatIDR,
  formatKmPerLiter,
  formatOdometer,
} from '../utils/format';
import { CATEGORY_META, CategoryIcon } from '../components/common/CategoryBadge';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

interface HistoryPageProps {
  vehicles: Vehicle[];
  logs: LogEntry[];
  activeVehicleId: string | null;
  onEditLog: (log: LogEntry) => void;
  onDeleteLog: (id: string) => Promise<void>;
}

export function HistoryPage({
  vehicles,
  logs,
  activeVehicleId,
  onEditLog,
  onDeleteLog,
}: HistoryPageProps) {
  const [vehicleFilter, setVehicleFilter] = useState<string>(activeVehicleId ?? 'all');
  const [categoryFilter, setCategoryFilter] = useState<LogCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [receiptModalUrl, setReceiptModalUrl] = useState<string | null>(null);

  const vehicleMap = useMemo(
    () => new Map(vehicles.map((v) => [v.id, v])),
    [vehicles]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs
      .filter((l) => (vehicleFilter === 'all' ? true : l.vehicleId === vehicleFilter))
      .filter((l) => (categoryFilter === 'all' ? true : l.category === categoryFilter))
      .filter((l) => {
        if (!q) return true;
        const detailsText = JSON.stringify(l.details).toLowerCase();
        const notesText = (l.notes ?? '').toLowerCase();
        const vName = (vehicleMap.get(l.vehicleId)?.name ?? '').toLowerCase();
        return detailsText.includes(q) || notesText.includes(q) || vName.includes(q);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [logs, vehicleFilter, categoryFilter, search, vehicleMap]);

  const renderDetailsSummary = (log: LogEntry): string => {
    switch (log.category) {
      case 'refuel': {
        const d = log.details as RefuelDetails;
        const eff = d.kmPerLiter ? ` • ${formatKmPerLiter(d.kmPerLiter)}` : '';
        const cpk = d.costPerKm ? ` (${formatCostPerKm(d.costPerKm)})` : '';
        return `${d.fuelType} • ${d.liters} L${eff}${cpk}`;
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
            placeholder="Search notes, workshop, fuel, battery..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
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
            All ({logs.length})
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
              {CATEGORY_META[cat].shortLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Feed */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          No matching log entries found. Tap the + button below to record an activity.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((log) => {
            const meta = CATEGORY_META[log.category];
            const vehicle = vehicleMap.get(log.vehicleId);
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

                {log.notes && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{log.notes}</p>
                )}

                <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    {log.receiptPhotoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setReceiptModalUrl(log.receiptPhotoDataUrl!)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        View Receipt
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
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
      )}

      <ConfirmDialog
        open={Boolean(deletingId)}
        title="Delete Log Entry"
        message="This record will be permanently removed from your history and analytics."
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
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setReceiptModalUrl(null)}
        >
          <button
            type="button"
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white"
            onClick={() => setReceiptModalUrl(null)}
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
