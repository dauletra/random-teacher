import { Check, X } from 'lucide-react';
import { t } from '@/i18n';

const T = t.journal;

type Size = 'compact' | 'touch';

interface AttendanceToggleProps {
  studentName: string;
  present: boolean;
  onToggle: () => void;
  /** compact: desktop sidebar; touch: mobile sheet */
  size: Size;
}

/** Present / absent switch. The label says what a press will do. */
export const AttendanceToggle = ({ studentName, present, onToggle, size }: AttendanceToggleProps) => {
  const label = present ? T.markAbsent(studentName) : T.markPresent(studentName);
  const ring = present
    ? 'border-green-400 bg-green-50 group-hover:bg-green-100 group-active:bg-green-100'
    : 'border-red-400 bg-red-50 group-hover:bg-red-100 group-active:bg-red-100';

  return (
    <button
      type="button"
      onClick={onToggle}
      title={label}
      aria-label={label}
      aria-pressed={!present}
      // compact: a 36 px target around the 20 px mark; touch: 44 px around 32 px
      className={`group flex-shrink-0 flex items-center justify-center rounded-full ${
        size === 'compact' ? 'w-9 h-9 -m-1' : 'w-11 h-11 -m-1.5'
      }`}
    >
      <span
        className={`rounded-full border-2 flex items-center justify-center transition-colors ${ring} ${
          size === 'compact' ? 'w-5 h-5' : 'w-8 h-8'
        }`}
      >
        {present ? (
          size === 'touch' && <Check className="w-4 h-4 text-green-600" aria-hidden="true" />
        ) : (
          <X className={`text-red-500 ${size === 'compact' ? 'w-3 h-3' : 'w-4 h-4'}`} aria-hidden="true" />
        )}
      </span>
    </button>
  );
};

interface GradeFieldProps {
  studentName: string;
  value: string;
  saved: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
  onSave: () => void;
  size: Size;
}

/** Grade input: 1–10 or «н». Saves on blur; Enter blurs. */
export const GradeField = ({ studentName, value, saved, disabled, onChange, onSave, size }: GradeFieldProps) => (
  <input
    type="text"
    inputMode="numeric"
    value={value}
    onChange={e => onChange(e.target.value)}
    onBlur={onSave}
    onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
    aria-label={T.gradeFor(studentName)}
    disabled={disabled}
    placeholder="-"
    className={`text-center border transition-colors disabled:bg-gray-100 disabled:cursor-not-allowed disabled:text-gray-400 ${
      size === 'compact' ? 'w-10 px-2 py-1 text-sm rounded-md' : 'w-12 h-11 px-2 text-base rounded-lg'
    } ${saved ? `border-indigo-300 bg-indigo-50 ${size === 'touch' ? 'font-bold' : ''}` : 'border-gray-300'}`}
  />
);
