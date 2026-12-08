import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Bell, ListPlus, Plus, Trash2 } from 'lucide-react';
import type {
  LogEntry,
  MaintenanceCategory,
  ServiceDetails,
  ServiceLineItem,
  Vehicle,
} from '../../types/models';
import { getRecentWorkshops } from '../../utils/calculations';
import {
  addMonthsToDateStr,
  formatIDR,
  parseDigitString,
  toLocalDateTimeInputValue,
} from '../../utils/format';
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
  initialReceipt?: string;
  loadingReceipt?: boolean;
  onSave: (log: LogEntry, receiptOverride?: string | null) => Promise<void>;
  onCancel: () => void;
}

export function ServiceForm({
  vehicle,
  logs,
  editingLog,
  prefillLog,
  initialReceipt,
  loadingReceipt = false,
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
  const [items, setItems] = useState<ServiceLineItem[]>(existing?.items ?? []);
  const [showItems, setShowItems] = useState<boolean>(Boolean(existing?.items?.length));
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

  const itemsCostSum = useMemo(
    () => items.reduce((sum, item) => sum + (item.cost || 0), 0),
    [items]
  );

  const odoValidation = editingLog
    ? { hasWarning: false }
    : validateOdometerReading(odometer, vehicle.currentOdometer, 'vehicle odometer');

  const addLineItem = () => {
    setShowItems(true);
    setItems((prev) => [...prev, { name: '', cost: undefined }]);
  };

  const updateLineItem = (idx: number, patch: Partial<ServiceLineItem>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const removeLineItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (odoValidation.hasWarning && !confirmOdometerOverride) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const parsedNextOdo = Number.parseInt(nextOdometer, 10);
      const cleanedItems = items
        .map((it) => ({
          name: it.name.trim(),
          cost: it.cost && it.cost > 0 ? it.cost : undefined,
        }))
        .filter((it) => it.name.length > 0);

      const entry: LogEntry = {
        id: editingLog?.id ?? crypto.randomUUID(),
        vehicleId: vehicle.id,
        category: 'service',
        date,
        odometer,
        totalCost,
        notes: notes.trim() || undefined,
        hasReceipt: receiptTouched
          ? Boolean(receiptPhotoDataUrl)
          : Boolean(editingLog?.hasReceipt || receiptPhotoDataUrl),
        details: {
          serviceCategory,
          workshopName: workshopName.trim() || undefined,
          items: cleanedItems.length > 0 ? cleanedItems : undefined,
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

      {/* Multi-item workshop invoice breakdown */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (!showItems && items.length === 0) {
                addLineItem();
              } else {
                setShowItems((v) => !v);
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <ListPlus className="w-3.5 h-3.5 text-violet-500" />
            Itemized Parts / Tasks ({items.length})
          </button>
          {itemsCostSum > 0 && itemsCostSum !== totalCost && (
            <button
              type="button"
              onClick={() => setTotalCost(itemsCostSum)}
              className="rounded-lg bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-700 dark:text-violet-300"
            >
              Use sum ({formatIDR(itemsCostSum)})
            </button>
          )}
        </div>

        {showItems && (
          <div className="space-y-2 pt-1">
            {items.map((item, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={item.name}
                  onChange={(e) => updateLineItem(idx, { name: e.target.value })}
                  placeholder="Part or labor (e.g., Brake pads)"
                  className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  value={item.cost ? item.cost.toLocaleString('id-ID') : ''}
                  onChange={(e) => {
                    const parsed = parseDigitString(e.target.value);
                    updateLineItem(idx, { cost: parsed > 0 ? parsed : undefined });
                  }}
                  placeholder="Rp"
                  className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => removeLineItem(idx)}
                  aria-label="Remove item"
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={addLineItem}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-600 dark:text-violet-400"
            >
              <Plus className="w-3.5 h-3.5" />
              Add part / task
            </button>
          </div>
        )}
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
          General Notes
        </label>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g., Mechanic noted rear pads have ~5,000 km left..."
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
          className="flex-[2] rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 py-3 text-sm font-bold text-white shadow-md shadow-violet-600/20"
        >
          {saving ? 'Saving...' : editingLog ? 'Update Service' : 'Save Service Log'}
        </button>
      </div>
    </form>
  );
}
