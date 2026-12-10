/**
 * Firestore security rules tests.
 * Run with: npm run test:rules (starts the Firestore emulator).
 * Queries mirror the ones the app actually makes (see src/services and src/hooks).
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';

let env: RulesTestEnvironment;

const today = new Date();
today.setHours(0, 0, 0, 0);
const tomorrow = new Date(today);
tomorrow.setDate(tomorrow.getDate() + 1);

// alice owns c1 (j1, s1, l1); bob owns c2 (j2, s2, l2)
const seed: Record<string, Record<string, unknown>> = {
  'classes/c1': { teacherId: 'alice', name: '8а' },
  'classes/c2': { teacherId: 'bob', name: '9б' },
  'students/s1': { classId: 'c1', firstName: 'Әли', lastName: 'Ахметов' },
  'students/s2': { classId: 'c2', firstName: 'Дана', lastName: 'Серікова' },
  'journals/j1': { classId: 'c1', name: 'Жалпы журнал', isDefault: true },
  'journals/j2': { classId: 'c2', name: 'Жалпы журнал', isDefault: true },
  'journalStudents/j1_s1': { journalId: 'j1', studentId: 's1' },
  'journalStudents/j2_s2': { journalId: 'j2', studentId: 's2' },
  'lessons/l1': { journalId: 'j1', date: Timestamp.fromDate(today) },
  'lessons/l2': { journalId: 'j2', date: Timestamp.fromDate(today) },
  'attendance/a1': { lessonId: 'l1', studentId: 's1', isPresent: true },
  'attendance/a2': { lessonId: 'l2', studentId: 's2', isPresent: true },
  'grades/g1': { lessonId: 'l1', studentId: 's1', grade: 8 },
  'grades/g2': { lessonId: 'l2', studentId: 's2', grade: 7 },
  'conflicts/c1': { classId: 'c1', conflicts: [] },
  'conflicts/c2': { classId: 'c2', conflicts: [] },
  'classrooms/r1': { teacherId: 'alice', name: '101', columns: 3, desksPerColumn: [4, 4, 4] },
  'classrooms/r2': { teacherId: 'bob', name: '202', columns: 3, desksPerColumn: [4, 4, 4] },
};

const alice = (): Firestore => env.authenticatedContext('alice').firestore() as unknown as Firestore;
const anon = (): Firestore => env.unauthenticatedContext().firestore() as unknown as Firestore;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-random-teacher',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    await Promise.all(Object.entries(seed).map(([path, data]) => setDoc(doc(db, path), data)));
  });
});

describe('unauthenticated', () => {
  it('cannot read or write anything', async () => {
    const db = anon();
    await assertFails(getDoc(doc(db, 'classes/c1')));
    await assertFails(getDoc(doc(db, 'students/s1')));
    await assertFails(getDocs(query(collection(db, 'grades'), where('lessonId', '==', 'l1'))));
    await assertFails(setDoc(doc(db, 'classes/x'), { teacherId: 'alice', name: 'x' }));
  });
});

describe('classes', () => {
  it('owner can list and read own classes', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, 'classes'), where('teacherId', '==', 'alice'))));
    await assertSucceeds(getDoc(doc(db, 'classes/c1')));
  });

  it('cannot read foreign or all classes', async () => {
    const db = alice();
    await assertFails(getDoc(doc(db, 'classes/c2')));
    await assertFails(getDocs(collection(db, 'classes')));
    await assertFails(getDocs(query(collection(db, 'classes'), where('teacherId', '==', 'bob'))));
  });

  it('can create only for self and cannot hand a class over', async () => {
    const db = alice();
    await assertSucceeds(setDoc(doc(db, 'classes/c3'), { teacherId: 'alice', name: '10в' }));
    await assertFails(setDoc(doc(db, 'classes/c4'), { teacherId: 'bob', name: '10в' }));
    await assertFails(updateDoc(doc(db, 'classes/c1'), { teacherId: 'bob' }));
    await assertFails(deleteDoc(doc(db, 'classes/c2')));
    await assertSucceeds(updateDoc(doc(db, 'classes/c1'), { name: '8ә' }));
  });
});

describe('students', () => {
  it('owner reads students of own class (useStudents, getByClassId)', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, 'students'), where('classId', '==', 'c1'))));
    await assertSucceeds(getDoc(doc(db, 'students/s1')));
  });

  it('cannot read foreign or all students', async () => {
    const db = alice();
    await assertFails(getDocs(collection(db, 'students')));
    await assertFails(getDocs(query(collection(db, 'students'), where('classId', '==', 'c2'))));
    await assertFails(getDoc(doc(db, 'students/s2')));
  });

  it('lookup by IDs (studentService.getByIds) works for own students only', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, 'students'), where(documentId(), 'in', ['s1']))));
    await assertFails(getDocs(query(collection(db, 'students'), where(documentId(), 'in', ['s2']))));
    await assertFails(getDocs(query(collection(db, 'students'), where(documentId(), 'in', ['s1', 's2']))));
  });

  it('an ID lookup with a deleted student fails, which is why JournalPage loads by classId', async () => {
    const db = alice();
    await assertFails(getDocs(query(collection(db, 'students'), where(documentId(), 'in', ['s1', 'deleted-student']))));
  });

  it('writes are limited to own classes', async () => {
    const db = alice();
    await assertSucceeds(setDoc(doc(db, 'students/s3'), { classId: 'c1', firstName: 'А', lastName: 'Б' }));
    await assertFails(setDoc(doc(db, 'students/s4'), { classId: 'c2', firstName: 'А', lastName: 'Б' }));
    await assertFails(updateDoc(doc(db, 'students/s1'), { classId: 'c2' }));
    await assertFails(updateDoc(doc(db, 'students/s2'), { firstName: 'X' }));
    await assertFails(deleteDoc(doc(db, 'students/s2')));
    await assertSucceeds(deleteDoc(doc(db, 'students/s1')));
  });
});

describe('journals', () => {
  it('owner reads own journals (getById, getByClassId, useAllJournals)', async () => {
    const db = alice();
    await assertSucceeds(getDoc(doc(db, 'journals/j1')));
    await assertSucceeds(getDocs(query(collection(db, 'journals'), where('classId', '==', 'c1'))));
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore() as unknown as Firestore, 'classes/c5'), { teacherId: 'alice', name: '11а' });
    });
    await assertSucceeds(getDocs(query(collection(db, 'journals'), where('classId', 'in', ['c1', 'c5']))));
  });

  it('cannot read foreign journals', async () => {
    const db = alice();
    await assertFails(getDoc(doc(db, 'journals/j2')));
    await assertFails(getDocs(query(collection(db, 'journals'), where('classId', 'in', ['c1', 'c2']))));
    await assertFails(setDoc(doc(db, 'journals/j3'), { classId: 'c2', name: 'x', isDefault: false }));
  });
});

describe('journalStudents', () => {
  it('owner manages membership of own journal', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, 'journalStudents'), where('journalId', '==', 'j1'))));
    await assertSucceeds(setDoc(doc(db, 'journalStudents/j1_s9'), { journalId: 'j1', studentId: 's9' }));
    await assertSucceeds(deleteDoc(doc(db, 'journalStudents/j1_s1')));
  });

  it('cannot touch foreign journals or forge IDs', async () => {
    const db = alice();
    await assertFails(getDocs(query(collection(db, 'journalStudents'), where('journalId', '==', 'j2'))));
    await assertFails(setDoc(doc(db, 'journalStudents/j2_s9'), { journalId: 'j2', studentId: 's9' }));
    await assertFails(setDoc(doc(db, 'journalStudents/random'), { journalId: 'j1', studentId: 's9' }));
    await assertFails(deleteDoc(doc(db, 'journalStudents/j2_s2')));
  });
});

describe('lessons', () => {
  it('owner reads and creates lessons (getOrCreateTodayLesson, getByJournalId)', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(
      collection(db, 'lessons'),
      where('journalId', '==', 'j1'),
      where('date', '>=', Timestamp.fromDate(today)),
      where('date', '<', Timestamp.fromDate(tomorrow)),
    )));
    await assertSucceeds(getDocs(query(collection(db, 'lessons'), where('journalId', '==', 'j1'), orderBy('date', 'desc'))));
    await assertSucceeds(setDoc(doc(db, 'lessons/l3'), { journalId: 'j1', date: Timestamp.fromDate(tomorrow) }));
    await assertSucceeds(deleteDoc(doc(db, 'lessons/l1')));
  });

  it('cannot read or write foreign lessons', async () => {
    const db = alice();
    await assertFails(getDocs(query(collection(db, 'lessons'), where('journalId', '==', 'j2'))));
    await assertFails(getDoc(doc(db, 'lessons/l2')));
    await assertFails(setDoc(doc(db, 'lessons/l4'), { journalId: 'j2', date: Timestamp.fromDate(today) }));
    await assertFails(deleteDoc(doc(db, 'lessons/l2')));
  });
});

describe('lesson cascade delete (lessonService.delete)', () => {
  it('owner deletes lesson with its attendance and grades in one batch', async () => {
    const db = alice();
    const batch = writeBatch(db);
    batch.delete(doc(db, 'attendance/a1'));
    batch.delete(doc(db, 'grades/g1'));
    batch.delete(doc(db, 'lessons/l1'));
    await assertSucceeds(batch.commit());
  });

  it('cannot cascade-delete a foreign lesson', async () => {
    const db = alice();
    const batch = writeBatch(db);
    batch.delete(doc(db, 'attendance/a2'));
    batch.delete(doc(db, 'grades/g2'));
    batch.delete(doc(db, 'lessons/l2'));
    await assertFails(batch.commit());
  });
});

describe('attendance', () => {
  it('owner reads and writes attendance of own lessons', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, 'attendance'), where('lessonId', '==', 'l1'))));
    await assertSucceeds(getDocs(query(
      collection(db, 'attendance'),
      where('lessonId', '==', 'l1'),
      where('studentId', '==', 's1'),
    )));
    await assertSucceeds(setDoc(doc(db, 'attendance/a3'), { lessonId: 'l1', studentId: 's9', isPresent: false }));
    await assertSucceeds(updateDoc(doc(db, 'attendance/a1'), { isPresent: false }));
    await assertSucceeds(deleteDoc(doc(db, 'attendance/a1')));
  });

  it('cannot read or write foreign attendance', async () => {
    const db = alice();
    await assertFails(getDocs(query(collection(db, 'attendance'), where('lessonId', '==', 'l2'))));
    await assertFails(getDocs(collection(db, 'attendance')));
    await assertFails(setDoc(doc(db, 'attendance/a4'), { lessonId: 'l2', studentId: 's2', isPresent: false }));
    await assertFails(updateDoc(doc(db, 'attendance/a1'), { lessonId: 'l2' }));
    await assertFails(updateDoc(doc(db, 'attendance/a2'), { isPresent: false }));
  });
});

describe('grades', () => {
  it('owner reads and writes valid grades of own lessons', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, 'grades'), where('lessonId', '==', 'l1'))));
    await assertSucceeds(setDoc(doc(db, 'grades/g3'), { lessonId: 'l1', studentId: 's9', grade: 10 }));
    await assertSucceeds(updateDoc(doc(db, 'grades/g1'), { grade: 1 }));
    await assertSucceeds(deleteDoc(doc(db, 'grades/g1')));
  });

  it('rejects out-of-range or non-integer grades', async () => {
    const db = alice();
    await assertFails(setDoc(doc(db, 'grades/g4'), { lessonId: 'l1', studentId: 's9', grade: 11 }));
    await assertFails(setDoc(doc(db, 'grades/g5'), { lessonId: 'l1', studentId: 's9', grade: 0 }));
    await assertFails(setDoc(doc(db, 'grades/g6'), { lessonId: 'l1', studentId: 's9', grade: 7.5 }));
    await assertFails(updateDoc(doc(db, 'grades/g1'), { grade: '5' }));
  });

  it('cannot read or write foreign grades', async () => {
    const db = alice();
    await assertFails(getDocs(query(collection(db, 'grades'), where('lessonId', '==', 'l2'))));
    await assertFails(getDocs(collection(db, 'grades')));
    await assertFails(setDoc(doc(db, 'grades/g7'), { lessonId: 'l2', studentId: 's2', grade: 5 }));
    await assertFails(deleteDoc(doc(db, 'grades/g2')));
  });
});

describe('conflicts, classrooms', () => {
  it('conflicts follow class ownership', async () => {
    const db = alice();
    await assertSucceeds(getDoc(doc(db, 'conflicts/c1')));
    await assertSucceeds(setDoc(doc(db, 'conflicts/c1'), { id: 'c1', classId: 'c1', conflicts: [] }));
    await assertFails(getDoc(doc(db, 'conflicts/c2')));
    await assertFails(setDoc(doc(db, 'conflicts/c2'), { id: 'c2', classId: 'c2', conflicts: [] }));
  });

  it('classrooms follow teacherId', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, 'classrooms'), where('teacherId', '==', 'alice'))));
    await assertFails(getDoc(doc(db, 'classrooms/r2')));
    await assertFails(getDocs(collection(db, 'classrooms')));
  });
});
