/**
 * Firestore security rules tests.
 * Run with: npm run test:rules (starts the Firestore emulator).
 * Operations mirror what the app does (see src/services and src/hooks).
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
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';

let env: RulesTestEnvironment;

const DAY = Timestamp.fromDate(new Date(2026, 11, 10));
const L1 = 'j1_2026-12-10'; // alice's lesson
const L2 = 'j2_2026-12-10'; // bob's lesson
const L1_NEW = 'j1_2026-12-11'; // a day with nothing recorded yet

// alice owns c1 (j1, s1); bob owns c2 (j2, s2)
const seed: Record<string, Record<string, unknown>> = {
  'classes/c1': { teacherId: 'alice', name: '8а' },
  'classes/c2': { teacherId: 'bob', name: '9б' },
  'students/s1': { teacherId: 'alice', classId: 'c1', firstName: 'Әли', lastName: 'Ахметов' },
  'students/s2': { teacherId: 'bob', classId: 'c2', firstName: 'Дана', lastName: 'Серікова' },
  'journals/j1': { teacherId: 'alice', classId: 'c1', name: 'Жалпы журнал', isDefault: true },
  'journals/j2': { teacherId: 'bob', classId: 'c2', name: 'Жалпы журнал', isDefault: true },
  'journalStudents/j1_s1': { teacherId: 'alice', journalId: 'j1', studentId: 's1' },
  'journalStudents/j2_s2': { teacherId: 'bob', journalId: 'j2', studentId: 's2' },
  [`lessons/${L1}`]: { teacherId: 'alice', journalId: 'j1', date: DAY },
  [`lessons/${L2}`]: { teacherId: 'bob', journalId: 'j2', date: DAY },
  [`attendance/${L1}_s1`]: { teacherId: 'alice', journalId: 'j1', lessonId: L1, studentId: 's1', isPresent: true },
  [`attendance/${L2}_s2`]: { teacherId: 'bob', journalId: 'j2', lessonId: L2, studentId: 's2', isPresent: true },
  [`grades/${L1}_s1`]: { teacherId: 'alice', journalId: 'j1', lessonId: L1, studentId: 's1', grade: 8 },
  [`grades/${L2}_s2`]: { teacherId: 'bob', journalId: 'j2', lessonId: L2, studentId: 's2', grade: 7 },
  'conflicts/c1': { teacherId: 'alice', classId: 'c1', conflicts: [] },
  'conflicts/c2': { teacherId: 'bob', classId: 'c2', conflicts: [] },
  'classrooms/r1': { teacherId: 'alice', name: '101', columns: 3, desksPerColumn: [4, 4, 4] },
  'classrooms/r2': { teacherId: 'bob', name: '202', columns: 3, desksPerColumn: [4, 4, 4] },
  'seatingArrangements/j1_r1': { teacherId: 'alice', journalId: 'j1', classroomId: 'r1', desks: [] },
  'seatingArrangements/j2_r2': { teacherId: 'bob', journalId: 'j2', classroomId: 'r2', desks: [] },
  [`randomizerStates/${L2}`]: { teacherId: 'bob', journalId: 'j2', lessonId: L2, mode: 'one', removeAfterPick: true, pickCount: 0 },
  [`randomizerPlans/${L2}`]: { teacherId: 'bob', journalId: 'j2', lessonId: L2, picks: [], hidden: [] },
  'boards/bob': { teacherId: 'bob', deviceId: 'd2', journalId: 'j2', lessonId: L2 },
};

const alice = (): Firestore => env.authenticatedContext('alice').firestore() as unknown as Firestore;
const anon = (): Firestore => env.unauthenticatedContext().firestore() as unknown as Firestore;
const mine = where('teacherId', '==', 'alice');

const record = (lessonId: string, studentId: string, journalId = 'j1') => ({
  teacherId: 'alice',
  journalId,
  lessonId,
  studentId,
});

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
    await assertFails(getDoc(doc(db, 'classes/missing')));
    await assertFails(getDocs(query(collection(db, 'students'), where('teacherId', '==', 'alice'))));
    await assertFails(setDoc(doc(db, 'classes/x'), { teacherId: 'alice', name: 'x' }));
  });
});

describe('classes', () => {
  it('owner lists and reads own classes (useClasses, useClass)', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, 'classes'), mine)));
    await assertSucceeds(getDoc(doc(db, 'classes/c1')));
    await assertSucceeds(getDoc(doc(db, 'classes/missing')));
  });

  it('cannot read foreign or unfiltered classes', async () => {
    const db = alice();
    await assertFails(getDoc(doc(db, 'classes/c2')));
    await assertFails(getDocs(collection(db, 'classes')));
    await assertFails(getDocs(query(collection(db, 'classes'), where('teacherId', '==', 'bob'))));
  });

  it('creates class with default journal in one batch (classService.create)', async () => {
    const db = alice();
    const batch = writeBatch(db);
    batch.set(doc(db, 'classes/c3'), { teacherId: 'alice', name: '10в' });
    batch.set(doc(db, 'journals/j3'), { teacherId: 'alice', classId: 'c3', name: 'Жалпы журнал', isDefault: true });
    await assertSucceeds(batch.commit());
  });

  it('cannot create for others, hand over, or break fields', async () => {
    const db = alice();
    await assertFails(setDoc(doc(db, 'classes/c4'), { teacherId: 'bob', name: '10в' }));
    await assertFails(setDoc(doc(db, 'classes/c5'), { teacherId: 'alice', name: '' }));
    await assertFails(updateDoc(doc(db, 'classes/c1'), { teacherId: 'bob' }));
    await assertFails(updateDoc(doc(db, 'classes/c2'), { name: 'x' }));
    await assertFails(deleteDoc(doc(db, 'classes/c2')));
    await assertSucceeds(updateDoc(doc(db, 'classes/c1'), { name: '8ә', updatedAt: Timestamp.now() }));
  });
});

describe('students', () => {
  it('owner lists students of a class with the teacher filter (useStudents)', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, 'students'), mine, where('classId', '==', 'c1'))));
  });

  it('queries without the teacher filter are rejected', async () => {
    const db = alice();
    await assertFails(getDocs(query(collection(db, 'students'), where('classId', '==', 'c1'))));
    await assertFails(getDocs(collection(db, 'students')));
    await assertFails(getDoc(doc(db, 'students/s2')));
  });

  it('creates student with default-journal membership in one batch (studentService.create)', async () => {
    const db = alice();
    const batch = writeBatch(db);
    batch.set(doc(db, 'students/s3'), { teacherId: 'alice', classId: 'c1', firstName: 'Ая', lastName: 'Бек' });
    batch.set(doc(db, 'journalStudents/j1_s3'), { teacherId: 'alice', journalId: 'j1', studentId: 's3' });
    await assertSucceeds(batch.commit());
  });

  it('writes are validated and stay with the owner', async () => {
    const db = alice();
    await assertFails(setDoc(doc(db, 'students/s4'), { teacherId: 'bob', classId: 'c1', firstName: 'А', lastName: 'Б' }));
    await assertFails(setDoc(doc(db, 'students/s5'), { teacherId: 'alice', classId: 'c1', firstName: '', lastName: 'Б' }));
    await assertFails(updateDoc(doc(db, 'students/s1'), { classId: 'c9' }));
    await assertFails(updateDoc(doc(db, 'students/s2'), { firstName: 'X' }));
    await assertSucceeds(updateDoc(doc(db, 'students/s1'), { firstName: 'Әлихан' }));
  });
});

describe('journals', () => {
  it('owner lists all own journals (useAllJournals) and by class', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, 'journals'), mine)));
    await assertSucceeds(getDocs(query(collection(db, 'journals'), mine, where('classId', '==', 'c1'))));
    await assertSucceeds(getDoc(doc(db, 'journals/j1')));
  });

  it('cannot read foreign journals or change journal kind', async () => {
    const db = alice();
    await assertFails(getDoc(doc(db, 'journals/j2')));
    await assertFails(getDocs(query(collection(db, 'journals'), where('classId', '==', 'c2'))));
    await assertFails(updateDoc(doc(db, 'journals/j1'), { isDefault: false }));
    await assertSucceeds(updateDoc(doc(db, 'journals/j1'), { name: 'Негізгі' }));
  });
});

describe('journalStudents', () => {
  it('owner manages membership with deterministic IDs', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, 'journalStudents'), mine, where('journalId', '==', 'j1'))));
    await assertSucceeds(setDoc(doc(db, 'journalStudents/j1_s9'), { teacherId: 'alice', journalId: 'j1', studentId: 's9' }));
    await assertSucceeds(deleteDoc(doc(db, 'journalStudents/j1_s1')));
  });

  it('rejects forged IDs and foreign documents', async () => {
    const db = alice();
    await assertFails(setDoc(doc(db, 'journalStudents/random'), { teacherId: 'alice', journalId: 'j1', studentId: 's9' }));
    await assertFails(setDoc(doc(db, 'journalStudents/j2_s2'), { teacherId: 'alice', journalId: 'j2', studentId: 's2' }));
    await assertFails(deleteDoc(doc(db, 'journalStudents/j2_s2')));
  });
});

describe('lessons', () => {
  it('owner lists lessons and probes a not-yet-saved day (JournalPage)', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, 'lessons'), mine, where('journalId', '==', 'j1'))));
    await assertSucceeds(getDoc(doc(db, `lessons/${L1_NEW}`)));
  });

  it('lesson IDs must be {journalId}_{YYYY-MM-DD}', async () => {
    const db = alice();
    await assertFails(setDoc(doc(db, 'lessons/random'), { teacherId: 'alice', journalId: 'j1', date: DAY }));
    await assertFails(setDoc(doc(db, 'lessons/j2_2026-12-11'), { teacherId: 'alice', journalId: 'j1', date: DAY }));
    await assertSucceeds(setDoc(doc(db, `lessons/${L1_NEW}`), { teacherId: 'alice', journalId: 'j1', date: DAY }));
  });

  it('cannot read or take over foreign lessons', async () => {
    const db = alice();
    await assertFails(getDoc(doc(db, `lessons/${L2}`)));
    await assertFails(setDoc(doc(db, `lessons/${L2}`), { teacherId: 'alice', journalId: 'j2', date: DAY }, { merge: true }));
    await assertFails(deleteDoc(doc(db, `lessons/${L2}`)));
  });
});

describe('lesson records (lessonService)', () => {
  it('saveGrade: lesson upsert + attendance + grade in one batch, also for a new day', async () => {
    const db = alice();
    for (const lessonId of [L1, L1_NEW]) {
      const id = `${lessonId}_s1`;
      const batch = writeBatch(db);
      batch.set(doc(db, `lessons/${lessonId}`), { teacherId: 'alice', journalId: 'j1', date: DAY }, { merge: true });
      batch.set(doc(db, `attendance/${id}`), { ...record(lessonId, 's1'), isPresent: true }, { merge: true });
      batch.set(doc(db, `grades/${id}`), { ...record(lessonId, 's1'), grade: 9 }, { merge: true });
      await assertSucceeds(batch.commit());
    }
  });

  it('markAbsent: attendance false + delete grade, even if no grade exists', async () => {
    const db = alice();
    const id = `${L1_NEW}_s1`;
    const batch = writeBatch(db);
    batch.set(doc(db, `lessons/${L1_NEW}`), { teacherId: 'alice', journalId: 'j1', date: DAY }, { merge: true });
    batch.set(doc(db, `attendance/${id}`), { ...record(L1_NEW, 's1'), isPresent: false }, { merge: true });
    batch.delete(doc(db, `grades/${id}`));
    await assertSucceeds(batch.commit());
  });

  it('reads records of a lesson with the teacher filter only', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, 'grades'), mine, where('lessonId', '==', L1))));
    await assertSucceeds(getDocs(query(collection(db, 'attendance'), mine, where('lessonId', '==', L1))));
    await assertFails(getDocs(query(collection(db, 'grades'), where('lessonId', '==', L1))));
    await assertFails(getDocs(query(collection(db, 'grades'), where('lessonId', '==', L2))));
  });

  it('validates grades and record IDs', async () => {
    const db = alice();
    const id = `${L1}_s9`;
    await assertFails(setDoc(doc(db, `grades/${id}`), { ...record(L1, 's9'), grade: 11 }));
    await assertFails(setDoc(doc(db, `grades/${id}`), { ...record(L1, 's9'), grade: 0 }));
    await assertFails(setDoc(doc(db, `grades/${id}`), { ...record(L1, 's9'), grade: 7.5 }));
    await assertFails(setDoc(doc(db, `grades/${L1}_other`), { ...record(L1, 's9'), grade: 5 }));
    await assertFails(setDoc(doc(db, `attendance/${id}`), { ...record(L1, 's9'), isPresent: 'yes' }));
    await assertFails(setDoc(doc(db, `grades/${L2}_s9`), { ...record(L2, 's9', 'j1'), grade: 5 }));
    await assertSucceeds(setDoc(doc(db, `grades/${id}`), { ...record(L1, 's9'), grade: 10 }));
  });

  it('cannot overwrite or delete foreign records', async () => {
    const db = alice();
    await assertFails(setDoc(doc(db, `grades/${L2}_s2`), { ...record(L2, 's2', 'j2'), grade: 2 }, { merge: true }));
    await assertFails(updateDoc(doc(db, `attendance/${L2}_s2`), { isPresent: false }));
    await assertFails(deleteDoc(doc(db, `grades/${L2}_s2`)));
  });
});

describe('cascade deletes', () => {
  it('lesson with its records (lessonService.delete), also for an unsaved day', async () => {
    const db = alice();
    const batch = writeBatch(db);
    batch.delete(doc(db, `attendance/${L1}_s1`));
    batch.delete(doc(db, `grades/${L1}_s1`));
    batch.delete(doc(db, `randomizerStates/${L1}`));
    batch.delete(doc(db, `randomizerPlans/${L1}`));
    batch.delete(doc(db, `lessons/${L1}`));
    batch.delete(doc(db, `lessons/${L1_NEW}`));
    await assertSucceeds(batch.commit());
  });

  it('collects children by journal and by student with the teacher filter', async () => {
    const db = alice();
    for (const coll of ['attendance', 'grades', 'lessons', 'journalStudents', 'seatingArrangements', 'randomizerStates', 'randomizerPlans']) {
      await assertSucceeds(getDocs(query(collection(db, coll), mine, where('journalId', '==', 'j1'))));
    }
    for (const coll of ['attendance', 'grades', 'journalStudents']) {
      await assertSucceeds(getDocs(query(collection(db, coll), mine, where('studentId', '==', 's1'))));
    }
  });

  it('class with everything below it, including a missing conflicts doc', async () => {
    const db = alice();
    await env.withSecurityRulesDisabled(async (ctx) => {
      await deleteDoc(doc(ctx.firestore() as unknown as Firestore, 'conflicts/c1'));
    });
    const batch = writeBatch(db);
    [`attendance/${L1}_s1`, `grades/${L1}_s1`, `lessons/${L1}`, 'journalStudents/j1_s1',
      'journals/j1', 'students/s1', 'conflicts/c1', 'classes/c1'].forEach(p => batch.delete(doc(db, p)));
    await assertSucceeds(batch.commit());
  });

  it('cannot cascade into foreign data', async () => {
    const db = alice();
    const batch = writeBatch(db);
    batch.delete(doc(db, `grades/${L2}_s2`));
    batch.delete(doc(db, `lessons/${L2}`));
    await assertFails(batch.commit());
  });
});

describe('conflicts', () => {
  it('owner reads, adds and removes pairs (conflictService)', async () => {
    const db = alice();
    await assertSucceeds(getDoc(doc(db, 'conflicts/c1')));
    await assertSucceeds(getDoc(doc(db, 'conflicts/c3')));
    const pair = { studentId1: 'a', studentId2: 'b' };
    await assertSucceeds(setDoc(doc(db, 'conflicts/c1'), { teacherId: 'alice', classId: 'c1', conflicts: arrayUnion(pair) }, { merge: true }));
    await assertSucceeds(setDoc(doc(db, 'conflicts/c3'), { teacherId: 'alice', classId: 'c3', conflicts: arrayUnion(pair) }, { merge: true }));
    await assertSucceeds(updateDoc(doc(db, 'conflicts/c1'), { conflicts: arrayRemove(pair) }));
  });

  it('cannot touch foreign conflicts or mismatch the class', async () => {
    const db = alice();
    await assertFails(getDoc(doc(db, 'conflicts/c2')));
    await assertFails(setDoc(doc(db, 'conflicts/c2'), { teacherId: 'alice', classId: 'c2', conflicts: [] }, { merge: true }));
    await assertFails(setDoc(doc(db, 'conflicts/c4'), { teacherId: 'alice', classId: 'c1', conflicts: [] }));
  });
});

describe('classrooms', () => {
  it('follow teacherId', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, 'classrooms'), mine)));
    await assertFails(getDoc(doc(db, 'classrooms/r2')));
    await assertFails(getDocs(collection(db, 'classrooms')));
  });
});

describe('seating arrangements (seatingArrangementService)', () => {
  const desks = [{ column: 0, position: 0, studentIds: ['s1', 's3'] }, { column: 1, position: 0, studentIds: [] }];

  it('owner reads, saves, overwrites and clears a plan', async () => {
    const db = alice();
    await assertSucceeds(getDoc(doc(db, 'seatingArrangements/j1_r1')));
    await assertSucceeds(getDoc(doc(db, 'seatingArrangements/j1_r9')));
    await assertSucceeds(setDoc(doc(db, 'seatingArrangements/j1_r1'), { teacherId: 'alice', journalId: 'j1', classroomId: 'r1', desks }));
    await assertSucceeds(setDoc(doc(db, 'seatingArrangements/j1_r9'), { teacherId: 'alice', journalId: 'j1', classroomId: 'r9', desks }));
    await assertSucceeds(deleteDoc(doc(db, 'seatingArrangements/j1_r1')));
  });

  it('finds plans of a classroom for cascades (classroomService)', async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, 'seatingArrangements'), mine, where('classroomId', '==', 'r1'))));
    await assertFails(getDocs(query(collection(db, 'seatingArrangements'), where('classroomId', '==', 'r1'))));
  });

  it('rejects forged IDs, bad shapes and foreign plans', async () => {
    const db = alice();
    await assertFails(setDoc(doc(db, 'seatingArrangements/random'), { teacherId: 'alice', journalId: 'j1', classroomId: 'r1', desks }));
    await assertFails(setDoc(doc(db, 'seatingArrangements/j1_r2'), { teacherId: 'alice', journalId: 'j1', classroomId: 'r2', desks: 'x' }));
    await assertFails(getDoc(doc(db, 'seatingArrangements/j2_r2')));
    await assertFails(setDoc(doc(db, 'seatingArrangements/j2_r2'), { teacherId: 'alice', journalId: 'j2', classroomId: 'r2', desks }));
    await assertFails(deleteDoc(doc(db, 'seatingArrangements/j2_r2')));
  });
});

describe('randomizer state (board, randomizerService.saveState)', () => {
  const state = (lessonId: string, journalId = 'j1') => ({
    teacherId: 'alice',
    journalId,
    lessonId,
    mode: 'one',
    removeAfterPick: true,
    excludedStudents: [],
    pickedStudents: ['s1'],
    selectedStudents: ['s1'],
    pickCount: 3,
  });

  it('owner reads a missing state and saves, overwrites and deletes it', async () => {
    const db = alice();
    await assertSucceeds(getDoc(doc(db, `randomizerStates/${L1_NEW}`)));
    await assertSucceeds(setDoc(doc(db, `randomizerStates/${L1_NEW}`), state(L1_NEW)));
    await assertSucceeds(setDoc(doc(db, `randomizerStates/${L1_NEW}`), { ...state(L1_NEW), pickCount: 4, mode: 'two' }));
    await assertSucceeds(deleteDoc(doc(db, `randomizerStates/${L1_NEW}`)));
  });

  it('rejects forged IDs, bad shapes and foreign states', async () => {
    const db = alice();
    await assertFails(setDoc(doc(db, 'randomizerStates/random'), state('random')));
    await assertFails(setDoc(doc(db, `randomizerStates/${L1}`), state(L1_NEW)));
    await assertFails(setDoc(doc(db, `randomizerStates/${L1}`), { ...state(L1), mode: 'three' }));
    await assertFails(setDoc(doc(db, `randomizerStates/${L1}`), { ...state(L1), pickCount: -1 }));
    await assertFails(setDoc(doc(db, `randomizerStates/${L1}`), { ...state(L1), selectedStudents: ['a', 'b', 'c'] }));
    await assertFails(getDoc(doc(db, `randomizerStates/${L2}`)));
    await assertFails(setDoc(doc(db, `randomizerStates/${L2}`), state(L2, 'j2')));
    await assertFails(getDocs(query(collection(db, 'randomizerStates'), where('journalId', '==', 'j1'))));
  });
});

describe('randomizer plan (phone, randomizerService plan writes)', () => {
  const base = (lessonId: string, journalId = 'j1') => ({ teacherId: 'alice', journalId, lessonId });

  it('owner schedules picks, hides students and requests a pick', async () => {
    const db = alice();
    const ref = doc(db, `randomizerPlans/${L1_NEW}`);
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(setDoc(ref, { ...base(L1_NEW), picks: [{ studentId: 's1', atPick: 2 }] }, { merge: true }));
    await assertSucceeds(setDoc(ref, { ...base(L1_NEW), hidden: arrayUnion('s1') }, { merge: true }));
    await assertSucceeds(setDoc(ref, { ...base(L1_NEW), pickRequest: 'abc123' }, { merge: true }));
    await assertSucceeds(deleteDoc(ref));
  });

  it('rejects forged IDs, bad shapes and foreign plans', async () => {
    const db = alice();
    await assertFails(setDoc(doc(db, 'randomizerPlans/random'), base('random')));
    await assertFails(setDoc(doc(db, `randomizerPlans/${L1}`), { ...base(L1), picks: 'x' }));
    await assertFails(setDoc(doc(db, `randomizerPlans/${L1}`), { ...base(L1), pickRequest: '' }));
    await assertFails(getDoc(doc(db, `randomizerPlans/${L2}`)));
    await assertFails(setDoc(doc(db, `randomizerPlans/${L2}`), { ...base(L2, 'j2'), pickRequest: 'x' }, { merge: true }));
  });
});

describe('boards (useBoardPresence, phone remote)', () => {
  const board = { teacherId: 'alice', deviceId: 'd1', journalId: 'j1', lessonId: L1, tab: 'randomizer', seenAt: Timestamp.now() };

  it('owner announces, follows and leaves the board', async () => {
    const db = alice();
    await assertSucceeds(getDoc(doc(db, 'boards/alice')));
    await assertSucceeds(setDoc(doc(db, 'boards/alice'), board));
    await assertSucceeds(setDoc(doc(db, 'boards/alice'), { ...board, journalId: null, lessonId: null }));
  });

  it('only under the own uid', async () => {
    const db = alice();
    await assertFails(setDoc(doc(db, 'boards/bob'), board));
    await assertFails(setDoc(doc(db, 'boards/other'), board));
    await assertFails(getDoc(doc(db, 'boards/bob')));
    await assertFails(setDoc(doc(db, 'boards/alice'), { ...board, deviceId: '' }));
  });
});
