export interface StudentName {
  lastName: string;
  firstName: string;
}

/**
 * "Тегі Аты [Әкесінің аты]" → last name is the first word, the rest is the
 * first name, so "Сейтқали Әли Нұрұлы" keeps all three words. Extra spaces and
 * tabs are ignored. Returns null if there are fewer than two words.
 */
export const parseFullName = (input: string): StudentName | null => {
  const [lastName, ...rest] = input.trim().split(/\s+/).filter(Boolean);
  if (!lastName || rest.length === 0) return null;
  return { lastName, firstName: rest.join(' ') };
};

const nameKey = (n: StudentName) => `${n.lastName} ${n.firstName}`.toLocaleLowerCase('kk');

export interface ParsedStudentList {
  /** New students, in the order given, without repeats. */
  students: StudentName[];
  /** Lines that are not "Тегі Аты". */
  invalid: string[];
  /** Students already in the class (or repeated in the list). */
  duplicates: StudentName[];
}

/**
 * A pasted list, one student per line, as copied from Excel or Kündelik:
 * leading numbers ("1.", "2)", "3<tab>") and empty lines are skipped.
 */
export const parseStudentList = (text: string, existing: StudentName[] = []): ParsedStudentList => {
  const seen = new Set(existing.map(nameKey));
  const result: ParsedStudentList = { students: [], invalid: [], duplicates: [] };

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^\s*\d+[.)]?\s+/, '').trim();
    if (!line) continue;
    const name = parseFullName(line);
    if (!name) {
      result.invalid.push(raw.trim());
      continue;
    }
    const key = nameKey(name);
    if (seen.has(key)) {
      result.duplicates.push(name);
      continue;
    }
    seen.add(key);
    result.students.push(name);
  }
  return result;
};
