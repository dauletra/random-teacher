import { describe, expect, it } from 'vitest';
import { groupingService } from './groupingService';
import type { Student } from '../types/student.types';
import type { StudentConflict } from '../types/conflict.types';

const makeStudents = (n: number): Student[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `s${i + 1}`,
    teacherId: 't',
    classId: 'c',
    firstName: `F${i + 1}`,
    lastName: `L${i + 1}`,
  }));

const conflict = (a: string, b: string): StudentConflict => ({ studentId1: a, studentId2: b });

/** Random algorithms: check the invariant on many runs, not once. */
const RUNS = 200;

const allIds = (groups: string[][]) => groups.flat().sort();

describe('groupingService.divideByGroupCount', () => {
  it('places every student exactly once, sizes differ by at most one', () => {
    const students = makeStudents(23);
    for (let run = 0; run < RUNS; run++) {
      const { groups } = groupingService.divideByGroupCount(students, 4);
      expect(groups).toHaveLength(4);
      expect(allIds(groups.map(g => g.studentIds))).toEqual(students.map(s => s.id).sort());
      const sizes = groups.map(g => g.studentIds.length);
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    }
  });

  it('never makes more groups than students', () => {
    const { groups } = groupingService.divideByGroupCount(makeStudents(3), 5);
    expect(groups).toHaveLength(3);
    expect(groups.every(g => g.studentIds.length === 1)).toBe(true);
  });

  it('returns no groups for an empty class', () => {
    expect(groupingService.divideByGroupCount([], 3)).toEqual({ groups: [], hasUnavoidableConflicts: false });
  });

  it('keeps conflicting students apart whenever that is possible', () => {
    const students = makeStudents(12);
    // A chain s1–s2–s3–s4 plus s5–s6: easy to separate into 3 groups
    const conflicts = [conflict('s1', 's2'), conflict('s2', 's3'), conflict('s3', 's4'), conflict('s5', 's6')];
    for (let run = 0; run < RUNS; run++) {
      const result = groupingService.divideByGroupCount(students, 3, conflicts);
      expect(result.hasUnavoidableConflicts).toBe(false);
      for (const { studentIds } of result.groups) {
        for (const c of conflicts) {
          expect(studentIds.includes(c.studentId1) && studentIds.includes(c.studentId2)).toBe(false);
        }
      }
    }
  });

  it('reports a conflict that cannot be avoided', () => {
    // Three students who all conflict, only two groups
    const students = makeStudents(3);
    const conflicts = [conflict('s1', 's2'), conflict('s2', 's3'), conflict('s1', 's3')];
    expect(groupingService.divideByGroupCount(students, 2, conflicts).hasUnavoidableConflicts).toBe(true);
  });
});

describe('groupingService.divideByGroupSize', () => {
  it('makes ceil(n / size) groups no larger than the size when it divides evenly', () => {
    const { groups } = groupingService.divideByGroupSize(makeStudents(12), 4);
    expect(groups.map(g => g.studentIds.length)).toEqual([4, 4, 4]);
  });

  it('spreads the remainder instead of leaving a group of one', () => {
    const { groups } = groupingService.divideByGroupSize(makeStudents(10), 3);
    expect(groups).toHaveLength(4);
    expect(groups.map(g => g.studentIds.length).sort()).toEqual([2, 2, 3, 3]);
  });

  it('names groups with the dictionary text', () => {
    const { groups } = groupingService.divideByGroupSize(makeStudents(4), 2);
    expect(groups.map(g => g.id)).toEqual([1, 2]);
    expect(groups[0].name).not.toEqual(groups[1].name);
  });
});

describe('groupingService.divideIntoPairs', () => {
  it('never puts three students at one desk, even with many conflicts', () => {
    const students = makeStudents(9);
    // s1 conflicts with everyone: the hardest case for the greedy split
    const conflicts = students.slice(1).map(s => conflict('s1', s.id));
    for (let run = 0; run < RUNS; run++) {
      const { pairs } = groupingService.divideIntoPairs(students, conflicts);
      expect(pairs).toHaveLength(5);
      expect(pairs.every(p => p.length >= 1 && p.length <= 2)).toBe(true);
      expect(allIds(pairs)).toEqual(students.map(s => s.id).sort());
    }
  });

  it('seats s1 alone when it conflicts with everyone, without reporting a conflict', () => {
    const students = makeStudents(9);
    const conflicts = students.slice(1).map(s => conflict('s1', s.id));
    for (let run = 0; run < RUNS; run++) {
      const { pairs, hasUnavoidableConflicts } = groupingService.divideIntoPairs(students, conflicts);
      expect(hasUnavoidableConflicts).toBe(false);
      expect(pairs.find(p => p.includes('s1'))).toEqual(['s1']);
    }
  });
});
