import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Journal } from '../types/journal.types';
import { COLLECTIONS } from '../utils/firestore';
import { useAuth } from './useAuth';

/**
 * All journals of the signed-in teacher, grouped by classId, in one live query.
 * Each snapshot rebuilds the map, so deleted journals disappear too.
 */
export const useAllJournals = () => {
  const { user } = useAuth();
  const [journalsByClass, setJournalsByClass] = useState<Record<string, Journal[]>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const journalsQuery = query(
      collection(db, COLLECTIONS.JOURNALS),
      where('teacherId', '==', user.uid)
    );

    return onSnapshot(
      journalsQuery,
      (snapshot) => {
        const grouped: Record<string, Journal[]> = {};
        snapshot.docs.forEach(d => {
          const journal = { id: d.id, ...d.data() } as Journal;
          (grouped[journal.classId] ??= []).push(journal);
        });
        setJournalsByClass(grouped);
        setLoading(false);
      },
      (err) => {
        console.error('Error fetching journals:', err);
        setLoading(false);
      }
    );
  }, [user]);

  return { journalsByClass, loading };
};
