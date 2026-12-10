import React, { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import type { Student } from '../../types/student.types';
import type { Classroom, SeatingArrangement, SeatingDesk } from '../../types/classroom.types';
import { classroomService } from '../../services/classroomService';
import { seatingService } from '../../services/seatingService';
import { seatingArrangementService } from '../../services/seatingArrangementService';
import { SeatingGrid } from '../classroom/SeatingGrid';
import { ClassroomManagementModal } from '../classroom/ClassroomManagementModal';
import { useAuth } from '../../hooks/useAuth';
import { useTabState, type SeatingTabState } from '../../hooks/useTabState';
import { useConflicts } from '../../hooks/useConflicts';
import { usePresentStudents } from '../../hooks/usePresentStudents';
import { useClassrooms } from '../../hooks/useClassrooms';
import { useLiveDoc } from '../../hooks/useLive';
import { COLLECTIONS } from '../../utils/firestore';
import { seatingId } from '../../utils/ids';
import { useConfirm } from '../../hooks/useConfirm';
import { t } from '../../i18n';
import { reportError } from '../../services/monitoring';

const T = t.seating;

interface SeatingTabProps {
  journalId: string;
  classId: string;
  students: Student[];
  attendance: Map<string, boolean>;
}

const createEmptyDesks = (classroom: Classroom): SeatingDesk[] => {
  const desks: SeatingDesk[] = [];
  classroom.desksPerColumn.forEach((count, columnIndex) => {
    for (let pos = 0; pos < count; pos++) {
      desks.push({ column: columnIndex, position: pos, studentIds: [] });
    }
  });
  return desks;
};

/** A saved plan fits only the layout it was drawn for. */
const fitsClassroom = (desks: SeatingDesk[], classroom: Classroom) =>
  desks.length === classroom.desksPerColumn.reduce((sum, n) => sum + n, 0) &&
  desks.every(d => d.column < classroom.columns && d.position < (classroom.desksPerColumn[d.column] ?? 0));

/**
 * Seating plans are stored in Firestore per journal and classroom, so they stay
 * after closing the tab and are the same on every device. Only the UI choices
 * (selected classroom, mode) live in sessionStorage.
 */
export const SeatingTab: React.FC<SeatingTabProps> = ({ journalId, classId, students, attendance }) => {
  const { user } = useAuth();
  const confirm = useConfirm();
  const { classrooms, loading } = useClassrooms();
  const [showManagementModal, setShowManagementModal] = useState(false);

  const conflicts = useConflicts(classId);
  const presentStudents = usePresentStudents(students, attendance);

  const [savedState, setSavedState] = useTabState<SeatingTabState>(journalId, 'journal', 'seating', {
    selectedClassroomId: '',
    seatingMode: 'pairs',
  });

  // Fall back to the first classroom if the stored one is gone
  const selectedClassroom =
    classrooms.find(c => c.id === savedState.selectedClassroomId) ?? classrooms[0] ?? null;
  const selectedClassroomId = selectedClassroom?.id ?? '';
  const seatingMode = savedState.seatingMode || 'pairs';

  const setSelectedClassroomId = (id: string) => setSavedState(prev => ({ ...prev, selectedClassroomId: id }));
  const setSeatingMode = (mode: 'single' | 'pairs') => setSavedState(prev => ({ ...prev, seatingMode: mode }));

  const arrangement = useLiveDoc<SeatingArrangement>(
    COLLECTIONS.SEATING_ARRANGEMENTS,
    selectedClassroomId ? seatingId(journalId, selectedClassroomId) : undefined
  );

  // Saved plan without students who left the journal; empty desks if none fits
  const desks = useMemo(() => {
    if (!selectedClassroom) return [];
    const saved = arrangement.data?.desks;
    if (!saved || !fitsClassroom(saved, selectedClassroom)) return createEmptyDesks(selectedClassroom);
    const known = new Set(students.map(s => s.id));
    return saved.map(d => ({ ...d, studentIds: d.studentIds.filter(id => known.has(id)) }));
  }, [arrangement.data, selectedClassroom, students]);

  const handleGenerateSeating = async () => {
    const classroom = selectedClassroom;
    if (!classroom) return;

    const totalDesks = desks.length;
    const maxCapacity = totalDesks * 2;

    if (presentStudents.length > maxCapacity) {
      toast.error(T.tooMany(presentStudents.length, maxCapacity, totalDesks));
      return;
    }

    if (presentStudents.length === 0) {
      toast.error(T.noPresent);
      return;
    }

    if (desks.some(d => d.studentIds.length > 0)) {
      const ok = await confirm({ ...T.reseatConfirm, confirmLabel: T.reseatConfirm.confirm, variant: 'warning' });
      if (!ok) return;
    }

    const result = seatingService.generateRandomSeating(
      classroom,
      students,
      attendance,
      seatingMode,
      seatingMode === 'pairs' ? conflicts : []
    );

    // Not awaited: the live plan shows at once, also offline
    seatingArrangementService.save(journalId, classroom.id, result.desks).catch((error) => {
      reportError(error, 'Error saving seating');
      toast.error(T.saveError);
    });

    // Only what the teacher can't see on the plan itself
    if (seatingMode === 'pairs' && result.hasUnavoidableConflicts) {
      toast.error(T.conflictsUnavoidable, { duration: 5000 });
    } else if (seatingMode === 'single' && presentStudents.length > totalDesks) {
      toast(T.overflow(presentStudents.length - totalDesks), { duration: 5000 });
    }
  };

  const handleClearSeating = () => {
    if (!selectedClassroom) return;
    seatingArrangementService.clear(journalId, selectedClassroom.id).catch((error) => {
      reportError(error, 'Error clearing seating');
      toast.error(T.clearError);
    });
  };

  const handleCreateClassroom = (name: string, columns: number, desksPerColumn: number[]) => {
    if (!user) return;
    const { id, saved } = classroomService.create(user.uid, name, columns, desksPerColumn);
    setSelectedClassroomId(id);
    saved.catch((error) => {
      reportError(error, 'Error creating classroom');
      toast.error(t.classroom.createError);
    });
  };

  const handleUpdateClassroom = (id: string, name: string, columns: number, desksPerColumn: number[]) => {
    // A changed layout also clears the seating plans drawn for it
    classroomService.update(id, { name, columns, desksPerColumn }).catch((error) => {
      reportError(error, 'Error updating classroom');
      toast.error(t.classroom.updateError);
    });
  };

  const handleDeleteClassroom = (id: string) => {
    classroomService.delete(id).catch((error) => {
      reportError(error, 'Error deleting classroom');
      toast.error(t.classroom.deleteError);
    });
  };

  const managementModal = (
    <ClassroomManagementModal
      isOpen={showManagementModal}
      classrooms={classrooms}
      onClose={() => setShowManagementModal(false)}
      onCreateClassroom={handleCreateClassroom}
      onUpdateClassroom={handleUpdateClassroom}
      onDeleteClassroom={handleDeleteClassroom}
    />
  );

  // Подсчет статистики
  const totalSeated = desks.reduce((sum, desk) => sum + desk.studentIds.length, 0);
  const totalDesks = desks.length;
  const isEmpty = totalSeated === 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12" role="status">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  // No classrooms yet: offer to create the first one
  if (classrooms.length === 0) {
    return (
      <div className="h-full flex flex-col bg-gray-50">
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center max-w-md">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-gray-100 rounded-full mb-6">
              <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">{T.noClassrooms}</h3>
            <p className="text-gray-600 mb-8">{T.noClassroomsHint}</p>
            <button
              onClick={() => setShowManagementModal(true)}
              className="px-6 py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors inline-flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              {T.createFirst}
            </button>
          </div>
        </div>
        {managementModal}
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-gray-50">
      {/* Компактная панель управления */}
      <div className="flex flex-wrap items-center gap-2 md:gap-3 px-3 md:px-6 py-2 md:py-3 bg-white border-b border-gray-200">
        {/* Выбор кабинета */}
        <select
          value={selectedClassroomId}
          onChange={(e) => setSelectedClassroomId(e.target.value)}
          aria-label={T.classroom}
          className="min-h-11 md:min-h-0 px-2 md:px-3 py-1.5 text-xs md:text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {classrooms.map(classroom => (
            <option key={classroom.id} value={classroom.id}>
              {classroom.name}
            </option>
          ))}
        </select>

        {/* Кнопка настроек кабинетов */}
        <button
          onClick={() => setShowManagementModal(true)}
          className="px-2 md:px-3 py-1.5 text-xs md:text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
          title={T.manage}
          aria-label={T.manage}
        >
          <span aria-hidden="true">⚙️</span>
        </button>

        <div className="hidden md:block h-6 w-px bg-gray-300" />

        {/* Выбор режима рассадки */}
        <div className="flex rounded-md border border-gray-300 overflow-hidden">
          <button
            onClick={() => setSeatingMode('single')}
            className={`px-2 md:px-3 py-1.5 text-xs md:text-sm font-medium transition-colors ${
              seatingMode === 'single'
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
            title={T.singleTitle}
            aria-label={T.singleTitle}
            aria-pressed={seatingMode === 'single'}
          >
            <span className="hidden md:inline">👤 {T.single}</span>
            <span className="md:hidden" aria-hidden="true">👤</span>
          </button>
          <button
            onClick={() => setSeatingMode('pairs')}
            className={`px-2 md:px-3 py-1.5 text-xs md:text-sm font-medium border-l border-gray-300 transition-colors ${
              seatingMode === 'pairs'
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
            title={T.pairsTitle}
            aria-label={T.pairsTitle}
            aria-pressed={seatingMode === 'pairs'}
          >
            <span className="hidden md:inline">👥 {T.pairs}</span>
            <span className="md:hidden" aria-hidden="true">👥</span>
          </button>
        </div>

        <div className="hidden md:block h-6 w-px bg-gray-300" />

        {/* Главные действия */}
        <button
          onClick={handleGenerateSeating}
          aria-label={T.seat}
          disabled={presentStudents.length === 0 || !selectedClassroom}
          className="px-3 md:px-4 py-1.5 bg-indigo-600 text-white text-xs md:text-sm font-medium rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span className="hidden sm:inline">{T.seat}</span>
        </button>

        <button
          onClick={handleClearSeating}
          aria-label={t.common.clear}
          disabled={isEmpty || !selectedClassroom}
          className="px-3 md:px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <span className="hidden sm:inline">{t.common.clear}</span>
          <span className="sm:hidden" aria-hidden="true">✕</span>
        </button>

        {/* Статистика */}
        <div className="ml-auto text-xs md:text-sm text-gray-600" aria-label={T.seated(totalSeated, presentStudents.length)}>
          <span className={`font-medium ${
            totalSeated === presentStudents.length ? 'text-green-600' :
            totalSeated > 0 ? 'text-amber-600' : 'text-gray-400'
          }`}>
            {totalSeated}
          </span>
          <span className="text-gray-400 mx-1">/</span>
          <span>{presentStudents.length}</span>
          <span className="hidden md:inline text-gray-500 ml-2">({T.desks(totalDesks)})</span>
        </div>
      </div>

      {/* Визуализация парт (негізгі контент) */}
      <div className="flex-1 overflow-auto p-3 md:p-6 pb-16 md:pb-6">
        {selectedClassroom && desks.length > 0 ? (
          <SeatingGrid classroom={selectedClassroom} desks={desks} students={students} />
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <p className="text-gray-500 text-lg">{T.empty}</p>
              <p className="text-gray-400 text-sm mt-2">{T.emptyHint}</p>
            </div>
          </div>
        )}
      </div>

      {managementModal}
    </div>
  );
};
