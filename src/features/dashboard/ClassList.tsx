import type { Class } from '@/types/class.types';
import type { Journal } from '@/types/journal.types';
import { ClassCard } from './ClassCard';
import { t } from '@/i18n';
import { Plus, Users } from 'lucide-react';

interface ClassListProps {
  classes: Class[];
  journalsByClass: Record<string, Journal[]>;
  onCreateClick?: () => void;
}

export const ClassList = ({ classes, journalsByClass, onCreateClick }: ClassListProps) => {
  if (classes.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="inline-block p-4 bg-gray-100 rounded-full mb-4">
          <Users className="w-12 h-12 text-gray-400" aria-hidden="true" />
        </div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          {t.dashboard.noClasses}
        </h3>
        <p className="text-gray-600">
          {t.dashboard.noClassesHint}
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {classes.map((classData) => (
        <ClassCard
          key={classData.id}
          class={classData}
          journals={journalsByClass[classData.id] || []}
        />
      ))}

      {/* Create Class Card */}
      {onCreateClick && (
        <button
          onClick={onCreateClick}
          className="bg-white border-2 border-dashed border-gray-300 rounded-lg p-6 hover:border-indigo-400 hover:bg-indigo-50 transition-colors flex flex-col items-center justify-center min-h-[200px] group"
        >
          <div className="w-12 h-12 rounded-full bg-gray-100 group-hover:bg-indigo-100 flex items-center justify-center mb-3 transition-colors">
            <Plus className="w-6 h-6 text-gray-400 group-hover:text-indigo-600 transition-colors" aria-hidden="true" />
          </div>
          <span className="text-sm font-medium text-gray-600 group-hover:text-indigo-600 transition-colors">
            {t.dashboard.createClass}
          </span>
        </button>
      )}
    </div>
  );
};
