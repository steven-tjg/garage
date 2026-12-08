import {
  collection,
  doc,
  getDoc,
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
  dismissedReminderIds: [],
  snoozedReminders: {},
};

export type BatchOp =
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
    if (Array.isArray(v)) {
      result[k] = v.map((item) =>
        item !== null && typeof item === 'object' ? stripUndefined(item as object) : item
      );
    } else if (v !== null && typeof v === 'object') {
      result[k] = stripUndefined(v as object);
    } else {
      result[k] = v;
    }
  }
  return result as T;
}

function splitReceiptFromLog(
  log: LogEntry,
  receiptOverride?: string | null
): { cleanLog: LogEntry; receiptToWrite?: string; deleteReceipt: boolean } {
  const { receiptPhotoDataUrl: inlinePhoto, ...rest } = log;

  if (typeof receiptOverride === 'string' && receiptOverride.length > 0) {
    return {
      cleanLog: { ...rest, hasReceipt: true },
      receiptToWrite: receiptOverride,
      deleteReceipt: false,
    };
  }

  if (receiptOverride === null) {
    return {
      cleanLog: { ...rest, hasReceipt: false },
      deleteReceipt: true,
    };
  }

  // receiptOverride === undefined: offload inline photo if present, otherwise preserve hasReceipt
  if (inlinePhoto) {
    return {
      cleanLog: { ...rest, hasReceipt: true },
      receiptToWrite: inlinePhoto,
      deleteReceipt: false,
    };
  }

  return {
    cleanLog: { ...rest, hasReceipt: Boolean(rest.hasReceipt) },
    deleteReceipt: false,
  };
}

