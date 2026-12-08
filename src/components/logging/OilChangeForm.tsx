import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Bell } from 'lucide-react';
import type { LogEntry, OilChangeDetails, Vehicle } from '../../types/models';
import { getLastLogByCategory, getRecentWorkshops } from '../../utils/calculations';
import { addMonthsToDateStr, toLocalDateTimeInputValue } from '../../utils/format';
import { validateOdometerReading } from '../../utils/validation';
import { CurrencyInput } from '../common/CurrencyInput';
import { ReceiptUploader } from '../common/ReceiptUploader';

const VISCOSITY_PRESETS = ['5W-30', '10W-40', '0W-20', '10W-30', '15W-40'];

export function applyViscosityPreset(current: string, viscosity: string): string {
  const trimmed = current.trim();
  if (!trimmed) return viscosity;
  const gradeRegex = /\b\d{1,2}W-\d{2}\b/i;
  if (gradeRegex.test(trimmed)) {
    return trimmed.replace(gradeRegex, viscosity);
  }
  return `${trimmed} ${viscosity}`;
}

interface OilChangeFormProps {
  vehicle: Vehicle;
  logs: LogEntry[];
  editingLog?: LogEntry | null;
  prefillLog?: LogEntry | null;
  initialReceipt?: string;
  loadingReceipt?: boolean;
  onSave: (log: LogEntry, receiptOverride?: string | null) => Promise<void>;
  onCancel: () => void;
}

