import { Bike, Car, Plus } from 'lucide-react';
import type { Vehicle } from '../../types/models';

interface VehicleSwitcherProps {
  vehicles: Vehicle[];
  activeVehicleId: string | null;
  onSelect: (id: string) => void;
  onAddVehicle: () => void;
}

export function VehicleSwitcher({
  vehicles,
  activeVehicleId,
  onSelect,
  onAddVehicle,
}: VehicleSwitcherProps) {
  if (vehicles.length === 0) {
    return (
      <button
        type="button"
        onClick={onAddVehicle}
        className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-500/50 bg-emerald-500/8 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
      >
        <Plus className="w-4 h-4" />
        Add Your First Vehicle
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
      {vehicles.map((v) => {
        const active = v.id === activeVehicleId;
        const Icon = v.type === 'car' ? Car : Bike;
        return (
          <button
            key={v.id}
            type="button"
            onClick={() => onSelect(v.id)}
            className={`shrink-0 flex items-center gap-2 rounded-xl px-3 py-1.5 text-left border transition-all ${
              active
                ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-500 shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            {v.photoDataUrl ? (
              <img
                src={v.photoDataUrl}
                alt={v.name}
                className="w-5 h-5 rounded-full object-cover shrink-0"
              />
            ) : (
              <Icon className="w-4 h-4 shrink-0" />
            )}
            <div className="leading-tight">
              <div className="text-xs font-semibold whitespace-nowrap">{v.name}</div>
              <div
                className={`text-[10px] ${
                  active ? 'text-slate-300 dark:text-emerald-100' : 'text-slate-400'
                }`}
              >
                {v.licensePlate}
              </div>
            </div>
          </button>
        );
      })}
      <button
        type="button"
        onClick={onAddVehicle}
        aria-label="Add Vehicle"
        className="shrink-0 p-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-emerald-500 hover:text-emerald-500"
      >
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
}
