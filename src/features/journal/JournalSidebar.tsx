import { ChevronLeft, Settings } from 'lucide-react';
import type { Student } from '@/types/student.types';
import type { Grade } from '@/types/lesson.types';
import { IconButton } from '@/components/ui/IconButton';
import { t } from '@/i18n';
import { AttendanceToggle, GradeField } from './StudentControls';
import type { GradeEditing } from './useGradeEditing';

interface JournalSidebarProps {
  className: string;
  journalName: string;
  students: Student[];
  attendance: Map<string, boolean>;
  grades: Map<string, Grade>;
  editing: GradeEditing;
  onBack: () => void;
  onSettings: () => void;
}

/** Desktop: the class list with attendance and grade of the current lesson. */
export const JournalSidebar = ({
  className,
  journalName,
  students,
  attendance,
  grades,
  editing,
  onBack,
  onSettings,
}: JournalSidebarProps) => (
  <aside className="hidden md:flex print:hidden md:w-64 bg-white border-r border-gray-200 overflow-y-auto flex-col">
    <div className="p-4 border-b flex gap-2 items-center border-gray-200">
      <IconButton label={t.common.back} onClick={onBack} className="hover:bg-gray-100 -ml-2">
        <ChevronLeft className="w-5 h-5" aria-hidden="true" />
      </IconButton>
      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-gray-900 truncate">{className}</h2>
        <p className="text-sm text-gray-600 truncate">{journalName}</p>
      </div>
    </div>

    <ul className="p-4 flex-1 space-y-1">
      {students.map(student => {
        const present = attendance.get(student.id) ?? true;
        const studentName = `${student.lastName} ${student.firstName}`;
        return (
          <li
            key={student.id}
            className={`px-1 py-1 flex items-center gap-2 rounded ${present ? 'bg-white' : 'bg-gray-50'}`}
          >
            <AttendanceToggle
              size="compact"
              studentName={studentName}
              present={present}
              onToggle={() => editing.toggleAttendance(student.id)}
            />
            <span
              className={`flex-1 text-sm font-medium truncate ${
                present ? 'text-gray-900' : 'text-gray-400 line-through'
              }`}
            >
              {student.firstName} {student.lastName[0]}.
            </span>
            <GradeField
              size="compact"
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

    <div className="p-4 border-t border-gray-200">
      <button
        type="button"
        onClick={onSettings}
        className="w-full flex items-center gap-2 px-3 py-2 min-h-11 text-sm text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
      >
        <Settings className="w-5 h-5" aria-hidden="true" />
        <span>{t.journal.settings}</span>
      </button>
    </div>
  </aside>
);
