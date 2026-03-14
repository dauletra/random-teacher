import { ChevronLeft } from 'lucide-react';
import type { Section, Tag } from '../../types/artifact.types';
import { GRADES } from '../../config/physicsConstants';

const QUARTERS = [1, 2, 3, 4] as const;

interface Props {
  sections: Section[];
  tags: Tag[];
  selectedGrade: number | null;
  selectedQuarter: number | null;
  selectedSectionId: string | null;
  selectedTagIds: string[];
  onGradeChange: (v: number | null) => void;
  onQuarterChange: (v: number | null) => void;
  onSectionChange: (v: string | null) => void;
  onTagIdsChange: (v: string[]) => void;
}

export const HierarchicalFilter = ({
  sections,
  tags,
  selectedGrade,
  selectedQuarter,
  selectedSectionId,
  selectedTagIds,
  onGradeChange,
  onQuarterChange,
  onSectionChange,
  onTagIdsChange,
}: Props) => {
  const currentSections = selectedGrade && selectedQuarter
    ? sections.filter(s => s.grade === selectedGrade && s.quarter === selectedQuarter)
    : [];

  const toggleTag = (tagId: string) => {
    if (selectedTagIds.includes(tagId)) {
      onTagIdsChange(selectedTagIds.filter(id => id !== tagId));
    } else {
      onTagIdsChange([...selectedTagIds, tagId]);
    }
  };

  return (
    <div className="sticky top-0 z-20 bg-gray-50/95 backdrop-blur-sm border-b border-gray-200/50">
      {/* Row 1: hierarchical level */}
      <div className="overflow-x-auto scrollbar-hide">
        <div className="flex items-center gap-1.5 px-4 sm:px-6 lg:px-8 py-2.5 min-w-max max-w-7xl mx-auto">
          {/* Breadcrumbs */}
          {selectedGrade && (
            <button
              onClick={() => onGradeChange(null)}
              className="flex items-center gap-0.5 px-3 py-2 rounded-full text-sm font-medium text-gray-500 bg-white border border-gray-200 hover:bg-gray-50 transition-colors whitespace-nowrap flex-shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              {selectedGrade} сынып
            </button>
          )}
          {selectedQuarter && (
            <button
              onClick={() => onQuarterChange(null)}
              className="flex items-center gap-0.5 px-3 py-2 rounded-full text-sm font-medium text-gray-500 bg-white border border-gray-200 hover:bg-gray-50 transition-colors whitespace-nowrap flex-shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              {selectedQuarter} тоқсан
            </button>
          )}

          {/* Separator */}
          {(selectedGrade || selectedQuarter) && (
            <div className="w-px h-5 bg-gray-300 flex-shrink-0 mx-1" />
          )}

          {/* Current level options */}
          {!selectedGrade && (
            <>
              <FilterPill
                label="Барлығы"
                active={true}
                onClick={() => {}}
              />
              {GRADES.map(grade => (
                <FilterPill
                  key={grade}
                  label={`${grade} сынып`}
                  active={false}
                  onClick={() => onGradeChange(grade)}
                />
              ))}
            </>
          )}

          {selectedGrade && !selectedQuarter && (
            <>
              <FilterPill
                label="Барлығы"
                active={!selectedQuarter}
                onClick={() => onQuarterChange(null)}
              />
              {QUARTERS.map(q => (
                <FilterPill
                  key={q}
                  label={`${q} тоқсан`}
                  active={selectedQuarter === q}
                  onClick={() => onQuarterChange(q)}
                />
              ))}
            </>
          )}

          {selectedGrade && selectedQuarter && (
            <>
              <FilterPill
                label="Барлығы"
                active={!selectedSectionId}
                onClick={() => onSectionChange(null)}
              />
              {currentSections.map(section => (
                <FilterPill
                  key={section.id}
                  label={section.label}
                  active={selectedSectionId === section.id}
                  onClick={() => onSectionChange(selectedSectionId === section.id ? null : section.id)}
                />
              ))}
              {currentSections.length === 0 && (
                <span className="text-sm text-gray-400 px-2">Бөлімдер жоқ</span>
              )}
            </>
          )}
        </div>
      </div>

      {/* Row 2: tags (always visible) */}
      {tags.length > 0 && (
        <div className="overflow-x-auto scrollbar-hide border-t border-gray-100">
          <div className="flex items-center gap-1.5 px-4 sm:px-6 lg:px-8 py-2 min-w-max max-w-7xl mx-auto">
            {tags.map(tag => (
              <button
                key={tag.id}
                onClick={() => toggleTag(tag.id)}
                className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors whitespace-nowrap flex-shrink-0 min-h-[36px] ${
                  selectedTagIds.includes(tag.id)
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {tag.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const FilterPill = ({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) => (
  <button
    onClick={onClick}
    className={`px-4 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap flex-shrink-0 min-h-[40px] ${
      active
        ? 'bg-indigo-600 text-white shadow-sm'
        : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
    }`}
  >
    {label}
  </button>
);
