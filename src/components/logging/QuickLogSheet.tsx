import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useModalBehavior } from '../../hooks/useModalBehavior';
import type { LogCategory, LogEntry, Vehicle } from '../../types/models';
import { CATEGORY_META, CategoryIcon } from '../common/CategoryBadge';
import { BatteryForm } from './BatteryForm';
import { OilChangeForm } from './OilChangeForm';
import { RefuelForm } from './RefuelForm';
import { ServiceForm } from './ServiceForm';
import { TireNitrogenForm } from './TireNitrogenForm';

const LOG_CATEGORIES: LogCategory[] = ['refuel', 'oil', 'tire', 'battery', 'service'];

interface QuickLogSheetProps {
  open: boolean;
  vehicles: Vehicle[];
  activeVehicle: Vehicle | null;
  logs: LogEntry[];
  editingLog?: LogEntry | null;
  prefillLog?: LogEntry | null;
  initialCategory?: LogCategory;
  onClose: () => void;
  onSaveLog: (log: LogEntry, receiptOverride?: string | null) => Promise<void>;
  onLoadReceipt?: (log: LogEntry) => Promise<string | undefined>;
  onAddVehicleFirst: () => void;
}

export function QuickLogSheet({
  open,
  vehicles,
  activeVehicle,
  logs,
  editingLog,
  prefillLog,
  initialCategory = 'refuel',
  onClose,
  onSaveLog,
  onLoadReceipt,
  onAddVehicleFirst,
}: QuickLogSheetProps) {
  useModalBehavior(open, onClose);

  const [selectedCategory, setSelectedCategory] = useState<LogCategory>(
    editingLog?.category ?? prefillLog?.category ?? initialCategory
  );
  const [vehicleIdOverride, setVehicleIdOverride] = useState<string | null>(
    prefillLog?.vehicleId ?? null
  );
  const [loadedReceipt, setLoadedReceipt] = useState<string | undefined>(
    editingLog?.receiptPhotoDataUrl
  );
  const [loadingReceipt, setLoadingReceipt] = useState(false);

  useEffect(() => {
    if (!open || !editingLog) {
      setLoadedReceipt(undefined);
      setLoadingReceipt(false);
      return;
    }
    if (editingLog.receiptPhotoDataUrl) {
      setLoadedReceipt(editingLog.receiptPhotoDataUrl);
      setLoadingReceipt(false);
      return;
    }
    if (!editingLog.hasReceipt || !onLoadReceipt) {
      setLoadedReceipt(undefined);
      setLoadingReceipt(false);
      return;
    }

    let cancelled = false;
    setLoadingReceipt(true);
    onLoadReceipt(editingLog)
      .then((url) => {
        if (!cancelled) setLoadedReceipt(url);
      })
      .catch(() => {
        if (!cancelled) setLoadedReceipt(undefined);
      })
      .finally(() => {
        if (!cancelled) setLoadingReceipt(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, editingLog, onLoadReceipt]);

  if (!open) return null;

  const currentCategory = editingLog?.category ?? selectedCategory;
  const targetVehicle =
    vehicles.find((v) => v.id === (editingLog?.vehicleId ?? vehicleIdOverride)) ??
    activeVehicle ??
    vehicles[0] ??
    null;

  const handleSave = async (log: LogEntry, receiptOverride?: string | null) => {
    await onSaveLog(log, receiptOverride);
    setVehicleIdOverride(null);
    onClose();
  };

  const formKey = `${targetVehicle?.id ?? 'none'}-${editingLog?.id ?? prefillLog?.id ?? 'new'}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingLog ? 'Edit Activity Log' : 'Quick Log'}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-slate-50 dark:bg-slate-950 border-t sm:border border-slate-200 dark:border-slate-800 shadow-2xl p-4 pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {editingLog
                ? 'Edit Activity Log'
                : prefillLog
                  ? 'Log Again (Prefilled)'
                  : 'Quick Log (<15s)'}
            </h2>
            {targetVehicle && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {targetVehicle.name} • {targetVehicle.licensePlate}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            aria-label="Close quick log"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!targetVehicle ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Add a car or motorbike to your garage before logging fuel or maintenance.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onAddVehicleFirst();
              }}
              className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white"
            >
              Add Vehicle Now
            </button>
          </div>
        ) : (
          <>
            {/* Vehicle picker when multiple vehicles exist and creating a new log */}
            {!editingLog && vehicles.length > 1 && (
              <div className="mb-3">
                <select
                  value={targetVehicle.id}
                  onChange={(e) => setVehicleIdOverride(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.licensePlate}) — {v.currentOdometer.toLocaleString('id-ID')} km
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Category selector (locked when editing) */}
            {!editingLog && (
              <div className="grid grid-cols-5 gap-1.5 mb-4">
                {LOG_CATEGORIES.map((cat) => {
                  const meta = CATEGORY_META[cat];
                  const active = currentCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 px-1 border text-center transition-all ${
                        active
                          ? `${meta.bgClass} ${meta.textClass} ${meta.borderClass} ring-1 ring-current`
                          : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <CategoryIcon category={cat} className="w-4 h-4" />
                      <span className="text-[10px] font-semibold leading-none">
                        {meta.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {currentCategory === 'refuel' && (
              <RefuelForm
                key={formKey}
                vehicle={targetVehicle}
                logs={logs}
                editingLog={editingLog}
                prefillLog={prefillLog}
                initialReceipt={loadedReceipt}
                loadingReceipt={loadingReceipt}
                onSave={handleSave}
                onCancel={onClose}
              />
            )}
            {currentCategory === 'oil' && (
              <OilChangeForm
                key={formKey}
                vehicle={targetVehicle}
                logs={logs}
                editingLog={editingLog}
                prefillLog={prefillLog}
                initialReceipt={loadedReceipt}
                loadingReceipt={loadingReceipt}
                onSave={handleSave}
                onCancel={onClose}
              />
            )}
            {currentCategory === 'tire' && (
              <TireNitrogenForm
                key={formKey}
                vehicle={targetVehicle}
                logs={logs}
                editingLog={editingLog}
                prefillLog={prefillLog}
                initialReceipt={loadedReceipt}
                loadingReceipt={loadingReceipt}
                onSave={handleSave}
                onCancel={onClose}
              />
            )}
            {currentCategory === 'battery' && (
              <BatteryForm
                key={formKey}
                vehicle={targetVehicle}
                logs={logs}
                editingLog={editingLog}
                prefillLog={prefillLog}
                initialReceipt={loadedReceipt}
                loadingReceipt={loadingReceipt}
                onSave={handleSave}
                onCancel={onClose}
              />
            )}
            {currentCategory === 'service' && (
              <ServiceForm
                key={formKey}
                vehicle={targetVehicle}
                logs={logs}
                editingLog={editingLog}
                prefillLog={prefillLog}
                initialReceipt={loadedReceipt}
                loadingReceipt={loadingReceipt}
                onSave={handleSave}
                onCancel={onClose}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
