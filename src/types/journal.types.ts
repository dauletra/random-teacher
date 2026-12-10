import type { Timestamp } from 'firebase/firestore';

export interface Journal {
  id: string;
  teacherId: string;
  classId: string;
  name: string;
  isDefault: boolean;
  defaultClassroomId?: string;  // ID кабинета по умолчанию (опционально)
  createdAt?: Timestamp;
}

/** Document ID: `${journalId}_${studentId}` */
export interface JournalStudent {
  id: string;
  teacherId: string;
  journalId: string;
  studentId: string;
  addedAt?: Timestamp;
}
