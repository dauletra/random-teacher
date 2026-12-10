import type { Student } from '../types/student.types';
import type { StudentConflict } from '../types/conflict.types';
import { hasConflict } from '../utils/conflicts';
import { t } from '../i18n';

export interface GroupResult {
  id: number;
  name: string;
  studentIds: string[];
}

/**
 * Fisher-Yates shuffle
 */
const shuffle = <T>(array: T[]): T[] => {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

/** Attempts before accepting a split that still has a conflict inside a group. */
const MAX_ATTEMPTS = 30;

/**
 * One greedy pass: students in random order, each goes to the smallest group
 * that has no conflict with them. No group grows past ceil(n / groups), so
 * sizes differ by at most one and a pair never becomes a desk of three.
 */
const greedySplit = (
  studentsList: Student[],
  numGroups: number,
  conflictsList: StudentConflict[]
): GroupResult[] => {
  const groups: GroupResult[] = Array.from({ length: numGroups }, (_, i) => ({
    id: i + 1,
    name: t.groups.groupName(i + 1),
    studentIds: [],
  }));
  const capacity = Math.ceil(studentsList.length / numGroups);

  const smallest = (candidates: GroupResult[]) =>
    candidates.reduce((min, g) => (g.studentIds.length < min.studentIds.length ? g : min));

  for (const student of shuffle(studentsList)) {
    const open = groups.filter(g => g.studentIds.length < capacity);
    const peaceful = open.filter(g =>
      !g.studentIds.some(other => hasConflict(conflictsList, student.id, other))
    );
    smallest(peaceful.length > 0 ? peaceful : open).studentIds.push(student.id);
  }

  return groups;
};

/**
 * Проверка на наличие неизбежных конфликтов в группах
 */
const hasConflictInside = (
  groups: GroupResult[],
  conflicts: StudentConflict[]
): boolean => {
  for (const group of groups) {
    for (let i = 0; i < group.studentIds.length; i++) {
      for (let j = i + 1; j < group.studentIds.length; j++) {
        if (hasConflict(conflicts, group.studentIds[i], group.studentIds[j])) {
          return true;
        }
      }
    }
  }
  return false;
};

/**
 * Greedy splits depend on the order, so a conflict left by one shuffle is often
 * avoidable with another. Retry a few times; report a conflict only if every
 * attempt had one.
 */
const divideIntoGroups = (
  studentsList: Student[],
  numGroups: number,
  conflictsList: StudentConflict[]
): { groups: GroupResult[]; hasUnavoidableConflicts: boolean } => {
  if (numGroups < 1 || studentsList.length === 0) {
    return { groups: [], hasUnavoidableConflicts: false };
  }
  let groups = greedySplit(studentsList, numGroups, conflictsList);
  const attempts = conflictsList.length > 0 ? MAX_ATTEMPTS : 1;
  for (let i = 1; i < attempts && hasConflictInside(groups, conflictsList); i++) {
    groups = greedySplit(studentsList, numGroups, conflictsList);
  }
  return { groups, hasUnavoidableConflicts: hasConflictInside(groups, conflictsList) };
};

export const groupingService = {
  /**
   * Деление на группы по количеству групп
   */
  divideByGroupCount(
    students: Student[],
    groupCount: number,
    conflicts: StudentConflict[] = []
  ): { groups: GroupResult[]; hasUnavoidableConflicts: boolean } {
    return divideIntoGroups(students, Math.min(groupCount, students.length), conflicts);
  },

  /**
   * Деление на группы по размеру группы
   */
  divideByGroupSize(
    students: Student[],
    groupSize: number,
    conflicts: StudentConflict[] = []
  ): { groups: GroupResult[]; hasUnavoidableConflicts: boolean } {
    return divideIntoGroups(students, Math.max(1, Math.ceil(students.length / groupSize)), conflicts);
  },

  /**
   * Деление на пары (для рассадки)
   * Возвращает массив пар (каждая пара - массив из 1-2 studentId)
   */
  divideIntoPairs(
    students: Student[],
    conflicts: StudentConflict[] = []
  ): { pairs: string[][]; hasUnavoidableConflicts: boolean } {
    // Количество групп = количество пар = ceil(students / 2)
    const { groups, hasUnavoidableConflicts } = divideIntoGroups(students, Math.ceil(students.length / 2), conflicts);
    return { pairs: groups.map(g => g.studentIds), hasUnavoidableConflicts };
  },

  /**
   * Перемешивание массива (экспортируется для внешнего использования)
   */
  shuffle,
};
