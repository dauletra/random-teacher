import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { Student } from '@/types/student.types';
import type { Grade } from '@/types/lesson.types';
import { IconButton } from '@/components/ui/IconButton';
import { t } from '@/i18n';
import { AttendanceToggle, GradeField } from './StudentControls';
import type { GradeEditing } from './useGradeEditing';

interface StudentBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  students: Student[];
  attendance: Map<string, boolean>;
  grades: Map<string, Grade>;
  editing: GradeEditing;
}

/** Mobile: the class list in a sheet that slides up; swipe down or Escape closes it. */
export const StudentBottomSheet: React.FC<StudentBottomSheetProps> = ({
  isOpen,
  onClose,
  students,
  attendance,
  grades,
  editing,
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const startY = useRef(0);
  const currentY = useRef(0);
  // The parent passes a new function each render: keep the latest without re-running the effect
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';
    // Focus moves into the sheet and back to the opener when it closes
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      opener?.focus();
    };
  }, [isOpen]);

  const handleTouchStart = (e: React.TouchEvent) => {
    startY.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    currentY.current = e.touches[0].clientY;
    const diff = currentY.current - startY.current;
    if (diff > 0 && sheetRef.current) {
      sheetRef.current.style.transform = `translateY(${diff}px)`;
    }
  };

  const handleTouchEnd = () => {
    const diff = currentY.current - startY.current;
    if (diff > 100) onClose();
    if (sheetRef.current) sheetRef.current.style.transform = '';
    startY.current = 0;
    currentY.current = 0;
  };

  const title = t.journal.students(students.length);

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/50 z-40 transition-opacity duration-300 md:hidden ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sheet: inert while closed, so its fields are not reachable with Tab */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        inert={!isOpen}
        className={`fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-2xl shadow-xl transition-transform duration-300 ease-out md:hidden ${
          isOpen ? 'translate-y-0' : 'translate-y-full'
        }`}
        style={{ maxHeight: '85vh' }}
      >
        <div
          className="flex justify-center pt-3 pb-2 cursor-grab"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div className="w-10 h-1 bg-gray-300 rounded-full" />
        </div>

        <div className="flex items-center justify-between px-4 pb-3 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
          <IconButton
            ref={closeRef}
            label={t.common.close}
            onClick={onClose}
            className="hover:bg-gray-100 text-gray-500"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </IconButton>
        </div>

        <ul className="overflow-y-auto divide-y divide-gray-100" style={{ maxHeight: 'calc(85vh - 80px)' }}>
          {students.map((student, index) => {
            const present = attendance.get(student.id) ?? true;
            const studentName = `${student.lastName} ${student.firstName}`;
            return (
              <li key={student.id} className={`flex items-center gap-3 px-4 py-3 ${!present ? 'bg-gray-50' : ''}`}>
                <span className="text-xs text-gray-500 w-5 text-right flex-shrink-0" aria-hidden="true">
                  {index + 1}
                </span>
                <AttendanceToggle
                  size="touch"
                  studentName={studentName}
                  present={present}
                  onToggle={() => editing.toggleAttendance(student.id)}
                />
                <p
                  className={`flex-1 min-w-0 text-sm font-medium truncate ${
                    present ? 'text-gray-900' : 'text-gray-400 line-through'
                  }`}
                >
                  {student.firstName} {student.lastName}
                </p>
                <GradeField
                  size="touch"
                  studentName={studentName}
                  value={editing.gradeInputs.get(student.id) || ''}
                  saved={grades.has(student.id)}
                  disabled={!present}
                  onChange={value => editing.changeGrade(student.id, value)}
                  onSave={() => editing.saveGrade(student.id)}
                />
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
};
