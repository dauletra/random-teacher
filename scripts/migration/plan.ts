/**
 * Stage 1 data migration planner (pure: no I/O, fully unit-tested).
 *
 * Brings existing data to the model the app and firestore.rules now expect:
 * - every document carries `teacherId` (taken from its class);
 * - attendance and grades also carry `journalId`;
 * - deterministic IDs: lessons `{journalId}_{YYYY-MM-DD}`, attendance/grades
 *   `{lessonId}_{studentId}`, journalStudents `{journalId}_{studentId}`;
 * - duplicates (two lessons on one day, two grades for one student) are merged,
 *   keeping the most recently changed record;
 * - orphans (records whose parent was deleted) are removed;
 * - conflict pairs are normalized and deduplicated.
 *
 * Classes without teacherId cannot be attributed to anyone: they and everything
 * below them are left untouched and listed in the report.
 *
 * Running the plan twice is safe: on migrated data it produces no operations.
 */
import { journalStudentId, lessonRecordId } from '../../src/utils/ids';

export const MIGRATED_COLLECTIONS = [
  'classes',
  'students',
  'journals',
  'journalStudents',
  'lessons',
  'attendance',
  'grades',
  'conflicts',
] as const;

export type CollectionName = (typeof MIGRATED_COLLECTIONS)[number];

export interface TimeLike {
  toMillis(): number;
}

export type DocData = Record<string, unknown>;

export interface RawDoc {
  id: string;
  data: DocData;
}

export type Snapshot = Record<CollectionName, RawDoc[]>;

export type Op =
  | { type: 'set'; collection: CollectionName; id: string; data: DocData; merge: boolean }
  | { type: 'delete'; collection: CollectionName; id: string; reason: DeleteReason };

export type DeleteReason = 'orphan' | 'duplicate' | 'moved' | 'invalid';

export interface CollectionReport {
  total: number;
  unchanged: number;
  updated: number;
  moved: number;
  deleted: Record<Exclude<DeleteReason, 'moved'>, number>;
  skipped: number;
}

export interface Plan {
  ops: Op[];
  report: Record<CollectionName, CollectionReport>;
  unownedClassIds: string[];
}

export interface PlanOptions {
  /** Offset of the teachers' time zone from UTC, in minutes (Kazakhstan: +300). */
  utcOffsetMinutes: number;
  /** Builds a timestamp value for the target database from epoch millis. */
  timestamp: (ms: number) => TimeLike;
}

const HOUR = 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, '0');

const isTime = (value: unknown): value is TimeLike =>
  typeof value === 'object' && value !== null && typeof (value as TimeLike).toMillis === 'function';

const millis = (value: unknown): number | undefined => (isTime(value) ? value.toMillis() : undefined);

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.length > 0;

/**
 * Calendar day of a lesson in the teachers' time zone.
 * Lessons were saved at local midnight, possibly under an older offset (Kazakhstan
 * moved from UTC+6 to UTC+5 in 2024, so an old midnight reads as 23:00 of the day
 * before). Adding 12 hours rounds to the nearest midnight and absorbs such shifts.
 */
export const lessonDay = (dateMs: number, utcOffsetMinutes: number) => {
  const shifted = new Date(dateMs + utcOffsetMinutes * 60 * 1000 + 12 * HOUR);
  const y = shifted.getUTCFullYear();
  const m = shifted.getUTCMonth();
  const d = shifted.getUTCDate();
  return {
    key: `${y}-${pad(m + 1)}-${pad(d)}`,
    /** Local midnight of that day, as the app stores it today. */
    midnightMs: Date.UTC(y, m, d) - utcOffsetMinutes * 60 * 1000,
  };
};

const normalizePair = (a: string, b: string) =>
  a < b ? { studentId1: a, studentId2: b } : { studentId1: b, studentId2: a };

const sameValue = (a: unknown, b: unknown): boolean => {
  if (isTime(a) || isTime(b)) return millis(a) === millis(b);
  if (typeof a === 'object' || typeof b === 'object') return JSON.stringify(a) === JSON.stringify(b);
  return a === b;
};

const emptyReport = (): CollectionReport => ({
  total: 0,
  unchanged: 0,
  updated: 0,
  moved: 0,
  deleted: { orphan: 0, duplicate: 0, invalid: 0 },
  skipped: 0,
});

/** Most recently changed record wins; on a tie, the one already at the target ID. */
const recency = (doc: RawDoc) => millis(doc.data.updatedAt) ?? millis(doc.data.createdAt) ?? 0;

