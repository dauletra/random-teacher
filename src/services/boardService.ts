import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '@/config/firebase';
import { COLLECTIONS, currentUid } from '@/utils/firestore';

/** How often the board repeats its announcement while visible. */
export const BOARD_HEARTBEAT_MS = 60_000;

export interface BoardView {
  journalId: string | null;
  lessonId: string | null;
  tab: string | null;
}

/**
 * The board (the journal open on a large screen) announces what it shows in
 * boards/{uid}, so the teacher's phone can follow it. The last tab to announce
 * is the board; seenAt is a heartbeat in server time.
 */
export const boardService = {
  async announce(deviceId: string, view: BoardView): Promise<void> {
    const uid = currentUid();
    await setDoc(doc(db, COLLECTIONS.BOARDS, uid), {
      teacherId: uid,
      deviceId,
      ...view,
      seenAt: serverTimestamp(),
    });
  },
};
