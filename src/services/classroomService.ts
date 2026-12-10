import { collection, doc, setDoc, Timestamp } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Classroom } from '../types/classroom.types';
import {
  COLLECTIONS,
  deleteRefsInOrder,
  getDocRef,
  updateDocument,
} from '../utils/firestore';
import { classroomSeatingRefs } from './cascade';

/** Classrooms are read live with useClassrooms(). */
export const classroomService = {
  /**
   * The id is known at once, so the new classroom can be selected right away,
   * also offline; `saved` settles when the server confirms the write.
   */
  create(teacherId: string, name: string, columns: number, desksPerColumn: number[]): { id: string; saved: Promise<void> } {
    const ref = doc(collection(db, COLLECTIONS.CLASSROOMS));
    const saved = setDoc(ref, { teacherId, name, columns, desksPerColumn, createdAt: Timestamp.now() });
    return { id: ref.id, saved };
  },

  /** A new layout makes saved seating plans of this classroom invalid, so they are cleared. */
  async update(classroomId: string, data: { name?: string; columns?: number; desksPerColumn?: number[] }): Promise<void> {
    await updateDocument<Classroom>(COLLECTIONS.CLASSROOMS, classroomId, data);
    if (data.columns !== undefined || data.desksPerColumn !== undefined) {
      await deleteRefsInOrder(await classroomSeatingRefs(classroomId));
    }
  },

  async delete(classroomId: string): Promise<void> {
    const seating = await classroomSeatingRefs(classroomId);
    await deleteRefsInOrder([...seating, getDocRef(COLLECTIONS.CLASSROOMS, classroomId)]);
  },
};
