import { doc, Timestamp, writeBatch, type WriteBatch } from 'firebase/firestore';
import type { Lesson, Grade } from '../types/lesson.types';
import {
  COLLECTIONS,
  currentUid,
  deleteDocument,
  deleteRefsInOrder,
  getDocRef,
} from '../utils/firestore';
import { lessonIdFor, lessonRecordId, startOfLocalDay } from '../utils/ids';
import { parseGradeInput } from '../utils/gradeInput';
import { db } from '../config/firebase';
import { lessonChildRefs } from './cascade';

/**
 * A lesson document exists only once something was recorded for it. Today's
 * lesson is built locally (`lessonFor`) and written together with the first
 * attendance mark or grade, so merely opening a journal creates nothing.
 * All writes use deterministic IDs: no reads, no duplicates, offline-safe.
 * Reads are live subscriptions (useJournalData), so writes need no extra upkeep.
 */

/** Adds the lesson document to the batch (idempotent merge). */
const upsertLesson = (batch: WriteBatch, lesson: Lesson) => {
  batch.set(
    doc(db, COLLECTIONS.LESSONS, lesson.id),
    { teacherId: lesson.teacherId, journalId: lesson.journalId, date: lesson.date },
    { merge: true }
  );
};

const recordBase = (lesson: Lesson, studentId: string) => ({
  teacherId: lesson.teacherId,
  journalId: lesson.journalId,
  lessonId: lesson.id,
  studentId,
  updatedAt: Timestamp.now(),
});

/** What applying a typed grade did, for the message shown to the teacher. */
export type GradeInputOutcome = 'saved' | 'removed' | 'absent' | 'unchanged' | 'invalid';

export const lessonService = {
  /** The lesson for a journal on a given day; not saved until something is recorded. */
  lessonFor(journalId: string, day: Date = new Date()): Lesson {
    const date = startOfLocalDay(day);
    return {
      id: lessonIdFor(journalId, date),
      teacherId: currentUid(),
      journalId,
      date: Timestamp.fromDate(date),
    };
  },

  /** Deletes the lesson with its attendance and grades. */
  async delete(lessonId: string): Promise<void> {
    const children = await lessonChildRefs(lessonId);
    await deleteRefsInOrder([...children, getDocRef(COLLECTIONS.LESSONS, lessonId)]);
  },

  async setAttendance(lesson: Lesson, studentId: string, isPresent: boolean): Promise<void> {
    const batch = writeBatch(db);
    upsertLesson(batch, lesson);
    batch.set(
      doc(db, COLLECTIONS.ATTENDANCE, lessonRecordId(lesson.id, studentId)),
      { ...recordBase(lesson, studentId), isPresent },
      { merge: true }
    );
    await batch.commit();
  },

  /** Saves the grade and marks the student present. Returns the stored grade. */
  async saveGrade(lesson: Lesson, studentId: string, grade: number): Promise<Grade> {
    const id = lessonRecordId(lesson.id, studentId);
    const record = { ...recordBase(lesson, studentId), grade };

    const batch = writeBatch(db);
    upsertLesson(batch, lesson);
    batch.set(
      doc(db, COLLECTIONS.ATTENDANCE, id),
      { ...recordBase(lesson, studentId), isPresent: true },
      { merge: true }
    );
    batch.set(doc(db, COLLECTIONS.GRADES, id), record, { merge: true });
    await batch.commit();

    return { id, ...record };
  },

  async removeGrade(lessonId: string, studentId: string): Promise<void> {
    await deleteDocument(COLLECTIONS.GRADES, lessonRecordId(lessonId, studentId));
  },

  /** Marks the student absent and removes their grade for this lesson. */
  async markAbsent(lesson: Lesson, studentId: string): Promise<void> {
    const id = lessonRecordId(lesson.id, studentId);
    const batch = writeBatch(db);
    upsertLesson(batch, lesson);
    batch.set(
      doc(db, COLLECTIONS.ATTENDANCE, id),
      { ...recordBase(lesson, studentId), isPresent: false },
      { merge: true }
    );
    batch.delete(doc(db, COLLECTIONS.GRADES, id));
    await batch.commit();
  },

  /**
   * Applies what was typed in a grade cell: a grade (also marks present),
   * "н" (absent, grade removed) or empty (grade removed). Used by the sidebar,
   * the mobile sheet and the grades table alike.
   */
  async applyGradeInput(
    lesson: Lesson,
    studentId: string,
    input: string,
    current: { grade?: number; isPresent?: boolean }
  ): Promise<GradeInputOutcome> {
    const parsed = parseGradeInput(input);
    switch (parsed.kind) {
      case 'invalid':
        return 'invalid';
      case 'empty':
        if (current.grade === undefined) return 'unchanged';
        await this.removeGrade(lesson.id, studentId);
        return 'removed';
      case 'absent':
        if (current.isPresent === false && current.grade === undefined) return 'unchanged';
        await this.markAbsent(lesson, studentId);
        return 'absent';
      case 'grade':
        if (current.grade === parsed.grade && current.isPresent !== false) return 'unchanged';
        await this.saveGrade(lesson, studentId, parsed.grade);
        return 'saved';
    }
  },
};
