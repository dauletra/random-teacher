import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { t } from '@/i18n';
import { WifiOff } from 'lucide-react';

/**
 * Tells the teacher that work continues offline: Firestore keeps every change
 * on the device and sends it when the connection is back.
 */
export const OfflineBanner = () => {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div role="status" className="print:hidden bg-amber-50 border-b border-amber-200 px-4 py-2 text-sm text-amber-900 flex items-center gap-2">
      <WifiOff className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
      <span>{t.offline.banner}</span>
    </div>
  );
};
