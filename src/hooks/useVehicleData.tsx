import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { db } from '../config/firebase';
import { createFirestoreRepository } from '../services/firestoreRepo';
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
  syncError: string | null;
  retrySync: () => void;
  setActiveVehicleId: (id: string | null) => Promise<void>;
  saveVehicle: (vehicle: Vehicle) => Promise<void>;
  deleteVehicle: (id: string) => Promise<void>;
  saveLog: (log: LogEntry, receiptOverride?: string | null) => Promise<void>;
  deleteLog: (id: string) => Promise<LogEntry | null>;
  loadReceipt: (log: LogEntry) => Promise<string | undefined>;
  getBackupLogsWithReceipts: () => Promise<LogEntry[]>;
  updatePreferences: (partial: Partial<UserPreferences>) => Promise<void>;
  dismissReminder: (reminderId: string) => Promise<void>;
  snoozeReminder: (reminderId: string, untilDate: string) => Promise<void>;
  restoreReminders: () => Promise<void>;
  toggleSampleData: (enable: boolean) => Promise<void>;
  replaceAllData: (
    vehicles: Vehicle[],
    logs: LogEntry[],
    prefs?: Partial<UserPreferences>
  ) => Promise<void>;
  mergeData: (vehicles: Vehicle[], logs: LogEntry[]) => Promise<void>;
}

const DEFAULT_PREFS: UserPreferences = {
  theme: 'system',
  activeVehicleId: null,
  sampleDataEnabled: false,
  dismissedReminderIds: [],
  snoozedReminders: {},
};

const VehicleDataContext = createContext<VehicleDataContextValue | null>(null);

