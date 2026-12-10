import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { conflictService } from '@/services/conflictService';
import type { Student } from '@/types/student.types';
import type { StudentConflict } from '@/types/conflict.types';
import { t } from '@/i18n';
import { reportError } from '@/services/monitoring';
import { ArrowLeftRight, Eye, EyeOff, Info, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';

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

          <Button
            onClick={handleAddConflict}
            disabled={loading || !selectedStudent1 || !selectedStudent2}
            variant="primary" size="md"
          >
            {t.common.add}
          </Button>
        </div>
      </div>

      {/* Список конфликтов */}
      <div>
        <h3 className="text-sm font-medium text-gray-700 mb-3">
          {T.list(conflicts.length)}
        </h3>

        {conflicts.length === 0 ? (
          <div className="text-center py-12 bg-gray-50 rounded-lg">
            <Users className="mx-auto h-12 w-12 text-gray-400" aria-hidden="true" />
            <p className="mt-2 text-gray-500">{T.none}</p>
            <p className="text-sm text-gray-500 mt-1">{T.noneHint}</p>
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
                    <ArrowLeftRight className="w-5 h-5 text-red-500" aria-hidden="true" />
                    <span className={`font-medium ${isVisible ? 'text-gray-900' : 'text-gray-500 font-mono'}`}>
                      {isVisible ? getStudentName(conflict.studentId2) : getHiddenName(conflict.studentId2)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <IconButton label={isVisible ? T.hideNames : T.showNames}
                      onClick={() => toggleVisibility(conflict)}
                      className="text-gray-500 hover:text-gray-700 hover:bg-gray-200"
                      aria-pressed={isVisible}
                    >
                      {isVisible ? (
                        <EyeOff className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <Eye className="w-5 h-5" aria-hidden="true" />
                      )}
                    </IconButton>
                    <IconButton label={T.remove}
                      onClick={() => handleRemoveConflict(conflict.studentId1, conflict.studentId2)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-200"
                    >
                      <Trash2 className="w-5 h-5" aria-hidden="true" />
                    </IconButton>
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
            <Info className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
            <p className="text-sm text-blue-800">
              {T.footer}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
