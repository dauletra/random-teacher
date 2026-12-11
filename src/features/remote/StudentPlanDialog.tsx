import { Modal } from '@/components/common/Modal';
import { Button } from '@/components/ui/Button';
import type { Student } from '@/types/student.types';
import type { PickStatus } from '@/utils/randomizerPick';
import { t } from '@/i18n';

const T = t.remote;

interface StudentPlanDialogProps {
  student: Student;
  name: string;
  /** Planned draw, 1 = the next one; null if not planned. */
  slot: number | null;
  slotCount: number;
  status: PickStatus;
  hidden: boolean;
  onSlot: (slot: number | null) => void;
  onHidden: (hidden: boolean) => void;
  onClose: () => void;
}

/** What the plan does with one student: the draw they come up in, or never today. */
export const StudentPlanDialog = ({
  student,
  name,
  slot,
  slotCount,
  status,
  hidden,
  onSlot,
  onHidden,
  onClose,
}: StudentPlanDialogProps) => (
  <Modal isOpen onClose={onClose} title={name} maxWidth="sm">
    {status !== 'available' && status !== 'hidden' && (
      <p className="-mt-2 mb-4 text-sm text-red-700">{T.status[status]}</p>
    )}

    <p className="text-sm font-medium text-gray-900 mb-2">{T.chooseSlot}</p>
    <div className="grid grid-cols-2 gap-2">
      {Array.from({ length: slotCount }, (_, i) => i + 1).map(n => (
        <Button
          key={n}
          variant={slot === n ? 'primary' : 'secondary'}
          aria-pressed={slot === n}
          onClick={() => onSlot(n)}
          data-autofocus={n === 1 ? true : undefined}
        >
          {T.slot(n)}
        </Button>
      ))}
    </div>
    {slot !== null && (
      <Button variant="ghost" className="w-full mt-2" onClick={() => onSlot(null)}>
        {T.unschedule}
      </Button>
    )}

    <label
      htmlFor={`hide-${student.id}`}
      className="mt-4 flex items-start gap-3 min-h-11 py-2 border-t border-gray-100 cursor-pointer"
    >
      <input
        id={`hide-${student.id}`}
        type="checkbox"
        checked={hidden}
        onChange={e => onHidden(e.target.checked)}
        className="mt-0.5 h-5 w-5 text-indigo-600 rounded border-gray-300"
      />
      <span>
        <span className="block text-sm font-medium text-gray-900">{T.hide}</span>
        <span className="block text-xs text-gray-600">{T.hideHint}</span>
      </span>
    </label>
  </Modal>
);
