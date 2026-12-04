import {
  BatteryCharging,
  CalendarClock,
  Disc3,
  Droplets,
  Fuel,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import type { LogCategory } from '../../types/models';

export const CATEGORY_META: Record<
  LogCategory,
  {
    label: string;
    shortLabel: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    chartColor: string;
  }
> = {
  refuel: {
    label: 'Refuel',
    shortLabel: 'Refuel',
    bgClass: 'bg-emerald-500/12 dark:bg-emerald-500/20',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    borderClass: 'border-emerald-500/30',
    chartColor: '#10b981',
  },
  oil: {
    label: 'Oil Change',
    shortLabel: 'Oil',
    bgClass: 'bg-amber-500/12 dark:bg-amber-500/20',
    textClass: 'text-amber-600 dark:text-amber-400',
    borderClass: 'border-amber-500/30',
    chartColor: '#f59e0b',
  },
  tire: {
    label: 'Tire & Nitrogen',
    shortLabel: 'Tire / N2',
    bgClass: 'bg-sky-500/12 dark:bg-sky-500/20',
    textClass: 'text-sky-600 dark:text-sky-400',
    borderClass: 'border-sky-500/30',
    chartColor: '#0ea5e9',
  },
  battery: {
    label: 'Battery',
    shortLabel: 'Battery',
    bgClass: 'bg-rose-500/12 dark:bg-rose-500/20',
    textClass: 'text-rose-600 dark:text-rose-400',
    borderClass: 'border-rose-500/30',
    chartColor: '#f43f5e',
  },
  service: {
    label: 'Service',
    shortLabel: 'Service',
    bgClass: 'bg-violet-500/12 dark:bg-violet-500/20',
    textClass: 'text-violet-600 dark:text-violet-400',
    borderClass: 'border-violet-500/30',
    chartColor: '#8b5cf6',
  },
};

export function CategoryIcon({
  category,
  className = 'w-5 h-5',
}: {
  category: LogCategory | 'stnk_annual' | 'stnk_plate';
  className?: string;
}) {
  switch (category) {
    case 'refuel':
      return <Fuel className={className} />;
    case 'oil':
      return <Droplets className={className} />;
    case 'tire':
      return <Disc3 className={className} />;
    case 'battery':
      return <BatteryCharging className={className} />;
    case 'service':
      return <Wrench className={className} />;
    case 'stnk_annual':
      return <CalendarClock className={className} />;
    case 'stnk_plate':
      return <ShieldAlert className={className} />;
  }
}
