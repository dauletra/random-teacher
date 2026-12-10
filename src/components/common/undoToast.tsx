import toast from 'react-hot-toast';
import { t } from '../../i18n';

/** A message with an "undo" button, for changes that lose data (a removed grade). */
export const showUndoToast = (message: string, onUndo: () => void) => {
  toast(
    (toastItem) => (
      <span className="flex items-center gap-3">
        <span>{message}</span>
        <button
          type="button"
          onClick={() => {
            toast.dismiss(toastItem.id);
            onUndo();
          }}
          className="min-h-9 px-3 py-1 text-sm font-medium text-indigo-700 bg-indigo-50 rounded-md hover:bg-indigo-100"
        >
          {t.common.undo}
        </button>
      </span>
    ),
    { duration: 6000 }
  );
};
