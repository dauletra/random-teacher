import { arrayRemove, arrayUnion, doc, setDoc, Timestamp } from 'firebase/firestore';
import { db } from '@/config/firebase';
import type { PlannedPick } from '@/types/remote.types';
import { COLLECTIONS, currentUid } from '@/utils/firestore';
import type { RandomizerFields } from '@/utils/randomizerPick';

/**
 * The randomizer of a lesson lives in two documents with the lesson's ID:
 * - randomizerStates: what the board shows; only the board writes it;
 * - randomizerPlans:  the teacher's hidden plan; only the phone writes it.
 * One writer per document, so the two devices never overwrite each other.
 */

const base = (journalId: string, lessonId: string) => ({
  teacherId: currentUid(),
  journalId,
  lessonId,
  updatedAt: Timestamp.now(),
});

const planRef = (lessonId: string) => doc(db, COLLECTIONS.RANDOMIZER_PLANS, lessonId);

const newRequestId = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);

export const randomizerService = {
  async saveState(journalId: string, lessonId: string, state: RandomizerFields): Promise<void> {
    await setDoc(doc(db, COLLECTIONS.RANDOMIZER_STATES, lessonId), { ...base(journalId, lessonId), ...state });
  },

  async setPicks(journalId: string, lessonId: string, picks: PlannedPick[]): Promise<void> {
    await setDoc(planRef(lessonId), { ...base(journalId, lessonId), picks }, { merge: true });
  },

  async setHidden(journalId: string, lessonId: string, studentId: string, hidden: boolean): Promise<void> {
    await setDoc(
      planRef(lessonId),
      { ...base(journalId, lessonId), hidden: hidden ? arrayUnion(studentId) : arrayRemove(studentId) },
      { merge: true },
    );
  },

  /** Asks the board to draw now. */
  async requestPick(journalId: string, lessonId: string): Promise<void> {
    await setDoc(planRef(lessonId), { ...base(journalId, lessonId), pickRequest: newRequestId() }, { merge: true });
  },
};
