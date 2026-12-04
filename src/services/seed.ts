import type { LogEntry, Vehicle } from '../types/models';
import { addDaysToDateStr, addMonthsToDateStr, toDateInputValue } from '../utils/format';

export function buildSampleDataset(referenceDate: Date = new Date()): {
  vehicles: Vehicle[];
  logs: LogEntry[];
} {
  const todayStr = toDateInputValue(referenceDate);
  const nowIso = referenceDate.toISOString();
  const dateDaysAgo = (days: number, time = '08:30') =>
    `${addDaysToDateStr(todayStr, -days)}T${time}`;

  const carId = 'sample-car-avanza';
  const bikeId = 'sample-bike-nmax';

  const vehicles: Vehicle[] = [
    {
      id: carId,
      type: 'car',
      name: 'Toyota Avanza 1.5 G',
      licensePlate: 'B 1842 KZT',
      year: 2022,
      currentOdometer: 34820,
      fuelCategory: 'gasoline',
      defaultFuelType: 'Pertamax (RON 92)',
      avatarIcon: 'car',
      stnkAnnualDueDate: addDaysToDateStr(todayStr, 22), // Due soon!
      stnkPlateRenewalDate: addDaysToDateStr(todayStr, 387),
      isSample: true,
      createdAt: dateDaysAgo(180),
      updatedAt: nowIso,
    },
    {
      id: bikeId,
      type: 'motorbike',
      name: 'Yamaha NMAX 155 Connected',
      licensePlate: 'B 4419 TJK',
      year: 2023,
      currentOdometer: 14680,
      fuelCategory: 'gasoline',
      defaultFuelType: 'Pertamax (RON 92)',
      avatarIcon: 'motorbike',
      stnkAnnualDueDate: addDaysToDateStr(todayStr, 140),
      stnkPlateRenewalDate: addDaysToDateStr(todayStr, 870),
      isSample: true,
      createdAt: dateDaysAgo(180),
      updatedAt: nowIso,
    },
  ];

  const logs: LogEntry[] = [
    // Car Refuels (chronological progression)
    {
      id: 'sample-log-car-refuel-1',
      vehicleId: carId,
      category: 'refuel',
      date: dateDaysAgo(75, '07:45'),
      odometer: 33280,
      totalCost: 388500,
      notes: 'Pertamina Pertamax',
      details: {
        fuelType: 'Pertamax (RON 92)',
        pricePerLiter: 12100,
        liters: 30,
        previousOdometer: 32890,
        isFullTank: true,
        distanceDriven: 390,
        kmPerLiter: 13.0,
        litersPerKm: 0.0769,
        costPerKm: 931,
      },
      isSample: true,
      createdAt: dateDaysAgo(75, '07:45'),
      updatedAt: nowIso,
    },
    {
      id: 'sample-log-car-refuel-2',
      vehicleId: carId,
      category: 'refuel',
      date: dateDaysAgo(52, '18:10'),
      odometer: 33690,
      totalCost: 420875,
      notes: 'Shell Super',
      details: {
        fuelType: 'Pertamax (RON 92)',
        pricePerLiter: 12100,
        liters: 32.5,
        previousOdometer: 33280,
        isFullTank: true,
        distanceDriven: 410,
        kmPerLiter: 12.62,
        litersPerKm: 0.0793,
        costPerKm: 959,
      },
      isSample: true,
      createdAt: dateDaysAgo(52, '18:10'),
      updatedAt: nowIso,
    },
    {
      id: 'sample-log-car-refuel-3',
      vehicleId: carId,
      category: 'refuel',
      date: dateDaysAgo(28, '08:20'),
      odometer: 34260,
      totalCost: 472500,
      notes: 'BP 95 trip luar kota',
      details: {
        fuelType: 'Pertamax Green (RON 95)',
        pricePerLiter: 13400,
        liters: 35,
        previousOdometer: 33690,
        isFullTank: true,
        distanceDriven: 570,
        kmPerLiter: 16.29,
        litersPerKm: 0.0614,
        costPerKm: 823,
      },
      isSample: true,
      createdAt: dateDaysAgo(28, '08:20'),
      updatedAt: nowIso,
    },
    {
      id: 'sample-log-car-refuel-4',
      vehicleId: carId,
      category: 'refuel',
      date: dateDaysAgo(6, '19:05'),
      odometer: 34820,
      totalCost: 492100,
      notes: 'Pertamax full tank',
      details: {
        fuelType: 'Pertamax (RON 92)',
        pricePerLiter: 12100,
        liters: 38,
        previousOdometer: 34260,
        isFullTank: true,
        distanceDriven: 560,
        kmPerLiter: 14.74,
        litersPerKm: 0.0679,
        costPerKm: 821,
      },
      isSample: true,
      createdAt: dateDaysAgo(6, '19:05'),
      updatedAt: nowIso,
    },

    // Car Oil Change (Due soon: target 35,000 km vs current 34,820 km)
    {
      id: 'sample-log-car-oil-1',
      vehicleId: carId,
      category: 'oil',
      date: dateDaysAgo(95, '10:00'),
      odometer: 30000,
      totalCost: 580000,
      notes: '4L + OEM oil filter',
      details: {
        brandAndViscosity: 'Toyota TMO 5W-30',
        filterReplaced: true,
        workshopName: 'Auto2000 Bekasi',
      },
      reminder: {
        nextOdometer: 35000,
        nextDate: addMonthsToDateStr(addDaysToDateStr(todayStr, -95), 6),
        label: 'Next Oil Change',
      },
      isSample: true,
      createdAt: dateDaysAgo(95, '10:00'),
      updatedAt: nowIso,
    },

    // Car Tire & Nitrogen (Due in 4 days)
    {
      id: 'sample-log-car-tire-1',
      vehicleId: carId,
      category: 'tire',
      date: dateDaysAgo(26, '14:15'),
      odometer: 34290,
      totalCost: 40000,
      notes: 'Nitrogen refill all 4 tires',
      details: {
        serviceType: 'Nitrogen Refill',
        frontPsi: 33,
        rearPsi: 35,
      },
      reminder: {
        nextDate: addDaysToDateStr(todayStr, 4),
        label: 'Tire Nitrogen & Pressure Check',
      },
      isSample: true,
      createdAt: dateDaysAgo(26, '14:15'),
      updatedAt: nowIso,
    },

    // Car Battery Replacement (Installed 23.5 months ago -> due soon!)
    {
      id: 'sample-log-car-battery-1',
      vehicleId: carId,
      category: 'battery',
      date: dateDaysAgo(715, '11:30'),
      odometer: 18200,
      totalCost: 1150000,
      notes: 'Trade-in old battery (-Rp 150.000)',
      details: {
        brandAndSpec: 'GS Astra MF NS60',
        batteryType: 'Maintenance Free',
        warrantyMonths: 12,
        workshopName: 'Shop & Drive Kalimalang',
      },
      reminder: {
        nextDate: addDaysToDateStr(todayStr, 15),
        nextOdometer: 48200,
        label: 'Battery Replacement Check',
      },
      isSample: true,
      createdAt: dateDaysAgo(715, '11:30'),
      updatedAt: nowIso,
    },

    // Car Service
    {
      id: 'sample-log-car-service-1',
      vehicleId: carId,
      category: 'service',
      date: dateDaysAgo(42, '09:30'),
      odometer: 33850,
      totalCost: 850000,
      notes: 'Brake pad cleaning + AC cabin filter',
      details: {
        serviceCategory: 'Periodic Service',
        workshopName: 'Nawilis Workshop',
      },
      reminder: {
        nextOdometer: 40000,
        nextDate: addMonthsToDateStr(todayStr, 4),
        label: '40,000 km Major Service',
      },
      isSample: true,
      createdAt: dateDaysAgo(42, '09:30'),
      updatedAt: nowIso,
    },

    // Motorbike Refuels
    {
      id: 'sample-log-bike-refuel-1',
      vehicleId: bikeId,
      category: 'refuel',
      date: dateDaysAgo(35, '07:15'),
      odometer: 14120,
      totalCost: 77700,
      notes: 'Pertamax full',
      details: {
        fuelType: 'Pertalite (RON 90)',
        pricePerLiter: 10000,
        liters: 6.0,
        previousOdometer: 13870,
        isFullTank: true,
        distanceDriven: 250,
        kmPerLiter: 41.67,
        litersPerKm: 0.024,
        costPerKm: 240,
      },
      isSample: true,
      createdAt: dateDaysAgo(35, '07:15'),
      updatedAt: nowIso,
    },
    {
      id: 'sample-log-bike-refuel-2',
      vehicleId: bikeId,
      category: 'refuel',
      date: dateDaysAgo(18, '17:50'),
      odometer: 14410,
      totalCost: 84175,
      notes: 'Pertamax full',
      details: {
        fuelType: 'Pertamax (RON 92)',
        pricePerLiter: 12100,
        liters: 6.5,
        previousOdometer: 14120,
        isFullTank: true,
        distanceDriven: 290,
        kmPerLiter: 44.62,
        litersPerKm: 0.0224,
        costPerKm: 271,
      },
      isSample: true,
      createdAt: dateDaysAgo(18, '17:50'),
      updatedAt: nowIso,
    },
    {
      id: 'sample-log-bike-refuel-3',
      vehicleId: bikeId,
      category: 'refuel',
      date: dateDaysAgo(3, '08:00'),
      odometer: 14680,
      totalCost: 79200,
      notes: 'Shell V-Power',
      details: {
        fuelType: 'Pertamax Green (RON 95)',
        pricePerLiter: 13400,
        liters: 6.0,
        previousOdometer: 14410,
        isFullTank: true,
        distanceDriven: 270,
        kmPerLiter: 45.0,
        litersPerKm: 0.0222,
        costPerKm: 298,
      },
      isSample: true,
      createdAt: dateDaysAgo(3, '08:00'),
      updatedAt: nowIso,
    },

    // Motorbike Oil Change (Overdue slightly to demonstrate overdue highlight!)
    {
      id: 'sample-log-bike-oil-1',
      vehicleId: bikeId,
      category: 'oil',
      date: dateDaysAgo(48, '11:00'),
      odometer: 12500,
      totalCost: 95000,
      notes: 'Yamalube Super Matic 10W-40 + gear oil',
      details: {
        brandAndViscosity: 'Yamalube Super Matic 10W-40',
        filterReplaced: false,
        workshopName: 'Yamaha Flagship Shop',
      },
      reminder: {
        nextOdometer: 14500, // Current odo is 14680 -> overdue!
        label: 'Next Oil Change',
      },
      isSample: true,
      createdAt: dateDaysAgo(48, '11:00'),
      updatedAt: nowIso,
    },

    // Motorbike Battery Replacement
    {
      id: 'sample-log-bike-battery-1',
      vehicleId: bikeId,
      category: 'battery',
      date: dateDaysAgo(210, '15:20'),
      odometer: 9800,
      totalCost: 310000,
      notes: 'Replaced weak OEM battery',
      details: {
        brandAndSpec: 'Yuasa YTZ7V',
        batteryType: 'Maintenance Free',
        warrantyMonths: 6,
        workshopName: 'Planet Ban Tebet',
      },
      reminder: {
        nextDate: addMonthsToDateStr(addDaysToDateStr(todayStr, -210), 18),
        label: 'Battery Replacement Check',
      },
      isSample: true,
      createdAt: dateDaysAgo(210, '15:20'),
      updatedAt: nowIso,
    },

    // Motorbike Tire Nitrogen
    {
      id: 'sample-log-bike-tire-1',
      vehicleId: bikeId,
      category: 'tire',
      date: dateDaysAgo(14, '16:40'),
      odometer: 14480,
      totalCost: 15000,
      notes: 'Nitrogen top-up',
      details: {
        serviceType: 'Nitrogen Refill',
        frontPsi: 29,
        rearPsi: 36,
      },
      reminder: {
        nextDate: addDaysToDateStr(todayStr, 16),
        label: 'Tire Nitrogen & Pressure Check',
      },
      isSample: true,
      createdAt: dateDaysAgo(14, '16:40'),
      updatedAt: nowIso,
    },
  ];

  return { vehicles, logs };
}
