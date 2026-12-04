import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type { LogEntry, UserPreferences, Vehicle } from '../types/models';
import type { DataRepository } from './repository';

const DEFAULT_PREFS: UserPreferences = {
  theme: 'system',
  activeVehicleId: null,
  sampleDataEnabled: false,
};

function stripUndefined<T extends object>(obj: T): T {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      result[k] = stripUndefined(v as object);
    } else {
      result[k] = v;
    }
  }
  return result as T;
}

export function createFirestoreRepository(db: Firestore, uid: string): DataRepository {
  const vehiclesCol = collection(db, 'users', uid, 'vehicles');
  const logsCol = collection(db, 'users', uid, 'logs');
  const prefsDoc = doc(db, 'users', uid, 'meta', 'preferences');

  return {
    mode: 'firebase',

    subscribeVehicles(cb) {
      const q = query(vehiclesCol, orderBy('createdAt', 'asc'));
      return onSnapshot(q, (snap) => {
        cb(snap.docs.map((d) => d.data() as Vehicle));
      });
    },

    subscribeLogs(cb) {
      const q = query(logsCol, orderBy('date', 'desc'));
      return onSnapshot(q, (snap) => {
        cb(snap.docs.map((d) => d.data() as LogEntry));
      });
    },

    subscribePreferences(cb) {
      return onSnapshot(prefsDoc, (snap) => {
        if (!snap.exists()) {
          cb(DEFAULT_PREFS);
        } else {
          cb({ ...DEFAULT_PREFS, ...(snap.data() as Partial<UserPreferences>) });
        }
      });
    },

    async saveVehicle(vehicle) {
      await setDoc(doc(vehiclesCol, vehicle.id), stripUndefined(vehicle));
    },

    async deleteVehicle(vehicleId) {
      const batch = writeBatch(db);
      batch.delete(doc(vehiclesCol, vehicleId));
      const logSnap = await getDocs(query(logsCol, where('vehicleId', '==', vehicleId)));
      logSnap.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    },

    async saveLog(log) {
      await setDoc(doc(logsCol, log.id), stripUndefined(log));
    },

    async deleteLog(logId) {
      await deleteDoc(doc(logsCol, logId));
    },

    async updatePreferences(partial) {
      await setDoc(prefsDoc, stripUndefined(partial), { merge: true });
    },

    async loadSampleData(vehicles, logs) {
      const batch = writeBatch(db);
      for (const v of vehicles) {
        batch.set(doc(vehiclesCol, v.id), stripUndefined(v));
      }
      for (const l of logs) {
        batch.set(doc(logsCol, l.id), stripUndefined(l));
      }
      batch.set(
        prefsDoc,
        stripUndefined({
          sampleDataEnabled: true,
          activeVehicleId: vehicles[0]?.id ?? null,
        }),
        { merge: true }
      );
      await batch.commit();
    },

    async clearSampleData() {
      const batch = writeBatch(db);
      const vSnap = await getDocs(query(vehiclesCol, where('isSample', '==', true)));
      vSnap.forEach((d) => batch.delete(d.ref));
      const lSnap = await getDocs(query(logsCol, where('isSample', '==', true)));
      lSnap.forEach((d) => batch.delete(d.ref));
      batch.set(prefsDoc, { sampleDataEnabled: false }, { merge: true });
      await batch.commit();
    },

    async replaceAllData(vehicles, logs, prefs) {
      const batch = writeBatch(db);
      const [vSnap, lSnap] = await Promise.all([getDocs(vehiclesCol), getDocs(logsCol)]);
      vSnap.forEach((d) => batch.delete(d.ref));
      lSnap.forEach((d) => batch.delete(d.ref));
      for (const v of vehicles) {
        batch.set(doc(vehiclesCol, v.id), stripUndefined(v));
      }
      for (const l of logs) {
        batch.set(doc(logsCol, l.id), stripUndefined(l));
      }
      batch.set(
        prefsDoc,
        stripUndefined({
          ...DEFAULT_PREFS,
          ...prefs,
          activeVehicleId: vehicles[0]?.id ?? null,
        }),
        { merge: true }
      );
      await batch.commit();
    },

    async mergeData(vehicles, logs) {
      const batch = writeBatch(db);
      for (const v of vehicles) {
        batch.set(doc(vehiclesCol, v.id), stripUndefined(v), { merge: true });
      }
      for (const l of logs) {
        batch.set(doc(logsCol, l.id), stripUndefined(l), { merge: true });
      }
      await batch.commit();
    },
  };
}
