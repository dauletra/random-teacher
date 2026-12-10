import React, { useState, useMemo } from 'react';
import { Timestamp } from 'firebase/firestore';
import type { Student } from '../../types/student.types';
import type { Lesson } from '../../types/lesson.types';
import { ABSENT_MARK, sanitizeGradeInput } from '../../utils/gradeInput';
import { commitGradeInput } from '../../utils/gradeEntry';
import { t } from '../../i18n';

const T = t.grades;
import { EMPTY_RECORDS, type LessonRecords } from '../../utils/journalRecords';

interface GradesTabProps {
  students: Student[];
  /** All lessons of the journal, newest first (from useJournalData). */
  lessons: Lesson[];
  /** Live attendance and grades by lessonId (from useJournalData). */
  records: Map<string, LessonRecords>;
}

interface LessonData extends LessonRecords {
  lesson: Lesson;
}

interface MonthGroup {
  month: string;
  year: number;
  lessons: Lesson[];
}

interface EditingCell {
  studentId: string;
  lessonId: string;
}

const LESSONS_PER_PAGE = 15;

/**
 * All grades of the journal. Reads the same live records as the sidebar, so a
 * grade entered anywhere shows here at once, and edits here show in the sidebar.
 */
export const GradesTab: React.FC<GradesTabProps> = ({ students, lessons, records }) => {
  const [editingCell, setEditingCell] = useState<EditingCell | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [visibleCount, setVisibleCount] = useState(LESSONS_PER_PAGE);

  // Oldest to newest for the table; only the latest `visibleCount` lessons are shown
  const lessonsData = useMemo<LessonData[]>(
    () =>
      lessons
        .slice(0, visibleCount)
        .reverse()
        .map(lesson => ({ lesson, ...(records.get(lesson.id) ?? EMPTY_RECORDS) })),
    [lessons, records, visibleCount]
  );

  const hasMore = lessons.length > visibleCount;
  const handleLoadMore = () => setVisibleCount(count => count + LESSONS_PER_PAGE);

  const formatDay = (date: Timestamp): string => {
    return date.toDate().getDate().toString();
  };

  const formatMonthYear = (date: Date): string => t.dates.monthYear(date);

  const getMonthGroups = (): MonthGroup[] => {
    const groups: MonthGroup[] = [];
    let currentMonth = -1;
    let currentYear = -1;
    let currentGroup: MonthGroup | null = null;

    lessonsData.forEach(({ lesson }) => {
      const date = lesson.date.toDate();
      const month = date.getMonth();
      const year = date.getFullYear();

      if (month !== currentMonth || year !== currentYear) {
        currentMonth = month;
        currentYear = year;
        currentGroup = {
          month: formatMonthYear(date),
          year,
          lessons: []
        };
        groups.push(currentGroup);
      }

      if (currentGroup) {
        currentGroup.lessons.push(lesson);
      }
    });

    return groups;
  };

  const getGradeColor = (grade: number): string => {
    if (grade >= 8) return 'bg-green-50 border-green-300 text-green-800';
    if (grade >= 5) return 'bg-indigo-50 border-indigo-300 text-indigo-800';
    return 'bg-yellow-50 border-yellow-300 text-yellow-800';
  };

  const handleCellClick = (studentId: string, lessonId: string, lessonData: LessonData) => {
    const isPresent = lessonData.attendance.get(studentId);
    const grade = lessonData.grades.get(studentId);

    // If student was absent, show 'н' in input
    if (isPresent === false) {
      setEditingCell({ studentId, lessonId });
      setEditValue(ABSENT_MARK);
      return;
    }

    setEditingCell({ studentId, lessonId });
    setEditValue(grade ? grade.grade.toString() : '');
  };

  const handleEditChange = (value: string) => {
    const sanitized = sanitizeGradeInput(value);
    if (sanitized !== null) setEditValue(sanitized);
  };

  const handleSaveGrade = (studentId: string, lessonId: string) => {
    if (!editingCell) return;
    const value = editValue;
    setEditingCell(null);
    setEditValue('');

    const lessonData = lessonsData.find(ld => ld.lesson.id === lessonId);
    if (!lessonData) return;

    commitGradeInput(lessonData.lesson, studentId, value, {
      grade: lessonData.grades.get(studentId)?.grade,
      isPresent: lessonData.attendance.get(studentId),
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent, studentId: string, lessonId: string) => {
    if (e.key === 'Enter') {
      handleSaveGrade(studentId, lessonId);
    } else if (e.key === 'Escape') {
      setEditingCell(null);
      setEditValue('');
    }
  };

  const getCellContent = (studentId: string, lessonData: LessonData) => {
    const grade = lessonData.grades.get(studentId);
    const isPresent = lessonData.attendance.get(studentId);

    // Student was absent
    if (isPresent === false) {
      return {
        content: ABSENT_MARK,
        className: 'bg-red-50 border-red-300 text-red-600 font-medium',
        editable: true
      };
    }

    // Student has a grade
    if (grade) {
      return {
        content: grade.grade.toString(),
        className: getGradeColor(grade.grade) + ' font-bold',
        editable: true
      };
    }

    // Student was present but no grade, or no data (assume present, allow grading)
    return {
      content: '',
      className: 'bg-gray-50 text-gray-400',
      editable: true
    };
  };

  const monthGroups = getMonthGroups();

  if (lessonsData.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600">{T.noLessons}</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-3 md:p-4 border-b border-gray-200">
        <h3 className="text-base md:text-lg font-semibold text-gray-900">{T.title}</h3>
        <p className="text-xs md:text-sm text-gray-600 mt-1">
          {T.shown(lessonsData.length, lessons.length)}
        </p>
      </div>

      {/* Load More button (older lessons) */}
      {hasMore && (
        <div className="px-3 md:px-4 py-2 border-b border-gray-200 bg-gray-50">
          <button
            onClick={handleLoadMore}
            className="w-full min-h-11 px-4 py-2 text-sm font-medium text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-md transition-colors"
          >
            {T.loadMore(Math.min(LESSONS_PER_PAGE, lessons.length - visibleCount))}
          </button>
        </div>
      )}

      <div className="overflow-auto max-h-[calc(100vh-300px)]">
        <table className="border-collapse table-fixed w-auto">
          <thead className="sticky top-0 bg-white z-20 shadow-sm">
            {/* Month row */}
            <tr>
              <th
                className="sticky left-0 bg-white z-30 border-r-2 border-b border-gray-300 px-2 md:px-4 py-2 w-28 md:w-48"
                rowSpan={2}
              >
                <div className="text-left text-xs md:text-sm font-semibold text-gray-900">{T.student}</div>
              </th>
              {monthGroups.map((group, idx) => (
                <th
                  key={idx}
                  colSpan={group.lessons.length}
                  className="border-b border-l border-gray-300 px-1 md:px-2 py-1 md:py-2 text-center text-[10px] md:text-sm font-semibold text-gray-700 bg-gray-50"
                >
                  {group.month}
                </th>
              ))}
            </tr>

            {/* Day row */}
            <tr>
              {lessonsData.map(({ lesson }) => (
                <th
                  key={lesson.id}
                  scope="col"
                  title={t.dates.short(lesson.date.toDate())}
                  className="border-b border-l border-gray-300 px-1 md:px-2 py-1 md:py-2 text-center text-[10px] md:text-xs font-medium text-gray-600 bg-gray-50 w-9 md:w-14"
                >
                  {formatDay(lesson.date)}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {students.map((student) => (
              <tr key={student.id} className="hover:bg-gray-50">
                <th scope="row" className="sticky left-0 bg-white z-10 border-r-2 border-b border-gray-200 px-2 md:px-4 py-2 md:py-3 w-28 md:w-48 text-left font-normal">
                  <div className="text-xs md:text-sm font-medium text-gray-900 whitespace-nowrap truncate">
                    {student.firstName} {student.lastName[0]}.
                  </div>
                </th>
                {lessonsData.map((lessonData) => {
                  const cell = getCellContent(student.id, lessonData);
                  const isEditing = editingCell?.studentId === student.id && editingCell?.lessonId === lessonData.lesson.id;

                  return (
                    <td
                      key={lessonData.lesson.id}
                      className={`border-b border-l border-gray-200 p-0 text-center text-xs md:text-sm w-9 md:w-14 ${cell.className}`}
                    >
                      {isEditing ? (
                        <input
                          type="text"
                          inputMode="numeric"
                          value={editValue}
                          onChange={(e) => handleEditChange(e.target.value)}
                          onBlur={() => handleSaveGrade(student.id, lessonData.lesson.id)}
                          onKeyDown={(e) => handleKeyDown(e, student.id, lessonData.lesson.id)}
                          autoFocus
                          placeholder="-"
                          aria-label={T.cell(`${student.lastName} ${student.firstName}`, t.dates.short(lessonData.lesson.date.toDate()))}
                          className="w-full px-0.5 md:px-1 py-0.5 md:py-1 text-xs md:text-sm text-center border border-indigo-500 rounded focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      ) : (
                        // A button, so cells can be reached and edited from the keyboard
                        <button
                          type="button"
                          onClick={() => handleCellClick(student.id, lessonData.lesson.id, lessonData)}
                          aria-label={`${T.cell(`${student.lastName} ${student.firstName}`, t.dates.short(lessonData.lesson.date.toDate()))}: ${cell.content || T.legendNoGrade}`}
                          className="w-full min-h-9 px-0.5 md:px-1 py-1 md:py-2 cursor-pointer hover:shadow-[inset_0_0_0_2px_rgb(165_180_252)] focus:outline-none focus-visible:shadow-[inset_0_0_0_2px_rgb(79_70_229)]"
                        >
                          {cell.content}
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Legend */}
      <div className="p-3 md:p-4 border-t border-gray-200 bg-gray-50">
        <div className="flex flex-wrap gap-2 md:gap-4 text-[10px] md:text-xs">
          <div className="flex items-center gap-1 md:gap-2">
            <div className="w-4 h-4 md:w-6 md:h-6 bg-green-50 border border-green-300 rounded"></div>
            <span className="text-gray-600">8-10</span>
          </div>
          <div className="flex items-center gap-1 md:gap-2">
            <div className="w-4 h-4 md:w-6 md:h-6 bg-indigo-50 border border-indigo-300 rounded"></div>
            <span className="text-gray-600">5-7</span>
          </div>
          <div className="flex items-center gap-1 md:gap-2">
            <div className="w-4 h-4 md:w-6 md:h-6 bg-yellow-50 border border-yellow-300 rounded"></div>
            <span className="text-gray-600">1-4</span>
          </div>
          <div className="flex items-center gap-1 md:gap-2">
            <div className="w-4 h-4 md:w-6 md:h-6 bg-red-50 border border-red-300 rounded flex items-center justify-center text-red-600 font-medium text-[8px] md:text-xs">
              {ABSENT_MARK}
            </div>
            <span className="text-gray-600">{T.legendAbsent}</span>
          </div>
          <div className="flex items-center gap-1 md:gap-2">
            <div className="w-4 h-4 md:w-6 md:h-6 bg-gray-50 border border-gray-200 rounded"></div>
            <span className="text-gray-600">{T.legendNoGrade}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
