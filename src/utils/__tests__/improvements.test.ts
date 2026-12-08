import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  buildRefuelMetricsMap,
  computeFuelGradeComparison,
  computeFuelPriceSeries,
  computeFullToFullRefuelSeries,
  computeVehicleComparison,
  computeVehicleReminders,
  estimateAverageDailyKm,
} from '../calculations';
import { buildReminderIcs } from '../../services/calendarExport';
import { escapeCsvCell } from '../../services/exportCsv';
import { parseBackupJson } from '../../services/backup';
import { buildSampleDataset } from '../../services/seed';
import { applyViscosityPreset } from '../../components/logging/OilChangeForm';
import { formatAuthError } from '../../hooks/useAuth';
import { ToastProvider } from '../../hooks/useToast';
import { AnalyticsPage } from '../../pages/AnalyticsPage';
import { HistoryPage } from '../../pages/HistoryPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { FuelTrendChart } from '../../components/charts/FuelTrendChart';
import { ErrorBoundary } from '../../components/common/ErrorBoundary';
import type { LogEntry, UserPreferences, Vehicle } from '../../types/models';

const sampleCar: Vehicle = {
  id: 'v-car',
  type: 'car',
  name: 'Honda HR-V',
  licensePlate: 'B 2026 HRV',
  year: 2024,
  currentOdometer: 20000,
  fuelCategory: 'gasoline',
  defaultFuelType: 'Pertamax (RON 92)',
  stnkAnnualDueDate: '2026-12-20',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};

describe('Per-service reminders, dismiss/snooze, and km due-date estimation', () => {
  it('preserves independent reminders for different service categories', () => {
    const logs: LogEntry[] = [
      {
        id: 'svc-1',
        vehicleId: 'v-car',
        category: 'service',
        date: '2026-10-01T10:00',
        odometer: 18000,
        totalCost: 600000,
        details: { serviceCategory: 'Periodic Service' },
        reminder: { nextOdometer: 25000, label: 'Next Periodic Service' },
        createdAt: '2026-10-01T10:00',
        updatedAt: '2026-10-01T10:00',
      },
      {
        id: 'svc-2',
        vehicleId: 'v-car',
        category: 'service',
        date: '2026-11-15T10:00',
        odometer: 19500,
        totalCost: 350000,
        details: { serviceCategory: 'Brakes' },
        reminder: { nextOdometer: 22000, label: 'Next Brakes' },
        createdAt: '2026-11-15T10:00',
        updatedAt: '2026-11-15T10:00',
      },
    ];

    const reminders = computeVehicleReminders([sampleCar], logs, new Date('2026-12-08T08:00:00'));
    const titles = reminders.map((r) => r.title);
    expect(titles).toContain('Next Periodic Service');
    expect(titles).toContain('Next Brakes');
  });

  it('filters dismissed and actively snoozed reminders while keeping expired snoozes visible', () => {
    const fixedDate = new Date('2026-12-08T08:00:00');
    const logs: LogEntry[] = [
      {
        id: 'oil-1',
        vehicleId: 'v-car',
        category: 'oil',
        date: '2026-10-01T10:00',
        odometer: 16000,
        totalCost: 400000,
        details: { brandAndViscosity: '5W-30', filterReplaced: true },
        reminder: { nextOdometer: 20500, label: 'Next Oil Change' },
        createdAt: '2026-10-01T10:00',
        updatedAt: '2026-10-01T10:00',
      },
    ];

    const reminders = computeVehicleReminders([sampleCar], logs, fixedDate, {
      dismissedIds: ['log-oil-1'],
      snoozedUntil: { 'stnk-annual-v-car': '2026-12-15' },
    });
    expect(reminders).toHaveLength(0);

    // Snooze date in the past should resurface the reminder
    const resurfaced = computeVehicleReminders([sampleCar], logs, fixedDate, {
      snoozedUntil: { 'stnk-annual-v-car': '2026-12-01' },
    });
    expect(resurfaced.some((r) => r.id === 'stnk-annual-v-car')).toBe(true);
  });

  it('estimates average daily km and projects an estimated due date for km-only reminders', () => {
    const logs: LogEntry[] = [
      {
        id: 'l1',
        vehicleId: 'v-car',
        category: 'refuel',
        date: '2026-10-01T08:00',
        odometer: 18000,
        totalCost: 300000,
        details: {
          fuelType: 'Pertamax (RON 92)',
          pricePerLiter: 12100,
          liters: 25,
          previousOdometer: 17600,
          isFullTank: true,
        },
        createdAt: '2026-10-01T08:00',
        updatedAt: '2026-10-01T08:00',
      },
      {
        id: 'l2',
        vehicleId: 'v-car',
        category: 'oil',
        date: '2026-11-20T08:00',
        odometer: 20000,
        totalCost: 500000,
        details: { brandAndViscosity: '5W-30', filterReplaced: true },
        reminder: { nextOdometer: 22000, label: 'Next Oil Change' },
        createdAt: '2026-11-20T08:00',
        updatedAt: '2026-11-20T08:00',
      },
    ];

    const avgDaily = estimateAverageDailyKm(logs);
    expect(avgDaily).toBeCloseTo(40, 1); // 2000 km / 50 days = 40 km/day

    const reminders = computeVehicleReminders([sampleCar], logs, new Date('2026-12-08T08:00:00'));
    const oilRem = reminders.find((r) => r.category === 'oil');
    expect(oilRem?.estimatedDueDate).toBe('2027-01-27'); // +50 days from 2026-12-08
    expect(oilRem?.subtitle).toContain('est. 2027-01-27');
  });
});

