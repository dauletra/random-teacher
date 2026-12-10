import { describe, expect, it } from 'vitest';
import type { Timestamp } from 'firebase/firestore';
import type { Grade, Lesson } from '@/types/lesson.types';
import type { Student } from '@/types/student.types';
import type { LessonRecords } from './journalRecords';
import { formatAverage, gradesCsv, safeFileName, studentStats } from './journalStats';

const lesson = (id: string, day: number): Lesson => ({
  id,
  teacherId: 't',
  journalId: 'j',
  date: { toDate: () => new Date(2026, 11, day), toMillis: () => day } as unknown as Timestamp,
});
const grade = (lessonId: string, studentId: string, value: number) =>
  ({ id: `${lessonId}_${studentId}`, lessonId, studentId, grade: value }) as Grade;
const recordsOf = (
  entries: Record<string, { absent?: string[]; present?: string[]; grades?: Grade[] }>,
): Map<string, LessonRecords> =>
  new Map(
    Object.entries(entries).map(([lessonId, e]) => [
      lessonId,
      {
        attendance: new Map([
          ...(e.absent ?? []).map(id => [id, false] as const),
          ...(e.present ?? []).map(id => [id, true] as const),
        ]),
        grades: new Map((e.grades ?? []).map(g => [g.studentId, g])),
      },
    ]),
  );

const students = [
  { id: 's1', lastName: 'Ахметов', firstName: 'Әли' },
  { id: 's2', lastName: '=Бекова', firstName: 'Ая; "А"' },
] as Student[];
// Newest first, as useJournalData returns them
const lessons = [lesson('l3', 3), lesson('l2', 2), lesson('l1', 1)];
const records = recordsOf({
  l1: { grades: [grade('l1', 's1', 8)], absent: ['s2'] },
  l2: { grades: [grade('l2', 's1', 9)], present: ['s1'] },
  l3: { absent: ['s2'] },
});

describe('studentStats', () => {
  it('averages grades and counts absences over the given lessons', () => {
    const stats = studentStats(students, lessons, records);
    expect(stats.get('s1')).toEqual({ average: 8.5, gradeCount: 2, absences: 0 });
    expect(stats.get('s2')).toEqual({ average: null, gradeCount: 0, absences: 2 });
  });

  it('ignores lessons without records', () => {
    expect(studentStats(students, [lesson('none', 9)], records).get('s1')).toEqual({
      average: null,
      gradeCount: 0,
      absences: 0,
    });
  });
});

describe('formatAverage', () => {
  it('uses one decimal with a comma, and nothing without grades', () => {
    expect(formatAverage(8.5)).toBe('8,5');
    expect(formatAverage(26 / 3)).toBe('8,7');
    expect(formatAverage(null)).toBe('');
  });
});

describe('gradesCsv', () => {
  const csv = gradesCsv(students, lessons, records);
  const lines = csv.replace('\uFEFF', '').trimEnd().split('\r\n');

  it('starts with a BOM so Excel reads UTF-8', () => {
    expect(csv.startsWith('\uFEFF')).toBe(true);
  });

  it('puts lessons oldest first, then average and absences', () => {
    expect(lines[0]).toBe('Оқушы;01.12.2026;02.12.2026;03.12.2026;Орташа балл;Жоқ');
    expect(lines[1]).toBe('Ахметов Әли;8;9;;8,5;0');
  });

  it('marks absences and escapes names that could break the file or run as a formula', () => {
    expect(lines[2]).toBe(`"'=Бекова Ая; ""А""";н;;н;;2`);
  });
});

describe('safeFileName', () => {
  it('drops characters Windows refuses', () => {
    expect(safeFileName('8/а: Топ 1?')).toBe('8-а- Топ 1-');
  });
});
