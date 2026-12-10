import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Journal } from '@/types/journal.types';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { t } from '@/i18n';

const T = t.classSettings;

interface JournalListProps {
  /** Default journal first (useJournals sorts) */
  journals: Journal[];
  selectedId: string | null;
  onSelect: (journalId: string) => void;
  onCreate: (name: string) => Promise<void>;
  onDelete: (journal: Journal) => void;
}

/** The class's journals: pick one to manage its students, add or delete extra journals. */
export const JournalList = ({ journals, selectedId, onSelect, onCreate, onDelete }: JournalListProps) => {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');

  const create = async () => {
    if (!name.trim()) return;
    await onCreate(name.trim());
    setName('');
    setAdding(false);
  };

  return (
    <section className="bg-white rounded-lg shadow p-6" aria-labelledby="journals-heading">
      <div className="flex items-center justify-between mb-4">
        <h2 id="journals-heading" className="text-xl font-semibold">
          {T.journals}
        </h2>
        <IconButton
          label={t.common.create}
          onClick={() => setAdding(!adding)}
          aria-expanded={adding}
          className="text-indigo-600 hover:text-indigo-700"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
        </IconButton>
      </div>

      {adding && (
        <div className="mb-4 p-3 bg-gray-50 rounded-md">
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder={T.journalNamePlaceholder}
            aria-label={T.journalNamePlaceholder}
            onKeyDown={e => {
              if (e.key === 'Enter') create();
              if (e.key === 'Escape') setAdding(false);
            }}
            autoFocus
            className="w-full min-h-11 px-3 py-2 border rounded-md mb-2"
          />
          <Button onClick={create} className="w-full">
            {t.common.create}
          </Button>
        </div>
      )}

      <ul className="space-y-2">
        {journals.map(journal => {
          const selected = selectedId === journal.id;
          return (
            <li
              key={journal.id}
              className={`flex items-center gap-2 px-4 py-3 rounded-md transition-colors ${
                selected ? 'bg-indigo-50 border-2 border-indigo-500' : 'bg-gray-50 hover:bg-gray-100'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect(journal.id)}
                aria-pressed={selected}
                className="flex-1 text-left min-h-11"
              >
                <span className="block font-medium">{journal.name}</span>
                {journal.isDefault && <span className="block text-xs text-gray-500 mt-1">{T.defaultJournal}</span>}
              </button>
              {!journal.isDefault && (
                <IconButton
                  label={`${T.deleteJournal}: ${journal.name}`}
                  onClick={() => onDelete(journal)}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="w-5 h-5" aria-hidden="true" />
                </IconButton>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
