import { doc, Timestamp, writeBatch, type WriteBatch } from 'firebase/firestore';
import type { Lesson, Attendance, Grade } from '../types/lesson.types';
import {
  COLLECTIONS,
  currentUid,
  deleteDocument,
  deleteRefsInOrder,
  getDocRef,
  getDocuments,
  ownedByMe,
  where,
} from '../utils/firestore';
import { lessonIdFor, lessonRecordId, startOfLocalDay } from '../utils/ids';
import { db } from '../config/firebase';
import { cache, cacheKeys } from '../utils/cache';
import { lessonChildRefs } from './cascade';

/**
 * A lesson document exists only once something was recorded for it. Today's
 * lesson is built locally (`lessonFor`) and written together with the first
 * attendance mark or grade, so merely opening a journal creates nothing.
 * All writes use deterministic IDs: no reads, no duplicates, offline-safe.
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

const invalidateLessonCache = (lessonId: string) => {
  cache.delete(cacheKeys.attendance(lessonId));
  cache.delete(cacheKeys.grades(lessonId));
};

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

  /** Saved lessons of the journal, newest first. */
  async getByJournalId(journalId: string): Promise<Lesson[]> {
    const lessons = await getDocuments<Lesson>(
      COLLECTIONS.LESSONS,
      ownedByMe(),
      where('journalId', '==', journalId)
    );
    // Sorted on the client: avoids a composite index for (teacherId, journalId, date)
    return lessons.sort((a, b) => b.date.toMillis() - a.date.toMillis());
  },

  /** Deletes the lesson with its attendance and grades. */
  async delete(lessonId: string): Promise<void> {
    const children = await lessonChildRefs(lessonId);
    await deleteRefsInOrder([...children, getDocRef(COLLECTIONS.LESSONS, lessonId)]);
    invalidateLessonCache(lessonId);
  },

  async getAttendance(lessonId: string): Promise<Attendance[]> {
    const cached = cache.get<Attendance[]>(cacheKeys.attendance(lessonId));
    if (cached) return cached;

    const result = await getDocuments<Attendance>(
      COLLECTIONS.ATTENDANCE,
      ownedByMe(),
      where('lessonId', '==', lessonId)
    );
    cache.set(cacheKeys.attendance(lessonId), result);
    return result;
  },

  async getGrades(lessonId: string): Promise<Grade[]> {
    const cached = cache.get<Grade[]>(cacheKeys.grades(lessonId));
    if (cached) return cached;

    const result = await getDocuments<Grade>(
      COLLECTIONS.GRADES,
      ownedByMe(),
      where('lessonId', '==', lessonId)
    );
    cache.set(cacheKeys.grades(lessonId), result);
    return result;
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
    invalidateLessonCache(lesson.id);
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
    invalidateLessonCache(lesson.id);

    return { id, ...record };
  },

  async removeGrade(lessonId: string, studentId: string): Promise<void> {
    await deleteDocument(COLLECTIONS.GRADES, lessonRecordId(lessonId, studentId));
    invalidateLessonCache(lessonId);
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
    invalidateLessonCache(lesson.id);
  },
};
