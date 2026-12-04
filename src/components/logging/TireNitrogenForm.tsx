import { useState, type FormEvent } from 'react';
import { Bell } from 'lucide-react';
import type { LogEntry, TireDetails, TireServiceType, Vehicle } from '../../types/models';
import { addDaysToDateStr, toLocalDateTimeInputValue } from '../../utils/format';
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
  editingLog?: LogEntry | null;
  onSave: (log: LogEntry) => Promise<void>;
  onCancel: () => void;
}

export function TireNitrogenForm({
  vehicle,
  editingLog,
  onSave,
  onCancel,
}: TireNitrogenFormProps) {
  const existing = editingLog?.category === 'tire' ? (editingLog.details as TireDetails) : null;

  const [date, setDate] = useState(editingLog?.date ?? toLocalDateTimeInputValue());
  const [odometer, setOdometer] = useState<number>(
    editingLog?.odometer ?? vehicle.currentOdometer
  );
  const [serviceType, setServiceType] = useState<TireServiceType>(
    existing?.serviceType ?? 'Nitrogen Refill'
  );
  const [frontPsi, setFrontPsi] = useState<string>(
    existing?.frontPsi ? String(existing.frontPsi) : vehicle.type === 'car' ? '33' : '29'
  );
  const [rearPsi, setRearPsi] = useState<string>(
    existing?.rearPsi ? String(existing.rearPsi) : vehicle.type === 'car' ? '35' : '33'
  );
  const [totalCost, setTotalCost] = useState<number>(editingLog?.totalCost ?? 0);
  const [notes, setNotes] = useState(editingLog?.notes ?? '');
  const [receiptPhotoDataUrl, setReceiptPhotoDataUrl] = useState<string | undefined>(
    editingLog?.receiptPhotoDataUrl
  );

  const [enableReminder, setEnableReminder] = useState<boolean>(
    editingLog ? Boolean(editingLog.reminder) : true
  );
  const [nextDate, setNextDate] = useState<string>(
    editingLog?.reminder?.nextDate ?? addDaysToDateStr(date, 30)
  );
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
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
        receiptPhotoDataUrl,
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
      await onSave(entry);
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
            onChange={(e) => setOdometer(Number(e.target.value) || 0)}
            required
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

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
                onClick={() => setNextDate(addDaysToDateStr(date, days))}
                className="rounded-lg bg-white dark:bg-slate-900 border border-sky-500/30 px-2.5 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300"
              >
                +{days}d
              </button>
            ))}
            <input
              type="date"
              value={nextDate}
              onChange={(e) => setNextDate(e.target.value)}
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
          onChange={(e) => setDate(e.target.value)}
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
          disabled={saving}
          className="flex-[2] rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 py-3 text-sm font-bold text-white shadow-md shadow-sky-600/20"
        >
          {saving ? 'Saving...' : editingLog ? 'Update Tire Log' : 'Save Tire / N2 Log'}
        </button>
      </div>
    </form>
  );
}
