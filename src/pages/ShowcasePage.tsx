import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useArtifactGroups } from '../hooks/useArtifactGroups';
import { useArtifacts } from '../hooks/useArtifacts';
import { useSections } from '../hooks/useSections';
import { useTags } from '../hooks/useTags';
import { ArtifactCard } from '../components/showcase/ArtifactCard';
import { HierarchicalFilter } from '../components/showcase/HierarchicalFilter';
import { NEW_ARTIFACT_THRESHOLD_MS } from '../config/physicsConstants';
import type { Artifact, ArtifactGroup } from '../types/artifact.types';

export const ShowcasePage = () => {
  const { user } = useAuth();
  const { groups, loading: groupsLoading } = useArtifactGroups({ publicOnly: true });
  const { artifacts, loading: artifactsLoading } = useArtifacts();
  const { sections, loading: sectionsLoading } = useSections();
  const { tags, loading: tagsLoading } = useTags();

  const [selectedGrade, setSelectedGrade] = useState<number | null>(null);
  const [selectedQuarter, setSelectedQuarter] = useState<number | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);

  const handleGradeChange = (v: number | null) => {
    setSelectedGrade(v);
    setSelectedQuarter(null);
    setSelectedSectionId(null);
  };

  const handleQuarterChange = (v: number | null) => {
    setSelectedQuarter(v);
    setSelectedSectionId(null);
  };

  // Join groups with their artifacts
  const artifactsByGroup = useMemo(() => {
    const map = new Map<string, Artifact[]>();
    for (const a of artifacts) {
      if (!a.groupId) continue;
      const list = map.get(a.groupId) || [];
      list.push(a);
      map.set(a.groupId, list);
    }
    for (const [, list] of map) {
      list.sort((a, b) => (a.order || 0) - (b.order || 0));
    }
    return map;
  }, [artifacts]);

  // Groups that have artifacts
  const groupsWithArtifacts = useMemo(
    () => groups.filter((g) => artifactsByGroup.has(g.id)),
    [groups, artifactsByGroup]
  );

  // All filtering
  const filtered = useMemo(() => {
    return groupsWithArtifacts.filter((group) => {
      if (selectedGrade && !(group.grade && group.grade.includes(selectedGrade))) return false;
      if (selectedQuarter && group.quarter !== selectedQuarter) return false;
      if (selectedSectionId && group.sectionId !== selectedSectionId) return false;
      if (selectedTagIds.length > 0 && !selectedTagIds.some(id => group.tagIds?.includes(id))) return false;
      return true;
    });
  }, [groupsWithArtifacts, selectedGrade, selectedQuarter, selectedSectionId, selectedTagIds]);

  // NEW badge helper
  const isNew = (group: ArtifactGroup) => {
    if (!group.createdAt) return false;
    return Date.now() - group.createdAt.toMillis() < NEW_ARTIFACT_THRESHOLD_MS;
  };

  const loading = groupsLoading || artifactsLoading || sectionsLoading || tagsLoading;
  const hasActiveFilter = selectedGrade || selectedQuarter || selectedSectionId || selectedTagIds.length > 0;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 md:h-16">
            <Link to="/" className="flex items-center gap-2 flex-shrink-0">
              <svg
                className="w-8 h-8 md:w-10 md:h-10 flex-shrink-0"
                viewBox="0 0 64 64"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect width="64" height="64" rx="12" fill="#4f46e5" />
                <polygon points="32,14 48,24 32,34 16,24" fill="#a5b4fc" />
                <polygon points="16,24 32,34 32,50 16,40" fill="#818cf8" />
                <polygon points="32,34 48,24 48,40 32,50" fill="#6366f1" />
                <polygon
                  points="50,12 52,16 56,16 53,19 54,23 50,20 46,23 47,19 44,16 48,16"
                  fill="white"
                />
              </svg>
              <span className="text-base md:text-xl font-bold text-gray-900">
                Физика
              </span>
            </Link>
            <Link
              to={user ? '/dashboard' : '/login'}
              className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
            >
              Мұғалімдер үшін
            </Link>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      ) : (
        <>
          {/* Hierarchical filter (sticky) */}
          <HierarchicalFilter
            sections={sections}
            tags={tags}
            selectedGrade={selectedGrade}
            selectedQuarter={selectedQuarter}
            selectedSectionId={selectedSectionId}
            selectedTagIds={selectedTagIds}
            onGradeChange={handleGradeChange}
            onQuarterChange={handleQuarterChange}
            onSectionChange={setSelectedSectionId}
            onTagIdsChange={setSelectedTagIds}
          />

          <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
            <div className="mb-4">
              <h1 className="text-xl md:text-2xl font-bold text-gray-900">
                Интерактивті физика артефакттары
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Сыныбыңды таңда, артефактты аш
              </p>
            </div>

            {/* Results count (only with active filters) */}
            {hasActiveFilter && (
              <p className="text-sm text-gray-500 mb-4">
                Табылды: {filtered.length} артефакт
              </p>
            )}

            {filtered.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
                <p className="text-gray-500 mb-2">
                  {groupsWithArtifacts.length === 0
                    ? 'Әзірге артефакттар жоқ'
                    : 'Сүзгіден өткен артефакттар жоқ'}
                </p>
                {hasActiveFilter && (
                  <button
                    onClick={() => {
                      handleGradeChange(null);
                      setSelectedTagIds([]);
                    }}
                    className="text-indigo-600 hover:text-indigo-700"
                  >
                    Сүзгіні жою
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 md:gap-6">
                {filtered.map((group) => (
                  <ArtifactCard
                    key={group.id}
                    group={group}
                    artifacts={artifactsByGroup.get(group.id) || []}
                    showNewBadge={isNew(group)}
                  />
                ))}
              </div>
            )}
          </main>

          {/* Footer */}
          <footer className="mt-8 py-8 border-t border-gray-200 text-center">
            <Link
              to={user ? '/dashboard' : '/login'}
              className="text-sm text-gray-400 hover:text-gray-600 transition-colors"
            >
              Мұғалімдер үшін →
            </Link>
          </footer>
        </>
      )}
    </div>
  );
};
