import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Bell } from 'lucide-react';
import type { LogEntry, TireDetails, TireServiceType, Vehicle } from '../../types/models';
import { getLastLogByCategory } from '../../utils/calculations';
import { addDaysToDateStr, toLocalDateTimeInputValue } from '../../utils/format';
import { validateOdometerReading } from '../../utils/validation';
import { CurrencyInput } from '../common/CurrencyInput';
import { ReceiptUploader } from '../common/ReceiptUploader';

const TIRE_SERVICES: TireServiceType[] = [
  'Nitrogen Refill',
  'Air Pressure Check',
  'Tire Rotation',
  'Patch/Repair',
  'Tire Replacement',
];

interface TireNitrogenFormProps {
  vehicle: Vehicle;
  logs: LogEntry[];
  editingLog?: LogEntry | null;
  prefillLog?: LogEntry | null;
  initialReceipt?: string;
  loadingReceipt?: boolean;
  onSave: (log: LogEntry, receiptOverride?: string | null) => Promise<void>;
  onCancel: () => void;
}

export function TireNitrogenForm({
  vehicle,
  logs,
  editingLog,
  prefillLog,
  initialReceipt,
  loadingReceipt = false,
  onSave,
  onCancel,
}: TireNitrogenFormProps) {
  const lastTireLog = useMemo(
    () => getLastLogByCategory(logs, vehicle.id, 'tire'),
    [logs, vehicle.id]
  );
  const sourceLog =
    editingLog ?? (prefillLog?.category === 'tire' ? prefillLog : null);
  const smartSeed =
    (sourceLog?.details as TireDetails | undefined) ??
    (lastTireLog?.details as TireDetails | undefined) ??
    null;

  const [date, setDate] = useState(editingLog?.date ?? toLocalDateTimeInputValue());
  const [odometer, setOdometer] = useState<number>(
    editingLog?.odometer ?? vehicle.currentOdometer
  );
  const [serviceType, setServiceType] = useState<TireServiceType>(
    smartSeed?.serviceType ?? 'Nitrogen Refill'
  );
  const [frontPsi, setFrontPsi] = useState<string>(
    smartSeed?.frontPsi ? String(smartSeed.frontPsi) : vehicle.type === 'car' ? '33' : '29'
  );
  const [rearPsi, setRearPsi] = useState<string>(
    smartSeed?.rearPsi ? String(smartSeed.rearPsi) : vehicle.type === 'car' ? '35' : '33'
  );
  const [totalCost, setTotalCost] = useState<number>(sourceLog?.totalCost ?? 0);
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
  const [nextDate, setNextDate] = useState<string>(
    editingLog?.reminder?.nextDate ?? addDaysToDateStr(date, 30)
  );
  const [reminderDateTouched, setReminderDateTouched] = useState(Boolean(editingLog));
  const [confirmOdometerOverride, setConfirmOdometerOverride] = useState(false);
  const [saving, setSaving] = useState(false);

  const odoValidation = editingLog
    ? { hasWarning: false }
    : validateOdometerReading(odometer, vehicle.currentOdometer, 'vehicle odometer');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (odoValidation.hasWarning && !confirmOdometerOverride) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const entry: LogEntry = {
        id: editingLog?.id ?? crypto.randomUUID(),
        vehicleId: vehicle.id,
        category: 'tire',
        date,
        odometer,
        totalCost,
        notes: notes.trim() || undefined,
        hasReceipt: receiptTouched
          ? Boolean(receiptPhotoDataUrl)
          : Boolean(editingLog?.hasReceipt || receiptPhotoDataUrl),
        details: {
          serviceType,
          frontPsi: Number.parseFloat(frontPsi) || undefined,
          rearPsi: Number.parseFloat(rearPsi) || undefined,
        },
        reminder:
          enableReminder && nextDate
            ? {
                nextDate,
                label: 'Tire Nitrogen & Pressure Check',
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
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
          Service Type
        </label>
        <div className="flex flex-wrap gap-1.5">
          {TIRE_SERVICES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setServiceType(st)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
                serviceType === st
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Front Pressure (PSI)
          </label>
          <input
            type="number"
            inputMode="decimal"
            step="0.5"
            min={0}
            value={frontPsi}
            onChange={(e) => setFrontPsi(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Rear Pressure (PSI)
          </label>
          <input
            type="number"
            inputMode="decimal"
            step="0.5"
            min={0}
            value={rearPsi}
            onChange={(e) => setRearPsi(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <CurrencyInput
          label="Total Cost (IDR)"
          value={totalCost}
          onChange={setTotalCost}
          placeholder="20.000"
        />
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
              setOdometer(Number(e.target.value) || 0);
              setConfirmOdometerOverride(false);
            }}
            required
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100"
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

      <div className="rounded-xl border border-sky-500/25 bg-sky-500/8 p-3 space-y-2">
        <label className="flex items-center justify-between cursor-pointer">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
            <Bell className="w-3.5 h-3.5" />
            Next Pressure Check Reminder
          </span>
          <input
            type="checkbox"
            checked={enableReminder}
            onChange={(e) => setEnableReminder(e.target.checked)}
            className="h-4 w-4 accent-sky-600"
          />
        </label>
        {enableReminder && (
          <div className="flex items-center gap-2">
            {[14, 30, 60].map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => {
                  setNextDate(addDaysToDateStr(date, days));
                  setReminderDateTouched(true);
                }}
                className="rounded-lg bg-white dark:bg-slate-900 border border-sky-500/30 px-2.5 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300"
              >
                +{days}d
              </button>
            ))}
            <input
              type="date"
              value={nextDate}
              onChange={(e) => {
                setNextDate(e.target.value);
                setReminderDateTouched(true);
              }}
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
        )}
      </div>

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
              setNextDate(addDaysToDateStr(nextVal, 30));
            }
          }}
          required
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
          Notes
        </label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g., Front-right tire had slow leak"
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
          className="flex-[2] rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 py-3 text-sm font-bold text-white shadow-md shadow-sky-600/20"
        >
          {saving ? 'Saving...' : editingLog ? 'Update Tire Log' : 'Save Tire / N2 Log'}
        </button>
      </div>
    </form>
  );
}
