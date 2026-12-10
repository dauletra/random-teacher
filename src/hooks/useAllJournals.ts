import { useMemo } from 'react';
import type { Journal } from '../types/journal.types';
import { COLLECTIONS } from '../utils/firestore';
import { useOwnedList } from './useLive';

/** All journals of the signed-in teacher, grouped by classId, in one live query. */
export const useAllJournals = () => {
  const { data, loading } = useOwnedList<Journal>(COLLECTIONS.JOURNALS);

  const journalsByClass = useMemo(() => {
    const grouped: Record<string, Journal[]> = {};
    data.forEach(journal => {
      (grouped[journal.classId] ??= []).push(journal);
    });
    return grouped;
  }, [data]);

  return { journalsByClass, loading };
};
