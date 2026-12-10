import { describe, expect, it } from 'vitest';
import { ABSENT_MARK, parseGradeInput, planGradeChange, sanitizeGradeInput } from './gradeInput';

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

describe('planGradeChange', () => {
  it('saves a new or changed grade, also for an absent student', () => {
    expect(planGradeChange('8', {})).toEqual({ kind: 'grade', grade: 8 });
    expect(planGradeChange('8', { grade: 7 })).toEqual({ kind: 'grade', grade: 8 });
    expect(planGradeChange('8', { grade: 8, isPresent: false })).toEqual({ kind: 'grade', grade: 8 });
  });

  it('writes nothing when the value is already saved', () => {
    expect(planGradeChange('8', { grade: 8, isPresent: true })).toEqual({ kind: 'unchanged' });
    expect(planGradeChange('', {})).toEqual({ kind: 'unchanged' });
    expect(planGradeChange('н', { isPresent: false })).toEqual({ kind: 'unchanged' });
  });

  it('removes the grade on empty input and marks absent on "н"', () => {
    expect(planGradeChange('', { grade: 5 })).toEqual({ kind: 'remove' });
    expect(planGradeChange('Н', { grade: 5, isPresent: true })).toEqual({ kind: 'absent' });
    expect(planGradeChange('н', {})).toEqual({ kind: 'absent' });
  });

  it('rejects values outside 1–10', () => {
    expect(planGradeChange('11', {})).toEqual({ kind: 'invalid' });
    expect(planGradeChange('x', { grade: 3 })).toEqual({ kind: 'invalid' });
  });
});
