import type { Timestamp } from 'firebase/firestore';

/**
 * The randomizer of one lesson as the board shows it. Document ID: lessonId.
 * Written only by the board.
 */
export interface RandomizerState {
  id: string;
  teacherId: string;
  journalId: string;
  lessonId: string;
  mode: 'one' | 'two';
  removeAfterPick: boolean;
  excludedStudents: string[];
  pickedStudents: string[];
  selectedStudents: string[];
  /** How many students were drawn in this lesson so far; plan entries count from it. */
  pickCount: number;
  updatedAt?: Timestamp;
}

/** The student the board will land on at pick number `atPick` (1-based, see pickCount). */
export interface PlannedPick {
  studentId: string;
  atPick: number;
}

/**
 * The teacher's hidden plan for the randomizer of one lesson. Document ID: lessonId.
 * Written only by the phone; the board reads it and never shows it.
 */
export interface RandomizerPlan {
  id: string;
  teacherId: string;
  journalId: string;
  lessonId: string;
  picks?: PlannedPick[];
  /** Never drawn in this lesson, while the board still shows them as included. */
  hidden?: string[];
  /** A new value asks the board to draw now. */
  pickRequest?: string;
  updatedAt?: Timestamp;
}

/** What the teacher's board shows right now. Document ID: the teacher's uid. */
export interface BoardPresence {
  id: string;
  teacherId: string;
  /** The browser tab acting as the board: only it answers remote requests. */
  deviceId: string;
  journalId: string | null;
  lessonId: string | null;
  tab: string | null;
  /** Server time of the last heartbeat; null while the write is pending. */
  seenAt: Timestamp | null;
}
