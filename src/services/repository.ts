import type { LogEntry, UserPreferences, Vehicle } from '../types/models';

export interface DataRepository {
  mode: 'firebase' | 'local';
  subscribeVehicles(cb: (vehicles: Vehicle[]) => void): () => void;
  subscribeLogs(cb: (logs: LogEntry[]) => void): () => void;
  subscribePreferences(cb: (prefs: UserPreferences) => void): () => void;

  saveVehicle(vehicle: Vehicle): Promise<void>;
  deleteVehicle(vehicleId: string): Promise<void>;

  saveLog(log: LogEntry): Promise<void>;
  deleteLog(logId: string): Promise<void>;

  updatePreferences(partial: Partial<UserPreferences>): Promise<void>;

  loadSampleData(vehicles: Vehicle[], logs: LogEntry[]): Promise<void>;
  clearSampleData(): Promise<void>;
  replaceAllData(vehicles: Vehicle[], logs: LogEntry[], prefs?: Partial<UserPreferences>): Promise<void>;
  mergeData(vehicles: Vehicle[], logs: LogEntry[]): Promise<void>;
}
