import type { LogEntry, UserPreferences, Vehicle } from '../types/models';

export interface DataRepository {
  mode: 'firebase';
  subscribeVehicles(
    cb: (vehicles: Vehicle[]) => void,
    onError?: (err: Error) => void
  ): () => void;
  subscribeLogs(
    cb: (logs: LogEntry[]) => void,
    onError?: (err: Error) => void
  ): () => void;
  subscribePreferences(
    cb: (prefs: UserPreferences) => void,
    onError?: (err: Error) => void
  ): () => void;

  saveVehicle(vehicle: Vehicle): Promise<void>;
  deleteVehicle(vehicleId: string): Promise<void>;

  saveLogWithVehicleOdometer(
    log: LogEntry,
    vehicleUpdate: Vehicle | null,
    receiptDataUrl?: string | null
  ): Promise<void>;
  deleteLogWithVehicleOdometer(
    logId: string,
    vehicleUpdate: Vehicle | null
  ): Promise<void>;

  getReceipt(logId: string): Promise<string | undefined>;
  getAllReceipts(): Promise<Record<string, string>>;

  updatePreferences(partial: Partial<UserPreferences>): Promise<void>;

  loadSampleData(vehicles: Vehicle[], logs: LogEntry[]): Promise<void>;
  clearSampleData(): Promise<void>;
  replaceAllData(
    vehicles: Vehicle[],
    logs: LogEntry[],
    prefs?: Partial<UserPreferences>
  ): Promise<void>;
  mergeData(vehicles: Vehicle[], logs: LogEntry[]): Promise<void>;
}
