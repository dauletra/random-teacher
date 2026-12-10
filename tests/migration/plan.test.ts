import { describe, expect, it } from 'vitest';
import {
  MIGRATED_COLLECTIONS,
  lessonDay,
  planMigration,
  type CollectionName,
  type DocData,
  type Op,
  type Snapshot,
  type TimeLike,
} from '../../scripts/migration/plan';

const ts = (ms: number): TimeLike & { ms: number } => ({ ms, toMillis: () => ms });
const options = { utcOffsetMinutes: 300, timestamp: ts };

// 2026-12-10 00:00 in UTC+5 and in the old UTC+6
const DEC10_UTC5 = Date.UTC(2026, 11, 10) - 5 * 3600_000;
const DEC10_UTC6 = Date.UTC(2026, 11, 10) - 6 * 3600_000;

const snapshotOf = (data: Partial<Record<CollectionName, Record<string, DocData>>>): Snapshot =>
  Object.fromEntries(
    MIGRATED_COLLECTIONS.map(c => [c, Object.entries(data[c] ?? {}).map(([id, d]) => ({ id, data: d }))])
  ) as Snapshot;

/** Applies ops to an in-memory snapshot, the way applyOps does (sets, then deletes). */
const apply = (snapshot: Snapshot, ops: Op[]): Snapshot => {
  const next = Object.fromEntries(
    MIGRATED_COLLECTIONS.map(c => [c, new Map(snapshot[c].map(d => [d.id, d.data]))])
  ) as Record<CollectionName, Map<string, DocData>>;
  for (const op of ops.filter(o => o.type === 'set')) {
    if (op.type !== 'set') continue;
    const prev = op.merge ? next[op.collection].get(op.id) ?? {} : {};
    next[op.collection].set(op.id, { ...prev, ...op.data });
  }
  for (const op of ops) if (op.type === 'delete') next[op.collection].delete(op.id);
  return Object.fromEntries(
    MIGRATED_COLLECTIONS.map(c => [c, [...next[c]].map(([id, data]) => ({ id, data }))])
  ) as Snapshot;
};

const docs = (snapshot: Snapshot, c: CollectionName) =>
  Object.fromEntries(snapshot[c].map(d => [d.id, d.data]));

const legacy = () =>
  snapshotOf({
    classes: {
      c1: { teacherId: 'alice', name: '8а' },
      cX: { name: 'no owner' },
    },
    students: {
      s1: { classId: 'c1', firstName: 'А', lastName: 'Б' },
      s2: { classId: 'c1', firstName: 'В', lastName: 'Г' },
      sGone: { classId: 'deleted-class', firstName: 'Д', lastName: 'Е' },
      sX: { classId: 'cX', firstName: 'Ж', lastName: 'З' },
    },
    journals: {
      j1: { classId: 'c1', name: 'Жалпы журнал', isDefault: true },
      jX: { classId: 'cX', name: 'Жалпы журнал', isDefault: true },
    },
    journalStudents: {
      randomA: { journalId: 'j1', studentId: 's1' },
      j1_s1: { journalId: 'j1', studentId: 's1' },
      randomB: { journalId: 'j1', studentId: 's2' },
      randomC: { journalId: 'j1', studentId: 'sGone' },
    },
    lessons: {
      // the same day saved twice: once before the 2024 time-zone change, once after
      lOld: { journalId: 'j1', date: ts(DEC10_UTC6) },
      lNew: { journalId: 'j1', date: ts(DEC10_UTC5) },
      lOrphan: { journalId: 'deleted-journal', date: ts(DEC10_UTC5) },
      lX: { journalId: 'jX', date: ts(DEC10_UTC5) },
    },
    attendance: {
      a1: { lessonId: 'lOld', studentId: 's1', isPresent: false, createdAt: ts(1) },
      a2: { lessonId: 'lNew', studentId: 's1', isPresent: true, createdAt: ts(2) },
      a3: { lessonId: 'lOrphan', studentId: 's1', isPresent: true },
      aX: { lessonId: 'lX', studentId: 'sX', isPresent: true },
    },
    grades: {
      g1: { lessonId: 'lOld', studentId: 's1', grade: 6, createdAt: ts(1) },
      g2: { lessonId: 'lNew', studentId: 's1', grade: 9, createdAt: ts(1), updatedAt: ts(5) },
      g3: { lessonId: 'lNew', studentId: 's2', grade: '7' },
      g4: { lessonId: 'lNew', studentId: 's2', grade: 11, createdAt: ts(9) },
      g5: { lessonId: 'lNew', studentId: 'sGone', grade: 5 },
    },
    conflicts: {
      c1: { classId: 'c1', conflicts: [
        { studentId1: 's2', studentId2: 's1' },
        { studentId1: 's1', studentId2: 's2' },
        { studentId1: 's1', studentId2: 'sGone' },
        { studentId1: 's1', studentId2: 's1' },
      ] },
      cDeleted: { classId: 'cDeleted', conflicts: [] },
    },
  });

