import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import type { Lesson, Grade } from '@/types/lesson.types';
import type { Student } from '@/types/student.types';
import { lessonService } from '@/services/lessonService';
import { reportError } from '@/services/monitoring';
import { sanitizeGradeInput } from '@/utils/gradeInput';
import { commitGradeInput } from '@/utils/gradeEntry';
import { lessonRecordId } from '@/utils/ids';
import { gradeText } from '@/utils/journalRecords';
import { t } from '@/i18n';

/**
 * Attendance and grade entry for one lesson, shared by the desktop sidebar and
 * the mobile sheet. Saved values come from the live records; only text being
 * typed is kept here, by `${lessonId}_${studentId}`, so switching lessons keeps
 * each lesson's drafts apart.
 */
export const useGradeEditing = (
  lesson: Lesson | null,
  students: Student[],
  attendance: Map<string, boolean>,
  grades: Map<string, Grade>,
) => {
  const [drafts, setDrafts] = useState<Map<string, string>>(new Map());

  const gradeInputs = useMemo(() => {
    const inputs = new Map<string, string>();
    if (!lesson) return inputs;
    students.forEach(s => {
      inputs.set(s.id, gradeText(drafts.get(lessonRecordId(lesson.id, s.id)), grades.get(s.id)));
    });
    return inputs;
  }, [students, drafts, grades, lesson]);

  // The icon itself shows the new state, so there is no message on success
  const toggleAttendance = (studentId: string) => {
    if (!lesson) return;
    const newStatus = !(attendance.get(studentId) ?? true);
    lessonService.setAttendance(lesson, studentId, newStatus).catch(error => {
      reportError(error, 'Error updating attendance');
      toast.error(t.journal.attendanceError);
    });
  };

  const changeGrade = (studentId: string, value: string) => {
    if (!lesson) return;
    const sanitized = sanitizeGradeInput(value);
    if (sanitized === null) return; // ignore keystrokes that can't form a valid value
    setDrafts(prev => new Map(prev).set(lessonRecordId(lesson.id, studentId), sanitized));
  };

  const saveGrade = (studentId: string) => {
    if (!lesson) return;
    const key = lessonRecordId(lesson.id, studentId);
    const draft = drafts.get(key);
    if (draft === undefined) return; // nothing typed

    commitGradeInput(lesson, studentId, draft, {
      grade: grades.get(studentId)?.grade,
      isPresent: attendance.get(studentId),
    });
    // The live records already hold the new value (latency compensation)
    setDrafts(prev => {
      const next = new Map(prev);
      next.delete(key);
      return next;
    });
  };

  return { gradeInputs, toggleAttendance, changeGrade, saveGrade };
};

export type GradeEditing = ReturnType<typeof useGradeEditing>;
