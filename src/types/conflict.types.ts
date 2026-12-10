export interface StudentConflict {
  studentId1: string;
  studentId2: string;
}

/** Document ID: classId */
export interface ClassConflicts {
  id: string;
  teacherId: string;
  classId: string;
  conflicts: StudentConflict[];
}
