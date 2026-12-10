import { useNavigate } from 'react-router-dom';
import type { Class } from '@/types/class.types';
import type { Journal } from '@/types/journal.types';
import { t } from '@/i18n';
import { Settings } from 'lucide-react';

interface ClassCardProps {
  class: Class;
  journals: Journal[];
}

export const ClassCard = ({ class: classData, journals }: ClassCardProps) => {
  const navigate = useNavigate();

  const handleOpenJournal = (journalId: string) => {
    navigate(`/journals/${journalId}`);
  };

  const handleSettings = () => {
    navigate(`/classes/${classData.id}/settings`);
  };

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow">
      <div className="h-3 bg-linear-to-r from-indigo-500 to-purple-500" />

      <div className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-2xl font-bold text-gray-900">{classData.name}</h3>
            <p className="text-sm text-gray-500 mt-1">
              {t.dashboard.createdAt(classData.createdAt?.toDate ? t.dates.short(classData.createdAt.toDate()) : t.dashboard.unknownDate)}
            </p>
          </div>
          <button
            onClick={handleSettings}
            className="p-2 text-gray-500 hover:text-indigo-600 transition-colors rounded-lg hover:bg-gray-100"
            title={t.dashboard.classSettings}
            aria-label={`${t.dashboard.classSettings}: ${classData.name}`}
          >
            <Settings className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div>
          <p className="text-sm font-medium text-gray-700 mb-2">{t.dashboard.journals}</p>
          {journals.length > 0 ? (
            <div className="space-y-2">
              {journals
                .sort((a, b) => {
                  // Общий журнал всегда первый
                  if (a.isDefault) return -1;
                  if (b.isDefault) return 1;
                  return 0;
                })
                .map((journal) => (
                <button
                  key={journal.id}
                  onClick={() => handleOpenJournal(journal.id)}
                  className="w-full text-left px-3 py-2 bg-gray-50 rounded-md hover:bg-indigo-50 transition-colors text-sm"
                >
                  <span className="font-medium text-gray-900">{journal.name}</span>
                  {journal.isDefault && (
                    <span className="ml-2 text-xs text-gray-500">{t.dashboard.defaultMark}</span>
                  )}
                </button>
              ))}
            </div>
          ) : (
            <div className="text-sm text-gray-500">{t.dashboard.noJournals}</div>
          )}
        </div>
      </div>
    </div>
  );
};
