import toast from 'react-hot-toast';
import type { Lesson } from '../types/lesson.types';
import { lessonService } from '../services/lessonService';
import { showUndoToast } from '../components/common/undoToast';
import { planGradeChange, type GradeCell } from './gradeInput';
import { t } from '../i18n';
import { reportError } from '../services/monitoring';

const showSaveError = (error: unknown) => {
  reportError(error, 'Error saving grade');
  toast.error(t.grades.saveError);
};

/**
 * Saves what was typed in a grade cell, the same way in the sidebar, the
 * mobile sheet and the grades table. The live records show the result at
 * once, so there is no success message; only a lost grade offers "undo".
 * Not awaited on purpose: offline the write waits for the network, while the
 * cell already shows the new value.
 */
export const commitGradeInput = (lesson: Lesson, studentId: string, input: string, current: GradeCell) => {
  const change = planGradeChange(input, current);
  if (change.kind === 'invalid') {
    toast.error(t.grades.invalid);
    return;
  }
  if (change.kind === 'unchanged') return;

  lessonService.applyGradeChange(lesson, studentId, change).catch(showSaveError);

  const lostGrade = (change.kind === 'remove' || change.kind === 'absent') && current.grade !== undefined;
  if (lostGrade) {
    showUndoToast(change.kind === 'remove' ? t.grades.removed : t.grades.markedAbsent, () => {
      lessonService.restoreCell(lesson, studentId, current).catch(showSaveError);
    });
  }
};
