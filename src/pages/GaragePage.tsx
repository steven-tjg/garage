import { useRef, useState, type FormEvent } from 'react';
import {
  Bike,
  CalendarClock,
  Camera,
  Car,
  Pencil,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import type { FuelCategory, FuelType, Vehicle, VehicleType } from '../types/models';
import { formatOdometer } from '../utils/format';
import { getFuelPresetsForCategory, inferFuelCategory } from '../utils/fuels';
import { compressImageFile } from '../utils/imageCompression';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface GaragePageProps {
  vehicles: Vehicle[];
  activeVehicleId: string | null;
  onSelectVehicle: (id: string) => void;
  onSaveVehicle: (vehicle: Vehicle) => Promise<void>;
  onDeleteVehicle: (id: string) => Promise<void>;
  onOpenSettings: () => void;
  openCreateInitially?: boolean;
  onResetCreateInitially?: () => void;
}

export function GaragePage({
  vehicles,
  activeVehicleId,
  onSelectVehicle,
  onSaveVehicle,
  onDeleteVehicle,
  onOpenSettings,
  openCreateInitially = false,
  onResetCreateInitially,
}: GaragePageProps) {
  const [formOpen, setFormOpen] = useState(openCreateInitially);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Form state
  const [type, setType] = useState<VehicleType>('car');
  const [name, setName] = useState('');
  const [licensePlate, setLicensePlate] = useState('');
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [currentOdometer, setCurrentOdometer] = useState<number>(0);
  const [fuelCategory, setFuelCategory] = useState<FuelCategory>('gasoline');
  const [defaultFuelType, setDefaultFuelType] = useState<FuelType>('Pertamax (RON 92)');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [stnkAnnualDueDate, setStnkAnnualDueDate] = useState('');
  const [stnkPlateRenewalDate, setStnkPlateRenewalDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const openAdd = () => {
    setEditing(null);
    setType('car');
    setName('');
    setLicensePlate('');
    setYear(new Date().getFullYear());
    setCurrentOdometer(0);
    setFuelCategory('gasoline');
    setDefaultFuelType('Pertamax (RON 92)');
    setPhotoDataUrl(undefined);
    setStnkAnnualDueDate('');
    setStnkPlateRenewalDate('');
    setFormOpen(true);
  };

  const openEdit = (v: Vehicle) => {
    setEditing(v);
    setType(v.type);
    setName(v.name);
    setLicensePlate(v.licensePlate);
    setYear(v.year);
    setCurrentOdometer(v.currentOdometer);
    const inferredCategory = inferFuelCategory(v.fuelCategory, v.defaultFuelType);
    setFuelCategory(inferredCategory);
    setDefaultFuelType(v.defaultFuelType);
    setPhotoDataUrl(v.photoDataUrl);
    setStnkAnnualDueDate(v.stnkAnnualDueDate ?? '');
    setStnkPlateRenewalDate(v.stnkPlateRenewalDate ?? '');
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    onResetCreateInitially?.();
  };

  useModalBehavior(formOpen, closeForm);

  const handlePhotoUpload = async (file?: File) => {
    if (!file) return;
    setPhotoError(null);
    setPhotoUploading(true);
    try {
      const compressed = await compressImageFile(file, 640, 0.72);
      setPhotoDataUrl(compressed);
    } catch {
      setPhotoError('Could not process vehicle photo. Please try another image.');
    } finally {
      setPhotoUploading(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !licensePlate.trim()) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const vehicle: Vehicle = {
        id: editing?.id ?? crypto.randomUUID(),
        type,
        name: name.trim(),
        licensePlate: licensePlate.trim().toUpperCase(),
        year,
        currentOdometer,
        fuelCategory,
        defaultFuelType,
        avatarIcon: type,
        photoDataUrl,
        stnkAnnualDueDate: stnkAnnualDueDate || undefined,
        stnkPlateRenewalDate: stnkPlateRenewalDate || undefined,
        isSample: editing?.isSample ?? false,
        createdAt: editing?.createdAt ?? now,
        updatedAt: now,
      };
      await onSaveVehicle(vehicle);
      onSelectVehicle(vehicle.id);
      closeForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">My Garage</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage cars, motorbikes & STNK dates
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-2 text-xs font-bold text-white shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Vehicle
          </button>
        </div>
      </div>

      {vehicles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Your garage is empty. Add a car or motorbike to get started.
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
          >
            Add First Vehicle
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {vehicles.map((v) => {
            const Icon = v.type === 'car' ? Car : Bike;
            const isActive = v.id === activeVehicleId;
            return (
              <div
                key={v.id}
                onClick={() => onSelectVehicle(v.id)}
                className={`rounded-2xl border p-4 cursor-pointer transition-all ${
                  isActive
                    ? 'border-emerald-500 bg-emerald-500/5 dark:bg-emerald-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {v.photoDataUrl ? (
                      <img
                        src={v.photoDataUrl}
                        alt={v.name}
                        className="w-12 h-12 rounded-2xl object-cover border border-slate-200 dark:border-slate-700"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200">
                        <Icon className="w-6 h-6" />
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {v.name}
                        </h3>
                        {isActive && (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {v.licensePlate} • {v.year} •{' '}
                        {inferFuelCategory(v.fuelCategory, v.defaultFuelType) === 'diesel'
                          ? 'Diesel'
                          : 'Gasoline'}{' '}
                        • {v.defaultFuelType}
                      </p>
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
                        {formatOdometer(v.currentOdometer)}
                      </p>
                    </div>
                  </div>
                </div>

                {(v.stnkAnnualDueDate || v.stnkPlateRenewalDate) && (
                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                    {v.stnkAnnualDueDate && (
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="w-3.5 h-3.5 text-emerald-500" />
                        STNK Tax: {v.stnkAnnualDueDate}
                      </span>
                    )}
                    {v.stnkPlateRenewalDate && (
                      <span>5-Yr Plate: {v.stnkPlateRenewalDate}</span>
                    )}
                  </div>
                )}

                <div
                  className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => openEdit(v)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingId(v.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Vehicle Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs"
          onClick={closeForm}
        >
          <div
            className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-slate-50 dark:bg-slate-950 border-t sm:border border-slate-200 dark:border-slate-800 p-4 pb-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editing ? 'Edit Vehicle' : 'Add Vehicle'}
              </h3>
              <button
                type="button"
                onClick={closeForm}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Type */}
              <div className="grid grid-cols-2 gap-2">
                {(['car', 'motorbike'] as VehicleType[]).map((vt) => {
                  const Icon = vt === 'car' ? Car : Bike;
                  const active = type === vt;
                  return (
                    <button
                      key={vt}
                      type="button"
                      onClick={() => setType(vt)}
                      className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold border ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {vt === 'car' ? 'Car' : 'Motorbike'}
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Name / Model<span className="text-rose-500 ml-0.5">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Honda HR-V / Yamaha NMAX"
                  required
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    License Plate<span className="text-rose-500 ml-0.5">*</span>
                  </label>
                  <input
                    type="text"
                    value={licensePlate}
                    onChange={(e) => setLicensePlate(e.target.value)}
                    placeholder="B 1234 ABC"
                    required
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm uppercase font-semibold text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Year
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1960}
                    max={2100}
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value) || new Date().getFullYear())}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Current Odometer (km)
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={currentOdometer}
                    onChange={(e) => setCurrentOdometer(Number(e.target.value) || 0)}
                    required
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Engine Fuel
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['gasoline', 'diesel'] as FuelCategory[]).map((fc) => (
                      <button
                        key={fc}
                        type="button"
                        onClick={() => {
                          setFuelCategory(fc);
                          const presets = getFuelPresetsForCategory(fc);
                          setDefaultFuelType(presets[1] ?? presets[0]);
                        }}
                        className={`rounded-xl py-2.5 text-xs font-bold border transition-colors ${
                          fuelCategory === fc
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {fc === 'gasoline' ? 'Gasoline' : 'Diesel'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Default Fuel Type
                </label>
                <select
                  value={defaultFuelType}
                  onChange={(e) => setDefaultFuelType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  {getFuelPresetsForCategory(fuelCategory).map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                  {!getFuelPresetsForCategory(fuelCategory).includes(defaultFuelType) && (
                    <option value={defaultFuelType}>{defaultFuelType}</option>
                  )}
                </select>
              </div>

              {/* STNK Dates */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2.5">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-emerald-500" />
                  STNK & Tax Tracker (Optional)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                      Annual STNK Tax Due
                    </label>
                    <input
                      type="date"
                      value={stnkAnnualDueDate}
                      onChange={(e) => setStnkAnnualDueDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                      5-Year Plate Renewal
                    </label>
                    <input
                      type="date"
                      value={stnkPlateRenewalDate}
                      onChange={(e) => setStnkPlateRenewalDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Optional vehicle photo */}
              <div>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                />
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={photoUploading}
                    onClick={() => photoInputRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 disabled:opacity-60"
                  >
                    <Camera className="w-4 h-4 text-emerald-500" />
                    {photoUploading
                      ? 'Compressing photo...'
                      : photoDataUrl
                        ? 'Change Vehicle Photo'
                        : 'Add Vehicle Photo (Optional)'}
                  </button>
                  {photoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setPhotoDataUrl(undefined)}
                      className="text-xs font-semibold text-rose-500 px-2"
                    >
                      Remove
                    </button>
                  )}
                </div>
                {photoError && <p className="mt-1 text-xs text-rose-500">{photoError}</p>}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeForm}
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-[2] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 py-3 text-sm font-bold text-white"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Vehicle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingId)}
        title="Delete Vehicle"
        message="Deleting this vehicle will also delete all of its fuel and maintenance logs. This cannot be undone."
        confirmLabel="Delete Vehicle"
        destructive
        onCancel={() => setDeletingId(null)}
        onConfirm={async () => {
          if (deletingId) {
            await onDeleteVehicle(deletingId);
            setDeletingId(null);
          }
        }}
      />
    </div>
  );
}