describe('lessonDay', () => {
  it('maps midnight in UTC+5 and the old UTC+6 to the same calendar day', () => {
    expect(lessonDay(DEC10_UTC5, 300).key).toBe('2026-12-10');
    expect(lessonDay(DEC10_UTC6, 300).key).toBe('2026-12-10');
    expect(lessonDay(DEC10_UTC6, 300).midnightMs).toBe(DEC10_UTC5);
  });

  it('handles month and year boundaries', () => {
    expect(lessonDay(Date.UTC(2026, 0, 1) - 5 * 3600_000, 300).key).toBe('2026-01-01');
    expect(lessonDay(Date.UTC(2026, 0, 1) - 6 * 3600_000, 300).key).toBe('2026-01-01');
  });
});

describe('planMigration', () => {
  const plan = planMigration(legacy(), options);
  const after = apply(legacy(), plan.ops);

  it('adds teacherId from the class and leaves unowned classes untouched', () => {
    expect(docs(after, 'students').s1.teacherId).toBe('alice');
    expect(docs(after, 'journals').j1.teacherId).toBe('alice');
    expect(docs(after, 'students').sX).toEqual({ classId: 'cX', firstName: 'Ж', lastName: 'З' });
    expect(docs(after, 'lessons').lX).toBeDefined();
    expect(docs(after, 'attendance').aX).toBeDefined();
    expect(plan.unownedClassIds).toEqual(['cX']);
  });

  it('removes orphans', () => {
    expect(docs(after, 'students').sGone).toBeUndefined();
    expect(docs(after, 'lessons').lOrphan).toBeUndefined();
    expect(docs(after, 'attendance').a3).toBeUndefined();
    expect(docs(after, 'journalStudents').randomC).toBeUndefined();
    expect(docs(after, 'conflicts').cDeleted).toBeUndefined();
    expect(Object.keys(docs(after, 'grades'))).not.toContain('g5');
  });

  it('moves memberships to deterministic IDs and merges duplicates', () => {
    expect(Object.keys(docs(after, 'journalStudents')).sort()).toEqual(['j1_s1', 'j1_s2']);
    expect(docs(after, 'journalStudents').j1_s2).toMatchObject({ teacherId: 'alice', journalId: 'j1', studentId: 's2' });
  });

  it('merges two lessons of one day into {journalId}_{date} at local midnight', () => {
    const lessons = docs(after, 'lessons');
    expect(Object.keys(lessons).sort()).toEqual(['j1_2026-12-10', 'lX']);
    expect((lessons['j1_2026-12-10'].date as TimeLike).toMillis()).toBe(DEC10_UTC5);
    expect(lessons['j1_2026-12-10'].teacherId).toBe('alice');
  });

  it('keeps the most recently changed record when merging duplicates', () => {
    const grades = docs(after, 'grades');
    const attendance = docs(after, 'attendance');
    expect(grades['j1_2026-12-10_s1']).toMatchObject({
      teacherId: 'alice', journalId: 'j1', lessonId: 'j1_2026-12-10', studentId: 's1', grade: 9,
    });
    expect(attendance['j1_2026-12-10_s1']).toMatchObject({ isPresent: true, journalId: 'j1' });
  });

  it('coerces numeric strings and drops invalid grades', () => {
    const grades = docs(after, 'grades');
    expect(grades['j1_2026-12-10_s2'].grade).toBe(7);
    expect(plan.report.grades.deleted.invalid).toBe(1);
  });

  it('normalizes and cleans conflict pairs', () => {
    expect(docs(after, 'conflicts').c1).toMatchObject({
      teacherId: 'alice',
      classId: 'c1',
      conflicts: [{ studentId1: 's1', studentId2: 's2' }],
    });
  });

  it('is idempotent: a second run plans nothing', () => {
    const second = planMigration(after, options);
    expect(second.ops).toEqual([]);
  });

  it('never deletes a document it also writes', () => {
    const written = new Set(plan.ops.filter(o => o.type === 'set').map(o => `${o.collection}/${o.id}`));
    const deleted = plan.ops.filter(o => o.type === 'delete').map(o => `${o.collection}/${o.id}`);
    expect(deleted.filter(p => written.has(p))).toEqual([]);
  });
});
