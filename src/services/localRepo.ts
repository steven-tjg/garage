import Dexie, { liveQuery, type Table } from 'dexie';
import type { LogEntry, UserPreferences, Vehicle } from '../types/models';
import type { DataRepository } from './repository';

interface PrefsRow {
  key: 'preferences';
  value: UserPreferences;
}

class GarasiKuDatabase extends Dexie {
  vehicles!: Table<Vehicle, string>;
  logs!: Table<LogEntry, string>;
  settings!: Table<PrefsRow, string>;

  constructor() {
    super('garasiku_local_db');
    this.version(1).stores({
      vehicles: 'id, type, isSample, updatedAt',
      logs: 'id, vehicleId, category, date, isSample, [vehicleId+date]',
      settings: 'key',
    });
  }
}

export const localDb = new GarasiKuDatabase();

const DEFAULT_PREFS: UserPreferences = {
  theme: 'system',
  activeVehicleId: null,
  sampleDataEnabled: false,
};

export function createLocalRepository(): DataRepository {
  return {
    mode: 'local',

    subscribeVehicles(cb) {
      const sub = liveQuery(() =>
        localDb.vehicles.toArray().then((list) =>
          list.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        )
      ).subscribe({ next: cb });
      return () => sub.unsubscribe();
    },

    subscribeLogs(cb) {
      const sub = liveQuery(() =>
        localDb.logs.toArray().then((list) =>
          list.sort((a, b) => b.date.localeCompare(a.date))
        )
      ).subscribe({ next: cb });
      return () => sub.unsubscribe();
    },

    subscribePreferences(cb) {
      const sub = liveQuery(async () => {
        const row = await localDb.settings.get('preferences');
        return row?.value ?? DEFAULT_PREFS;
      }).subscribe({ next: cb });
      return () => sub.unsubscribe();
    },

    async saveVehicle(vehicle) {
      await localDb.vehicles.put(vehicle);
    },

    async deleteVehicle(vehicleId) {
      await localDb.transaction('rw', localDb.vehicles, localDb.logs, async () => {
        await localDb.vehicles.delete(vehicleId);
        await localDb.logs.where('vehicleId').equals(vehicleId).delete();
      });
    },

    async saveLog(log) {
      await localDb.logs.put(log);
    },

    async deleteLog(logId) {
      await localDb.logs.delete(logId);
    },

    async updatePreferences(partial) {
      await localDb.transaction('rw', localDb.settings, async () => {
        const existing = (await localDb.settings.get('preferences'))?.value ?? DEFAULT_PREFS;
        await localDb.settings.put({
          key: 'preferences',
          value: { ...existing, ...partial },
        });
      });
    },

    async loadSampleData(vehicles, logs) {
      await localDb.transaction('rw', localDb.vehicles, localDb.logs, localDb.settings, async () => {
        await localDb.vehicles.bulkPut(vehicles);
        await localDb.logs.bulkPut(logs);
        const existing = (await localDb.settings.get('preferences'))?.value ?? DEFAULT_PREFS;
        await localDb.settings.put({
          key: 'preferences',
          value: {
            ...existing,
            sampleDataEnabled: true,
            activeVehicleId: existing.activeVehicleId ?? vehicles[0]?.id ?? null,
          },
        });
      });
    },

    async clearSampleData() {
      await localDb.transaction('rw', localDb.vehicles, localDb.logs, localDb.settings, async () => {
        const sampleVehicles = await localDb.vehicles
          .filter((v) => Boolean(v.isSample))
          .primaryKeys();
        const sampleLogs = await localDb.logs
          .filter((l) => Boolean(l.isSample))
          .primaryKeys();
        await localDb.vehicles.bulkDelete(sampleVehicles);
        await localDb.logs.bulkDelete(sampleLogs);
        const existing = (await localDb.settings.get('preferences'))?.value ?? DEFAULT_PREFS;
        await localDb.settings.put({
          key: 'preferences',
          value: { ...existing, sampleDataEnabled: false },
        });
      });
    },

    async replaceAllData(vehicles, logs, prefs) {
      await localDb.transaction('rw', localDb.vehicles, localDb.logs, localDb.settings, async () => {
        await localDb.vehicles.clear();
        await localDb.logs.clear();
        await localDb.vehicles.bulkPut(vehicles);
        await localDb.logs.bulkPut(logs);
        const existing = (await localDb.settings.get('preferences'))?.value ?? DEFAULT_PREFS;
        await localDb.settings.put({
          key: 'preferences',
          value: {
            ...existing,
            ...prefs,
            activeVehicleId: vehicles[0]?.id ?? null,
          },
        });
      });
    },

    async mergeData(vehicles, logs) {
      await localDb.transaction('rw', localDb.vehicles, localDb.logs, async () => {
        await localDb.vehicles.bulkPut(vehicles);
        await localDb.logs.bulkPut(logs);
      });
    },
  };
}
