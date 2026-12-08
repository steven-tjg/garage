import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Fuel } from 'lucide-react';
import type { LogEntry, RefuelDetails, Vehicle } from '../../types/models';
import {
  computeRefuelEfficiency,
  computeRefuelValues,
  getLatestFuelPrice,
  getLatestRefuelOdometer,
  getRecentCustomFuels,
  getRecentGasStations,
} from '../../utils/calculations';
import {
  getCustomFuelSuggestions,
  getFuelPresetsForCategory,
  inferFuelCategory,
} from '../../utils/fuels';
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

const CAR_AMOUNT_PRESETS = [50000, 100000, 150000, 200000, 300000];
const BIKE_AMOUNT_PRESETS = [20000, 30000, 50000, 75000, 100000];

interface RefuelFormProps {
  vehicle: Vehicle;
  logs: LogEntry[];
  editingLog?: LogEntry | null;
  prefillLog?: LogEntry | null;
  initialReceipt?: string;
  loadingReceipt?: boolean;
  onSave: (log: LogEntry, receiptOverride?: string | null) => Promise<void>;
  onCancel: () => void;
}

export function RefuelForm({
  vehicle,
  logs,
  editingLog,
  prefillLog,
  initialReceipt,
  loadingReceipt = false,
  onSave,
  onCancel,
}: RefuelFormProps) {
  const sourceLog = editingLog ?? (prefillLog?.category === 'refuel' ? prefillLog : null);
  const existing = sourceLog?.category === 'refuel' ? (sourceLog.details as RefuelDetails) : null;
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
  const [totalPaid, setTotalPaid] = useState<number>(sourceLog?.totalCost ?? 0);
  const [litersStr, setLitersStr] = useState<string>(
    existing?.liters ? String(existing.liters) : ''
  );

  const initialPrevOdo =
    editingLog && existing
      ? existing.previousOdometer
      : getLatestRefuelOdometer(logs, vehicle.id, vehicle.currentOdometer);
  const [previousOdometer, setPreviousOdometer] = useState<number>(initialPrevOdo);
  const [currentOdometer, setCurrentOdometer] = useState<number>(
    editingLog?.odometer ?? vehicle.currentOdometer
  );
  const [odoInputMode, setOdoInputMode] = useState<'odometer' | 'trip'>('odometer');
  const [tripKmStr, setTripKmStr] = useState<string>(() => {
    const diff = (editingLog?.odometer ?? vehicle.currentOdometer) - initialPrevOdo;
    return diff > 0 ? String(diff) : '';
  });

  const [isFullTank, setIsFullTank] = useState<boolean>(existing?.isFullTank ?? true);
  const [notes, setNotes] = useState<string>(sourceLog?.notes ?? '');
  const [receiptPhotoDataUrl, setReceiptPhotoDataUrl] = useState<string | undefined>(
    initialReceipt ?? editingLog?.receiptPhotoDataUrl
  );
  const [receiptTouched, setReceiptTouched] = useState(false);

  useEffect(() => {
    if (!receiptTouched) {
      setReceiptPhotoDataUrl(initialReceipt ?? editingLog?.receiptPhotoDataUrl);
    }
  }, [initialReceipt, editingLog?.receiptPhotoDataUrl, receiptTouched]);
  const [confirmOdometerOverride, setConfirmOdometerOverride] = useState<boolean>(false);
  const [saving, setSaving] = useState(false);

  const litersNum = Number.parseFloat(litersStr.replace(',', '.')) || 0;
  const amountPresets = vehicle.type === 'car' ? CAR_AMOUNT_PRESETS : BIKE_AMOUNT_PRESETS;

  const customFuelChips = useMemo(() => {
    const recent = getRecentCustomFuels(logs, vehicle.id, fuelPresets);
    const defaults = getCustomFuelSuggestions(vehicleFuelCategory);
    return Array.from(new Set([...recent, ...defaults]));
  }, [logs, vehicle.id, fuelPresets, vehicleFuelCategory]);

  const recentStations = useMemo(
    () => getRecentGasStations(logs, vehicle.id),
    [logs, vehicle.id]
  );

  const applyFuelSuggestionPrice = (selectedFuel: string) => {
    if (editingLog) return;
    const suggested = getLatestFuelPrice(logs, vehicle.id, selectedFuel);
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
  };

  const handleSelectFuelPreset = (preset: string) => {
    setIsCustomFuel(false);
    setFuelType(preset);
    applyFuelSuggestionPrice(preset);
  };

  const handleSelectCustomFuelChip = (name: string) => {
    setIsCustomFuel(true);
    setCustomFuel(name);
    applyFuelSuggestionPrice(name);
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

  const handleSwitchOdoMode = (nextMode: 'odometer' | 'trip') => {
    setOdoInputMode(nextMode);
    if (nextMode === 'trip') {
      const diff = currentOdometer - previousOdometer;
      setTripKmStr(diff > 0 ? String(diff) : '');
    }
  };

  const handlePrevOdoChange = (val: number) => {
    setPreviousOdometer(val);
    if (odoInputMode === 'trip') {
      const trip = Number.parseFloat(tripKmStr.replace(',', '.')) || 0;
      setCurrentOdometer(Math.round(val + trip));
    }
  };

  const handleTripChange = (raw: string) => {
    setTripKmStr(raw);
    const trip = Math.max(0, Number.parseFloat(raw.replace(',', '.')) || 0);
    setCurrentOdometer(Math.round(previousOdometer + trip));
    setConfirmOdometerOverride(false);
  };

  const preview = useMemo(
    () => computeRefuelEfficiency(currentOdometer, previousOdometer, litersNum, totalPaid),
    [currentOdometer, previousOdometer, litersNum, totalPaid]
  );

  const odoValidation = validateOdometerReading(
    currentOdometer,
    previousOdometer,
    'previous odometer'
  );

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
        hasReceipt: receiptTouched
          ? Boolean(receiptPhotoDataUrl)
          : Boolean(editingLog?.hasReceipt || receiptPhotoDataUrl),
        details,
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
          <div className="mt-2 space-y-1.5">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {customFuelChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleSelectCustomFuelChip(chip)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold border ${
                    customFuel === chip
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={customFuel}
              onChange={(e) => setCustomFuel(e.target.value)}
              placeholder="e.g., Shell V-Power Nitro+"
              required
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        )}
      </div>

      {/* Price/L, Total Paid, Quick Amount Chips */}
      <div className="space-y-2">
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
            placeholder="12.100"
            required
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {amountPresets.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => handleTotalPaidChange(amt)}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                totalPaid === amt
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/50'
              }`}
            >
              {amt / 1000}rb
            </button>
          ))}
        </div>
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

      {/* Odometers with Odometer / +Trip km mode toggle */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Distance / Odometer
          </span>
          <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5 text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => handleSwitchOdoMode('odometer')}
              className={`px-2 py-0.5 rounded-md transition-colors ${
                odoInputMode === 'odometer'
                  ? 'bg-white dark:bg-slate-950 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Odometer
            </button>
            <button
              type="button"
              onClick={() => handleSwitchOdoMode('trip')}
              className={`px-2 py-0.5 rounded-md transition-colors ${
                odoInputMode === 'trip'
                  ? 'bg-white dark:bg-slate-950 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              + Trip km
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="refuel-prev-odo"
              className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
            >
              Previous Odometer (km)
            </label>
            <input
              id="refuel-prev-odo"
              type="number"
              inputMode="numeric"
              min={0}
              value={previousOdometer}
              onChange={(e) => handlePrevOdoChange(Number(e.target.value) || 0)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {odoInputMode === 'odometer' ? (
            <div>
              <label
                htmlFor="refuel-curr-odo"
                className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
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
          ) : (
            <div>
              <label
                htmlFor="refuel-trip-km"
                className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
              >
                Trip Distance (km)
              </label>
              <input
                id="refuel-trip-km"
                type="text"
                inputMode="decimal"
                value={tripKmStr}
                onChange={(e) => handleTripChange(e.target.value)}
                placeholder="e.g., 320"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <p className="mt-0.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                New odo: {formatNumber(currentOdometer)} km
              </p>
            </div>
          )}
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
                Partial fill (combines at next full tank)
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
        <label
          htmlFor="refuel-date"
          className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
        >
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
        <label
          htmlFor="refuel-notes"
          className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
        >
          Notes (Gas Station / Trip)
        </label>
        <input
          id="refuel-notes"
          type="text"
          list="recent-gas-stations"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g., Shell Simatupang"
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        {recentStations.length > 0 && (
          <datalist id="recent-gas-stations">
            {recentStations.map((st) => (
              <option key={st} value={st} />
            ))}
          </datalist>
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
          className="flex-[2] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20"
        >
          {saving ? 'Saving...' : editingLog ? 'Update Refuel' : 'Save Refuel'}
        </button>
      </div>
    </form>
  );
}
