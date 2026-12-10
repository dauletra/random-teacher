import { useMemo } from 'react';
import type { Student } from '../types/student.types';
import { COLLECTIONS } from '../utils/firestore';
import { sortStudents } from '../utils/journalRecords';
import { useOwnedList } from './useLive';
import { t } from '../i18n';

/** Live, sorted students of a class. */
export const useStudents = (classId: string) => {
  const { data, loading, error } = useOwnedList<Student>(COLLECTIONS.STUDENTS, 'classId', classId);
  const students = useMemo(() => sortStudents(data), [data]);
  return { students, loading: Boolean(classId) && loading, error: error ? t.loadErrors.studentsLoad : null };
};
