import type {
  BatteryDetails,
  ComputedReminder,
  LogCategory,
  LogEntry,
  OilChangeDetails,
  RefuelDetails,
  ReminderStatus,
  ServiceDetails,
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

export interface FullToFullPoint {
  id: string;
  log: LogEntry;
  date: string;
  fuelType: string;
  pricePerLiter: number;
  liters: number;
  totalCost: number;
  distanceDriven: number;
  kmPerLiter: number;
  litersPerKm: number;
  costPerKm: number;
  aggregatedCount: number;
  isEstimate: boolean;
}

export function computeFullToFullRefuelSeries(refuelLogs: LogEntry[]): FullToFullPoint[] {
  const byVehicle = new Map<string, LogEntry[]>();
  for (const log of refuelLogs) {
    if (log.category !== 'refuel') continue;
    const list = byVehicle.get(log.vehicleId) ?? [];
    list.push(log);
    byVehicle.set(log.vehicleId, list);
  }

  const results: FullToFullPoint[] = [];

  for (const vehicleRefuels of byVehicle.values()) {
    const sorted = vehicleRefuels
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date) || a.odometer - b.odometer);

    const vehiclePoints: FullToFullPoint[] = [];
    let lastFullOdometer: number | null = null;
    let pendingLiters = 0;
    let pendingCost = 0;
    let pendingCount = 0;
    let pendingStartOdometer: number | null = null;

    for (const log of sorted) {
      const d = log.details as RefuelDetails;
      const isFull = d.isFullTank !== false;

      if (!isFull) {
        if (pendingCount === 0 && d.previousOdometer > 0) {
          pendingStartOdometer = d.previousOdometer;
        }
        pendingLiters += d.liters || 0;
        pendingCost += log.totalCost || 0;
        pendingCount += 1;
        continue;
      }

      const startOdo =
        pendingCount > 0
          ? (lastFullOdometer ?? pendingStartOdometer ?? d.previousOdometer)
          : d.previousOdometer > 0
            ? d.previousOdometer
            : (lastFullOdometer ?? 0);

      const combinedLiters = Number((pendingLiters + (d.liters || 0)).toFixed(2));
      const combinedCost = pendingCost + (log.totalCost || 0);
      const distance = startOdo > 0 ? log.odometer - startOdo : 0;

      if (distance > 0 && combinedLiters > 0) {
        vehiclePoints.push({
          id: log.id,
          log,
          date: log.date,
          fuelType: d.fuelType,
          pricePerLiter: d.pricePerLiter,
          liters: combinedLiters,
          totalCost: combinedCost,
          distanceDriven: distance,
          kmPerLiter: Number((distance / combinedLiters).toFixed(2)),
          litersPerKm: Number((combinedLiters / distance).toFixed(4)),
          costPerKm: combinedCost > 0 ? Math.round(combinedCost / distance) : 0,
          aggregatedCount: pendingCount + 1,
          isEstimate: false,
        });
      }

      lastFullOdometer = log.odometer;
      pendingLiters = 0;
      pendingCost = 0;
      pendingCount = 0;
      pendingStartOdometer = null;
    }

    // Fallback when a vehicle has only partial fills and no full-tank data yet
    if (vehiclePoints.length === 0) {
      for (const log of sorted) {
        const d = log.details as RefuelDetails;
        if (d.distanceDriven && d.distanceDriven > 0 && d.liters > 0 && d.kmPerLiter) {
          vehiclePoints.push({
            id: log.id,
            log,
            date: log.date,
            fuelType: d.fuelType,
            pricePerLiter: d.pricePerLiter,
            liters: d.liters,
            totalCost: log.totalCost,
            distanceDriven: d.distanceDriven,
            kmPerLiter: d.kmPerLiter,
            litersPerKm: d.litersPerKm ?? Number((d.liters / d.distanceDriven).toFixed(4)),
            costPerKm: d.costPerKm ?? Math.round(log.totalCost / d.distanceDriven),
            aggregatedCount: 1,
            isEstimate: true,
          });
        }
      }
    }

    results.push(...vehiclePoints);
  }

  return results.sort((a, b) => a.date.localeCompare(b.date) || a.log.odometer - b.log.odometer);
}

export function reconcileVehicleOdometer(
  vehicle: Vehicle,
  previousLog: LogEntry | null,
  nextLog: LogEntry | null,
  allVehicleLogs: LogEntry[]
): number | null {
  // New log created
  if (!previousLog && nextLog) {
    return nextLog.odometer > vehicle.currentOdometer ? nextLog.odometer : null;
  }

  const otherLogs = allVehicleLogs.filter(
    (l) => l.vehicleId === vehicle.id && l.id !== previousLog?.id && l.id !== nextLog?.id
  );

  // Log edited
  if (previousLog && nextLog) {
    if (nextLog.odometer > vehicle.currentOdometer) {
      return nextLog.odometer;
    }
    if (previousLog.odometer === vehicle.currentOdometer && nextLog.odometer < previousLog.odometer) {
      const maxRemaining = otherLogs.reduce((m, l) => Math.max(m, l.odometer), nextLog.odometer);
      return maxRemaining !== vehicle.currentOdometer ? maxRemaining : null;
    }
    return null;
  }

  // Log deleted
  if (previousLog && !nextLog) {
    if (previousLog.odometer === vehicle.currentOdometer && otherLogs.length > 0) {
      const maxRemaining = otherLogs.reduce((m, l) => Math.max(m, l.odometer), 0);
      return maxRemaining !== vehicle.currentOdometer ? maxRemaining : null;
    }
    return null;
  }

  return null;
}

export function getLastLogByCategory(
  logs: LogEntry[],
  vehicleId: string,
  category: LogCategory
): LogEntry | undefined {
  return logs
    .filter((l) => l.vehicleId === vehicleId && l.category === category)
    .sort((a, b) => b.date.localeCompare(a.date) || b.odometer - a.odometer)[0];
}

export function getRecentWorkshops(logs: LogEntry[], vehicleId?: string, limit = 6): string[] {
  const seen = new Set<string>();
  const sorted = logs
    .filter((l) => (!vehicleId || l.vehicleId === vehicleId) && (l.category === 'oil' || l.category === 'battery' || l.category === 'service'))
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const log of sorted) {
    const ws = (log.details as OilChangeDetails | BatteryDetails | ServiceDetails).workshopName?.trim();
    if (ws) {
      seen.add(ws);
      if (seen.size >= limit) break;
    }
  }
  return Array.from(seen);
}

export function getRecentGasStations(logs: LogEntry[], vehicleId?: string, limit = 6): string[] {
  const seen = new Set<string>();
  const sorted = logs
    .filter((l) => (!vehicleId || l.vehicleId === vehicleId) && l.category === 'refuel')
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const log of sorted) {
    const note = log.notes?.trim();
    if (note && note.length <= 40) {
      seen.add(note);
      if (seen.size >= limit) break;
    }
  }
  return Array.from(seen);
}

export function getRecentCustomFuels(
  logs: LogEntry[],
  vehicleId: string,
  presets: string[]
): string[] {
  const presetSet = new Set(presets);
  const seen = new Set<string>();
  const sorted = logs
    .filter((l) => l.vehicleId === vehicleId && l.category === 'refuel')
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const log of sorted) {
    const ft = (log.details as RefuelDetails).fuelType?.trim();
    if (ft && !presetSet.has(ft)) {
      seen.add(ft);
    }
  }
  return Array.from(seen);
}
