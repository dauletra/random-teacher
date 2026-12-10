import type { Journal, JournalStudent } from '../types/journal.types';
import {
  COLLECTIONS,
  createDocument,
  currentUid,
  deleteDocument,
  deleteRefsInOrder,
  getDocRef,
  getDocument,
  getDocuments,
  ownedByMe,
  setDocumentWithId,
  updateDocument,
  where,
} from '../utils/firestore';
import { journalStudentId } from '../utils/ids';
import { cache } from '../utils/cache';
import { journalChildRefs } from './cascade';

export const journalService = {
  async create(classId: string, name: string, isDefault: boolean = false): Promise<string> {
    return await createDocument<Journal>(COLLECTIONS.JOURNALS, {
      teacherId: currentUid(),
      classId,
      name,
      isDefault,
    });
  },

  async getById(journalId: string): Promise<Journal | null> {
    return await getDocument<Journal>(COLLECTIONS.JOURNALS, journalId);
  },

  async getByClassId(classId: string): Promise<Journal[]> {
    return await getDocuments<Journal>(
      COLLECTIONS.JOURNALS,
      ownedByMe(),
      where('classId', '==', classId)
    );
  },

  async update(journalId: string, data: { name?: string; defaultClassroomId?: string }): Promise<void> {
    await updateDocument<Journal>(COLLECTIONS.JOURNALS, journalId, data);
  },

  /** Deletes the journal with its lessons, grades, attendance and memberships. */
  async delete(journalId: string): Promise<void> {
    const children = await journalChildRefs(journalId);
    await deleteRefsInOrder([...children, getDocRef(COLLECTIONS.JOURNALS, journalId)]);
    cache.clear();
  },

  async addStudent(journalId: string, studentId: string): Promise<string> {
    // Deterministic ID: idempotent, no read needed
    const docId = journalStudentId(journalId, studentId);
    await setDocumentWithId<JournalStudent>(COLLECTIONS.JOURNAL_STUDENTS, docId, {
      teacherId: currentUid(),
      journalId,
      studentId,
    });
    return docId;
  },

  async removeStudent(journalId: string, studentId: string): Promise<void> {
    await deleteDocument(COLLECTIONS.JOURNAL_STUDENTS, journalStudentId(journalId, studentId));
  },

  async getStudentsByJournalId(journalId: string): Promise<string[]> {
    const journalStudents = await getDocuments<JournalStudent>(
      COLLECTIONS.JOURNAL_STUDENTS,
      ownedByMe(),
      where('journalId', '==', journalId)
    );
    return journalStudents.map(js => js.studentId);
  },
};
