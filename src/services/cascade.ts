import type { DocumentReference } from 'firebase/firestore';
import { COLLECTIONS, getDocRef, getOwnedRefs, where } from '@/utils/firestore';

/**
 * Collects every document that hangs off a journal or a student, so deletes can
 * remove them together instead of leaving orphaned grades and attendance behind.
 * attendance and grades carry journalId and studentId, so each lookup is one query.
 */

export const journalChildRefs = async (journalId: string): Promise<DocumentReference[]> => {
  const byJournal = where('journalId', '==', journalId);
  const groups = await Promise.all([
    getOwnedRefs(COLLECTIONS.ATTENDANCE, byJournal),
    getOwnedRefs(COLLECTIONS.GRADES, byJournal),
    getOwnedRefs(COLLECTIONS.LESSONS, byJournal),
    getOwnedRefs(COLLECTIONS.JOURNAL_STUDENTS, byJournal),
    getOwnedRefs(COLLECTIONS.SEATING_ARRANGEMENTS, byJournal),
    getOwnedRefs(COLLECTIONS.RANDOMIZER_STATES, byJournal),
    getOwnedRefs(COLLECTIONS.RANDOMIZER_PLANS, byJournal),
  ]);
  return groups.flat();
};

/** Seating plans drawn for a classroom (they no longer fit once its layout changes). */
export const classroomSeatingRefs = (classroomId: string): Promise<DocumentReference[]> =>
  getOwnedRefs(COLLECTIONS.SEATING_ARRANGEMENTS, where('classroomId', '==', classroomId));

export const studentChildRefs = async (studentId: string): Promise<DocumentReference[]> => {
  const byStudent = where('studentId', '==', studentId);
  const groups = await Promise.all([
    getOwnedRefs(COLLECTIONS.ATTENDANCE, byStudent),
    getOwnedRefs(COLLECTIONS.GRADES, byStudent),
    getOwnedRefs(COLLECTIONS.JOURNAL_STUDENTS, byStudent),
  ]);
  return groups.flat();
};

export const lessonChildRefs = async (lessonId: string): Promise<DocumentReference[]> => {
  const byLesson = where('lessonId', '==', lessonId);
  const groups = await Promise.all([
    getOwnedRefs(COLLECTIONS.ATTENDANCE, byLesson),
    getOwnedRefs(COLLECTIONS.GRADES, byLesson),
  ]);
  // The randomizer of the lesson uses the lesson's ID; deleting a missing one is a no-op
  return [
    ...groups.flat(),
    getDocRef(COLLECTIONS.RANDOMIZER_STATES, lessonId),
    getDocRef(COLLECTIONS.RANDOMIZER_PLANS, lessonId),
  ];
};
