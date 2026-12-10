import { useMemo } from 'react';
import type { Classroom } from '../types/classroom.types';
import { COLLECTIONS } from '../utils/firestore';
import { useOwnedList } from './useLive';

/** Live classrooms of the signed-in teacher, by name. */
export const useClassrooms = () => {
  const { data, loading } = useOwnedList<Classroom>(COLLECTIONS.CLASSROOMS);
  const classrooms = useMemo(() => [...data].sort((a, b) => a.name.localeCompare(b.name, 'ru')), [data]);
  return { classrooms, loading };
};
