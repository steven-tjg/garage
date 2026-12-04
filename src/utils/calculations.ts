import type {
  ComputedReminder,
  LogEntry,
  RefuelDetails,
  ReminderStatus,
  Vehicle,
} from '../types/models';

export interface RefuelCalculationInput {
  pricePerLiter: number;
  totalPaid: number;
  liters: number;
  previousOdometer: number;
  currentOdometer: number;
  editedField: 'pricePerLiter' | 'totalPaid' | 'liters';
}

export interface RefuelCalculationResult {
  pricePerLiter: number;
  totalPaid: number;
  liters: number;
  distanceDriven?: number;
  kmPerLiter?: number;
  litersPerKm?: number;
  costPerKm?: number;
}

export function computeRefuelValues(input: RefuelCalculationInput): RefuelCalculationResult {
  let { pricePerLiter, totalPaid, liters } = input;

  if (input.editedField === 'totalPaid') {
    if (pricePerLiter > 0 && totalPaid > 0) {
      liters = Number((totalPaid / pricePerLiter).toFixed(2));
    } else if (liters > 0 && totalPaid > 0) {
      pricePerLiter = Math.round(totalPaid / liters);
    }
  } else if (input.editedField === 'liters') {
    if (pricePerLiter > 0 && liters > 0) {
      totalPaid = Math.round(liters * pricePerLiter);
    } else if (totalPaid > 0 && liters > 0) {
      pricePerLiter = Math.round(totalPaid / liters);
    }
  } else if (input.editedField === 'pricePerLiter') {
    if (pricePerLiter > 0 && totalPaid > 0) {
      liters = Number((totalPaid / pricePerLiter).toFixed(2));
    } else if (pricePerLiter > 0 && liters > 0) {
      totalPaid = Math.round(liters * pricePerLiter);
    }
  }

  const metrics = computeRefuelEfficiency(
    input.currentOdometer,
    input.previousOdometer,
    liters,
    totalPaid
  );

  return {
    pricePerLiter,
    totalPaid,
    liters,
    ...metrics,
  };
}

export function computeRefuelEfficiency(
  currentOdometer: number,
  previousOdometer: number,
  liters: number,
  totalPaid: number
): Pick<RefuelCalculationResult, 'distanceDriven' | 'kmPerLiter' | 'litersPerKm' | 'costPerKm'> {
  const distance = currentOdometer - previousOdometer;
  if (distance <= 0) {
    return {};
  }

  const result: Pick<
    RefuelCalculationResult,
    'distanceDriven' | 'kmPerLiter' | 'litersPerKm' | 'costPerKm'
  > = {
    distanceDriven: distance,
  };

  if (liters > 0) {
    result.kmPerLiter = Number((distance / liters).toFixed(2));
    result.litersPerKm = Number((liters / distance).toFixed(4));
  }

  if (totalPaid > 0) {
    result.costPerKm = Math.round(totalPaid / distance);
  }

  return result;
}

export function getLatestRefuelOdometer(logs: LogEntry[], vehicleId: string, fallback: number): number {
  const refuels = logs
    .filter((l) => l.vehicleId === vehicleId && l.category === 'refuel')
    .sort((a, b) => b.date.localeCompare(a.date) || b.odometer - a.odometer);
  return refuels[0]?.odometer ?? fallback;
}

export function getLatestFuelPrice(logs: LogEntry[], vehicleId: string, fuelType?: string): number {
  const refuels = logs
    .filter((l) => l.vehicleId === vehicleId && l.category === 'refuel')
    .sort((a, b) => b.date.localeCompare(a.date));

  if (fuelType) {
    const match = refuels.find((r) => (r.details as RefuelDetails).fuelType === fuelType);
    if (match) return (match.details as RefuelDetails).pricePerLiter;
  }

  if (refuels[0]) {
    return (refuels[0].details as RefuelDetails).pricePerLiter;
  }

  // Reasonable Indonesian Pertamina defaults when no prior log exists
  switch (fuelType) {
    case 'Pertalite (RON 90)':
    case 'RON 90':
      return 10000;
    case 'Pertamax (RON 92)':
    case 'RON 92':
      return 12100;
    case 'Pertamax Green (RON 95)':
    case 'RON 95':
      return 13400;
    case 'Pertamax Turbo (RON 98)':
    case 'RON 98':
      return 13700;
    case 'Solar (CN 48)':
      return 6800;
    case 'Dexlite (CN 51)':
      return 13400;
    case 'Pertamina Dex (CN 53)':
    case 'Diesel':
      return 13800;
    default:
      return 12100;
  }
}

