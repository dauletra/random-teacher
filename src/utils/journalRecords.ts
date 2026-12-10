import type { Attendance, Grade, Lesson } from '../types/lesson.types';
import type { Student } from '../types/student.types';

/** Attendance and grades of one lesson, by studentId. */
export interface LessonRecords {
  attendance: Map<string, boolean>;
  grades: Map<string, Grade>;
}

export const EMPTY_RECORDS: LessonRecords = { attendance: new Map(), grades: new Map() };

/** By last name, then first name, as teachers read a class list. */
export const sortStudents = (students: Student[]): Student[] =>
  [...students].sort((a, b) =>
    a.lastName.localeCompare(b.lastName, 'ru') || a.firstName.localeCompare(b.firstName, 'ru')
  );

/** Groups a journal's attendance and grades by lesson. */
export const indexRecords = (attendance: Attendance[], grades: Grade[]): Map<string, LessonRecords> => {
  const byLesson = new Map<string, LessonRecords>();
  const entry = (lessonId: string) => {
    let records = byLesson.get(lessonId);
    if (!records) {
      records = { attendance: new Map(), grades: new Map() };
      byLesson.set(lessonId, records);
    }
    return records;
  };
  attendance.forEach(a => entry(a.lessonId).attendance.set(a.studentId, a.isPresent));
  grades.forEach(g => entry(g.lessonId).grades.set(g.studentId, g));
  return byLesson;
};

/** Adds the lesson if missing and returns the list newest first. */
export const withLesson = (lessons: Lesson[], lesson: Lesson): Lesson[] =>
  (lessons.some(l => l.id === lesson.id) ? [...lessons] : [...lessons, lesson])
    .sort((a, b) => b.date.toMillis() - a.date.toMillis());

/** What a grade cell shows: the draft being typed, else the saved grade. */
export const gradeText = (draft: string | undefined, grade: Grade | undefined): string =>
  draft ?? (grade ? String(grade.grade) : '');