export function createFirestoreRepository(db: Firestore, uid: string): DataRepository {
  const vehiclesCol = collection(db, 'users', uid, 'vehicles');
  const logsCol = collection(db, 'users', uid, 'logs');
  const receiptsCol = collection(db, 'users', uid, 'receipts');
  const prefsDoc = doc(db, 'users', uid, 'meta', 'preferences');

  return {
    mode: 'firebase',

    subscribeVehicles(cb, onError) {
      const q = query(vehiclesCol, orderBy('createdAt', 'asc'));
      return onSnapshot(
        q,
        (snap) => {
          cb(snap.docs.map((d) => d.data() as Vehicle));
        },
        (err) => {
          onError?.(err);
        }
      );
    },

    subscribeLogs(cb, onError) {
      const q = query(logsCol, orderBy('date', 'desc'));
      return onSnapshot(
        q,
        (snap) => {
          cb(
            snap.docs.map((d) => {
              const data = d.data() as LogEntry;
              return {
                ...data,
                hasReceipt: Boolean(data.hasReceipt || data.receiptPhotoDataUrl),
              };
            })
          );
        },
        (err) => {
          onError?.(err);
        }
      );
    },

    subscribePreferences(cb, onError) {
      return onSnapshot(
        prefsDoc,
        (snap) => {
          if (!snap.exists()) {
            cb(DEFAULT_PREFS);
          } else {
            cb({ ...DEFAULT_PREFS, ...(snap.data() as Partial<UserPreferences>) });
          }
        },
        (err) => {
          onError?.(err);
        }
      );
    },

    async saveVehicle(vehicle) {
      await setDoc(doc(vehiclesCol, vehicle.id), stripUndefined(vehicle));
    },

    async deleteVehicle(vehicleId) {
      const ops: BatchOp[] = [{ type: 'delete', ref: doc(vehiclesCol, vehicleId) }];
      const logSnap = await getDocs(query(logsCol, where('vehicleId', '==', vehicleId)));
      logSnap.forEach((d) => {
        ops.push({ type: 'delete', ref: d.ref });
        ops.push({ type: 'delete', ref: doc(receiptsCol, d.id) });
      });
      await commitOperationsInChunks(db, ops);
    },

    async saveLogWithVehicleOdometer(log, vehicleUpdate, receiptDataUrl) {
      const { cleanLog, receiptToWrite, deleteReceipt } = splitReceiptFromLog(
        log,
        receiptDataUrl
      );
      const batch = writeBatch(db);
      batch.set(doc(logsCol, cleanLog.id), stripUndefined(cleanLog));

      if (receiptToWrite) {
        batch.set(doc(receiptsCol, cleanLog.id), {
          logId: cleanLog.id,
          vehicleId: cleanLog.vehicleId,
          dataUrl: receiptToWrite,
          updatedAt: cleanLog.updatedAt,
        });
      } else if (deleteReceipt) {
        batch.delete(doc(receiptsCol, cleanLog.id));
      }

      if (vehicleUpdate) {
        batch.set(doc(vehiclesCol, vehicleUpdate.id), stripUndefined(vehicleUpdate));
      }

      await batch.commit();
    },

    async deleteLogWithVehicleOdometer(logId, vehicleUpdate) {
      const batch = writeBatch(db);
      batch.delete(doc(logsCol, logId));
      batch.delete(doc(receiptsCol, logId));
      if (vehicleUpdate) {
        batch.set(doc(vehiclesCol, vehicleUpdate.id), stripUndefined(vehicleUpdate));
      }
      await batch.commit();
    },

    async getReceipt(logId) {
      const snap = await getDoc(doc(receiptsCol, logId));
      if (!snap.exists()) return undefined;
      const data = snap.data() as { dataUrl?: string };
      return typeof data.dataUrl === 'string' ? data.dataUrl : undefined;
    },

    async getAllReceipts() {
      const snap = await getDocs(receiptsCol);
      const map: Record<string, string> = {};
      snap.forEach((d) => {
        const data = d.data() as { dataUrl?: string };
        if (typeof data.dataUrl === 'string') {
          map[d.id] = data.dataUrl;
        }
      });
      return map;
    },

    async updatePreferences(partial) {
      await setDoc(prefsDoc, stripUndefined(partial), { merge: true });
    },

    async loadSampleData(vehicles, logs) {
      const ops: BatchOp[] = [];
      for (const v of vehicles) {
        ops.push({
          type: 'set',
          ref: doc(vehiclesCol, v.id),
          data: stripUndefined(v) as unknown as Record<string, unknown>,
        });
      }
      for (const l of logs) {
        const { cleanLog, receiptToWrite } = splitReceiptFromLog(l);
        ops.push({
          type: 'set',
          ref: doc(logsCol, cleanLog.id),
          data: stripUndefined(cleanLog) as unknown as Record<string, unknown>,
        });
        if (receiptToWrite) {
          ops.push({
            type: 'set',
            ref: doc(receiptsCol, cleanLog.id),
            data: {
              logId: cleanLog.id,
              vehicleId: cleanLog.vehicleId,
              dataUrl: receiptToWrite,
              updatedAt: cleanLog.updatedAt,
            },
          });
        }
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
      lSnap.forEach((d) => {
        ops.push({ type: 'delete', ref: d.ref });
        ops.push({ type: 'delete', ref: doc(receiptsCol, d.id) });
      });
      ops.push({
        type: 'set',
        ref: prefsDoc,
        data: { sampleDataEnabled: false },
        merge: true,
      });
      await commitOperationsInChunks(db, ops);
    },

    async replaceAllData(vehicles, logs, prefs) {
      // Read existing IDs first, write incoming records before deleting obsolete ones
      // so a mid-transfer error never leaves the account wiped.
      const [vSnap, lSnap, rSnap] = await Promise.all([
        getDocs(vehiclesCol),
        getDocs(logsCol),
        getDocs(receiptsCol),
      ]);

      const incomingVehicleIds = new Set(vehicles.map((v) => v.id));
      const incomingLogIds = new Set(logs.map((l) => l.id));
      const incomingReceiptIds = new Set<string>();

      const upsertOps: BatchOp[] = [];
      for (const v of vehicles) {
        upsertOps.push({
          type: 'set',
          ref: doc(vehiclesCol, v.id),
          data: stripUndefined(v) as unknown as Record<string, unknown>,
        });
      }
      for (const l of logs) {
        const { cleanLog, receiptToWrite } = splitReceiptFromLog(l);
        upsertOps.push({
          type: 'set',
          ref: doc(logsCol, cleanLog.id),
          data: stripUndefined(cleanLog) as unknown as Record<string, unknown>,
        });
        if (receiptToWrite) {
          incomingReceiptIds.add(cleanLog.id);
          upsertOps.push({
            type: 'set',
            ref: doc(receiptsCol, cleanLog.id),
            data: {
              logId: cleanLog.id,
              vehicleId: cleanLog.vehicleId,
              dataUrl: receiptToWrite,
              updatedAt: cleanLog.updatedAt,
            },
          });
        }
      }
      upsertOps.push({
        type: 'set',
        ref: prefsDoc,
        data: stripUndefined({
          ...DEFAULT_PREFS,
          ...prefs,
          activeVehicleId: vehicles[0]?.id ?? null,
        }) as unknown as Record<string, unknown>,
      });

      await commitOperationsInChunks(db, upsertOps);

      const deleteOps: BatchOp[] = [];
      vSnap.forEach((d) => {
        if (!incomingVehicleIds.has(d.id)) {
          deleteOps.push({ type: 'delete', ref: d.ref });
        }
      });
      lSnap.forEach((d) => {
        if (!incomingLogIds.has(d.id)) {
          deleteOps.push({ type: 'delete', ref: d.ref });
        }
      });
      rSnap.forEach((d) => {
        if (!incomingReceiptIds.has(d.id)) {
          deleteOps.push({ type: 'delete', ref: d.ref });
        }
      });

      if (deleteOps.length > 0) {
        await commitOperationsInChunks(db, deleteOps);
      }
    },

    async mergeData(vehicles, logs) {
      // Full document replacement per ID (not merge:true) so removed optional fields don't linger.
      const ops: BatchOp[] = [];
      for (const v of vehicles) {
        ops.push({
          type: 'set',
          ref: doc(vehiclesCol, v.id),
          data: stripUndefined(v) as unknown as Record<string, unknown>,
        });
      }
      for (const l of logs) {
        const { cleanLog, receiptToWrite } = splitReceiptFromLog(l);
        ops.push({
          type: 'set',
          ref: doc(logsCol, cleanLog.id),
          data: stripUndefined(cleanLog) as unknown as Record<string, unknown>,
        });
        if (receiptToWrite) {
          ops.push({
            type: 'set',
            ref: doc(receiptsCol, cleanLog.id),
            data: {
              logId: cleanLog.id,
              vehicleId: cleanLog.vehicleId,
              dataUrl: receiptToWrite,
              updatedAt: cleanLog.updatedAt,
            },
          });
        }
      }
      await commitOperationsInChunks(db, ops);
    },
  };
}
