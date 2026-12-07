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
  type DocumentReference,
  type Firestore,
} from 'firebase/firestore';
import type { LogEntry, UserPreferences, Vehicle } from '../types/models';
import type { DataRepository } from './repository';

const DEFAULT_PREFS: UserPreferences = {
  theme: 'system',
  activeVehicleId: null,
  sampleDataEnabled: false,
};

type BatchOp =
  | { type: 'set'; ref: DocumentReference; data: Record<string, unknown>; merge?: boolean }
  | { type: 'delete'; ref: DocumentReference };

export async function commitOperationsInChunks(
  db: Firestore,
  ops: BatchOp[],
  chunkSize = 400
): Promise<void> {
  for (let i = 0; i < ops.length; i += chunkSize) {
    const batch = writeBatch(db);
    const slice = ops.slice(i, i + chunkSize);
    for (const op of slice) {
      if (op.type === 'delete') {
        batch.delete(op.ref);
      } else if (op.merge) {
        batch.set(op.ref, op.data, { merge: true });
      } else {
        batch.set(op.ref, op.data);
      }
    }
    await batch.commit();
  }
}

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
      const ops: BatchOp[] = [{ type: 'delete', ref: doc(vehiclesCol, vehicleId) }];
      const logSnap = await getDocs(query(logsCol, where('vehicleId', '==', vehicleId)));
      logSnap.forEach((d) => ops.push({ type: 'delete', ref: d.ref }));
      await commitOperationsInChunks(db, ops);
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
      const ops: BatchOp[] = [];
      for (const v of vehicles) {
        ops.push({ type: 'set', ref: doc(vehiclesCol, v.id), data: stripUndefined(v) as unknown as Record<string, unknown> });
      }
      for (const l of logs) {
        ops.push({ type: 'set', ref: doc(logsCol, l.id), data: stripUndefined(l) as unknown as Record<string, unknown> });
      }
      ops.push({
        type: 'set',
        ref: prefsDoc,
        data: stripUndefined({
          sampleDataEnabled: true,
          activeVehicleId: vehicles[0]?.id ?? null,
        }) as unknown as Record<string, unknown>,
        merge: true,
      });
      await commitOperationsInChunks(db, ops);
    },

    async clearSampleData() {
      const ops: BatchOp[] = [];
      const [vSnap, lSnap] = await Promise.all([
        getDocs(query(vehiclesCol, where('isSample', '==', true))),
        getDocs(query(logsCol, where('isSample', '==', true))),
      ]);
      vSnap.forEach((d) => ops.push({ type: 'delete', ref: d.ref }));
      lSnap.forEach((d) => ops.push({ type: 'delete', ref: d.ref }));
      ops.push({
        type: 'set',
        ref: prefsDoc,
        data: { sampleDataEnabled: false },
        merge: true,
      });
      await commitOperationsInChunks(db, ops);
    },

    async replaceAllData(vehicles, logs, prefs) {
      const ops: BatchOp[] = [];
      const [vSnap, lSnap] = await Promise.all([getDocs(vehiclesCol), getDocs(logsCol)]);
      vSnap.forEach((d) => ops.push({ type: 'delete', ref: d.ref }));
      lSnap.forEach((d) => ops.push({ type: 'delete', ref: d.ref }));
      for (const v of vehicles) {
        ops.push({ type: 'set', ref: doc(vehiclesCol, v.id), data: stripUndefined(v) as unknown as Record<string, unknown> });
      }
      for (const l of logs) {
        ops.push({ type: 'set', ref: doc(logsCol, l.id), data: stripUndefined(l) as unknown as Record<string, unknown> });
      }
      ops.push({
        type: 'set',
        ref: prefsDoc,
        data: stripUndefined({
          ...DEFAULT_PREFS,
          ...prefs,
          activeVehicleId: vehicles[0]?.id ?? null,
        }) as unknown as Record<string, unknown>,
        merge: true,
      });
      await commitOperationsInChunks(db, ops);
    },

    async mergeData(vehicles, logs) {
      const ops: BatchOp[] = [];
      for (const v of vehicles) {
        ops.push({ type: 'set', ref: doc(vehiclesCol, v.id), data: stripUndefined(v) as unknown as Record<string, unknown>, merge: true });
      }
      for (const l of logs) {
        ops.push({ type: 'set', ref: doc(logsCol, l.id), data: stripUndefined(l) as unknown as Record<string, unknown>, merge: true });
      }
      await commitOperationsInChunks(db, ops);
    },
  };
}
