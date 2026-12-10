import { collection, doc, Timestamp, writeBatch } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Class } from '../types/class.types';
import {
  COLLECTIONS,
  deleteRefsInOrder,
  getOwnedRefs,
  getDocRef,
  updateDocument,
  where,
} from '../utils/firestore';
import { journalChildRefs } from './cascade';
import { t } from '../i18n';

export const DEFAULT_JOURNAL_NAME = t.classSettings.defaultJournal;

export const classService = {
  /** Creates the class and its default journal atomically. */
  async create(teacherId: string, name: string): Promise<string> {
    const classRef = doc(collection(db, COLLECTIONS.CLASSES));
    const journalRef = doc(collection(db, COLLECTIONS.JOURNALS));
    const createdAt = Timestamp.now();

    const batch = writeBatch(db);
    batch.set(classRef, { teacherId, name, createdAt });
    batch.set(journalRef, {
      teacherId,
      classId: classRef.id,
      name: DEFAULT_JOURNAL_NAME,
      isDefault: true,
      createdAt,
    });
    await batch.commit();

    return classRef.id;
  },

  async update(classId: string, data: { name?: string }): Promise<void> {
    await updateDocument<Class>(COLLECTIONS.CLASSES, classId, data);
  },

  /**
   * Deletes the class with all its journals, lessons, grades, attendance,
   * students and conflicts. The class document goes last, so a failed run
   * can be retried.
   */
  async delete(classId: string): Promise<void> {
    const byClass = where('classId', '==', classId);
    const [journalRefs, studentRefs] = await Promise.all([
      getOwnedRefs(COLLECTIONS.JOURNALS, byClass),
      getOwnedRefs(COLLECTIONS.STUDENTS, byClass),
    ]);
    const journalChildren = (await Promise.all(journalRefs.map(r => journalChildRefs(r.id)))).flat();

    await deleteRefsInOrder([
      ...journalChildren,
      ...journalRefs,
      ...studentRefs,
      getDocRef(COLLECTIONS.CONFLICTS, classId),
      getDocRef(COLLECTIONS.CLASSES, classId),
    ]);
  },
};
