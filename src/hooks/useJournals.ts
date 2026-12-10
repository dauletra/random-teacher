import { useMemo } from 'react';
import { journalService } from '../services/journalService';
import type { Journal } from '../types/journal.types';
import { COLLECTIONS } from '../utils/firestore';
import { useOwnedList } from './useLive';

/** Live journals of a class; changes made anywhere appear without refetching. */
export const useJournals = (classId: string | null) => {
  const { data, loading, error } = useOwnedList<Journal>(COLLECTIONS.JOURNALS, 'classId', classId ?? undefined);

  // Default journal first, then by name
  const journals = useMemo(
    () => [...data].sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name, 'ru')),
    [data]
  );

  return {
    journals,
    loading: Boolean(classId) && loading,
    error: error?.message ?? null,
    createJournal: (name: string, isDefault: boolean = false) =>
      classId ? journalService.create(classId, name, isDefault) : Promise.resolve(undefined),
    updateJournal: (journalId: string, name: string) => journalService.update(journalId, { name }),
    deleteJournal: (journalId: string) => journalService.delete(journalId),
  };
};
