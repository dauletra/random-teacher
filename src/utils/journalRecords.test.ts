import { describe, expect, it } from 'vitest';
import type { Timestamp } from 'firebase/firestore';
import type { Attendance, Grade, Lesson } from '../types/lesson.types';
import type { Student } from '../types/student.types';
import { gradeText, indexRecords, sortStudents, withLesson } from './journalRecords';

const ts = (ms: number) => ({ toMillis: () => ms }) as unknown as Timestamp;
const lesson = (id: string, ms: number): Lesson => ({ id, teacherId: 't', journalId: 'j', date: ts(ms) });
const base = { teacherId: 't', journalId: 'j' };

describe('journalRecords', () => {
  it('sorts students by last name, then first name, without mutating input', () => {
    const students = [
      { id: '1', lastName: 'Серік', firstName: 'Дана' },
      { id: '2', lastName: 'Ахметов', firstName: 'Әли' },
      { id: '3', lastName: 'Ахметов', firstName: 'Айдар' },
    ] as Student[];
    expect(sortStudents(students).map(s => s.id)).toEqual(['3', '2', '1']);
    expect(students[0].id).toBe('1');
  });

  it('indexes attendance and grades by lesson', () => {
    const attendance: Attendance[] = [
      { ...base, id: 'l1_s1', lessonId: 'l1', studentId: 's1', isPresent: false },
      { ...base, id: 'l2_s1', lessonId: 'l2', studentId: 's1', isPresent: true },
    ];
    const grades: Grade[] = [{ ...base, id: 'l2_s1', lessonId: 'l2', studentId: 's1', grade: 9 }];
    const index = indexRecords(attendance, grades);
    expect(index.get('l1')?.attendance.get('s1')).toBe(false);
    expect(index.get('l1')?.grades.size).toBe(0);
    expect(index.get('l2')?.grades.get('s1')?.grade).toBe(9);
  });

  it('adds today once and keeps lessons newest first', () => {
    const saved = [lesson('a', 1), lesson('c', 3)];
    expect(withLesson(saved, lesson('b', 2)).map(l => l.id)).toEqual(['c', 'b', 'a']);
    expect(withLesson(saved, lesson('c', 3)).map(l => l.id)).toEqual(['c', 'a']);
    expect(saved.map(l => l.id)).toEqual(['a', 'c']);
  });

  it('shows the draft while typing, otherwise the saved grade', () => {
    const grade = { grade: 7 } as Grade;
    expect(gradeText(undefined, grade)).toBe('7');
    expect(gradeText('', grade)).toBe('');
    expect(gradeText('1', grade)).toBe('1');
    expect(gradeText(undefined, undefined)).toBe('');
  });
});