export function VehicleDataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  if (!user || !db) {
    throw new Error('VehicleDataProvider requires an authenticated user and configured Firestore.');
  }

  const repo = useMemo<DataRepository>(
    () => createFirestoreRepository(db!, user.uid),
    [user.uid]
  );

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFS);
  const [loadedFlags, setLoadedFlags] = useState({ v: false, l: false, p: false });
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncEpoch, setSyncEpoch] = useState(0);

  const receiptCacheRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    receiptCacheRef.current.clear();
  }, [user.uid]);

  useEffect(() => {
    setLoadedFlags({ v: false, l: false, p: false });
    setSyncError(null);

    const handleSnapshotError = (label: string) => (err: Error) => {
      setSyncError(`Could not sync ${label}: ${err.message}`);
      setLoadedFlags({ v: true, l: true, p: true });
    };

    const unsubV = repo.subscribeVehicles((data) => {
      setVehicles(data);
      setLoadedFlags((f) => ({ ...f, v: true }));
    }, handleSnapshotError('vehicles'));

    const unsubL = repo.subscribeLogs((data) => {
      setLogs(data);
      setLoadedFlags((f) => ({ ...f, l: true }));
    }, handleSnapshotError('logs'));

    const unsubP = repo.subscribePreferences((data) => {
      setPreferences(data);
      setLoadedFlags((f) => ({ ...f, p: true }));
    }, handleSnapshotError('preferences'));

    return () => {
      unsubV();
      unsubL();
      unsubP();
    };
  }, [repo, syncEpoch]);

  const retrySync = useCallback(() => {
    setSyncEpoch((e) => e + 1);
  }, []);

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
      for (const l of logs) {
        if (l.vehicleId === id) {
          receiptCacheRef.current.delete(l.id);
        }
      }
      if (preferences.activeVehicleId === id) {
        const remaining = vehicles.filter((v) => v.id !== id);
        await repo.updatePreferences({ activeVehicleId: remaining[0]?.id ?? null });
      }
    },
    [repo, preferences.activeVehicleId, vehicles, logs]
  );

  const loadReceipt = useCallback(
    async (log: LogEntry): Promise<string | undefined> => {
      if (log.receiptPhotoDataUrl) return log.receiptPhotoDataUrl;
      const cached = receiptCacheRef.current.get(log.id);
      if (cached) return cached;
      if (!log.hasReceipt) return undefined;
      const fetched = await repo.getReceipt(log.id);
      if (fetched) {
        receiptCacheRef.current.set(log.id, fetched);
      }
      return fetched;
    },
    [repo]
  );

  const saveLog = useCallback(
    async (log: LogEntry, receiptOverride?: string | null) => {
      const previousLog = logs.find((l) => l.id === log.id) ?? null;
      const targetVehicle = vehicles.find((v) => v.id === log.vehicleId);
      let vehicleUpdate: Vehicle | null = null;
      if (targetVehicle) {
        const nextOdometer = reconcileVehicleOdometer(targetVehicle, previousLog, log, logs);
        if (nextOdometer !== null) {
          vehicleUpdate = {
            ...targetVehicle,
            currentOdometer: nextOdometer,
            updatedAt: new Date().toISOString(),
          };
        }
      }

      await repo.saveLogWithVehicleOdometer(log, vehicleUpdate, receiptOverride);

      if (typeof receiptOverride === 'string' && receiptOverride.length > 0) {
        receiptCacheRef.current.set(log.id, receiptOverride);
      } else if (receiptOverride === null) {
        receiptCacheRef.current.delete(log.id);
      } else if (log.receiptPhotoDataUrl) {
        receiptCacheRef.current.set(log.id, log.receiptPhotoDataUrl);
      }
    },
    [repo, vehicles, logs]
  );

  const deleteLog = useCallback(
    async (id: string): Promise<LogEntry | null> => {
      const existing = logs.find((l) => l.id === id) ?? null;
      if (!existing) return null;

      // Capture receipt before deletion so Undo can restore it seamlessly
      let savedReceipt = existing.receiptPhotoDataUrl ?? receiptCacheRef.current.get(id);
      if (!savedReceipt && existing.hasReceipt) {
        try {
          savedReceipt = await repo.getReceipt(id);
        } catch {
          // Proceed with deletion even if receipt fetch fails offline
        }
      }

      const targetVehicle = vehicles.find((v) => v.id === existing.vehicleId);
      let vehicleUpdate: Vehicle | null = null;
      if (targetVehicle) {
        const nextOdometer = reconcileVehicleOdometer(targetVehicle, existing, null, logs);
        if (nextOdometer !== null) {
          vehicleUpdate = {
            ...targetVehicle,
            currentOdometer: nextOdometer,
            updatedAt: new Date().toISOString(),
          };
        }
      }

      await repo.deleteLogWithVehicleOdometer(id, vehicleUpdate);
      receiptCacheRef.current.delete(id);

      return savedReceipt ? { ...existing, receiptPhotoDataUrl: savedReceipt } : existing;
    },
    [repo, vehicles, logs]
  );

  const getBackupLogsWithReceipts = useCallback(async (): Promise<LogEntry[]> => {
    const receipts = await repo.getAllReceipts();
    return logs.map((l) => {
      const photo = l.receiptPhotoDataUrl ?? receipts[l.id];
      return photo ? { ...l, receiptPhotoDataUrl: photo, hasReceipt: true } : l;
    });
  }, [repo, logs]);

  const updatePreferences = useCallback(
    async (partial: Partial<UserPreferences>) => {
      await repo.updatePreferences(partial);
    },
    [repo]
  );

  const dismissReminder = useCallback(
    async (reminderId: string) => {
      const next = Array.from(new Set([...(preferences.dismissedReminderIds ?? []), reminderId]));
      await repo.updatePreferences({ dismissedReminderIds: next });
    },
    [repo, preferences.dismissedReminderIds]
  );

  const snoozeReminder = useCallback(
    async (reminderId: string, untilDate: string) => {
      const next = { ...(preferences.snoozedReminders ?? {}), [reminderId]: untilDate };
      await repo.updatePreferences({ snoozedReminders: next });
    },
    [repo, preferences.snoozedReminders]
  );

  const restoreReminders = useCallback(async () => {
    await repo.updatePreferences({ dismissedReminderIds: [], snoozedReminders: {} });
  }, [repo]);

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
    async (
      nextVehicles: Vehicle[],
      nextLogs: LogEntry[],
      prefs?: Partial<UserPreferences>
    ) => {
      await repo.replaceAllData(nextVehicles, nextLogs, prefs);
      receiptCacheRef.current.clear();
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
        syncError,
        retrySync,
        setActiveVehicleId,
        saveVehicle,
        deleteVehicle,
        saveLog,
        deleteLog,
        loadReceipt,
        getBackupLogsWithReceipts,
        updatePreferences,
        dismissReminder,
        snoozeReminder,
        restoreReminders,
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