export const planMigration = (snapshot: Snapshot, options: PlanOptions): Plan => {
  const ops: Op[] = [];
  const report = Object.fromEntries(
    MIGRATED_COLLECTIONS.map(c => [c, emptyReport()])
  ) as Record<CollectionName, CollectionReport>;

  for (const c of MIGRATED_COLLECTIONS) report[c].total = snapshot[c].length;

  const remove = (collection: CollectionName, id: string, reason: Exclude<DeleteReason, 'moved'>) => {
    ops.push({ type: 'delete', collection, id, reason });
    report[collection].deleted[reason] += 1;
  };

  /**
   * Writes the canonical fields to the target ID. Sources are documents that map
   * to the same target; the newest one supplies the remaining fields.
   */
  const consolidate = (
    collection: CollectionName,
    targetId: string,
    sources: RawDoc[],
    canonical: (winner: RawDoc) => DocData
  ) => {
    const atTarget = sources.find(s => s.id === targetId);
    const winner = [...sources].sort((a, b) =>
      recency(b) - recency(a) || Number(b.id === targetId) - Number(a.id === targetId)
    )[0];
    const fields = canonical(winner);

    if (winner === atTarget) {
      const changed = Object.entries(fields).filter(([k, v]) => !sameValue(winner.data[k], v));
      if (changed.length === 0) {
        report[collection].unchanged += 1;
      } else {
        ops.push({ type: 'set', collection, id: targetId, data: Object.fromEntries(changed), merge: true });
        report[collection].updated += 1;
      }
    } else {
      ops.push({ type: 'set', collection, id: targetId, data: { ...winner.data, ...fields }, merge: false });
      report[collection].moved += 1;
    }

    for (const source of sources) {
      if (source.id === targetId) continue;
      ops.push({ type: 'delete', collection, id: source.id, reason: source === winner ? 'moved' : 'duplicate' });
      if (source !== winner) report[collection].deleted.duplicate += 1;
    }
    // A target overwritten by a newer duplicate counts as a merged duplicate too
    if (atTarget && atTarget !== winner) report[collection].deleted.duplicate += 1;
  };

  const groupBy = (entries: { target: string; doc: RawDoc }[]) => {
    const groups = new Map<string, RawDoc[]>();
    for (const { target, doc } of entries) {
      const list = groups.get(target);
      if (list) list.push(doc);
      else groups.set(target, [doc]);
    }
    return groups;
  };

  // ---------- classes: the source of ownership ----------
  const classOwner = new Map<string, string | null>(); // null = exists but unowned
  const unownedClassIds: string[] = [];
  for (const doc of snapshot.classes) {
    const teacherId = doc.data.teacherId;
    if (isNonEmptyString(teacherId)) {
      classOwner.set(doc.id, teacherId);
      report.classes.unchanged += 1;
    } else {
      classOwner.set(doc.id, null);
      unownedClassIds.push(doc.id);
      report.classes.skipped += 1;
    }
  }

  /** undefined → parent missing (orphan), null → parent unowned (skip). */
  type Owner = string | null | undefined;

  // ---------- students ----------
  const studentOwner = new Map<string, string | null>();
  for (const doc of snapshot.students) {
    const owner: Owner = classOwner.get(doc.data.classId as string);
    if (owner === undefined) { remove('students', doc.id, 'orphan'); continue; }
    studentOwner.set(doc.id, owner);
    if (owner === null) { report.students.skipped += 1; continue; }
    consolidate('students', doc.id, [doc], () => ({ teacherId: owner }));
  }

  // ---------- journals ----------
  const journalOwner = new Map<string, string | null>();
  for (const doc of snapshot.journals) {
    const owner: Owner = classOwner.get(doc.data.classId as string);
    if (owner === undefined) { remove('journals', doc.id, 'orphan'); continue; }
    journalOwner.set(doc.id, owner);
    if (owner === null) { report.journals.skipped += 1; continue; }
    consolidate('journals', doc.id, [doc], () => ({ teacherId: owner }));
  }

  // ---------- journalStudents ----------
  {
    const entries: { target: string; doc: RawDoc }[] = [];
    for (const doc of snapshot.journalStudents) {
      const journalId = doc.data.journalId as string;
      const studentId = doc.data.studentId as string;
      const owner = journalOwner.get(journalId);
      if (owner === undefined || !studentOwner.has(studentId)) { remove('journalStudents', doc.id, 'orphan'); continue; }
      if (owner === null) { report.journalStudents.skipped += 1; continue; }
      entries.push({ target: journalStudentId(journalId, studentId), doc });
    }
    for (const [target, sources] of groupBy(entries)) {
      const { journalId, studentId } = sources[0].data as { journalId: string; studentId: string };
      consolidate('journalStudents', target, sources, () => ({
        teacherId: journalOwner.get(journalId)!,
        journalId,
        studentId,
      }));
    }
  }

  // ---------- lessons ----------
  /** old lesson ID → target lesson (null: lesson left untouched, records skipped too) */
  const lessonTarget = new Map<string, { id: string; journalId: string; teacherId: string } | null>();
  {
    const entries: { target: string; doc: RawDoc }[] = [];
    const midnightOf = new Map<string, number>();
    for (const doc of snapshot.lessons) {
      const journalId = doc.data.journalId as string;
      const owner = journalOwner.get(journalId);
      if (owner === undefined) { remove('lessons', doc.id, 'orphan'); continue; }
      if (owner === null) { lessonTarget.set(doc.id, null); report.lessons.skipped += 1; continue; }
      const dateMs = millis(doc.data.date);
      if (dateMs === undefined) { remove('lessons', doc.id, 'invalid'); continue; }

      const day = lessonDay(dateMs, options.utcOffsetMinutes);
      const target = `${journalId}_${day.key}`;
      midnightOf.set(target, day.midnightMs);
      lessonTarget.set(doc.id, { id: target, journalId, teacherId: owner });
      entries.push({ target, doc });
    }
    for (const [target, sources] of groupBy(entries)) {
      const journalId = sources[0].data.journalId as string;
      consolidate('lessons', target, sources, () => ({
        teacherId: journalOwner.get(journalId)!,
        journalId,
        date: options.timestamp(midnightOf.get(target)!),
      }));
    }
  }

  // ---------- attendance & grades ----------
  const planRecords = (
    collection: 'attendance' | 'grades',
    valueOf: (data: DocData) => DocData | null
  ) => {
    const entries: { target: string; doc: RawDoc }[] = [];
    const valueByDoc = new Map<RawDoc, DocData>();
    for (const doc of snapshot[collection]) {
      const lesson = lessonTarget.get(doc.data.lessonId as string);
      const studentId = doc.data.studentId as string;
      if (lesson === undefined || !studentOwner.has(studentId)) { remove(collection, doc.id, 'orphan'); continue; }
      if (lesson === null) { report[collection].skipped += 1; continue; }
      const value = valueOf(doc.data);
      if (!value) { remove(collection, doc.id, 'invalid'); continue; }
      valueByDoc.set(doc, value);
      entries.push({ target: lessonRecordId(lesson.id, studentId), doc });
    }
    for (const [target, sources] of groupBy(entries)) {
      const lesson = lessonTarget.get(sources[0].data.lessonId as string)!;
      consolidate(collection, target, sources, winner => ({
        teacherId: lesson.teacherId,
        journalId: lesson.journalId,
        lessonId: lesson.id,
        studentId: winner.data.studentId,
        ...valueByDoc.get(winner),
      }));
    }
  };

  planRecords('attendance', data => (typeof data.isPresent === 'boolean' ? { isPresent: data.isPresent } : null));
  planRecords('grades', data => {
    const grade = typeof data.grade === 'string' ? Number(data.grade.trim()) : data.grade;
    return typeof grade === 'number' && Number.isInteger(grade) && grade >= 1 && grade <= 10 ? { grade } : null;
  });

  // ---------- conflicts (document ID = classId) ----------
  for (const doc of snapshot.conflicts) {
    const owner: Owner = classOwner.get(doc.id);
    if (owner === undefined) { remove('conflicts', doc.id, 'orphan'); continue; }
    if (owner === null) { report.conflicts.skipped += 1; continue; }

    const pairs = new Map<string, { studentId1: string; studentId2: string }>();
    const raw = Array.isArray(doc.data.conflicts) ? doc.data.conflicts : [];
    for (const item of raw as { studentId1?: unknown; studentId2?: unknown }[]) {
      const a = item?.studentId1;
      const b = item?.studentId2;
      if (!isNonEmptyString(a) || !isNonEmptyString(b) || a === b) continue;
      if (!studentOwner.has(a) || !studentOwner.has(b)) continue;
      const pair = normalizePair(a, b);
      pairs.set(`${pair.studentId1}|${pair.studentId2}`, pair);
    }
    const conflicts = [...pairs.values()].sort((x, y) =>
      x.studentId1.localeCompare(y.studentId1) || x.studentId2.localeCompare(y.studentId2)
    );
    consolidate('conflicts', doc.id, [doc], () => ({ teacherId: owner, classId: doc.id, conflicts }));
  }

  // Never delete a document that is also a write target in the same collection.
  const targets = new Set(ops.filter(o => o.type === 'set').map(o => `${o.collection}/${o.id}`));
  const safeOps = ops.filter(o => o.type === 'set' || !targets.has(`${o.collection}/${o.id}`));

  return { ops: safeOps, report, unownedClassIds };
};
