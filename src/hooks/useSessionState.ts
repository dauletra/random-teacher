import { useState, useEffect, useCallback, useRef } from 'react';
import { saveToSession, loadFromSession } from '../utils/sessionStorage';

type SetValue<T> = (value: T | ((prev: T) => T)) => void;

/**
 * useState backed by sessionStorage.
 *
 * The value always belongs to the current `key`: when the key changes (another
 * lesson), the value of the new key is loaded, and the pending value of the old
 * key is written under the old key, never under the new one.
 * Writes are debounced and flushed on key change and on unmount.
 *
 * @param key - sessionStorage key
 * @param defaultValue - value when nothing is stored for the key
 * @param debounceMs - delay before writing to sessionStorage
 */
export const useSessionState = <T>(
  key: string,
  defaultValue: T,
  debounceMs: number = 500
): [T, SetValue<T>] => {
  const [entry, setEntry] = useState(() => ({ key, value: loadFromSession(key, defaultValue) }));

  // Key changed: switch to the stored value of the new key (render-phase reset)
  let current = entry;
  if (entry.key !== key) {
    current = { key, value: loadFromSession(key, defaultValue) };
    setEntry(current);
  }

  const pendingRef = useRef<{ key: string; value: T } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (pendingRef.current) {
      saveToSession(pendingRef.current.key, pendingRef.current.value);
      pendingRef.current = null;
    }
  }, []);

  const setValue = useCallback<SetValue<T>>(
    (value) => {
      setEntry(prev => {
        const next = typeof value === 'function' ? (value as (p: T) => T)(prev.value) : value;
        pendingRef.current = { key: prev.key, value: next };
        return { key: prev.key, value: next };
      });
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(flush, debounceMs);
    },
    [debounceMs, flush]
  );

  // Write the old key's pending value when the key changes, and on unmount
  useEffect(() => flush, [key, flush]);

  return [current.value, setValue];
};
