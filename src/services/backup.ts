import type { BackupPayload, LogEntry, UserPreferences, Vehicle } from '../types/models';

export function createBackupPayload(
  vehicles: Vehicle[],
  logs: LogEntry[],
  preferences?: Partial<UserPreferences>
): BackupPayload {
  return {
    schemaVersion: 1,
    app: 'Garage',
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
    if (!v || typeof v !== 'object' || typeof (v as Vehicle).id !== 'string' || typeof (v as Vehicle).name !== 'string') {
      throw new Error('Invalid vehicle record detected in backup.');
    }
  }

  for (const l of obj.logs) {
    if (
      !l ||
      typeof l !== 'object' ||
      typeof (l as LogEntry).id !== 'string' ||
      typeof (l as LogEntry).vehicleId !== 'string' ||
      typeof (l as LogEntry).category !== 'string'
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
