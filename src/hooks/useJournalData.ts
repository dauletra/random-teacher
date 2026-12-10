import { useMemo } from 'react';
import type { Class } from '../types/class.types';
import type { Journal, JournalStudent } from '../types/journal.types';
import type { Attendance, Grade, Lesson } from '../types/lesson.types';
import type { Student } from '../types/student.types';
import { COLLECTIONS } from '../utils/firestore';
import { indexRecords, sortStudents } from '../utils/journalRecords';
import { useLiveDoc, useOwnedList } from './useLive';

/**
 * Everything the journal page shows, as one live source of truth: the sidebar,
 * the mobile sheet and the grades table all read the same records, so an edit in
 * one place appears everywhere at once. Each collection is one query by journalId.
 */
export const useJournalData = (journalId?: string) => {
  const journal = useLiveDoc<Journal>(COLLECTIONS.JOURNALS, journalId);
  const classId = journal.data?.classId;

  const classDoc = useLiveDoc<Class>(COLLECTIONS.CLASSES, classId);
  const classStudents = useOwnedList<Student>(COLLECTIONS.STUDENTS, 'classId', classId);
  const members = useOwnedList<JournalStudent>(COLLECTIONS.JOURNAL_STUDENTS, 'journalId', journalId);
  const lessons = useOwnedList<Lesson>(COLLECTIONS.LESSONS, 'journalId', journalId);
  const attendance = useOwnedList<Attendance>(COLLECTIONS.ATTENDANCE, 'journalId', journalId);
  const grades = useOwnedList<Grade>(COLLECTIONS.GRADES, 'journalId', journalId);

  // Students are loaded by class and filtered by membership: stale links are skipped
  const students = useMemo(() => {
    const memberIds = new Set(members.data.map(m => m.studentId));
    return sortStudents(classStudents.data.filter(s => memberIds.has(s.id)));
  }, [classStudents.data, members.data]);

  const savedLessons = useMemo(
    () => [...lessons.data].sort((a, b) => b.date.toMillis() - a.date.toMillis()),
    [lessons.data]
  );

  const records = useMemo(() => indexRecords(attendance.data, grades.data), [attendance.data, grades.data]);

  const loading =
    journal.status === 'loading' ||
    (journal.status === 'ready' &&
      (classStudents.loading || members.loading || lessons.loading || attendance.loading || grades.loading));

  return {
    journal: journal.data,
    journalStatus: journal.status,
    retry: journal.retry,
    className: classDoc.data?.name ?? '',
    students,
    savedLessons,
    records,
    loading,
  };
};
