import { describe, expect, it } from 'vitest';
import {
  computeFullToFullRefuelSeries,
  computeRefuelEfficiency,
  computeRefuelValues,
  computeVehicleReminders,
  evaluateReminderStatus,
  getLatestFuelPrice,
  reconcileVehicleOdometer,
} from '../calculations';
import { getFuelPresetsForCategory, inferFuelCategory } from '../fuels';
import {
  addYearsToDateStr,
  formatCostPerKm,
  formatIDR,
  formatKmPerLiter,
  formatLitersPerKm,
  formatRelativeDaysAgo,
  getCurrentMonthKey,
} from '../format';
import { validateOdometerReading } from '../validation';
import { parseBackupJson, serializeBackup, createBackupPayload } from '../../services/backup';
import { buildLogsCsv, escapeCsvCell } from '../../services/exportCsv';
import { buildSampleDataset } from '../../services/seed';
import type { LogEntry, Vehicle } from '../../types/models';

describe('IDR and metric formatting', () => {
  it('formats IDR with dot thousand separators', () => {
    expect(formatIDR(150000)).toBe('Rp 150.000');
    expect(formatIDR(12950)).toBe('Rp 12.950');
    expect(formatIDR(0)).toBe('Rp 0');
  });

  it('formats fuel efficiency and cost per km', () => {
    expect(formatKmPerLiter(14.74)).toBe('14.7 km/L');
    expect(formatLitersPerKm(0.0679)).toBe('0.068 L/km');
    expect(formatCostPerKm(879)).toBe('Rp 879/km');
    expect(formatKmPerLiter(undefined)).toBe('—');
  });
});

describe('Refuel auto-calculations', () => {
  it('calculates liters when Total Paid and Price/L are provided', () => {
    const res = computeRefuelValues({
      pricePerLiter: 12950,
      totalPaid: 259000,
      liters: 0,
      previousOdometer: 34000,
      currentOdometer: 34300,
      editedField: 'totalPaid',
    });
    expect(res.liters).toBe(20);
    expect(res.distanceDriven).toBe(300);
    expect(res.kmPerLiter).toBe(15);
    expect(res.litersPerKm).toBeCloseTo(0.0667, 3);
    expect(res.costPerKm).toBe(863);
  });

  it('calculates totalPaid when Liters and Price/L are provided', () => {
    const res = computeRefuelValues({
      pricePerLiter: 13500,
      totalPaid: 0,
      liters: 10,
      previousOdometer: 1000,
      currentOdometer: 1400,
      editedField: 'liters',
    });
    expect(res.totalPaid).toBe(135000);
    expect(res.kmPerLiter).toBe(40);
  });

  it('omits efficiency metrics when distance is zero or negative', () => {
    const eff = computeRefuelEfficiency(1000, 1200, 10, 130000);
    expect(eff.distanceDriven).toBeUndefined();
    expect(eff.kmPerLiter).toBeUndefined();
  });
});

describe('Odometer validation', () => {
  it('warns when current odometer is lower than previous odometer', () => {
    const res = validateOdometerReading(9500, 10000);
    expect(res.hasWarning).toBe(true);
    expect(res.warningMessage).toContain('lower than');
  });

  it('passes when current odometer is >= previous odometer', () => {
    expect(validateOdometerReading(10500, 10000).hasWarning).toBe(false);
  });
});

