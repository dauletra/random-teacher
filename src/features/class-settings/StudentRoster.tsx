import { useState } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import type { Student } from '@/types/student.types';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { t } from '@/i18n';

const T = t.classSettings;

const fullName = (s: Student) => `${s.lastName} ${s.firstName}`;

interface StudentRosterProps {
  students: Student[];
  onAdd: (fullName: string) => boolean;
  onRename: (studentId: string, fullName: string) => boolean;
  onDelete: (student: Student) => void;
  onImport: () => void;
}

/** Default journal: the whole class — add one, import a list, rename, delete. */
export const StudentRoster = ({ students, onAdd, onRename, onDelete, onImport }: StudentRosterProps) => {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editedName, setEditedName] = useState('');

  const add = () => {
    if (newName.trim() && onAdd(newName)) setNewName('');
  };

  const save = () => {
    if (!editingId || !editedName.trim()) return;
    if (onRename(editingId, editedName)) setEditingId(null);
  };

  return (
    <>
      <div className="mb-6">
        <h3 className="text-sm font-medium text-gray-700 mb-2">{T.addStudent}</h3>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            placeholder={T.namePlaceholder}
            aria-label={T.addStudent}
            aria-describedby="new-student-hint"
            className="flex-1 min-w-40 min-h-11 px-3 py-2 border rounded-md"
            onKeyDown={e => e.key === 'Enter' && add()}
          />
          <Button onClick={add}>{t.common.add}</Button>
          <Button variant="secondary" onClick={onImport}>
            {T.importOpen}
          </Button>
        </div>
        <p id="new-student-hint" className="text-xs text-gray-600 mt-1">
          {T.newStudentsHint}
        </p>
      </div>

      <h3 className="text-sm font-medium text-gray-700 mb-2">{T.studentList(students.length)}</h3>
      <ol className="space-y-2">
        {students.map((student, index) => (
          <li key={student.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-md">
            {editingId === student.id ? (
              <>
                <input
                  type="text"
                  value={editedName}
                  onChange={e => setEditedName(e.target.value)}
                  className="flex-1 min-h-11 px-3 py-1 border border-indigo-500 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder={T.namePlaceholder}
                  aria-label={T.editStudent}
                  onKeyDown={e => {
                    if (e.key === 'Enter') save();
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                  autoFocus
                />
                <div className="flex items-center gap-2 ml-2">
                  <IconButton
                    label={t.common.save}
                    onClick={save}
                    className="text-green-600 hover:text-green-700 hover:bg-green-50"
                  >
                    <Check className="w-5 h-5" aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    label={t.common.cancel}
                    onClick={() => setEditingId(null)}
                    className="text-gray-600 hover:text-gray-700 hover:bg-gray-100"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </IconButton>
                </div>
              </>
            ) : (
              <>
                <span className="font-medium flex-1">
                  <span className="text-gray-500 mr-2" aria-hidden="true">
                    {index + 1}.
                  </span>
                  {fullName(student)}
                </span>
                <div className="flex items-center gap-2">
                  <IconButton
                    label={`${T.editStudent}: ${fullName(student)}`}
                    onClick={() => {
                      setEditingId(student.id);
                      setEditedName(fullName(student));
                    }}
                    className="text-gray-600 hover:text-indigo-600 hover:bg-indigo-50"
                  >
                    <Pencil className="w-5 h-5" aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    label={`${T.deleteStudent}: ${fullName(student)}`}
                    onClick={() => onDelete(student)}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="w-5 h-5" aria-hidden="true" />
                  </IconButton>
                </div>
              </>
            )}
          </li>
        ))}
      </ol>
    </>
  );
};

interface JournalMembersProps {
  students: Student[];
  memberIds: string[];
  onToggle: (studentId: string) => void;
}

/** Extra journal: who is in it and who can be added. */
export const JournalMembers = ({ students, memberIds, onToggle }: JournalMembersProps) => {
  const members = students.filter(s => memberIds.includes(s.id));
  const others = students.filter(s => !memberIds.includes(s.id));

  const list = (items: Student[], member: boolean) =>
    items.length === 0 ? (
      <p className="text-sm text-gray-600 italic p-3 bg-gray-50 rounded-md">
        {member ? T.noneInJournal : T.allInJournal}
      </p>
    ) : (
      <ol className="space-y-2">
        {items.map((student, index) => (
          <li
            key={student.id}
            className={`flex items-center justify-between p-3 rounded-md ${
              member ? 'bg-indigo-50 border border-indigo-200' : 'bg-gray-50'
            }`}
          >
            <span className="font-medium">
              <span className="text-gray-500 mr-2" aria-hidden="true">
                {index + 1}.
              </span>
              {fullName(student)}
            </span>
            <button
              type="button"
              onClick={() => onToggle(student.id)}
              aria-label={`${member ? T.removeFromJournal : t.common.add}: ${fullName(student)}`}
              className={`min-h-11 px-3 py-1 text-sm rounded-md ${
                member
                  ? 'bg-red-100 text-red-700 hover:bg-red-200'
                  : 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
              }`}
            >
              {member ? T.removeFromJournal : t.common.add}
            </button>
          </li>
        ))}
      </ol>
    );

  return (
    <>
      <h3 className="text-sm font-medium text-gray-700 mb-2">{T.inJournal(members.length)}</h3>
      <div className="mb-6">{list(members, true)}</div>
      <h3 className="text-sm font-medium text-gray-700 mb-2">{T.notInJournal(others.length)}</h3>
      {list(others, false)}
    </>
  );
};
