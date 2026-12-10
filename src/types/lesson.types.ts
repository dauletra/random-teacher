import type { Timestamp } from 'firebase/firestore';

/** Document ID: `${journalId}_${YYYY-MM-DD}` (see utils/ids.ts). */
export interface Lesson {
  id: string;
  teacherId: string;
  journalId: string;
  /** Local midnight of the lesson day. */
  date: Timestamp;
  createdAt?: Timestamp;
}

/** Document ID: `${lessonId}_${studentId}` */
export interface Attendance {
  id: string;
  teacherId: string;
  journalId: string;
  lessonId: string;
  studentId: string;
  isPresent: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/** Document ID: `${lessonId}_${studentId}` */
export interface Grade {
  id: string;
  teacherId: string;
  journalId: string;
  lessonId: string;
  studentId: string;
  grade: number;
  comment?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