describe('Maintenance, Battery, and STNK reminders', () => {
  const baseCar: Vehicle = {
    id: 'v1',
    type: 'car',
    name: 'Test Car',
    licensePlate: 'B 1234 XY',
    year: 2022,
    currentOdometer: 34800,
    defaultFuelType: 'RON 92',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  it('marks odometer reminders due_soon within 500 km for car and overdue at/past target', () => {
    const today = new Date('2026-12-04T09:00:00');
    expect(evaluateReminderStatus(baseCar, 35000, undefined, 7, today).status).toBe('due_soon');
    expect(evaluateReminderStatus(baseCar, 34500, undefined, 7, today).status).toBe('overdue');
    expect(evaluateReminderStatus(baseCar, 38000, undefined, 7, today).status).toBe('ok');
  });

  it('computes battery, oil, tire, and STNK reminders from sample data', () => {
    const fixedDate = new Date('2026-12-04T09:00:00');
    const { vehicles, logs } = buildSampleDataset(fixedDate);
    const reminders = computeVehicleReminders(vehicles, logs, fixedDate);
    expect(reminders.some((r) => r.category === 'battery')).toBe(true);
    expect(reminders.some((r) => r.category === 'stnk_annual')).toBe(true);
    expect(reminders.some((r) => r.category === 'oil' && r.status === 'overdue')).toBe(true);
  });
});

describe('Gasoline and Diesel fuel presets', () => {
  it('returns correct RON and Cetane presets per fuel category', () => {
    expect(getFuelPresetsForCategory('gasoline')).toEqual([
      'Pertalite (RON 90)',
      'Pertamax (RON 92)',
      'Pertamax Green (RON 95)',
      'Pertamax Turbo (RON 98)',
    ]);
    expect(getFuelPresetsForCategory('diesel')).toEqual([
      'Solar (CN 48)',
      'Dexlite (CN 51)',
      'Pertamina Dex (CN 53)',
    ]);
  });

  it('infers fuel category and default fuel prices accurately', () => {
    expect(inferFuelCategory(undefined, 'Dexlite (CN 51)')).toBe('diesel');
    expect(inferFuelCategory(undefined, 'Pertamax Green (RON 95)')).toBe('gasoline');
    expect(getLatestFuelPrice([], 'v1', 'Pertalite (RON 90)')).toBe(10000);
    expect(getLatestFuelPrice([], 'v1', 'Solar (CN 48)')).toBe(6800);
    expect(getLatestFuelPrice([], 'v1', 'Pertamina Dex (CN 53)')).toBe(13800);
  });
});

describe('JSON Backup Export / Import', () => {
  it('roundtrips vehicles and logs cleanly', () => {
    const sample = buildSampleDataset(new Date('2026-12-04T09:00:00'));
    const json = serializeBackup(createBackupPayload(sample.vehicles, sample.logs));
    const parsed = parseBackupJson(json);
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.vehicles).toHaveLength(2);
    expect(parsed.logs.length).toBeGreaterThan(8);
  });

  it('throws on invalid JSON backup', () => {
    expect(() => parseBackupJson('not json')).toThrow();
    expect(() => parseBackupJson('{"schemaVersion": 99}')).toThrow();
  });
});

describe('Local timezone month key & STNK year arithmetic', () => {
  it('computes month key in local timezone instead of UTC', () => {
    const localEarlyMorning = new Date(2026, 11, 1, 0, 30, 0); // Dec 1, 00:30 local
    expect(getCurrentMonthKey(localEarlyMorning)).toBe('2026-12');
  });

  it('adds 1 and 5 years cleanly including leap days', () => {
    expect(addYearsToDateStr('2026-08-17', 1)).toBe('2027-08-17');
    expect(addYearsToDateStr('2024-02-29', 1)).toBe('2025-02-28');
    expect(addYearsToDateStr('2026-08-17', 5)).toBe('2031-08-17');
  });
});

describe('Full-to-full fuel efficiency aggregation', () => {
  const makeRefuel = (
    id: string,
    date: string,
    prevOdo: number,
    odo: number,
    liters: number,
    totalCost: number,
    isFullTank: boolean
  ): LogEntry => ({
    id,
    vehicleId: 'v1',
    category: 'refuel',
    date,
    odometer: odo,
    totalCost,
    details: {
      fuelType: 'Pertamax (RON 92)',
      pricePerLiter: 12100,
      liters,
      previousOdometer: prevOdo,
      isFullTank,
      distanceDriven: odo - prevOdo,
      kmPerLiter: Number(((odo - prevOdo) / liters).toFixed(2)),
      litersPerKm: Number((liters / (odo - prevOdo)).toFixed(4)),
      costPerKm: Math.round(totalCost / (odo - prevOdo)),
    },
    createdAt: date,
    updatedAt: date,
  });

  it('aggregates partial fills into the next full tank accurately', () => {
    const logs: LogEntry[] = [
      makeRefuel('r1', '2026-11-01T08:00', 9700, 10000, 20, 242000, true), // 300km / 20L = 15 km/L
      makeRefuel('r2', '2026-11-10T08:00', 10000, 10200, 10, 121000, false), // partial
      makeRefuel('r3', '2026-11-20T08:00', 10200, 10500, 25, 302500, true), // combined: 500km / 35L = 14.29 km/L
    ];
    const points = computeFullToFullRefuelSeries(logs);
    expect(points).toHaveLength(2);
    expect(points[0].kmPerLiter).toBe(15);
    expect(points[0].aggregatedCount).toBe(1);
    expect(points[1].distanceDriven).toBe(500);
    expect(points[1].liters).toBe(35);
    expect(points[1].kmPerLiter).toBe(14.29);
    expect(points[1].aggregatedCount).toBe(2);
    expect(points[1].isEstimate).toBe(false);
  });

  it('falls back to partial estimates when no full tank exists yet', () => {
    const logs: LogEntry[] = [
      makeRefuel('r1', '2026-11-10T08:00', 10000, 10200, 10, 121000, false),
    ];
    const points = computeFullToFullRefuelSeries(logs);
    expect(points).toHaveLength(1);
    expect(points[0].isEstimate).toBe(true);
    expect(points[0].kmPerLiter).toBe(20);
  });
});

