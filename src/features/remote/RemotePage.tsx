import { useEffect, useState } from 'react';
import { MonitorOff } from 'lucide-react';
import type { BoardPresence } from '@/types/remote.types';
import { useAuth } from '@/hooks/useAuth';
import { useLiveDoc } from '@/hooks/useLive';
import { COLLECTIONS } from '@/utils/firestore';
import { BOARD_HEARTBEAT_MS } from '@/services/boardService';
import { Spinner } from '@/components/ui/Spinner';
import { t } from '@/i18n';
import { RemoteRandomizer } from './RemoteRandomizer';

const T = t.remote;

/** The board counts as online for a little over two missed heartbeats. */
const ONLINE_WINDOW_MS = BOARD_HEARTBEAT_MS * 2.5;

/**
 * The teacher's phone: follows whatever journal the board shows (boards/{uid})
 * and controls it. Nothing here is visible to the class.
 */
export const RemotePage = () => {
  const { user } = useAuth();
  const presence = useLiveDoc<BoardPresence>(COLLECTIONS.BOARDS, user?.uid);

  // Re-evaluates "online" even when no new heartbeat arrives
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  if (presence.status === 'loading') return <Spinner className="py-12" />;

  const board = presence.data;
  if (!board?.journalId || !board.lessonId) {
    return (
      <div className="max-w-md mx-auto text-center py-12 px-4">
        <MonitorOff className="w-12 h-12 mx-auto text-gray-400" aria-hidden="true" />
        <p className="mt-4 text-lg font-medium text-gray-900">{T.noBoard}</p>
        <p className="mt-2 text-sm text-gray-600">{T.noBoardHint}</p>
      </div>
    );
  }

  const seenAt = board.seenAt?.toMillis();
  const online = seenAt !== undefined && now - seenAt < ONLINE_WINDOW_MS;

  return (
    <RemoteRandomizer
      key={board.lessonId}
      journalId={board.journalId}
      lessonId={board.lessonId}
      boardTab={board.tab}
      online={online}
    />
  );
};
