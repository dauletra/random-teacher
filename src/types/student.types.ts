import type { Timestamp } from 'firebase/firestore';

export interface Student {
  id: string;
  teacherId: string;
  classId: string;
  firstName: string;
  lastName: string;
  createdAt?: Timestamp;
}
