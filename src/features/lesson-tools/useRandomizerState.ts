import { useCallback, useEffect, useRef, useState } from 'react';
import { doc, onSnapshot, type DocumentData } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { db } from '@/config/firebase';
import { useAuth } from '@/hooks/useAuth';
import { t } from '@/i18n';
import { reportError } from '@/services/monitoring';
import { randomizerService } from '@/services/randomizerService';
import { COLLECTIONS } from '@/utils/firestore';
import { DEFAULT_RANDOMIZER, type RandomizerFields } from '@/utils/randomizerPick';

const ids = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];

const fromDoc = (data: DocumentData): RandomizerFields => ({
  mode: data.mode === 'two' ? 'two' : 'one',
  removeAfterPick: data.removeAfterPick !== false,
  excludedStudents: ids(data.excludedStudents),
  pickedStudents: ids(data.pickedStudents),
  selectedStudents: ids(data.selectedStudents),
  pickCount: typeof data.pickCount === 'number' ? data.pickCount : 0,
});

/**
 * The board's randomizer state of a lesson, kept in randomizerStates/{lessonId} so
 * the teacher's phone can see it. The board is its only writer, so updates are
 * applied locally at once (like useState) and written without waiting; snapshots
 * that still carry our own pending writes are skipped, settled ones are taken.
 * `state` is null until the first snapshot (usually instant from the cache).
 */
export const useRandomizerState = (journalId: string, lessonId: string) => {
  const { user } = useAuth();
  const uid = user?.uid;
  const [entry, setEntry] = useState<{ lessonId: string; value: RandomizerFields } | null>(null);
  const latest = useRef<{ lessonId: string; value: RandomizerFields } | null>(null);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(db, COLLECTIONS.RANDOMIZER_STATES, lessonId),
      snapshot => {
        if (snapshot.metadata.hasPendingWrites) return;
        const known = latest.current?.lessonId === lessonId ? latest.current.value : null;
        // Missing offline means "not downloaded yet": keep what the board already has
        const value = snapshot.exists() ? fromDoc(snapshot.data()) : (known ?? DEFAULT_RANDOMIZER);
        latest.current = { lessonId, value };
        setEntry(latest.current);
      },
      error => {
        reportError(error, 'Error loading randomizer state');
        if (latest.current?.lessonId !== lessonId) {
          latest.current = { lessonId, value: DEFAULT_RANDOMIZER };
          setEntry(latest.current);
        }
      },
    );
  }, [uid, lessonId]);

  const update = useCallback(
    (updater: (prev: RandomizerFields) => RandomizerFields) => {
      const prev = latest.current?.lessonId === lessonId ? latest.current.value : DEFAULT_RANDOMIZER;
      latest.current = { lessonId, value: updater(prev) };
      setEntry(latest.current);
      randomizerService.saveState(journalId, lessonId, latest.current.value).catch(error => {
        reportError(error, 'Error saving randomizer state');
        toast.error(t.randomizer.saveError);
      });
    },
    [journalId, lessonId],
  );

  return { state: entry?.lessonId === lessonId ? entry.value : null, update };
};
