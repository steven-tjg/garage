import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { db } from '../config/firebase';
import { createFirestoreRepository } from '../services/firestoreRepo';
import { createLocalRepository } from '../services/localRepo';
import type { DataRepository } from '../services/repository';
import { buildSampleDataset } from '../services/seed';
import type { LogEntry, UserPreferences, Vehicle } from '../types/models';
import { reconcileVehicleOdometer } from '../utils/calculations';
import { useAuth } from './useAuth';

interface VehicleDataContextValue {
  repo: DataRepository;
  vehicles: Vehicle[];
  logs: LogEntry[];
  preferences: UserPreferences;
  activeVehicle: Vehicle | null;
  ready: boolean;
  setActiveVehicleId: (id: string | null) => Promise<void>;
  saveVehicle: (vehicle: Vehicle) => Promise<void>;
  deleteVehicle: (id: string) => Promise<void>;
  saveLog: (log: LogEntry) => Promise<void>;
  deleteLog: (id: string) => Promise<LogEntry | null>;
  updatePreferences: (partial: Partial<UserPreferences>) => Promise<void>;
  toggleSampleData: (enable: boolean) => Promise<void>;
  replaceAllData: (vehicles: Vehicle[], logs: LogEntry[], prefs?: Partial<UserPreferences>) => Promise<void>;
  mergeData: (vehicles: Vehicle[], logs: LogEntry[]) => Promise<void>;
}

const DEFAULT_PREFS: UserPreferences = {
  theme: 'system',
  activeVehicleId: null,
  sampleDataEnabled: false,
};

const VehicleDataContext = createContext<VehicleDataContextValue | null>(null);

export function VehicleDataProvider({ children }: { children: ReactNode }) {
  const { user, isConfigured } = useAuth();

  const repo = useMemo<DataRepository>(() => {
    if (isConfigured && user && db) {
      return createFirestoreRepository(db, user.uid);
    }
    return createLocalRepository();
  }, [isConfigured, user]);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFS);
  const [loadedFlags, setLoadedFlags] = useState({ v: false, l: false, p: false });

  useEffect(() => {
    setLoadedFlags({ v: false, l: false, p: false });
    const unsubV = repo.subscribeVehicles((data) => {
      setVehicles(data);
      setLoadedFlags((f) => ({ ...f, v: true }));
    });
    const unsubL = repo.subscribeLogs((data) => {
      setLogs(data);
      setLoadedFlags((f) => ({ ...f, l: true }));
    });
    const unsubP = repo.subscribePreferences((data) => {
      setPreferences(data);
      setLoadedFlags((f) => ({ ...f, p: true }));
    });

    return () => {
      unsubV();
      unsubL();
      unsubP();
    };
  }, [repo]);

  const activeVehicle = useMemo(() => {
    if (vehicles.length === 0) return null;
    return vehicles.find((v) => v.id === preferences.activeVehicleId) ?? vehicles[0];
  }, [vehicles, preferences.activeVehicleId]);

  const setActiveVehicleId = useCallback(
    async (id: string | null) => {
      await repo.updatePreferences({ activeVehicleId: id });
    },
    [repo]
  );

  const saveVehicle = useCallback(
    async (vehicle: Vehicle) => {
      await repo.saveVehicle(vehicle);
      if (!preferences.activeVehicleId) {
        await repo.updatePreferences({ activeVehicleId: vehicle.id });
      }
    },
    [repo, preferences.activeVehicleId]
  );

  const deleteVehicle = useCallback(
    async (id: string) => {
      await repo.deleteVehicle(id);
      if (preferences.activeVehicleId === id) {
        const remaining = vehicles.filter((v) => v.id !== id);
        await repo.updatePreferences({ activeVehicleId: remaining[0]?.id ?? null });
      }
    },
    [repo, preferences.activeVehicleId, vehicles]
  );

  const saveLog = useCallback(
    async (log: LogEntry) => {
      const previousLog = logs.find((l) => l.id === log.id) ?? null;
      await repo.saveLog(log);
      const targetVehicle = vehicles.find((v) => v.id === log.vehicleId);
      if (targetVehicle) {
        const nextOdometer = reconcileVehicleOdometer(targetVehicle, previousLog, log, logs);
        if (nextOdometer !== null) {
          await repo.saveVehicle({
            ...targetVehicle,
            currentOdometer: nextOdometer,
            updatedAt: new Date().toISOString(),
          });
        }
      }
    },
    [repo, vehicles, logs]
  );

  const deleteLog = useCallback(
    async (id: string): Promise<LogEntry | null> => {
      const existing = logs.find((l) => l.id === id) ?? null;
      await repo.deleteLog(id);
      if (existing) {
        const targetVehicle = vehicles.find((v) => v.id === existing.vehicleId);
        if (targetVehicle) {
          const nextOdometer = reconcileVehicleOdometer(targetVehicle, existing, null, logs);
          if (nextOdometer !== null) {
            await repo.saveVehicle({
              ...targetVehicle,
              currentOdometer: nextOdometer,
              updatedAt: new Date().toISOString(),
            });
          }
        }
      }
      return existing;
    },
    [repo, vehicles, logs]
  );

  const updatePreferences = useCallback(
    async (partial: Partial<UserPreferences>) => {
      await repo.updatePreferences(partial);
    },
    [repo]
  );

  const toggleSampleData = useCallback(
    async (enable: boolean) => {
      if (enable) {
        const sample = buildSampleDataset();
        await repo.loadSampleData(sample.vehicles, sample.logs);
      } else {
        await repo.clearSampleData();
      }
    },
    [repo]
  );

  const replaceAllData = useCallback(
    async (nextVehicles: Vehicle[], nextLogs: LogEntry[], prefs?: Partial<UserPreferences>) => {
      await repo.replaceAllData(nextVehicles, nextLogs, prefs);
    },
    [repo]
  );

  const mergeData = useCallback(
    async (nextVehicles: Vehicle[], nextLogs: LogEntry[]) => {
      await repo.mergeData(nextVehicles, nextLogs);
    },
    [repo]
  );

  const ready = loadedFlags.v && loadedFlags.l && loadedFlags.p;

  return (
    <VehicleDataContext.Provider
      value={{
        repo,
        vehicles,
        logs,
        preferences,
        activeVehicle,
        ready,
        setActiveVehicleId,
        saveVehicle,
        deleteVehicle,
        saveLog,
        deleteLog,
        updatePreferences,
        toggleSampleData,
        replaceAllData,
        mergeData,
      }}
    >
      {children}
    </VehicleDataContext.Provider>
  );
}

export function useVehicleData(): VehicleDataContextValue {
  const ctx = useContext(VehicleDataContext);
  if (!ctx) throw new Error('useVehicleData must be used inside VehicleDataProvider');
  return ctx;
}
