/**
 * Grade cell input: a grade from 1 to 10, the absence marker "н", or empty.
 * Shared by the journal sidebar, the mobile bottom sheet and the grades table.
 */

export const ABSENT_MARK = 'н';
export const MIN_GRADE = 1;
export const MAX_GRADE = 10;

const ABSENT_INPUTS = new Set(['н', 'Н']);

/**
 * Filters a keystroke-by-keystroke value.
 * Returns the normalized value to keep, or null if the input should be ignored.
 */
export const sanitizeGradeInput = (value: string): string | null => {
  const trimmed = value.trim();
  if (trimmed === '') return '';
  if (ABSENT_INPUTS.has(trimmed)) return ABSENT_MARK;
  if (!/^\d+$/.test(trimmed)) return null;

  const num = parseInt(trimmed, 10);
  return num >= MIN_GRADE && num <= MAX_GRADE ? String(num) : null;
};

export type ParsedGradeInput =
  | { kind: 'empty' }
  | { kind: 'absent' }
  | { kind: 'grade'; grade: number }
  | { kind: 'invalid' };

/** Interprets the final value when the cell is saved. */
export const parseGradeInput = (value: string | undefined): ParsedGradeInput => {
  const sanitized = sanitizeGradeInput(value ?? '');
  if (sanitized === null) return { kind: 'invalid' };
  if (sanitized === '') return { kind: 'empty' };
  if (sanitized === ABSENT_MARK) return { kind: 'absent' };
  return { kind: 'grade', grade: parseInt(sanitized, 10) };
};
