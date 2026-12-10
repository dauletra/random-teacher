import { describe, expect, it } from 'vitest';
import { seatingService } from './seatingService';
import type { Classroom } from '../types/classroom.types';
import type { Student } from '../types/student.types';

const makeStudents = (n: number): Student[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `s${i + 1}`,
    teacherId: 't',
    classId: 'c',
    firstName: `F${i + 1}`,
    lastName: `L${i + 1}`,
  }));

const room = (desksPerColumn: number[]): Classroom => ({
  id: 'r',
  teacherId: 't',
  name: '101',
  columns: desksPerColumn.length,
  desksPerColumn,
});

const RUNS = 100;
const seated = (desks: { studentIds: string[] }[]) => desks.flatMap(d => d.studentIds).sort();
const present = new Map<string, boolean>();

describe('seatingService.generateRandomSeating', () => {
  it('creates every desk of the classroom', () => {
    const { desks } = seatingService.generateRandomSeating(room([3, 2, 4]), makeStudents(5), present, 'single');
    expect(desks).toHaveLength(9);
    expect(desks.filter(d => d.column === 1).map(d => d.position)).toEqual([0, 1]);
  });

  it('single mode: one student per desk, front desks first', () => {
    const students = makeStudents(4);
    for (let run = 0; run < RUNS; run++) {
      const { desks } = seatingService.generateRandomSeating(room([3, 3]), students, present, 'single');
      expect(seated(desks)).toEqual(students.map(s => s.id).sort());
      expect(desks.every(d => d.studentIds.length <= 1)).toBe(true);
      // 4 students in 2 columns fill rows 0 and 1, the back row stays empty
      expect(desks.filter(d => d.position === 2).every(d => d.studentIds.length === 0)).toBe(true);
    }
  });

  it('single mode: when seats run out, front desks take two', () => {
    const { desks } = seatingService.generateRandomSeating(room([2, 2]), makeStudents(6), present, 'single');
    expect(seated(desks)).toHaveLength(6);
    expect(desks.filter(d => d.position === 0).every(d => d.studentIds.length === 2)).toBe(true);
    expect(desks.filter(d => d.position === 1).every(d => d.studentIds.length === 1)).toBe(true);
  });

  it('leaves out absent students', () => {
    const students = makeStudents(4);
    const attendance = new Map([['s2', false], ['s3', true]]);
    const { desks } = seatingService.generateRandomSeating(room([2, 2]), students, attendance, 'single');
    expect(seated(desks)).toEqual(['s1', 's3', 's4']);
  });

  it('pairs mode: at most two per desk, everyone seated when desks suffice', () => {
    const students = makeStudents(11);
    for (let run = 0; run < RUNS; run++) {
      const { desks } = seatingService.generateRandomSeating(room([3, 3]), students, present, 'pairs');
      expect(desks.every(d => d.studentIds.length <= 2)).toBe(true);
      expect(seated(desks)).toEqual(students.map(s => s.id).sort());
    }
  });

  it('pairs mode: keeps a conflicting pair at different desks', () => {
    const students = makeStudents(4);
    const conflicts = [{ studentId1: 's1', studentId2: 's2' }];
    for (let run = 0; run < RUNS; run++) {
      const result = seatingService.generateRandomSeating(room([1, 1]), students, present, 'pairs', conflicts);
      expect(result.hasUnavoidableConflicts).toBe(false);
      expect(result.desks.some(d => d.studentIds.includes('s1') && d.studentIds.includes('s2'))).toBe(false);
    }
  });
});
