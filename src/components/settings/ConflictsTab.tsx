import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { conflictService } from '../../services/conflictService';
import type { Student } from '../../types/student.types';
import type { StudentConflict } from '../../types/conflict.types';
import { t } from '../../i18n';
import { reportError } from '../../services/monitoring';

const T = t.conflicts;

interface ConflictsTabProps {
  classId: string;
  students: Student[];
}

export const ConflictsTab: React.FC<ConflictsTabProps> = ({ classId, students }) => {
  const [conflicts, setConflicts] = useState<StudentConflict[]>([]);
  const [selectedStudent1, setSelectedStudent1] = useState<string>('');
  const [selectedStudent2, setSelectedStudent2] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [visibleConflicts, setVisibleConflicts] = useState<Set<string>>(new Set());

  useEffect(() => {
    const unsubscribe = conflictService.subscribe(classId, (newConflicts) => {
      setConflicts(newConflicts);
    });

    return () => unsubscribe();
  }, [classId]);

  const handleAddConflict = async () => {
    if (!selectedStudent1 || !selectedStudent2) {
      toast.error(T.selectTwo);
      return;
    }
    if (selectedStudent1 === selectedStudent2) {
      toast.error(T.sameStudent);
      return;
    }
    if (conflictService.hasConflict(conflicts, selectedStudent1, selectedStudent2)) {
      toast.error(T.duplicate);
      return;
    }

    setLoading(true);
    try {
      await conflictService.addConflict(classId, selectedStudent1, selectedStudent2);
      setSelectedStudent1('');
      setSelectedStudent2('');
    } catch (error) {
      reportError(error, 'Error adding conflict');
      toast.error(T.addError);
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveConflict = async (studentId1: string, studentId2: string) => {
    try {
      await conflictService.removeConflict(classId, studentId1, studentId2);
    } catch (error) {
      reportError(error, 'Error removing conflict');
      toast.error(T.removeError);
    }
  };

  const getStudentName = (studentId: string): string => {
    const student = students.find(s => s.id === studentId);
    return student ? `${student.lastName} ${student.firstName}` : t.common.unknownStudent;
  };

  const getHiddenName = (studentId: string): string => {
    const student = students.find(s => s.id === studentId);
    if (!student) return '••••••••';
    // Скрываем имя, показывая только количество символов
    const fullName = `${student.lastName} ${student.firstName}`;
    return '•'.repeat(fullName.length);
  };

  const getConflictKey = (conflict: StudentConflict): string => {
    return `${conflict.studentId1}-${conflict.studentId2}`;
  };

  const toggleVisibility = (conflict: StudentConflict) => {
    const key = getConflictKey(conflict);
    setVisibleConflicts(prev => {
      const newSet = new Set(prev);
      if (newSet.has(key)) {
        newSet.delete(key);
      } else {
        newSet.add(key);
      }
      return newSet;
    });
  };

  const isConflictVisible = (conflict: StudentConflict): boolean => {
    return visibleConflicts.has(getConflictKey(conflict));
  };

  // Сүзгі для второго селектора: исключить выбранного в первом
  const availableStudentsForSecond = students.filter(s => s.id !== selectedStudent1);

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">{T.title}</h2>
        <p className="text-sm text-gray-600">{T.intro}</p>
      </div>

      {/* Форма қосылдыия конфликта */}
      <div className="mb-8 p-4 bg-gray-50 rounded-lg">
        <h3 className="text-sm font-medium text-gray-700 mb-3">{T.addTitle}</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            value={selectedStudent1}
            onChange={(e) => setSelectedStudent1(e.target.value)}
            aria-label={T.firstStudent}
            className="min-h-11 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            disabled={loading}
          >
            <option value="">{T.selectStudent}</option>
            {students.map(student => (
              <option key={student.id} value={student.id}>
                {student.lastName} {student.firstName}
              </option>
            ))}
          </select>

          <select
            value={selectedStudent2}
            onChange={(e) => setSelectedStudent2(e.target.value)}
            aria-label={T.secondStudent}
            className="min-h-11 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            disabled={loading || !selectedStudent1}
          >
            <option value="">{T.selectStudent}</option>
            {availableStudentsForSecond.map(student => (
              <option key={student.id} value={student.id}>
                {student.lastName} {student.firstName}
              </option>
            ))}
          </select>

          <button
            onClick={handleAddConflict}
            disabled={loading || !selectedStudent1 || !selectedStudent2}
            className="min-h-11 px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {t.common.add}
          </button>
        </div>
      </div>

      {/* Список конфликтов */}
      <div>
        <h3 className="text-sm font-medium text-gray-700 mb-3">
          {T.list(conflicts.length)}
        </h3>

        {conflicts.length === 0 ? (
          <div className="text-center py-12 bg-gray-50 rounded-lg">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
            <p className="mt-2 text-gray-500">{T.none}</p>
            <p className="text-sm text-gray-400 mt-1">{T.noneHint}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {conflicts.map((conflict, index) => {
              const isVisible = isConflictVisible(conflict);
              return (
                <div
                  key={`${conflict.studentId1}-${conflict.studentId2}-${index}`}
                  className="flex items-center justify-between p-4 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors"
                >
                  <div className="flex items-center gap-3 flex-1">
                    <span className={`font-medium ${isVisible ? 'text-gray-900' : 'text-gray-500 font-mono'}`}>
                      {isVisible ? getStudentName(conflict.studentId1) : getHiddenName(conflict.studentId1)}
                    </span>
                    <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                    </svg>
                    <span className={`font-medium ${isVisible ? 'text-gray-900' : 'text-gray-500 font-mono'}`}>
                      {isVisible ? getStudentName(conflict.studentId2) : getHiddenName(conflict.studentId2)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => toggleVisibility(conflict)}
                      className="min-w-11 min-h-11 flex items-center justify-center text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded transition-colors"
                      title={isVisible ? T.hideNames : T.showNames}
                      aria-label={isVisible ? T.hideNames : T.showNames}
                      aria-pressed={isVisible}
                    >
                      {isVisible ? (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                        </svg>
                      ) : (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      )}
                    </button>
                    <button
                      onClick={() => handleRemoveConflict(conflict.studentId1, conflict.studentId2)}
                      className="min-w-11 min-h-11 flex items-center justify-center text-red-600 hover:text-red-700 hover:bg-red-200 rounded transition-colors"
                      title={T.remove}
                      aria-label={T.remove}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Информационное сообщение */}
      {conflicts.length > 0 && (
        <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-start gap-2">
            <svg className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-sm text-blue-800">
              {T.footer}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
