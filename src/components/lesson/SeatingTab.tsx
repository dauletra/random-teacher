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

  const handleClassroomChange = (classroomId: string) => {
    setSelectedClassroomId(classroomId);
  };

  const handleGenerateSeating = async () => {
    const classroom = selectedClassroom;
    if (!classroom) return;

    // Растау перерассадки если ученики уже рассажены
    const alreadySeated = desks.some(d => d.studentIds.length > 0);
    if (alreadySeated) {
      if (!window.confirm('Оқушыи уже рассажены. Рассадить заново?')) return;
    }

    const presentStudents = students.filter(s => attendance.get(s.id) ?? true);
    const totalDesks = desks.length;
    const maxCapacity = totalDesks * 2;

    if (presentStudents.length > maxCapacity) {
      toast.error(`Слишком много учеников! Оқушыов: ${presentStudents.length}, максимум мест: ${maxCapacity} (${totalDesks} парт × 2)`);
      return;
    }

    if (presentStudents.length === 0) {
      toast.error('Жоқ присутствующих учеников для рассадки');
      return;
    }

    const result = seatingService.generateRandomSeating(
      classroom,
      students,
      attendance,
      seatingMode,
      seatingMode === 'pairs' ? conflicts : []
    );

    try {
      await seatingArrangementService.save(journalId, classroom.id, result.desks);
    } catch (error) {
      console.error('Error saving seating:', error);
      toast.error('Отырғызуды сақтау кезінде қате кетті');
      return;
    }

    if (seatingMode === 'pairs' && result.hasUnavoidableConflicts) {
      toast.error('Внимание: не удалось избежать всех конфликтов при рассадке', { duration: 4000 });
    } else if (seatingMode === 'pairs' && conflicts.length > 0) {
      toast.success('Орналасу жасалдыа с учетом конфликтов');
    } else if (seatingMode === 'single' && presentStudents.length > totalDesks) {
      const overflow = presentStudents.length - totalDesks;
      toast.success(`Орналасу жасалдыа. ${overflow} парт с двумя учениками (не хватило мест)`, { duration: 4000 });
    } else {
      toast.success('Орналасу жасалдыа');
    }
  };

  const handleClearSeating = async () => {
    if (!selectedClassroom) return;
    try {
      await seatingArrangementService.clear(journalId, selectedClassroom.id);
      toast.success('Орналасу очищена');
    } catch (error) {
      console.error('Error clearing seating:', error);
      toast.error('Қате');
    }
  };

  const handleCreateClassroom = async (name: string, columns: number, desksPerColumn: number[]) => {
    if (!user) return;

    try {
      const id = await classroomService.create(user.uid, name, columns, desksPerColumn);
      toast.success('Кабинет жасалды');
      setSelectedClassroomId(id);
    } catch (error) {
      console.error('Error creating classroom:', error);
      toast.error('Қате жасалдыия кабинета');
    }
  };

  const handleUpdateClassroom = async (id: string, name: string, columns: number, desksPerColumn: number[]) => {
    try {
      // A changed layout also clears the seating plans drawn for it
      await classroomService.update(id, { name, columns, desksPerColumn });
      toast.success('Кабинет жаңарды');
    } catch (error) {
      console.error('Error updating classroom:', error);
      toast.error('Қате жаңардыия кабинета');
    }
  };

  const handleDeleteClassroom = async (id: string) => {
    try {
      await classroomService.delete(id);
      toast.success('Кабинет жойылды');
    } catch (error) {
      console.error('Error deleting classroom:', error);
      toast.error('Қате жойылдыия кабинета');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  // Подсчет статистики
  const totalSeated = desks.reduce((sum, desk) => sum + desk.studentIds.length, 0);
  const totalDesks = desks.length;
  const isEmpty = totalSeated === 0;

  // Жоқ кабинетов - показать empty state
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
            <h3 className="text-xl font-semibold text-gray-900 mb-2">Жоқ кабинетов</h3>
            <p className="text-gray-600 mb-8">Создайте первый кабинет для начала работы с рассадкой учеников</p>
            <button
              onClick={() => setShowManagementModal(true)}
              className="px-6 py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors inline-flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Жасау первый кабинет
            </button>
          </div>
        </div>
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
          onChange={(e) => handleClassroomChange(e.target.value)}
          className="px-2 md:px-3 py-1.5 text-xs md:text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
          title="Управление кабинетами"
        >
          ⚙️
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
            title="Әр партаға біреуден"
          >
            <span className="hidden md:inline">👤 Бір-бірден</span>
            <span className="md:hidden">👤</span>
          </button>
          <button
            onClick={() => setSeatingMode('pairs')}
            className={`px-2 md:px-3 py-1.5 text-xs md:text-sm font-medium border-l border-gray-300 transition-colors ${
              seatingMode === 'pairs'
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
            title="Әр партаға екеуден"
          >
            <span className="hidden md:inline">👥 Екі-екіден</span>
            <span className="md:hidden">👥</span>
          </button>
        </div>

        <div className="hidden md:block h-6 w-px bg-gray-300" />

        {/* Главные действия */}
        <button
          onClick={handleGenerateSeating}
          disabled={presentStudents.length === 0 || !selectedClassroom}
          className="px-3 md:px-4 py-1.5 bg-indigo-600 text-white text-xs md:text-sm font-medium rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span className="hidden sm:inline">Отырғызу</span>
        </button>

        <button
          onClick={handleClearSeating}
          disabled={isEmpty || !selectedClassroom}
          className="px-3 md:px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <span className="hidden sm:inline">Тазалау</span>
          <span className="sm:hidden">✕</span>
        </button>

        {/* Статистика */}
        <div className="ml-auto text-xs md:text-sm text-gray-600">
          <span className={`font-medium ${
            totalSeated === presentStudents.length ? 'text-green-600' :
            totalSeated > 0 ? 'text-amber-600' : 'text-gray-400'
          }`}>
            {totalSeated}
          </span>
          <span className="text-gray-400 mx-1">/</span>
          <span>{presentStudents.length}</span>
          <span className="hidden md:inline text-gray-500 ml-2">({totalDesks} парт)</span>
        </div>
      </div>

      {/* Визуализация парт (негізгі контент) */}
      <div className="flex-1 overflow-auto p-3 md:p-6 pb-16 md:pb-6">
        {selectedClassroom && desks.length > 0 ? (
          <SeatingGrid classroom={selectedClassroom} desks={desks} students={students} />
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <p className="text-gray-500 text-lg">Жоқ рассадки</p>
              <p className="text-gray-400 text-sm mt-2">Нажмите "Рассадить" для жасалдыия рассадки</p>
            </div>
          </div>
        )}
      </div>

      {/* Модальное окно управления кабинетами */}
      {showManagementModal && (
        <ClassroomManagementModal
          classrooms={classrooms}
          onClose={() => setShowManagementModal(false)}
          onCreateClassroom={handleCreateClassroom}
          onUpdateClassroom={handleUpdateClassroom}
          onDeleteClassroom={handleDeleteClassroom}
        />
      )}
    </div>
  );
};
