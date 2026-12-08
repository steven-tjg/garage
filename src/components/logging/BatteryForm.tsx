import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Bell } from 'lucide-react';
import type {
  BatteryChemistry,
  BatteryDetails,
  LogEntry,
  Vehicle,
} from '../../types/models';
import { getRecentWorkshops } from '../../utils/calculations';
import { addMonthsToDateStr, toLocalDateTimeInputValue } from '../../utils/format';
import { validateOdometerReading } from '../../utils/validation';
import { CurrencyInput } from '../common/CurrencyInput';
import { ReceiptUploader } from '../common/ReceiptUploader';

const BATTERY_TYPES: BatteryChemistry[] = [
  'Maintenance Free',
  'Wet',
  'AGM / EFB',
  'Lithium',
  'Other',
];

interface BatteryFormProps {
  vehicle: Vehicle;
  logs: LogEntry[];
  editingLog?: LogEntry | null;
  prefillLog?: LogEntry | null;
  initialReceipt?: string;
  loadingReceipt?: boolean;
  onSave: (log: LogEntry, receiptOverride?: string | null) => Promise<void>;
  onCancel: () => void;
}

export function BatteryForm({
  vehicle,
  logs,
  editingLog,
  prefillLog,
  initialReceipt,
  loadingReceipt = false,
  onSave,
  onCancel,
}: BatteryFormProps) {
  const sourceLog =
    editingLog ?? (prefillLog?.category === 'battery' ? prefillLog : null);
  const existing =
    sourceLog?.category === 'battery' ? (sourceLog.details as BatteryDetails) : null;
  const defaultMonths = vehicle.type === 'car' ? 24 : 18;

  const [date, setDate] = useState(editingLog?.date ?? toLocalDateTimeInputValue());
  const [odometer, setOdometer] = useState<number>(
    editingLog?.odometer ?? vehicle.currentOdometer
  );
  const [brandAndSpec, setBrandAndSpec] = useState(
    existing?.brandAndSpec ?? (vehicle.type === 'car' ? 'GS Astra MF NS60' : 'Yuasa YTZ6V')
  );
  const [batteryType, setBatteryType] = useState<BatteryChemistry>(
    existing?.batteryType ?? 'Maintenance Free'
  );
  const [warrantyMonths, setWarrantyMonths] = useState<number>(existing?.warrantyMonths ?? 12);
  const [totalCost, setTotalCost] = useState<number>(sourceLog?.totalCost ?? 0);
  const [workshopName, setWorkshopName] = useState(existing?.workshopName ?? '');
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
    editingLog?.reminder?.nextDate ?? addMonthsToDateStr(date, defaultMonths)
  );
  const [nextOdometer, setNextOdometer] = useState<string>(
    editingLog?.reminder?.nextOdometer ? String(editingLog.reminder.nextOdometer) : ''
  );
  const [reminderDateTouched, setReminderDateTouched] = useState(Boolean(editingLog));
  const [confirmOdometerOverride, setConfirmOdometerOverride] = useState(false);
  const [saving, setSaving] = useState(false);

  const recentWorkshops = useMemo(
    () => getRecentWorkshops(logs, vehicle.id),
    [logs, vehicle.id]
  );

  const odoValidation = editingLog
    ? { hasWarning: false }
    : validateOdometerReading(odometer, vehicle.currentOdometer, 'vehicle odometer');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (odoValidation.hasWarning && !confirmOdometerOverride) return;
    if (!brandAndSpec.trim()) return;

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const parsedNextOdo = Number.parseInt(nextOdometer, 10);
      const entry: LogEntry = {
        id: editingLog?.id ?? crypto.randomUUID(),
        vehicleId: vehicle.id,
        category: 'battery',
        date,
        odometer,
        totalCost,
        notes: notes.trim() || undefined,
        hasReceipt: receiptTouched
          ? Boolean(receiptPhotoDataUrl)
          : Boolean(editingLog?.hasReceipt || receiptPhotoDataUrl),
        details: {
          brandAndSpec: brandAndSpec.trim(),
          batteryType,
          warrantyMonths: warrantyMonths > 0 ? warrantyMonths : undefined,
          workshopName: workshopName.trim() || undefined,
        },
        reminder:
          enableReminder && (nextDate || parsedNextOdo > 0)
            ? {
                nextDate: nextDate || undefined,
                nextOdometer: parsedNextOdo > 0 ? parsedNextOdo : undefined,
                label: 'Battery Replacement Due',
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
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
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
              setOdometer(Number(e.target.value) || 0);
              setConfirmOdometerOverride(false);
            }}
            required
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-semibold text-slate-900 dark:text-slate-100"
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
          Battery Brand & Spec<span className="text-rose-500 ml-0.5">*</span>
        </label>
        <input
          type="text"
          value={brandAndSpec}
          onChange={(e) => setBrandAndSpec(e.target.value)}
          placeholder="e.g., GS Astra MF NS60 / Amaron 45Ah"
          required
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
          Battery Type
        </label>
        <div className="flex flex-wrap gap-1.5">
          {BATTERY_TYPES.map((bt) => (
            <button
              key={bt}
              type="button"
              onClick={() => setBatteryType(bt)}
              className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold border transition-colors ${
                batteryType === bt
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {bt}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <CurrencyInput
          label="Total Cost (IDR)"
          value={totalCost}
          onChange={setTotalCost}
          placeholder="1.150.000"
          required
        />
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Warranty (Months)
          </label>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={60}
            value={warrantyMonths}
            onChange={(e) => setWarrantyMonths(Number(e.target.value) || 0)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
          Workshop / Store Name
        </label>
        <input
          type="text"
          list="recent-workshops-battery"
          value={workshopName}
          onChange={(e) => setWorkshopName(e.target.value)}
          placeholder="e.g., Shop & Drive / Planet Ban"
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
        />
        {recentWorkshops.length > 0 && (
          <datalist id="recent-workshops-battery">
            {recentWorkshops.map((w) => (
              <option key={w} value={w} />
            ))}
          </datalist>
        )}
      </div>

      {/* Replacement Reminder */}
      <div className="rounded-xl border border-rose-500/25 bg-rose-500/8 p-3 space-y-2.5">
        <label className="flex items-center justify-between cursor-pointer">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
            <Bell className="w-3.5 h-3.5" />
            Next Battery Replacement Reminder
          </span>
          <input
            type="checkbox"
            checked={enableReminder}
            onChange={(e) => setEnableReminder(e.target.checked)}
            className="h-4 w-4 accent-rose-600"
          />
        </label>
        {enableReminder && (
          <>
            <div className="flex flex-wrap gap-1.5">
              {[12, 18, 24, 30].map((months) => (
                <button
                  key={months}
                  type="button"
                  onClick={() => {
                    setNextDate(addMonthsToDateStr(date, months));
                    setReminderDateTouched(true);
                  }}
                  className="rounded-lg bg-white dark:bg-slate-900 border border-rose-500/30 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                >
                  +{months} months
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                  Target Replacement Date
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
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                  Optional Target km
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="Optional"
                  value={nextOdometer}
                  onChange={(e) => setNextOdometer(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100"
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
          placeholder="e.g., Trade-in old battery"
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
          className="flex-[2] rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 py-3 text-sm font-bold text-white shadow-md shadow-rose-600/20"
        >
          {saving ? 'Saving...' : editingLog ? 'Update Battery Log' : 'Save Battery Replacement'}
        </button>
      </div>
    </form>
  );
}
