import { useEffect, useRef } from 'react';
import type { BoardPresence } from '@/types/remote.types';
import { useAuth } from '@/hooks/useAuth';
import { useLiveDoc } from '@/hooks/useLive';
import { BOARD_HEARTBEAT_MS, boardService, type BoardView } from '@/services/boardService';
import { reportError } from '@/services/monitoring';
import { COLLECTIONS } from '@/utils/firestore';

/** This browser tab. A reload is a new tab: it claims the board again on load. */
const DEVICE_ID =
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

/** Boards are large screens; a journal opened on a phone does not take the role over. */
const isLargeScreen = () => window.matchMedia('(min-width: 768px)').matches;

const announce = (view: BoardView) => {
  if (document.visibilityState !== 'visible') return;
  boardService.announce(DEVICE_ID, view).catch(error => reportError(error, 'Error announcing board'));
};

/**
 * Announces what the journal page shows, so the teacher's phone can follow it:
 * on open, on every change, on focus and once a minute while visible. The tab
 * that announced last is the board, and only it answers the phone's requests.
 */
export const useBoardPresence = (journalId: string | null, lessonId: string | null, tab: string | null) => {
  const { user } = useAuth();
  const uid = user?.uid;
  const presence = useLiveDoc<BoardPresence>(COLLECTIONS.BOARDS, uid);
  const isBoard = presence.data?.deviceId === DEVICE_ID;

  useEffect(() => {
    if (!uid || !journalId || !isLargeScreen()) return;
    const view = { journalId, lessonId, tab };
    const claim = () => announce(view);
    claim();
    const timer = setInterval(claim, BOARD_HEARTBEAT_MS);
    document.addEventListener('visibilitychange', claim);
    window.addEventListener('focus', claim);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', claim);
      window.removeEventListener('focus', claim);
    };
  }, [uid, journalId, lessonId, tab]);

  // Leaving the journal: the phone stops following it
  const isBoardRef = useRef(isBoard);
  useEffect(() => {
    isBoardRef.current = isBoard;
  }, [isBoard]);
  useEffect(
    () => () => {
      if (!isBoardRef.current) return;
      boardService
        .announce(DEVICE_ID, { journalId: null, lessonId: null, tab: null })
        .catch(error => reportError(error, 'Error leaving board'));
    },
    [],
  );

  return { isBoard };
};