export function OilChangeForm({
  vehicle,
  logs,
  editingLog,
  prefillLog,
  initialReceipt,
  loadingReceipt = false,
  onSave,
  onCancel,
}: OilChangeFormProps) {
  const lastOilLog = useMemo(
    () => getLastLogByCategory(logs, vehicle.id, 'oil'),
    [logs, vehicle.id]
  );
  const sourceLog =
    editingLog ?? (prefillLog?.category === 'oil' ? prefillLog : null);
  const smartSeed =
    (sourceLog?.details as OilChangeDetails | undefined) ??
    (lastOilLog?.details as OilChangeDetails | undefined) ??
    null;

  const defaultInterval = vehicle.type === 'car' ? 5000 : 2000;
  const defaultMonths = vehicle.type === 'car' ? 6 : 3;

  const [date, setDate] = useState(editingLog?.date ?? toLocalDateTimeInputValue());
  const [odometer, setOdometer] = useState<number>(
    editingLog?.odometer ?? vehicle.currentOdometer
  );
  const [brandAndViscosity, setBrandAndViscosity] = useState(
    smartSeed?.brandAndViscosity ?? (vehicle.type === 'car' ? '5W-30' : '10W-40')
  );
  const [filterReplaced, setFilterReplaced] = useState<boolean>(
    smartSeed?.filterReplaced ?? vehicle.type === 'car'
  );
  const [totalCost, setTotalCost] = useState<number>(sourceLog?.totalCost ?? 0);
  const [workshopName, setWorkshopName] = useState(smartSeed?.workshopName ?? '');
  const [notes, setNotes] = useState(sourceLog?.notes ?? '');
  const [receiptPhotoDataUrl, setReceiptPhotoDataUrl] = useState<string | undefined>(
    initialReceipt ?? editingLog?.receiptPhotoDataUrl
  );
  const [receiptTouched, setReceiptTouched] = useState(false);

  useEffect(() => {
    if (!receiptTouched) {
      setReceiptPhotoDataUrl(initialReceipt ?? editingLog?.receiptPhotoDataUrl);
    }
  }, [initialReceipt, editingLog?.receiptPhotoDataUrl, receiptTouched]);

  const [enableReminder, setEnableReminder] = useState<boolean>(
    editingLog ? Boolean(editingLog.reminder) : true
  );
  const [nextOdometer, setNextOdometer] = useState<number>(
    editingLog?.reminder?.nextOdometer ??
      (editingLog?.odometer ?? vehicle.currentOdometer) + defaultInterval
  );
  const [nextDate, setNextDate] = useState<string>(
    editingLog?.reminder?.nextDate ?? addMonthsToDateStr(date, defaultMonths)
  );
  const [reminderDateTouched, setReminderDateTouched] = useState(Boolean(editingLog));
  const [reminderOdoTouched, setReminderOdoTouched] = useState(Boolean(editingLog));
  const [confirmOdometerOverride, setConfirmOdometerOverride] = useState(false);
  const [saving, setSaving] = useState(false);

  const recentWorkshops = useMemo(
    () => getRecentWorkshops(logs, vehicle.id),
    [logs, vehicle.id]
  );

  const odoValidation = editingLog
    ? { hasWarning: false }
    : validateOdometerReading(odometer, vehicle.currentOdometer, 'vehicle odometer');

  const applyIntervalKm = (km: number) => {
    setNextOdometer(odometer + km);
    setReminderOdoTouched(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (odoValidation.hasWarning && !confirmOdometerOverride) return;
    if (!brandAndViscosity.trim()) return;

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const entry: LogEntry = {
        id: editingLog?.id ?? crypto.randomUUID(),
        vehicleId: vehicle.id,
        category: 'oil',
        date,
        odometer,
        totalCost,
        notes: notes.trim() || undefined,
        hasReceipt: receiptTouched
          ? Boolean(receiptPhotoDataUrl)
          : Boolean(editingLog?.hasReceipt || receiptPhotoDataUrl),
        details: {
          brandAndViscosity: brandAndViscosity.trim(),
          filterReplaced,
          workshopName: workshopName.trim() || undefined,
        },
        reminder: enableReminder
          ? {
              nextOdometer: nextOdometer > 0 ? nextOdometer : undefined,
              nextDate: nextDate || undefined,
              label: 'Next Oil Change',
            }
          : undefined,
        isSample: editingLog?.isSample ?? false,
        createdAt: editingLog?.createdAt ?? now,
        updatedAt: now,
      };
      const receiptOverride = receiptTouched ? (receiptPhotoDataUrl ?? null) : undefined;
      await onSave(entry, receiptOverride);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Date & Time
          </label>
          <input
            type="datetime-local"
            value={date}
            onChange={(e) => {
              const nextVal = e.target.value;
              setDate(nextVal);
              if (!reminderDateTouched) {
                setNextDate(addMonthsToDateStr(nextVal, defaultMonths));
              }
            }}
            required
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Odometer (km)
          </label>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={odometer}
            onChange={(e) => {
              const nextVal = Number(e.target.value) || 0;
              setOdometer(nextVal);
              if (!reminderOdoTouched) setNextOdometer(nextVal + defaultInterval);
              setConfirmOdometerOverride(false);
            }}
            required
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>
      </div>

      {odoValidation.hasWarning && (
        <div className="rounded-xl bg-amber-500/12 border border-amber-500/30 p-3 text-xs text-amber-800 dark:text-amber-200 space-y-2">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <span>{odoValidation.warningMessage}</span>
          </div>
          <label className="flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={confirmOdometerOverride}
              onChange={(e) => setConfirmOdometerOverride(e.target.checked)}
              className="accent-amber-600"
            />
            Confirm past odometer reading
          </label>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
          Oil Brand & Viscosity<span className="text-rose-500 ml-0.5">*</span>
        </label>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {VISCOSITY_PRESETS.map((vis) => (
            <button
              key={vis}
              type="button"
              onClick={() =>
                setBrandAndViscosity((prev) => applyViscosityPreset(prev, vis))
              }
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border ${
                brandAndViscosity.includes(vis)
                  ? 'bg-amber-500 text-white border-amber-500'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {vis}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={brandAndViscosity}
          onChange={(e) => setBrandAndViscosity(e.target.value)}
          placeholder="e.g., Shell Helix HX7 10W-40"
          required
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <CurrencyInput
          label="Total Cost (IDR)"
          value={totalCost}
          onChange={setTotalCost}
          placeholder="350.000"
          required
        />
        <div className="flex flex-col justify-end">
          <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 cursor-pointer">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Filter Replaced
            </span>
            <input
              type="checkbox"
              checked={filterReplaced}
              onChange={(e) => setFilterReplaced(e.target.checked)}
              className="h-4 w-4 accent-amber-500 rounded"
            />
          </label>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
          Workshop Name
        </label>
        <input
          type="text"
          list="recent-workshops-oil"
          value={workshopName}
          onChange={(e) => setWorkshopName(e.target.value)}
          placeholder="e.g., Shop & Drive / Bengkel Resmi"
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
        {recentWorkshops.length > 0 && (
          <datalist id="recent-workshops-oil">
            {recentWorkshops.map((w) => (
              <option key={w} value={w} />
            ))}
          </datalist>
        )}
      </div>

      {/* Reminder Box */}
      <div className="rounded-xl border border-amber-500/25 bg-amber-500/8 p-3 space-y-2.5">
        <label className="flex items-center justify-between cursor-pointer">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <Bell className="w-3.5 h-3.5" />
            Next Oil Change Reminder
          </span>
          <input
            type="checkbox"
            checked={enableReminder}
            onChange={(e) => setEnableReminder(e.target.checked)}
            className="h-4 w-4 accent-amber-500"
          />
        </label>
        {enableReminder && (
          <>
            <div className="flex flex-wrap gap-1.5">
              {[2000, 3000, 5000, 10000].map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => applyIntervalKm(km)}
                  className="rounded-lg bg-white dark:bg-slate-900 border border-amber-500/30 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                >
                  +{km.toLocaleString('id-ID')} km
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                  Target Odometer (km)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={nextOdometer}
                  onChange={(e) => {
                    setNextOdometer(Number(e.target.value) || 0);
                    setReminderOdoTouched(true);
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                  Target Date
                </label>
                <input
                  type="date"
                  value={nextDate}
                  onChange={(e) => {
                    setNextDate(e.target.value);
                    setReminderDateTouched(true);
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </>
        )}
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
          Notes
        </label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional details"
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
        />
      </div>

      <ReceiptUploader
        value={receiptPhotoDataUrl}
        loading={loadingReceipt && !receiptTouched}
        onChange={(val) => {
          setReceiptTouched(true);
          setReceiptPhotoDataUrl(val);
        }}
      />

      <div className="flex gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || (odoValidation.hasWarning && !confirmOdometerOverride)}
          className="flex-[2] rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 py-3 text-sm font-bold text-white shadow-md shadow-amber-500/20"
        >
          {saving ? 'Saving...' : editingLog ? 'Update Oil Log' : 'Save Oil Change'}
        </button>
      </div>
    </form>
  );
}
