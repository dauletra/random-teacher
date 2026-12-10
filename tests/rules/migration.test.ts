/**
 * End-to-end check of the stage 1 migration on the emulator: legacy data is
 * migrated with the Admin SDK, then the app's own queries must pass the new rules.
 * Run with: npm run test:rules
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { initializeApp, deleteApp, type App } from 'firebase-admin/app';
import { getFirestore, Timestamp as AdminTimestamp, type Firestore as AdminFirestore } from 'firebase-admin/firestore';
import { collection, doc, getDoc, getDocs, query, where, type Firestore } from 'firebase/firestore';
import { planMigration } from '../../scripts/migration/plan';
import { applyOps, decodeBackup, encodeBackup, readSnapshot, restoreBackup } from '../../scripts/migration/io';

const PROJECT = 'demo-random-teacher';
let env: RulesTestEnvironment;
let app: App;
let admin: AdminFirestore;

const options = { utcOffsetMinutes: 300, timestamp: (ms: number) => AdminTimestamp.fromMillis(ms) };
const DEC10_UTC6 = AdminTimestamp.fromMillis(Date.UTC(2026, 11, 10) - 6 * 3600_000);
const DEC10_UTC5 = AdminTimestamp.fromMillis(Date.UTC(2026, 11, 10) - 5 * 3600_000);
const LESSON = 'j1_2026-12-10';

const legacy: Record<string, Record<string, unknown>> = {
  'classes/c1': { teacherId: 'alice', name: '8а' },
  'classes/c2': { teacherId: 'bob', name: '9б' },
  'students/s1': { classId: 'c1', firstName: 'Әли', lastName: 'Ахметов' },
  'students/s2': { classId: 'c1', firstName: 'Ая', lastName: 'Бек' },
  'students/s9': { classId: 'c2', firstName: 'Дана', lastName: 'Серікова' },
  'journals/j1': { classId: 'c1', name: 'Жалпы журнал', isDefault: true },
  'journals/j2': { classId: 'c2', name: 'Жалпы журнал', isDefault: true },
  'journalStudents/x1': { journalId: 'j1', studentId: 's1' },
  'journalStudents/j1_s2': { journalId: 'j1', studentId: 's2' },
  'journalStudents/x9': { journalId: 'j2', studentId: 's9' },
  'journalStudents/xGone': { journalId: 'j1', studentId: 'deleted' },
  'lessons/old': { journalId: 'j1', date: DEC10_UTC6 },
  'lessons/dup': { journalId: 'j1', date: DEC10_UTC5 },
  'lessons/bob': { journalId: 'j2', date: DEC10_UTC5 },
  'attendance/a1': { lessonId: 'old', studentId: 's1', isPresent: true },
  'attendance/a2': { lessonId: 'dup', studentId: 's2', isPresent: false },
  'grades/g1': { lessonId: 'old', studentId: 's1', grade: 8 },
  'grades/g2': { lessonId: 'dup', studentId: 's1', grade: 9, updatedAt: AdminTimestamp.fromMillis(Date.now()) },
  'grades/g9': { lessonId: 'bob', studentId: 's9', grade: 7 },
  'grades/gGone': { lessonId: 'deleted', studentId: 's1', grade: 5 },
  'conflicts/c1': { classId: 'c1', conflicts: [{ studentId1: 's2', studentId2: 's1' }] },
};

const client = (uid: string): Firestore => env.authenticatedContext(uid).firestore() as unknown as Firestore;
const owned = (db: Firestore, coll: string, uid: string, field: string, value: string) =>
  getDocs(query(collection(db, coll), where('teacherId', '==', uid), where(field, '==', value)));

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
  app = initializeApp({ projectId: PROJECT }, 'migration-test');
  admin = getFirestore(app);
});

afterAll(async () => {
  await env?.cleanup();
  if (app) await deleteApp(app);
});

beforeEach(async () => {
  await env.clearFirestore();
  const batch = admin.batch();
  for (const [path, data] of Object.entries(legacy)) batch.set(admin.doc(path), data);
  await batch.commit();
});

describe('stage 1 migration on the emulator', () => {
  it('legacy data is invisible to the app until migrated', async () => {
    // Allowed query, but legacy documents have no teacherId: the app would show nothing.
    const students = await assertSucceeds(owned(client('alice'), 'students', 'alice', 'classId', 'c1'));
    expect(students.size).toBe(0);
    await assertFails(getDocs(query(collection(client('alice'), 'students'), where('classId', '==', 'c1'))));
  });

  it('after migration the app reads its data and teachers stay isolated', async () => {
    const plan = planMigration(await readSnapshot(admin), options);
    await applyOps(admin, plan.ops);

    const alice = client('alice');
    const students = await assertSucceeds(owned(alice, 'students', 'alice', 'classId', 'c1'));
    expect(students.size).toBe(2);

    const members = await assertSucceeds(owned(alice, 'journalStudents', 'alice', 'journalId', 'j1'));
    expect(members.docs.map(d => d.id).sort()).toEqual(['j1_s1', 'j1_s2']);

    const lessons = await assertSucceeds(owned(alice, 'lessons', 'alice', 'journalId', 'j1'));
    expect(lessons.docs.map(d => d.id)).toEqual([LESSON]);

    const grades = await assertSucceeds(owned(alice, 'grades', 'alice', 'lessonId', LESSON));
    expect(grades.docs.map(d => [d.id, d.data().grade])).toEqual([[`${LESSON}_s1`, 9]]);

    const attendance = await assertSucceeds(owned(alice, 'attendance', 'alice', 'lessonId', LESSON));
    expect(attendance.size).toBe(2);

    const conflicts = await assertSucceeds(getDoc(doc(alice, 'conflicts/c1')));
    expect(conflicts.data()?.conflicts).toEqual([{ studentId1: 's1', studentId2: 's2' }]);

    await assertFails(getDoc(doc(alice, 'grades/j2_2026-12-10_s9')));
    await assertFails(owned(alice, 'grades', 'bob', 'lessonId', 'j2_2026-12-10'));
    const bobGrades = await assertSucceeds(owned(client('bob'), 'grades', 'bob', 'journalId', 'j2'));
    expect(bobGrades.size).toBe(1);

    expect(planMigration(await readSnapshot(admin), options).ops).toEqual([]);
  });

  it('a backup restores the exact legacy state', async () => {
    const before = await readSnapshot(admin);
    const backup = decodeBackup(encodeBackup(PROJECT, before));

    await applyOps(admin, planMigration(before, options).ops);
    await restoreBackup(admin, backup);

    const restored = await readSnapshot(admin);
    const flat = (s: typeof before) =>
      JSON.stringify(Object.fromEntries(Object.entries(s).map(([c, ds]) =>
        [c, [...ds].sort((a, b) => a.id.localeCompare(b.id))])));
    expect(flat(restored)).toBe(flat(before));
  });
});
