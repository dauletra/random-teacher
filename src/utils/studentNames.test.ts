import { describe, expect, it } from 'vitest';
import { parseFullName, parseStudentList } from './studentNames';

describe('parseFullName', () => {
  it('keeps every word after the last name', () => {
    expect(parseFullName('Сейтқали Әли Нұрұлы')).toEqual({ lastName: 'Сейтқали', firstName: 'Әли Нұрұлы' });
  });

  it('ignores extra spaces and tabs', () => {
    expect(parseFullName('  Ахметов \t  Әли ')).toEqual({ lastName: 'Ахметов', firstName: 'Әли' });
  });

  it('needs at least two words', () => {
    expect(parseFullName('Ахметов')).toBeNull();
    expect(parseFullName('   ')).toBeNull();
  });
});

describe('parseStudentList', () => {
  it('reads a pasted list with numbers, tabs and empty lines', () => {
    const text = '1. Ахметов Әли\n2)\tБекова Ая\n\n3\tСейтқали Әли Нұрұлы\r\n';
    expect(parseStudentList(text).students).toEqual([
      { lastName: 'Ахметов', firstName: 'Әли' },
      { lastName: 'Бекова', firstName: 'Ая' },
      { lastName: 'Сейтқали', firstName: 'Әли Нұрұлы' },
    ]);
  });

  it('reports lines without a first name', () => {
    const result = parseStudentList('Ахметов Әли\nНұров\n42');
    expect(result.students).toHaveLength(1);
    expect(result.invalid).toEqual(['Нұров', '42']);
  });

  it('skips students already in the class and repeats in the list, ignoring case', () => {
    const result = parseStudentList('ахметов әли\nБекова Ая\nБекова Ая', [{ lastName: 'Ахметов', firstName: 'Әли' }]);
    expect(result.students).toEqual([{ lastName: 'Бекова', firstName: 'Ая' }]);
    expect(result.duplicates).toHaveLength(2);
  });
});
