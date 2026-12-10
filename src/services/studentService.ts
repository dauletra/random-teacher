import { collection, doc, Timestamp, writeBatch } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Student } from '../types/student.types';
import type { StudentName } from '../utils/studentNames';
import {
  COLLECTIONS,
  currentUid,
  deleteRefsInOrder,
  getDocRef,
  updateDocument,
} from '../utils/firestore';
import { journalStudentId } from '../utils/ids';
import { studentChildRefs } from './cascade';
import { conflictService } from './conflictService';

export const studentService = {
  /**
   * Creates the student and, if given, adds them to the class's default journal
   * in the same atomic batch.
   */
  async create(
    classId: string,
    firstName: string,
    lastName: string,
    defaultJournalId?: string
  ): Promise<string> {
    const teacherId = currentUid();
    const createdAt = Timestamp.now();
    const studentRef = doc(collection(db, COLLECTIONS.STUDENTS));

    const batch = writeBatch(db);
    batch.set(studentRef, { teacherId, classId, firstName, lastName, createdAt });
    if (defaultJournalId) {
      batch.set(doc(db, COLLECTIONS.JOURNAL_STUDENTS, journalStudentId(defaultJournalId, studentRef.id)), {
        teacherId,
        journalId: defaultJournalId,
        studentId: studentRef.id,
        createdAt,
      });
    }
    await batch.commit();
    return studentRef.id;
  },

  /**
   * Adds a pasted list of students, each with default-journal membership.
   * Each batch is atomic (200 students = 400 writes, under Firestore's 500).
   */
  async createMany(classId: string, names: StudentName[], defaultJournalId?: string): Promise<void> {
    const teacherId = currentUid();
    const createdAt = Timestamp.now();
    for (let i = 0; i < names.length; i += 200) {
      const batch = writeBatch(db);
      for (const { firstName, lastName } of names.slice(i, i + 200)) {
        const studentRef = doc(collection(db, COLLECTIONS.STUDENTS));
        batch.set(studentRef, { teacherId, classId, firstName, lastName, createdAt });
        if (defaultJournalId) {
          batch.set(doc(db, COLLECTIONS.JOURNAL_STUDENTS, journalStudentId(defaultJournalId, studentRef.id)), {
            teacherId,
            journalId: defaultJournalId,
            studentId: studentRef.id,
            createdAt,
          });
        }
      }
      await batch.commit();
    }
  },

  async update(studentId: string, data: { firstName?: string; lastName?: string }): Promise<void> {
    await updateDocument<Student>(COLLECTIONS.STUDENTS, studentId, data);
  },

  /**
   * Deletes the student with their grades, attendance, journal memberships and
   * conflict pairs. The student document goes last, so a failed run can be retried.
   */
  async delete(studentId: string, classId: string): Promise<void> {
    const children = await studentChildRefs(studentId);
    await conflictService.removeStudent(classId, studentId);
    await deleteRefsInOrder([...children, getDocRef(COLLECTIONS.STUDENTS, studentId)]);
  },
};