describe('Analytics helpers: price series, fuel grades, vehicle comparison, dynamic metrics', () => {
  it('includes partial and first fills in computeFuelPriceSeries', () => {
    const logs: LogEntry[] = [
      {
        id: 'r1',
        vehicleId: 'v-car',
        category: 'refuel',
        date: '2026-11-01T08:00',
        odometer: 19000,
        totalCost: 121000,
        details: {
          fuelType: 'Pertamax (RON 92)',
          pricePerLiter: 12100,
          liters: 10,
          previousOdometer: 19000,
          isFullTank: false,
        },
        createdAt: '2026-11-01T08:00',
        updatedAt: '2026-11-01T08:00',
      },
      {
        id: 'r2',
        vehicleId: 'v-car',
        category: 'refuel',
        date: '2026-11-15T08:00',
        odometer: 19300,
        totalCost: 268000,
        details: {
          fuelType: 'Pertamax Green (RON 95)',
          pricePerLiter: 13400,
          liters: 20,
          previousOdometer: 19000,
          isFullTank: true,
        },
        createdAt: '2026-11-15T08:00',
        updatedAt: '2026-11-15T08:00',
      },
    ];

    const prices = computeFuelPriceSeries(logs);
    expect(prices).toHaveLength(2);
    expect(prices[0].pricePerLiter).toBe(12100);
    expect(prices[1].pricePerLiter).toBe(13400);
  });

  it('compares fuel grades and vehicles accurately on sample data', () => {
    const sample = buildSampleDataset(new Date('2026-12-08T08:00:00'));
    const carLogs = sample.logs.filter((l) => l.vehicleId === sample.vehicles[0].id);
    const carPoints = computeFullToFullRefuelSeries(carLogs);
    const grades = computeFuelGradeComparison(carPoints);
    expect(grades.length).toBeGreaterThanOrEqual(2);
    expect(grades[0].avgKmPerLiter).toBeGreaterThanOrEqual(grades[1].avgKmPerLiter);

    const comparison = computeVehicleComparison(sample.vehicles, sample.logs);
    expect(comparison).toHaveLength(2);
    expect(comparison[0].totalSpend).toBeGreaterThan(0);
    expect(comparison[1].avgKmPerLiter).toBeGreaterThan(comparison[0].avgKmPerLiter!);
  });

  it('dynamically recomputes refuel metrics map even when stored previousOdometer is stale', () => {
    const logs: LogEntry[] = [
      {
        id: 'r1',
        vehicleId: 'v-car',
        category: 'refuel',
        date: '2026-11-01T08:00',
        odometer: 10000,
        totalCost: 242000,
        details: {
          fuelType: 'Pertamax (RON 92)',
          pricePerLiter: 12100,
          liters: 20,
          previousOdometer: 9700,
          isFullTank: true,
        },
        createdAt: '2026-11-01T08:00',
        updatedAt: '2026-11-01T08:00',
      },
      {
        id: 'r2',
        vehicleId: 'v-car',
        category: 'refuel',
        date: '2026-11-20T08:00',
        odometer: 10600,
        totalCost: 484000,
        details: {
          fuelType: 'Pertamax (RON 92)',
          pricePerLiter: 12100,
          liters: 40,
          // Stale previousOdometer from a deleted middle fill at 10300
          previousOdometer: 10300,
          isFullTank: true,
          kmPerLiter: 7.5,
        },
        createdAt: '2026-11-20T08:00',
        updatedAt: '2026-11-20T08:00',
      },
    ];

    const map = buildRefuelMetricsMap(logs);
    // True distance is 10600 - 10000 = 600 km over 40 L = 15 km/L (not stale 7.5)
    expect(map.get('r2')?.distanceDriven).toBe(600);
    expect(map.get('r2')?.kmPerLiter).toBe(15);
  });
});

