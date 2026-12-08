import { APP_VERSION } from '../config/version';
import type { BackupPayload, LogCategory, LogEntry, UserPreferences, Vehicle } from '../types/models';

const VALID_CATEGORIES = new Set<LogCategory>(['refuel', 'oil', 'tire', 'battery', 'service']);
const VALID_VEHICLE_TYPES = new Set(['car', 'motorbike']);

export function createBackupPayload(
  vehicles: Vehicle[],
  logs: LogEntry[],
  preferences?: Partial<UserPreferences>
): BackupPayload {
  return {
    schemaVersion: 1,
    app: 'Garage',
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    vehicles,
    logs,
    preferences,
  };
}

export function serializeBackup(payload: BackupPayload): string {
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(raw: string): BackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Invalid JSON file. Please choose a valid Garage backup file.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup root must be a JSON object.');
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.schemaVersion !== 1 || !Array.isArray(obj.vehicles) || !Array.isArray(obj.logs)) {
    throw new Error('Unsupported or incomplete backup format (expected schemaVersion 1).');
  }

  for (const v of obj.vehicles) {
    if (!v || typeof v !== 'object') {
      throw new Error('Invalid vehicle record detected in backup.');
    }
    const veh = v as Partial<Vehicle>;
    if (
      typeof veh.id !== 'string' ||
      !veh.id.trim() ||
      typeof veh.name !== 'string' ||
      !veh.name.trim() ||
      !VALID_VEHICLE_TYPES.has(String(veh.type)) ||
      typeof veh.currentOdometer !== 'number' ||
      !Number.isFinite(veh.currentOdometer) ||
      veh.currentOdometer < 0
    ) {
      throw new Error('Invalid vehicle record detected in backup.');
    }
  }

  for (const l of obj.logs) {
    if (!l || typeof l !== 'object') {
      throw new Error('Invalid log entry detected in backup.');
    }
    const entry = l as Partial<LogEntry>;
    if (
      typeof entry.id !== 'string' ||
      !entry.id.trim() ||
      typeof entry.vehicleId !== 'string' ||
      !entry.vehicleId.trim() ||
      typeof entry.category !== 'string' ||
      !VALID_CATEGORIES.has(entry.category as LogCategory) ||
      typeof entry.date !== 'string' ||
      !entry.date.trim() ||
      typeof entry.odometer !== 'number' ||
      !Number.isFinite(entry.odometer) ||
      typeof entry.totalCost !== 'number' ||
      !Number.isFinite(entry.totalCost) ||
      !entry.details ||
      typeof entry.details !== 'object'
    ) {
      throw new Error('Invalid log entry detected in backup.');
    }
  }

  return obj as unknown as BackupPayload;
}

export function downloadBackupFile(
  vehicles: Vehicle[],
  logs: LogEntry[],
  preferences?: Partial<UserPreferences>
): void {
  const json = serializeBackup(createBackupPayload(vehicles, logs, preferences));
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `garage-backup-${dateTag}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
