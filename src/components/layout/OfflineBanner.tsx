import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { t } from '../../i18n';

/**
 * Tells the teacher that work continues offline: Firestore keeps every change
 * on the device and sends it when the connection is back.
 */
export const OfflineBanner = () => {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div role="status" className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-sm text-amber-900 flex items-center gap-2">
      <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636a9 9 0 010 12.728M5.636 5.636a9 9 0 000 12.728M3 3l18 18" />
      </svg>
      <span>{t.offline.banner}</span>
    </div>
  );
};