describe('Calendar export, CSV injection protection, backup validation & form helpers', () => {
  it('builds a valid RFC-5545 .ics event with VALARM', () => {
    const ics = buildReminderIcs(
      {
        id: 'stnk-annual-v1',
        vehicleId: 'v1',
        vehicleName: 'Toyota Avanza',
        vehicleType: 'car',
        category: 'stnk_annual',
        title: 'Annual STNK Tax',
        subtitle: '14 days left',
        status: 'due_soon',
        nextDate: '2026-12-22',
      },
      new Date('2026-12-08T08:00:00Z')
    );
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261222');
    expect(ics).toContain('DTEND;VALUE=DATE:20261223');
    expect(ics).toContain('SUMMARY:Annual STNK Tax — Toyota Avanza');
    expect(ics).toContain('TRIGGER:-P14D');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('neutralizes CSV spreadsheet formula injection in text cells while preserving numbers', () => {
    expect(escapeCsvCell('=SUM(A1:A5)')).toBe("'=SUM(A1:A5)");
    expect(escapeCsvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(escapeCsvCell('@HYPERLINK("http://evil")')).toBe('"\'@HYPERLINK(""http://evil"")"');
    expect(escapeCsvCell(150000)).toBe('150000');
  });

  it('rejects backups with unknown category, missing details, or invalid vehicle type', () => {
    const badCategory = JSON.stringify({
      schemaVersion: 1,
      vehicles: [sampleCar],
      logs: [
        {
          id: 'l1',
          vehicleId: 'v-car',
          category: 'unknown_cat',
          date: '2026-12-01',
          odometer: 100,
          totalCost: 50000,
          details: {},
        },
      ],
    });
    expect(() => parseBackupJson(badCategory)).toThrow(/Invalid log entry/);

    const badVehicle = JSON.stringify({
      schemaVersion: 1,
      vehicles: [{ id: 'v1', name: 'Boat', type: 'boat', currentOdometer: 10 }],
      logs: [],
    });
    expect(() => parseBackupJson(badVehicle)).toThrow(/Invalid vehicle/);
  });

  it('replaces viscosity grade without erasing oil brand name', () => {
    expect(applyViscosityPreset('Shell Helix HX7 10W-40', '5W-30')).toBe('Shell Helix HX7 5W-30');
    expect(applyViscosityPreset('Toyota TMO', '0W-20')).toBe('Toyota TMO 0W-20');
    expect(applyViscosityPreset('', '10W-40')).toBe('10W-40');
  });

  it('maps Firebase auth error codes to user-friendly strings', () => {
    expect(formatAuthError({ code: 'auth/invalid-credential' }, 'fallback')).toContain(
      'Incorrect email or password'
    );
    expect(formatAuthError({ code: 'auth/email-already-in-use' }, 'fallback')).toContain(
      'already exists'
    );
  });
});

describe('Component SSR smoke tests', () => {
  it('renders Dashboard, History, Analytics, FuelTrendChart, and ErrorBoundary without crashing', () => {
    const sample = buildSampleDataset(new Date('2026-12-08T08:00:00'));
    const prefs: UserPreferences = {
      theme: 'system',
      activeVehicleId: sample.vehicles[0].id,
      sampleDataEnabled: true,
    };

    const dashHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(DashboardPage, {
          vehicles: sample.vehicles,
          activeVehicle: sample.vehicles[0],
          logs: sample.logs,
          preferences: prefs,
          onQuickLogCategory: () => {},
          onSelectVehicle: () => {},
          onSaveVehicle: async () => {},
          onSaveLog: async () => {},
          onEditLog: () => {},
          onDismissReminder: async () => {},
          onSnoozeReminder: async () => {},
          onRestoreReminders: async () => {},
          onOpenHistory: () => {},
          onOpenAnalytics: () => {},
          onOpenGarage: () => {},
          onOpenSettings: () => {},
          onLoadSampleData: async () => {},
        })
      )
    );
    expect(dashHtml).toContain('Toyota Avanza 1.5 G');
    expect(dashHtml).toContain('Calendar');

    const historyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(HistoryPage, {
          vehicles: sample.vehicles,
          logs: sample.logs,
          activeVehicleId: sample.vehicles[0].id,
          onEditLog: () => {},
          onDeleteLog: async () => {},
          onLoadReceipt: async () => undefined,
        })
      )
    );
    expect(historyHtml).toContain('Export CSV');

    const analyticsHtml = renderToStaticMarkup(
      createElement(AnalyticsPage, {
        vehicles: sample.vehicles,
        logs: sample.logs,
        activeVehicleId: sample.vehicles[0].id,
      })
    );
    expect(analyticsHtml).toContain('Fuel Grade Comparison');

    const chartHtml = renderToStaticMarkup(
      createElement(FuelTrendChart, {
        points: computeFullToFullRefuelSeries(sample.logs),
        pricePoints: computeFuelPriceSeries(sample.logs),
      })
    );
    expect(chartHtml).toContain('Fuel Efficiency Trend');

    const ebHtml = renderToStaticMarkup(
      createElement(ErrorBoundary, null, createElement('div', null, 'Healthy'))
    );
    expect(ebHtml).toContain('Healthy');
  });
});
