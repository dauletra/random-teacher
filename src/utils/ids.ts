/**
 * Deterministic document IDs. Writing to a known ID needs no prior read, is
 * idempotent across tabs/devices and works offline, so duplicates cannot appear.
 *
 *   lessons/{journalId}_{YYYY-MM-DD}
 *   attendance/{lessonId}_{studentId}
 *   grades/{lessonId}_{studentId}
 *   journalStudents/{journalId}_{studentId}
 *
 * Also imported by scripts/migrate-stage1.ts, so keep it free of browser APIs.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD. */
export const dateKey = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Local midnight of the given day. */
export const startOfLocalDay = (date: Date): Date => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

export const lessonIdFor = (journalId: string, date: Date): string =>
  `${journalId}_${dateKey(date)}`;

export const lessonRecordId = (lessonId: string, studentId: string): string =>
  `${lessonId}_${studentId}`;

export const journalStudentId = (journalId: string, studentId: string): string =>
  `${journalId}_${studentId}`;

export const seatingId = (journalId: string, classroomId: string) => `${journalId}_${classroomId}`;
