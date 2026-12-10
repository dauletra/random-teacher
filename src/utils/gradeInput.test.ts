import { describe, expect, it } from 'vitest';
import { ABSENT_MARK, parseGradeInput, sanitizeGradeInput } from './gradeInput';

describe('sanitizeGradeInput', () => {
  it('keeps grades 1..10', () => {
    expect(sanitizeGradeInput('1')).toBe('1');
    expect(sanitizeGradeInput('10')).toBe('10');
  });

  it('rejects out-of-range and non-digit input', () => {
    expect(sanitizeGradeInput('0')).toBeNull();
    expect(sanitizeGradeInput('11')).toBeNull();
    expect(sanitizeGradeInput('5a')).toBeNull();
    expect(sanitizeGradeInput('ж')).toBeNull();
  });

  it('normalizes the absence marker', () => {
    expect(sanitizeGradeInput('н')).toBe(ABSENT_MARK);
    expect(sanitizeGradeInput('Н')).toBe(ABSENT_MARK);
  });

  it('allows clearing the cell', () => {
    expect(sanitizeGradeInput('')).toBe('');
    expect(sanitizeGradeInput('  ')).toBe('');
  });
});

describe('parseGradeInput', () => {
  it('classifies saved values', () => {
    expect(parseGradeInput('7')).toEqual({ kind: 'grade', grade: 7 });
    expect(parseGradeInput('н')).toEqual({ kind: 'absent' });
    expect(parseGradeInput('')).toEqual({ kind: 'empty' });
    expect(parseGradeInput(undefined)).toEqual({ kind: 'empty' });
    expect(parseGradeInput('12')).toEqual({ kind: 'invalid' });
  });
});