export function diffDaysFromToday(targetDateStr: string, today: Date = new Date()): number {
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = targetDateStr.slice(0, 10).split('-').map(Number);
  const target = new Date(y, (m || 1) - 1, d || 1);
  return Math.round((target.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
}

export function evaluateReminderStatus(
  vehicle: Vehicle,
  nextOdometer?: number,
  nextDate?: string,
  dateWarnDays = 7,
  today: Date = new Date()
): { status: ReminderStatus; remainingKm?: number; remainingDays?: number } {
  const kmSoonThreshold = vehicle.type === 'car' ? 500 : 250;
  let remainingKm: number | undefined;
  let remainingDays: number | undefined;
  let status: ReminderStatus = 'ok';

  if (typeof nextOdometer === 'number' && nextOdometer > 0) {
    remainingKm = nextOdometer - vehicle.currentOdometer;
    if (remainingKm <= 0) {
      status = 'overdue';
    } else if (remainingKm <= kmSoonThreshold) {
      status = 'due_soon';
    }
  }

  if (nextDate) {
    remainingDays = diffDaysFromToday(nextDate, today);
    if (remainingDays < 0) {
      status = 'overdue';
    } else if (remainingDays <= dateWarnDays && status !== 'overdue') {
      status = 'due_soon';
    }
  }

  return { status, remainingKm, remainingDays };
}

export function computeVehicleReminders(
  vehicles: Vehicle[],
  logs: LogEntry[],
  today: Date = new Date()
): ComputedReminder[] {
  const reminders: ComputedReminder[] = [];

  for (const vehicle of vehicles) {
    const vehicleLogs = logs
      .filter((l) => l.vehicleId === vehicle.id)
      .sort((a, b) => b.date.localeCompare(a.date));

    // Take the latest log with a reminder per category (oil, tire, battery, service)
    const latestByCategory = new Map<string, LogEntry>();
    for (const log of vehicleLogs) {
      if (log.reminder && (log.reminder.nextOdometer || log.reminder.nextDate)) {
        if (!latestByCategory.has(log.category)) {
          latestByCategory.set(log.category, log);
        }
      }
    }

    for (const log of latestByCategory.values()) {
      if (!log.reminder) continue;
      const warnDays = log.category === 'battery' ? 30 : 7;
      const evalRes = evaluateReminderStatus(
        vehicle,
        log.reminder.nextOdometer,
        log.reminder.nextDate,
        warnDays,
        today
      );

      const parts: string[] = [];
      if (evalRes.remainingKm !== undefined) {
        parts.push(
          evalRes.remainingKm <= 0
            ? `Overdue by ${Math.abs(evalRes.remainingKm).toLocaleString('id-ID')} km`
            : `${evalRes.remainingKm.toLocaleString('id-ID')} km left`
        );
      }
      if (evalRes.remainingDays !== undefined) {
        parts.push(
          evalRes.remainingDays < 0
            ? `Overdue by ${Math.abs(evalRes.remainingDays)} days`
            : evalRes.remainingDays === 0
              ? 'Due today'
              : `${evalRes.remainingDays} days left`
        );
      }

      reminders.push({
        id: `log-${log.id}`,
        vehicleId: vehicle.id,
        vehicleName: vehicle.name,
        vehicleType: vehicle.type,
        category: log.category,
        title: log.reminder.label,
        subtitle: parts.join(' • '),
        status: evalRes.status,
        nextOdometer: log.reminder.nextOdometer,
        remainingKm: evalRes.remainingKm,
        nextDate: log.reminder.nextDate,
        remainingDays: evalRes.remainingDays,
        sourceLogId: log.id,
      });
    }

    // Annual STNK Tax
    if (vehicle.stnkAnnualDueDate) {
      const evalRes = evaluateReminderStatus(vehicle, undefined, vehicle.stnkAnnualDueDate, 30, today);
      const d = evalRes.remainingDays ?? 0;
      reminders.push({
        id: `stnk-annual-${vehicle.id}`,
        vehicleId: vehicle.id,
        vehicleName: vehicle.name,
        vehicleType: vehicle.type,
        category: 'stnk_annual',
        title: 'Annual STNK Tax',
        subtitle:
          d < 0
            ? `Overdue by ${Math.abs(d)} days`
            : d === 0
              ? 'Due today'
              : `${d} days left (${vehicle.stnkAnnualDueDate})`,
        status: evalRes.status,
        nextDate: vehicle.stnkAnnualDueDate,
        remainingDays: d,
      });
    }

    // 5-Year Plate Renewal
    if (vehicle.stnkPlateRenewalDate) {
      const evalRes = evaluateReminderStatus(
        vehicle,
        undefined,
        vehicle.stnkPlateRenewalDate,
        45,
        today
      );
      const d = evalRes.remainingDays ?? 0;
      reminders.push({
        id: `stnk-plate-${vehicle.id}`,
        vehicleId: vehicle.id,
        vehicleName: vehicle.name,
        vehicleType: vehicle.type,
        category: 'stnk_plate',
        title: '5-Year Plate & STNK Renewal',
        subtitle:
          d < 0
            ? `Overdue by ${Math.abs(d)} days`
            : d === 0
              ? 'Due today'
              : `${d} days left (${vehicle.stnkPlateRenewalDate})`,
        status: evalRes.status,
        nextDate: vehicle.stnkPlateRenewalDate,
        remainingDays: d,
      });
    }
  }

  const rank: Record<ReminderStatus, number> = { overdue: 0, due_soon: 1, ok: 2 };
  return reminders.sort((a, b) => rank[a.status] - rank[b.status]);
}
