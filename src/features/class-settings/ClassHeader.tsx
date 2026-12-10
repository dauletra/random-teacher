import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Pencil, X } from 'lucide-react';
import type { Class } from '@/types/class.types';
import { IconButton } from '@/components/ui/IconButton';
import { t } from '@/i18n';

const T = t.classSettings;

interface ClassHeaderProps {
  classes: Class[];
  classId: string;
  name: string;
  onRename: (name: string) => void;
  onDelete: () => void;
}

/** Switcher between classes, class name with inline rename, delete button. */
export const ClassHeader = ({ classes, classId, name, onRename, onDelete }: ClassHeaderProps) => {
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const startEditing = () => {
    setDraft(name);
    setEditing(true);
  };

  const save = () => {
    if (!draft.trim()) return;
    setEditing(false);
    onRename(draft.trim());
  };

  return (
    <>
      {classes.length > 0 && (
        <nav className="mb-6" aria-label={t.header.allClasses}>
          <ul className="flex gap-3 overflow-x-auto pb-2">
            {classes.map(cls => (
              <li key={cls.id} className="flex-shrink-0">
                <button
                  type="button"
                  onClick={() => navigate(`/classes/${cls.id}/settings`)}
                  aria-current={cls.id === classId ? 'page' : undefined}
                  className={`min-h-11 px-4 py-3 rounded-lg border-2 transition-all text-lg ${
                    cls.id === classId
                      ? 'bg-indigo-50 border-indigo-500 text-indigo-700 font-semibold'
                      : 'bg-white border-gray-200 text-gray-700 hover:border-indigo-300 hover:bg-indigo-50'
                  }`}
                >
                  {cls.name}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="mb-8 bg-white rounded-lg shadow p-6 flex items-center justify-between">
        <div className="flex items-center gap-4 flex-1">
          {editing ? (
            <div className="flex items-center gap-2 flex-1">
              <input
                type="text"
                value={draft}
                onChange={e => setDraft(e.target.value)}
                className="text-3xl font-bold text-gray-900 border-b-2 border-indigo-500 focus:outline-none flex-1"
                onKeyDown={e => {
                  if (e.key === 'Enter') save();
                  if (e.key === 'Escape') setEditing(false);
                }}
                aria-label={t.dashboard.editClass}
                autoFocus
              />
              <IconButton label={t.common.save} onClick={save} className="text-green-600 hover:text-green-700">
                <Check className="w-6 h-6" aria-hidden="true" />
              </IconButton>
              <IconButton
                label={t.common.cancel}
                onClick={() => setEditing(false)}
                className="text-gray-600 hover:text-gray-700"
              >
                <X className="w-6 h-6" aria-hidden="true" />
              </IconButton>
            </div>
          ) : (
            <>
              <h1 className="text-3xl font-bold text-gray-900">{name}</h1>
              <IconButton label={T.rename} onClick={startEditing} className="text-gray-500 hover:text-indigo-600">
                <Pencil className="w-5 h-5" aria-hidden="true" />
              </IconButton>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={onDelete}
          className="ml-4 min-h-11 px-4 py-2 text-sm font-medium text-red-600 border border-red-600 rounded-lg hover:bg-red-50 transition-colors"
        >
          {T.deleteClass}
        </button>
      </div>
    </>
  );
};
