import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Bell } from 'lucide-react';
import type {
  LogEntry,
  MaintenanceCategory,
  ServiceDetails,
  Vehicle,
} from '../../types/models';
import { getRecentWorkshops } from '../../utils/calculations';
import { addMonthsToDateStr, toLocalDateTimeInputValue } from '../../utils/format';
import { validateOdometerReading } from '../../utils/validation';
import { CurrencyInput } from '../common/CurrencyInput';
import { ReceiptUploader } from '../common/ReceiptUploader';

const SERVICE_CATEGORIES: MaintenanceCategory[] = [
  'Periodic Service',
  'Brakes',
  'AC/Electrical',
  'Spare Parts',
  'Car/Bike Wash',
  'Other',
];

interface ServiceFormProps {
  vehicle: Vehicle;
  logs: LogEntry[];
  editingLog?: LogEntry | null;
  prefillLog?: LogEntry | null;
  onSave: (log: LogEntry) => Promise<void>;
  onCancel: () => void;
}

export function ServiceForm({
  vehicle,
  logs,
  editingLog,
  prefillLog,
  onSave,
  onCancel,
}: ServiceFormProps) {
  const sourceLog =
    editingLog ?? (prefillLog?.category === 'service' ? prefillLog : null);
  const existing =
    sourceLog?.category === 'service' ? (sourceLog.details as ServiceDetails) : null;
  const defaultIntervalKm = vehicle.type === 'car' ? 10000 : 4000;

  const [date, setDate] = useState(editingLog?.date ?? toLocalDateTimeInputValue());
  const [odometer, setOdometer] = useState<number>(
    editingLog?.odometer ?? vehicle.currentOdometer
  );
  const [serviceCategory, setServiceCategory] = useState<MaintenanceCategory>(
    existing?.serviceCategory ?? 'Periodic Service'
  );
  const [workshopName, setWorkshopName] = useState(existing?.workshopName ?? '');
  const [totalCost, setTotalCost] = useState<number>(sourceLog?.totalCost ?? 0);
  const [notes, setNotes] = useState(sourceLog?.notes ?? '');
  const [receiptPhotoDataUrl, setReceiptPhotoDataUrl] = useState<string | undefined>(
    editingLog?.receiptPhotoDataUrl
  );

  const [enableReminder, setEnableReminder] = useState<boolean>(
    Boolean(editingLog?.reminder)
  );
  const [nextOdometer, setNextOdometer] = useState<string>(
    editingLog?.reminder?.nextOdometer
      ? String(editingLog.reminder.nextOdometer)
      : String((editingLog?.odometer ?? vehicle.currentOdometer) + defaultIntervalKm)
  );
  const [nextDate, setNextDate] = useState<string>(
    editingLog?.reminder?.nextDate ?? addMonthsToDateStr(date, 6)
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (odoValidation.hasWarning && !confirmOdometerOverride) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const parsedNextOdo = Number.parseInt(nextOdometer, 10);
      const entry: LogEntry = {
        id: editingLog?.id ?? crypto.randomUUID(),
        vehicleId: vehicle.id,
        category: 'service',
        date,
        odometer,
        totalCost,
        notes: notes.trim() || undefined,
        receiptPhotoDataUrl,
        details: {
          serviceCategory,
          workshopName: workshopName.trim() || undefined,
        },
        reminder:
          enableReminder && (nextDate || parsedNextOdo > 0)
            ? {
                nextOdometer: parsedNextOdo > 0 ? parsedNextOdo : undefined,
                nextDate: nextDate || undefined,
                label: `Next ${serviceCategory}`,
              }
            : undefined,
        isSample: editingLog?.isSample ?? false,
        createdAt: editingLog?.createdAt ?? now,
        updatedAt: now,
      };
      await onSave(entry);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
          Service Category
        </label>
        <div className="flex flex-wrap gap-1.5">
          {SERVICE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setServiceCategory(cat)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
                serviceCategory === cat
                  ? 'bg-violet-600 text-white border-violet-600'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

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
                setNextDate(addMonthsToDateStr(nextVal, 6));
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
              const nextVal = Number(e.target.value) || 0;
              setOdometer(nextVal);
              if (!reminderOdoTouched) {
                setNextOdometer(String(nextVal + defaultIntervalKm));
              }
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

      <div className="grid grid-cols-2 gap-2.5">
        <CurrencyInput
          label="Cost (IDR)"
          value={totalCost}
          onChange={setTotalCost}
          placeholder="450.000"
          required
        />
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Workshop Name
          </label>
          <input
            type="text"
            list="recent-workshops-service"
            value={workshopName}
            onChange={(e) => setWorkshopName(e.target.value)}
            placeholder="e.g., Auto2000"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
          />
          {recentWorkshops.length > 0 && (
            <datalist id="recent-workshops-service">
              {recentWorkshops.map((w) => (
                <option key={w} value={w} />
              ))}
            </datalist>
          )}
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
          Itemized / General Notes
        </label>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g., Brake pads, cabin filter, CVT cleaning..."
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
        />
      </div>

      <div className="rounded-xl border border-violet-500/25 bg-violet-500/8 p-3 space-y-2">
        <label className="flex items-center justify-between cursor-pointer">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
            <Bell className="w-3.5 h-3.5" />
            Schedule Next Service Reminder
          </span>
          <input
            type="checkbox"
            checked={enableReminder}
            onChange={(e) => setEnableReminder(e.target.checked)}
            className="h-4 w-4 accent-violet-600"
          />
        </label>
        {enableReminder && (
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
                  setNextOdometer(e.target.value);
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
        )}
      </div>

      <ReceiptUploader value={receiptPhotoDataUrl} onChange={setReceiptPhotoDataUrl} />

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
          className="flex-[2] rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 py-3 text-sm font-bold text-white shadow-md shadow-violet-600/20"
        >
          {saving ? 'Saving...' : editingLog ? 'Update Service' : 'Save Service Log'}
        </button>
      </div>
    </form>
  );
}
