import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Fuel } from 'lucide-react';
import type { LogEntry, RefuelDetails, Vehicle } from '../../types/models';
import {
  computeRefuelEfficiency,
  computeRefuelValues,
  getLatestFuelPrice,
  getLatestRefuelOdometer,
} from '../../utils/calculations';
import { getFuelPresetsForCategory, inferFuelCategory } from '../../utils/fuels';
import {
  formatCostPerKm,
  formatKmPerLiter,
  formatLitersPerKm,
  formatNumber,
  toLocalDateTimeInputValue,
} from '../../utils/format';
import { validateOdometerReading } from '../../utils/validation';
import { CurrencyInput } from '../common/CurrencyInput';
import { ReceiptUploader } from '../common/ReceiptUploader';

interface RefuelFormProps {
  vehicle: Vehicle;
  logs: LogEntry[];
  editingLog?: LogEntry | null;
  onSave: (log: LogEntry) => Promise<void>;
  onCancel: () => void;
}

export function RefuelForm({ vehicle, logs, editingLog, onSave, onCancel }: RefuelFormProps) {
  const existing = editingLog?.category === 'refuel' ? (editingLog.details as RefuelDetails) : null;
  const vehicleFuelCategory = inferFuelCategory(vehicle.fuelCategory, vehicle.defaultFuelType);
  const fuelPresets = getFuelPresetsForCategory(vehicleFuelCategory);

  const initialFuelType = existing?.fuelType ?? vehicle.defaultFuelType ?? fuelPresets[0];
  const isPreset = fuelPresets.includes(initialFuelType);

  const [date, setDate] = useState(editingLog?.date ?? toLocalDateTimeInputValue());
  const [fuelType, setFuelType] = useState<string>(initialFuelType);
  const [customFuel, setCustomFuel] = useState<string>(isPreset ? '' : initialFuelType);
  const [isCustomFuel, setIsCustomFuel] = useState<boolean>(!isPreset);

  const [pricePerLiter, setPricePerLiter] = useState<number>(
    existing?.pricePerLiter ?? getLatestFuelPrice(logs, vehicle.id, initialFuelType)
  );
  const [totalPaid, setTotalPaid] = useState<number>(editingLog?.totalCost ?? 0);
  const [litersStr, setLitersStr] = useState<string>(
    existing?.liters ? String(existing.liters) : ''
  );

  const [previousOdometer, setPreviousOdometer] = useState<number>(
    existing?.previousOdometer ?? getLatestRefuelOdometer(logs, vehicle.id, vehicle.currentOdometer)
  );
  const [currentOdometer, setCurrentOdometer] = useState<number>(
    editingLog?.odometer ?? vehicle.currentOdometer
  );
  const [isFullTank, setIsFullTank] = useState<boolean>(existing?.isFullTank ?? true);
  const [notes, setNotes] = useState<string>(editingLog?.notes ?? '');
  const [receiptPhotoDataUrl, setReceiptPhotoDataUrl] = useState<string | undefined>(
    editingLog?.receiptPhotoDataUrl
  );
  const [confirmOdometerOverride, setConfirmOdometerOverride] = useState<boolean>(false);
  const [saving, setSaving] = useState(false);

  const litersNum = Number.parseFloat(litersStr.replace(',', '.')) || 0;

  const handleSelectFuelPreset = (preset: string) => {
    setIsCustomFuel(false);
    setFuelType(preset);
    if (!editingLog) {
      const suggested = getLatestFuelPrice(logs, vehicle.id, preset);
      setPricePerLiter(suggested);
      if (totalPaid > 0 && suggested > 0) {
        const res = computeRefuelValues({
          pricePerLiter: suggested,
          totalPaid,
          liters: litersNum,
          previousOdometer,
          currentOdometer,
          editedField: 'pricePerLiter',
        });
        setLitersStr(res.liters > 0 ? String(res.liters) : '');
      }
    }
  };

  const handlePriceChange = (val: number) => {
    setPricePerLiter(val);
    const res = computeRefuelValues({
      pricePerLiter: val,
      totalPaid,
      liters: litersNum,
      previousOdometer,
      currentOdometer,
      editedField: 'pricePerLiter',
    });
    setTotalPaid(res.totalPaid);
    setLitersStr(res.liters > 0 ? String(res.liters) : '');
  };

  const handleTotalPaidChange = (val: number) => {
    setTotalPaid(val);
    const res = computeRefuelValues({
      pricePerLiter,
      totalPaid: val,
      liters: litersNum,
      previousOdometer,
      currentOdometer,
      editedField: 'totalPaid',
    });
    setPricePerLiter(res.pricePerLiter);
    setLitersStr(res.liters > 0 ? String(res.liters) : '');
  };

  const handleLitersChange = (raw: string) => {
    setLitersStr(raw);
    const parsed = Number.parseFloat(raw.replace(',', '.')) || 0;
    const res = computeRefuelValues({
      pricePerLiter,
      totalPaid,
      liters: parsed,
      previousOdometer,
      currentOdometer,
      editedField: 'liters',
    });
    setTotalPaid(res.totalPaid);
    setPricePerLiter(res.pricePerLiter);
  };

  const preview = useMemo(
    () => computeRefuelEfficiency(currentOdometer, previousOdometer, litersNum, totalPaid),
    [currentOdometer, previousOdometer, litersNum, totalPaid]
  );

  const odoValidation = validateOdometerReading(currentOdometer, previousOdometer, 'previous odometer');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (odoValidation.hasWarning && !confirmOdometerOverride) {
      return;
    }
    const resolvedFuel = isCustomFuel ? customFuel.trim() || 'Custom' : fuelType;
    if (totalPaid <= 0 || litersNum <= 0) return;

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const details: RefuelDetails = {
        fuelType: resolvedFuel,
        pricePerLiter,
        liters: Number(litersNum.toFixed(2)),
        previousOdometer,
        isFullTank,
        ...preview,
      };
      const entry: LogEntry = {
        id: editingLog?.id ?? crypto.randomUUID(),
        vehicleId: vehicle.id,
        category: 'refuel',
        date,
        odometer: currentOdometer,
        totalCost: totalPaid,
        notes: notes.trim() || undefined,
        receiptPhotoDataUrl,
        details,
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
      {/* Fuel Type Chips */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            Fuel Type ({vehicleFuelCategory === 'diesel' ? 'Diesel' : 'Gasoline'})
          </label>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {fuelPresets.map((preset) => {
            const active = !isCustomFuel && fuelType === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => handleSelectFuelPreset(preset)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {preset}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setIsCustomFuel(true)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
              isCustomFuel
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            Custom
          </button>
        </div>
        {isCustomFuel && (
          <input
            type="text"
            value={customFuel}
            onChange={(e) => setCustomFuel(e.target.value)}
            placeholder="e.g., Shell V-Power Nitro+"
            required
            className="mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        )}
      </div>

      {/* Price/L, Total Paid, Liters */}
      <div className="grid grid-cols-2 gap-2.5">
        <CurrencyInput
          id="refuel-total"
          label="Total Paid (IDR)"
          value={totalPaid}
          onChange={handleTotalPaidChange}
          placeholder="150.000"
          required
        />
        <CurrencyInput
          id="refuel-price"
          label="Price / Liter"
          value={pricePerLiter}
          onChange={handlePriceChange}
          placeholder="12.950"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label
            htmlFor="refuel-liters"
            className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
          >
            Liters (L)<span className="text-rose-500 ml-0.5">*</span>
          </label>
          <input
            id="refuel-liters"
            type="text"
            inputMode="decimal"
            value={litersStr}
            onChange={(e) => handleLitersChange(e.target.value)}
            placeholder="11.58"
            required
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex flex-col justify-end">
          <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 cursor-pointer">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Full Tank
            </span>
            <input
              type="checkbox"
              checked={isFullTank}
              onChange={(e) => setIsFullTank(e.target.checked)}
              className="h-4 w-4 accent-emerald-600 rounded"
            />
          </label>
        </div>
      </div>

      {/* Odometers */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label
            htmlFor="refuel-prev-odo"
            className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
          >
            Previous Odometer (km)
          </label>
          <input
            id="refuel-prev-odo"
            type="number"
            inputMode="numeric"
            min={0}
            value={previousOdometer}
            onChange={(e) => setPreviousOdometer(Number(e.target.value) || 0)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label
            htmlFor="refuel-curr-odo"
            className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
          >
            Current Odometer (km)<span className="text-rose-500 ml-0.5">*</span>
          </label>
          <input
            id="refuel-curr-odo"
            type="number"
            inputMode="numeric"
            min={0}
            value={currentOdometer}
            onChange={(e) => {
              setCurrentOdometer(Number(e.target.value) || 0);
              setConfirmOdometerOverride(false);
            }}
            required
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Odometer regression warning */}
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
            Yes, save with this odometer reading anyway
          </label>
        </div>
      )}

      {/* Live Auto-Calculations Preview */}
      {preview.distanceDriven && preview.distanceDriven > 0 ? (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3">
          <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 mb-1.5">
            <span className="flex items-center gap-1">
              <Fuel className="w-3.5 h-3.5" />
              Auto-Calculated Metrics
            </span>
            {!isFullTank && (
              <span className="rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 px-2 py-0.5 text-[10px]">
                Partial fill estimate
              </span>
            )}
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Distance</div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {formatNumber(preview.distanceDriven)} km
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Efficiency</div>
              <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                {formatKmPerLiter(preview.kmPerLiter)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Usage</div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {formatLitersPerKm(preview.litersPerKm)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Cost / km</div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {formatCostPerKm(preview.costPerKm)}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Date & Notes */}
      <div>
        <label htmlFor="refuel-date" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
          Date & Time
        </label>
        <input
          id="refuel-date"
          type="datetime-local"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
      </div>

      <div>
        <label htmlFor="refuel-notes" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
          Notes (Gas Station / Trip)
        </label>
        <input
          id="refuel-notes"
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g., Shell Simatupang"
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
          disabled={saving || (odoValidation.hasWarning && !confirmOdometerOverride)}
          className="flex-[2] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20"
        >
          {saving ? 'Saving...' : editingLog ? 'Update Refuel' : 'Save Refuel'}
        </button>
      </div>
    </form>
  );
}
