import { describe, expect, it } from 'vitest';
import {
  computeRefuelEfficiency,
  computeRefuelValues,
  computeVehicleReminders,
  evaluateReminderStatus,
  getLatestFuelPrice,
} from '../calculations';
import { getFuelPresetsForCategory, inferFuelCategory } from '../fuels';
import { formatCostPerKm, formatIDR, formatKmPerLiter, formatLitersPerKm } from '../format';
import { validateOdometerReading } from '../validation';
import { parseBackupJson, serializeBackup, createBackupPayload } from '../../services/backup';
import { buildSampleDataset } from '../../services/seed';
import type { Vehicle } from '../../types/models';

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
