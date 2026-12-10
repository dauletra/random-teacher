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

/** What a grade cell holds now: saved grade and attendance (undefined = not set). */
export interface GradeCell {
  grade?: number;
  isPresent?: boolean;
}

export type GradeChange =
  | { kind: 'invalid' }
  | { kind: 'unchanged' }
  | { kind: 'remove' }
  | { kind: 'absent' }
  | { kind: 'grade'; grade: number };

/**
 * What saving the typed value would change: a grade (also marks present),
 * "н" (absent, grade removed) or empty (grade removed). Nothing is written for
 * a value equal to what is already saved.
 */
export const planGradeChange = (input: string, current: GradeCell): GradeChange => {
  const parsed = parseGradeInput(input);
  switch (parsed.kind) {
    case 'invalid':
      return { kind: 'invalid' };
    case 'empty':
      return current.grade === undefined ? { kind: 'unchanged' } : { kind: 'remove' };
    case 'absent':
      return current.isPresent === false && current.grade === undefined ? { kind: 'unchanged' } : { kind: 'absent' };
    case 'grade':
      return current.grade === parsed.grade && current.isPresent !== false
        ? { kind: 'unchanged' }
        : { kind: 'grade', grade: parsed.grade };
  }
};