describe('Odometer reconciliation on edit and delete', () => {
  const vehicle: Vehicle = {
    id: 'v1',
    type: 'car',
    name: 'Test Car',
    licensePlate: 'B 1234 XY',
    year: 2022,
    currentOdometer: 35000,
    defaultFuelType: 'Pertamax (RON 92)',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  const makeLog = (id: string, odo: number): LogEntry => ({
    id,
    vehicleId: 'v1',
    category: 'service',
    date: '2026-11-01T10:00',
    odometer: odo,
    totalCost: 100000,
    details: { serviceCategory: 'Other' },
    createdAt: '2026-11-01T10:00',
    updatedAt: '2026-11-01T10:00',
  });

  it('drops vehicle odometer to next highest log when peak log is deleted', () => {
    const l1 = makeLog('l1', 34200);
    const l2 = makeLog('l2', 35000);
    expect(reconcileVehicleOdometer(vehicle, l2, null, [l1, l2])).toBe(34200);
  });

  it('adjusts vehicle odometer downward when a typo peak log is corrected', () => {
    const typoVehicle = { ...vehicle, currentOdometer: 350000 };
    const l1 = makeLog('l1', 34200);
    const prevTypo = makeLog('l2', 350000);
    const fixed = makeLog('l2', 35000);
    expect(reconcileVehicleOdometer(typoVehicle, prevTypo, fixed, [l1, prevTypo])).toBe(35000);
  });

  it('does not overwrite a manually higher vehicle odometer when older log is deleted', () => {
    const manualVehicle = { ...vehicle, currentOdometer: 36500 };
    const l1 = makeLog('l1', 34200);
    const l2 = makeLog('l2', 35000);
    expect(reconcileVehicleOdometer(manualVehicle, l2, null, [l1, l2])).toBeNull();
  });
});

describe('CSV export & backup freshness formatting', () => {
  it('escapes commas, quotes, and newlines per RFC-4180', () => {
    expect(escapeCsvCell('Plain text')).toBe('Plain text');
    expect(escapeCsvCell('Shell, Simatupang')).toBe('"Shell, Simatupang"');
    expect(escapeCsvCell('Said "full"')).toBe('"Said ""full"""');
    expect(escapeCsvCell('Line 1\nLine 2')).toBe('"Line 1\nLine 2"');
  });

  it('exports sample vehicles and logs to UTF-8 BOM CSV with expected headers', () => {
    const fixedDate = new Date('2026-12-04T09:00:00');
    const sample = buildSampleDataset(fixedDate);
    const csv = buildLogsCsv(sample.vehicles, sample.logs);
    expect(csv.startsWith('\uFEFFDate,Vehicle,License Plate,Category,')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines).toHaveLength(sample.logs.length + 1);
    expect(csv).toContain('Toyota Avanza 1.5 G');
    expect(csv).toContain('Yamaha NMAX 155 Connected');
  });

  it('formats relative backup freshness accurately', () => {
    const now = new Date('2026-12-08T08:00:00');
    expect(formatRelativeDaysAgo(undefined, now)).toBe('Never backed up');
    expect(formatRelativeDaysAgo('2026-12-08T01:00:00', now)).toBe('Today');
    expect(formatRelativeDaysAgo('2026-12-07T22:00:00', now)).toBe('Yesterday');
    expect(formatRelativeDaysAgo('2026-12-03T10:00:00', now)).toBe('5 days ago');
  });
});
