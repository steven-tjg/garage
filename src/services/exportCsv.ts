import type {
  BatteryDetails,
  LogEntry,
  OilChangeDetails,
  RefuelDetails,
  ServiceDetails,
  TireDetails,
  Vehicle,
} from '../types/models';
import { CATEGORY_META } from '../components/common/CategoryBadge';

const CSV_HEADERS = [
  'Date',
  'Vehicle',
  'License Plate',
  'Category',
  'Odometer (km)',
  'Total Cost (IDR)',
  'Summary',
  'Fuel Type',
  'Liters',
  'Price/L',
  'km/L',
  'Full Tank',
  'Workshop',
  'Notes',
];

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) for text cells
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function summarizeLogForCsv(log: LogEntry): {
  summary: string;
  fuelType: string;
  liters: string;
  pricePerLiter: string;
  kmPerLiter: string;
  fullTank: string;
  workshop: string;
} {
  switch (log.category) {
    case 'refuel': {
      const d = log.details as RefuelDetails;
      return {
        summary: `${d.fuelType} (${d.liters} L)`,
        fuelType: d.fuelType,
        liters: String(d.liters),
        pricePerLiter: String(d.pricePerLiter),
        kmPerLiter: d.kmPerLiter ? String(d.kmPerLiter) : '',
        fullTank: d.isFullTank === false ? 'No' : 'Yes',
        workshop: '',
      };
    }
    case 'oil': {
      const d = log.details as OilChangeDetails;
      return {
        summary: `${d.brandAndViscosity}${d.filterReplaced ? ' + Filter' : ''}`,
        fuelType: '',
        liters: '',
        pricePerLiter: '',
        kmPerLiter: '',
        fullTank: '',
        workshop: d.workshopName ?? '',
      };
    }
    case 'tire': {
      const d = log.details as TireDetails;
      const psi =
        d.frontPsi || d.rearPsi ? ` (${d.frontPsi ?? '-'}/${d.rearPsi ?? '-'} PSI)` : '';
      return {
        summary: `${d.serviceType}${psi}`,
        fuelType: '',
        liters: '',
        pricePerLiter: '',
        kmPerLiter: '',
        fullTank: '',
        workshop: '',
      };
    }
    case 'battery': {
      const d = log.details as BatteryDetails;
      return {
        summary: `${d.brandAndSpec} (${d.batteryType})`,
        fuelType: '',
        liters: '',
        pricePerLiter: '',
        kmPerLiter: '',
        fullTank: '',
        workshop: d.workshopName ?? '',
      };
    }
    case 'service': {
      const d = log.details as ServiceDetails;
      const itemsText =
        d.items && d.items.length > 0
          ? ` (${d.items.map((i) => i.name).join(', ')})`
          : '';
      return {
        summary: `${d.serviceCategory}${itemsText}`,
        fuelType: '',
        liters: '',
        pricePerLiter: '',
        kmPerLiter: '',
        fullTank: '',
        workshop: d.workshopName ?? '',
      };
    }
  }
}

export function buildLogsCsv(vehicles: Vehicle[], logs: LogEntry[]): string {
  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  const sorted = logs.slice().sort((a, b) => b.date.localeCompare(a.date));

  const lines: string[] = [CSV_HEADERS.map(escapeCsvCell).join(',')];

  for (const log of sorted) {
    const vehicle = vehicleMap.get(log.vehicleId);
    const info = summarizeLogForCsv(log);
    const row = [
      log.date.replace('T', ' '),
      vehicle?.name ?? '',
      vehicle?.licensePlate ?? '',
      CATEGORY_META[log.category].label,
      log.odometer,
      log.totalCost,
      info.summary,
      info.fuelType,
      info.liters,
      info.pricePerLiter,
      info.kmPerLiter,
      info.fullTank,
      info.workshop,
      log.notes ?? '',
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  // Prepend UTF-8 BOM for clean Excel / Google Sheets import
  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadLogsCsv(
  vehicles: Vehicle[],
  logs: LogEntry[],
  filenamePrefix = 'garage-logs'
): void {
  const csv = buildLogsCsv(vehicles, logs);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `${filenamePrefix}-${dateTag}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
