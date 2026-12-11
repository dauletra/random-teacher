import { Check } from 'lucide-react';
import { Modal } from '@/components/common/Modal';
import { Button } from '@/components/ui/Button';
import type { PickStatus } from '@/utils/randomizerPick';
import { t } from '@/i18n';

const T = t.remote;

export interface SlotCandidate {
  id: string;
  name: string;
  status: PickStatus;
  /** The draw this student is already planned for, if any. */
  plannedSlot: number | null;
}

interface SlotPickerDialogProps {
  slot: number;
  candidates: SlotCandidate[];
  /** Student planned for this slot now, if any. */
  currentId: string | null;
  onPick: (studentId: string) => void;
  onClear: () => void;
  onClose: () => void;
}

/**
 * Picks the student for one draw of the plan. Students the board cannot draw
 * (absent, excluded, already picked, hidden) are listed last and disabled, with
 * the reason; choosing a student planned elsewhere moves them here.
 */
export const SlotPickerDialog = ({ slot, candidates, currentId, onPick, onClear, onClose }: SlotPickerDialogProps) => {
  const sorted = [...candidates].sort((a, b) => Number(a.status !== 'available') - Number(b.status !== 'available'));

  return (
    <Modal isOpen onClose={onClose} title={T.slot(slot)} maxWidth="sm">
      <p className="-mt-2 mb-3 text-sm text-gray-600">{T.pickForSlot}</p>
      <ul className="divide-y divide-gray-100 -mx-2">
        {sorted.map(c => {
          const disabled = c.status !== 'available';
          const current = c.id === currentId;
          return (
            <li key={c.id}>
              <button
                type="button"
                disabled={disabled}
                aria-pressed={current}
                onClick={() => onPick(c.id)}
                data-autofocus={current ? true : undefined}
                className={`w-full min-h-11 flex items-center gap-2 px-2 py-2 rounded-md text-left ${
                  current ? 'bg-indigo-50' : 'active:bg-gray-50'
                } disabled:cursor-not-allowed`}
              >
                <span className={`flex-1 min-w-0 truncate text-sm ${disabled ? 'text-gray-500' : 'text-gray-900'}`}>
                  {c.name}
                </span>
                {disabled && (
                  <span className="text-xs text-gray-600">
                    {T.status[c.status as Exclude<PickStatus, 'available'>]}
                  </span>
                )}
                {!disabled && c.plannedSlot !== null && !current && (
                  <span className="text-xs font-medium bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full">
                    {T.slot(c.plannedSlot)}
                  </span>
                )}
                {current && <Check className="w-4 h-4 text-indigo-700" aria-hidden="true" />}
              </button>
            </li>
          );
        })}
      </ul>
      {currentId && (
        <Button variant="secondary" className="w-full mt-3" onClick={onClear}>
          {T.clearSlot}
        </Button>
      )}
    </Modal>
  );
};
