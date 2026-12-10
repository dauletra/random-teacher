import type { StudentConflict } from '../types/conflict.types';

/** Stores a pair in one canonical order so A–B and B–A are the same array element. */
export const normalizePair = (a: string, b: string): StudentConflict =>
  a < b ? { studentId1: a, studentId2: b } : { studentId1: b, studentId2: a };

/** True if the two students are listed as a pair that must not sit or work together. */
export const hasConflict = (conflicts: StudentConflict[], studentId1: string, studentId2: string): boolean =>
  conflicts.some(c =>
    (c.studentId1 === studentId1 && c.studentId2 === studentId2) ||
    (c.studentId1 === studentId2 && c.studentId2 === studentId1)
  );
