import { doc, setDoc, Timestamp } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { SeatingDesk } from '../types/classroom.types';
import { COLLECTIONS, currentUid, deleteDocument } from '../utils/firestore';
import { seatingId } from '../utils/ids';

/**
 * The seating plan of a journal in a classroom: one document per pair, so it
 * survives closing the tab and is the same on every device.
 */
export const seatingArrangementService = {
  async save(journalId: string, classroomId: string, desks: SeatingDesk[]): Promise<void> {
    await setDoc(doc(db, COLLECTIONS.SEATING_ARRANGEMENTS, seatingId(journalId, classroomId)), {
      teacherId: currentUid(),
      journalId,
      classroomId,
      desks: desks.map(({ column, position, studentIds }) => ({ column, position, studentIds })),
      updatedAt: Timestamp.now(),
    });
  },

  async clear(journalId: string, classroomId: string): Promise<void> {
    await deleteDocument(COLLECTIONS.SEATING_ARRANGEMENTS, seatingId(journalId, classroomId));
  },
};
