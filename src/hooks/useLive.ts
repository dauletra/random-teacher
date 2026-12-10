import { useCallback, useEffect, useState } from 'react';
import { onSnapshot, query, where } from 'firebase/firestore';
import { typedCollection, typedDoc } from '../utils/firestore';
import { useAuth } from './useAuth';
import { reportError } from '../services/monitoring';

/**
 * Live Firestore reads. Firestore's own persistent cache (IndexedDB) serves repeat
 * visits and offline use, and every write shows up here immediately (latency
 * compensation), so there is no separate app cache and no manual state patching.
 *
 * State is stored together with the key it belongs to: when the inputs change, the
 * previous result is ignored until the new subscription answers.
 */

const EMPTY: never[] = [];

interface ListState<T> {
  key: string | null;
  data: T[];
  error: Error | null;
}

/**
 * The signed-in teacher's documents of a collection, optionally filtered by one field.
 * Disabled (empty, loading) while `value` is missing.
 */
export const useOwnedList = <T extends { id: string }>(
  collectionName: string,
  field?: string,
  value?: string
) => {
  const { user } = useAuth();
  const uid = user?.uid;
  const enabled = Boolean(uid && (!field || value));
  const key = enabled ? `${collectionName}|${uid}|${field ?? ''}|${value ?? ''}` : null;
  const [state, setState] = useState<ListState<T>>({ key: null, data: EMPTY, error: null });

  useEffect(() => {
    if (!uid || (field && !value)) return;
    const subscriptionKey = `${collectionName}|${uid}|${field ?? ''}|${value ?? ''}`;
    const constraints = [where('teacherId', '==', uid)];
    if (field) constraints.push(where(field, '==', value));

    return onSnapshot(
      query(typedCollection<T>(collectionName), ...constraints),
      snapshot => setState({ key: subscriptionKey, data: snapshot.docs.map(d => d.data()), error: null }),
      error => {
        reportError(error, `Error loading ${collectionName}`);
        setState({ key: subscriptionKey, data: EMPTY, error });
      }
    );
  }, [collectionName, field, value, uid]);

  const current = key !== null && state.key === key;
  return {
    data: current ? state.data : (EMPTY as T[]),
    loading: !current,
    error: current ? state.error : null,
  };
};

/**
 * - loading:     waiting for the first answer
 * - ready:       document found
 * - missing:     does not exist (or belongs to someone else)
 * - unavailable: offline and not in the local cache yet
 * - error:       anything else; `retry()` subscribes again
 */
export type DocStatus = 'loading' | 'ready' | 'missing' | 'unavailable' | 'error';

interface DocState<T> {
  key: string | null;
  data: T | null;
  status: DocStatus;
}

export const useLiveDoc = <T extends { id: string }>(collectionName: string, docId?: string) => {
  const { user } = useAuth();
  const uid = user?.uid;
  const [attempt, setAttempt] = useState(0);
  const key = uid && docId ? `${collectionName}/${docId}|${uid}|${attempt}` : null;
  const [state, setState] = useState<DocState<T>>({ key: null, data: null, status: 'loading' });

  useEffect(() => {
    if (!uid || !docId) return;
    const subscriptionKey = `${collectionName}/${docId}|${uid}|${attempt}`;

    return onSnapshot(
      typedDoc<T>(collectionName, docId),
      { includeMetadataChanges: true },
      snapshot => {
        if (snapshot.exists()) {
          setState({ key: subscriptionKey, data: snapshot.data(), status: 'ready' });
        } else {
          // A miss from the cache only means "not downloaded yet" while offline
          setState({
            key: subscriptionKey,
            data: null,
            status: snapshot.metadata.fromCache ? 'unavailable' : 'missing',
          });
        }
      },
      error => {
        // A deleted or foreign document is denied by the rules: expected, not a bug
        if (error.code === 'permission-denied') console.warn(`No access to ${collectionName}/${docId}`);
        else reportError(error, `Error loading ${collectionName}/${docId}`);
        // Rules deny reading other teachers' documents: for the user that is "not found"
        setState({
          key: subscriptionKey,
          data: null,
          status: error.code === 'permission-denied' ? 'missing' : 'error',
        });
      }
    );
  }, [collectionName, docId, uid, attempt]);

  const retry = useCallback(() => setAttempt(a => a + 1), []);
  const current = key !== null && state.key === key;
  return {
    data: current ? state.data : null,
    status: current ? state.status : ('loading' as DocStatus),
    retry,
  };
};
