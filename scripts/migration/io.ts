/**
 * Firestore I/O for the stage 1 migration (Admin SDK, bypasses security rules).
 */
import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { MIGRATED_COLLECTIONS, type CollectionName, type DocData, type Op, type Snapshot } from './plan';

const BATCH_LIMIT = 400;

export const readSnapshot = async (db: Firestore): Promise<Snapshot> => {
  const entries = await Promise.all(
    MIGRATED_COLLECTIONS.map(async name => {
      const snap = await db.collection(name).get();
      return [name, snap.docs.map(d => ({ id: d.id, data: d.data() }))] as const;
    })
  );
  return Object.fromEntries(entries) as Snapshot;
};

/** Writes all sets first, then deletes, in batches. Sets are idempotent, so a rerun is safe. */
export const applyOps = async (db: Firestore, ops: Op[]): Promise<void> => {
  const ordered = [...ops.filter(o => o.type === 'set'), ...ops.filter(o => o.type === 'delete')];
  for (let i = 0; i < ordered.length; i += BATCH_LIMIT) {
    const batch = db.batch();
    for (const op of ordered.slice(i, i + BATCH_LIMIT)) {
      const ref = db.collection(op.collection).doc(op.id);
      if (op.type === 'set') batch.set(ref, op.data, { merge: op.merge });
      else batch.delete(ref);
    }
    await batch.commit();
  }
};

// ---------- backup (JSON with tagged timestamps) ----------

const TS_TAG = '__timestamp_ms';

const encode = (value: unknown): unknown => {
  if (value instanceof Timestamp) return { [TS_TAG]: value.toMillis() };
  if (Array.isArray(value)) return value.map(encode);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encode(v)]));
  }
  return value;
};

const decode = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(decode);
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (typeof obj[TS_TAG] === 'number' && Object.keys(obj).length === 1) {
      return Timestamp.fromMillis(obj[TS_TAG] as number);
    }
    return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, decode(v)]));
  }
  return value;
};

export interface Backup {
  projectId: string;
  createdAt: string;
  collections: Snapshot;
}

export const encodeBackup = (projectId: string, snapshot: Snapshot): string =>
  JSON.stringify({ projectId, createdAt: new Date().toISOString(), collections: encode(snapshot) }, null, 1);

export const decodeBackup = (json: string): Backup => {
  const parsed = JSON.parse(json) as { projectId: string; createdAt: string; collections: unknown };
  return { ...parsed, collections: decode(parsed.collections) as Snapshot };
};

/**
 * Makes the migrated collections exactly match the backup: documents not in the
 * backup are deleted, the rest are overwritten.
 */
export const restoreBackup = async (db: Firestore, backup: Backup): Promise<void> => {
  const current = await readSnapshot(db);
  const ops: Op[] = [];
  for (const name of MIGRATED_COLLECTIONS as readonly CollectionName[]) {
    const keep = new Set(backup.collections[name].map(d => d.id));
    for (const d of current[name]) {
      if (!keep.has(d.id)) ops.push({ type: 'delete', collection: name, id: d.id, reason: 'moved' });
    }
    for (const d of backup.collections[name]) {
      ops.push({ type: 'set', collection: name, id: d.id, data: d.data as DocData, merge: false });
    }
  }
  await applyOps(db, ops);
};
