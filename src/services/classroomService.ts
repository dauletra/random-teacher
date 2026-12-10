import type { Classroom } from '../types/classroom.types';
import {
  COLLECTIONS,
  createDocument,
  deleteRefsInOrder,
  getDocRef,
  updateDocument,
} from '../utils/firestore';
import { classroomSeatingRefs } from './cascade';

/** Classrooms are read live with useClassrooms(). */
export const classroomService = {
  async create(teacherId: string, name: string, columns: number, desksPerColumn: number[]): Promise<string> {
    return await createDocument<Classroom>(COLLECTIONS.CLASSROOMS, { teacherId, name, columns, desksPerColumn });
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
