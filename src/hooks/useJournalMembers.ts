import { useMemo } from 'react';
import type { JournalStudent } from '../types/journal.types';
import { COLLECTIONS } from '../utils/firestore';
import { useOwnedList } from './useLive';

/** Live IDs of the students in a journal. */
export const useJournalMembers = (journalId: string | null) => {
  const { data } = useOwnedList<JournalStudent>(COLLECTIONS.JOURNAL_STUDENTS, 'journalId', journalId ?? undefined);
  return useMemo(() => data.map(m => m.studentId), [data]);
};
