import { db } from '../config/firebase';
import {
  arrayRemove,
  arrayUnion,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type { ClassConflicts, StudentConflict } from '../types/conflict.types';
import { COLLECTIONS, currentUid } from '../utils/firestore';
import { hasConflict, normalizePair } from '../utils/conflicts';
import { reportError } from './monitoring';

const conflictsRef = (classId: string) => doc(db, COLLECTIONS.CONFLICTS, classId);

export { normalizePair } from '../utils/conflicts';

class ConflictService {
  async getByClassId(classId: string): Promise<StudentConflict[]> {
    const docSnap = await getDoc(conflictsRef(classId));
    return docSnap.exists() ? (docSnap.data() as ClassConflicts).conflicts || [] : [];
  }

  async addConflict(classId: string, studentId1: string, studentId2: string): Promise<void> {
    if (studentId1 === studentId2) {
      throw new Error('A student cannot conflict with themselves');
    }

    const conflicts = await this.getByClassId(classId);
    if (this.hasConflict(conflicts, studentId1, studentId2)) {
      throw new Error('This pair is already listed');
    }

    // arrayUnion avoids read-modify-write races between tabs/devices
    await setDoc(
      conflictsRef(classId),
      {
        teacherId: currentUid(),
        classId,
        conflicts: arrayUnion(normalizePair(studentId1, studentId2)),
      },
      { merge: true }
    );
  }

  async removeConflict(classId: string, studentId1: string, studentId2: string): Promise<void> {
    // Remove both orders: pairs saved before normalization may be stored either way
    await updateDoc(conflictsRef(classId), {
      conflicts: arrayRemove(
        { studentId1, studentId2 },
        { studentId1: studentId2, studentId2: studentId1 }
      ),
    });
  }

  /** Drops every pair that involves the student (used when the student is deleted). */
  async removeStudent(classId: string, studentId: string): Promise<void> {
    const conflicts = await this.getByClassId(classId);
    const involved = conflicts.filter(c => c.studentId1 === studentId || c.studentId2 === studentId);
    if (involved.length === 0) return;
    await updateDoc(conflictsRef(classId), { conflicts: arrayRemove(...involved) });
  }

  subscribe(classId: string, callback: (conflicts: StudentConflict[]) => void): () => void {
    return onSnapshot(
      conflictsRef(classId),
      (docSnap) => {
        callback(docSnap.exists() ? (docSnap.data() as ClassConflicts).conflicts || [] : []);
      },
      (error) => {
        reportError(error, 'Error subscribing to conflicts');
        callback([]);
      }
    );
  }

  hasConflict(conflicts: StudentConflict[], studentId1: string, studentId2: string): boolean {
    return hasConflict(conflicts, studentId1, studentId2);
  }
}

export const conflictService = new ConflictService();
