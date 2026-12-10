import type { Lesson } from '@/types/lesson.types';
import type { Student } from '@/types/student.types';
import { ABSENT_MARK } from '@/utils/gradeInput';
import { EMPTY_RECORDS, type LessonRecords } from '@/utils/journalRecords';
import { t } from '@/i18n';

export interface StudentStats {
  /** Mean of the grades, or null when there are none. */
  average: number | null;
  gradeCount: number;
  /** Lessons marked absent. */
  absences: number;
}

/** Average grade and absences of each student over the given lessons. */
export const studentStats = (
  students: Pick<Student, 'id'>[],
  lessons: Pick<Lesson, 'id'>[],
  records: Map<string, LessonRecords>,
): Map<string, StudentStats> => {
  const stats = new Map<string, StudentStats>();
  students.forEach(({ id }) => {
    let sum = 0;
    let gradeCount = 0;
    let absences = 0;
    lessons.forEach(lesson => {
      const { attendance, grades } = records.get(lesson.id) ?? EMPTY_RECORDS;
      if (attendance.get(id) === false) absences += 1;
      const grade = grades.get(id);
      if (grade) {
        sum += grade.grade;
        gradeCount += 1;
      }
    });
    stats.set(id, { average: gradeCount ? sum / gradeCount : null, gradeCount, absences });
  });
  return stats;
};

/** One decimal with a comma, as in Kazakh and Russian Excel: 8,5 */
export const formatAverage = (average: number | null): string =>
  average === null ? '' : average.toFixed(1).replace('.', ',');

/**
 * A cell value for Excel: quoted when it holds the separator, a quote or a line
 * break; a leading = + - @ is escaped so Excel does not run it as a formula.
 */
const csvCell = (value: string): string => {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[;"\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/**
 * The journal as a CSV table that Excel opens with a double click: BOM for
 * UTF-8 (Kazakh letters), «;» as the separator, comma decimals.
 * Rows: students; columns: lessons oldest to newest, then average and absences.
 */
export const gradesCsv = (
  students: Student[],
  /** Newest first, as useJournalData returns them */
  lessons: Lesson[],
  records: Map<string, LessonRecords>,
): string => {
  const ordered = [...lessons].reverse();
  const stats = studentStats(students, ordered, records);
  const header = [
    t.grades.student,
    ...ordered.map(l => t.dates.short(l.date.toDate())),
    t.grades.average,
    t.grades.absences,
  ];
  const rows = students.map(student => {
    const cells = ordered.map(lesson => {
      const { attendance, grades } = records.get(lesson.id) ?? EMPTY_RECORDS;
      if (attendance.get(student.id) === false) return ABSENT_MARK;
      return grades.get(student.id)?.grade.toString() ?? '';
    });
    const { average, absences } = stats.get(student.id)!;
    return [`${student.lastName} ${student.firstName}`, ...cells, formatAverage(average), String(absences)];
  });
  return '\uFEFF' + [header, ...rows].map(row => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
};

/** A file name without characters Windows refuses. */
export const safeFileName = (name: string): string =>
  name
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
