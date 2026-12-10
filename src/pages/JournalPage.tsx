import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { lessonService } from '../services/lessonService';
import { Timestamp } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { GradesTab } from '../components/lesson/GradesTab';
import { RandomizerTab } from '../components/lesson/RandomizerTab';
import { SeatingTab } from '../components/lesson/SeatingTab';
import { GroupsTab } from '../components/lesson/GroupsTab';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { LessonToolbar } from '../components/lesson/LessonToolbar';
import { StudentBottomSheet } from '../components/lesson/StudentBottomSheet';
import { sanitizeGradeInput } from '../utils/gradeInput';
import { notifyGradeOutcome } from '../utils/gradeMessages';
import { lessonRecordId } from '../utils/ids';
import { EMPTY_RECORDS, gradeText, withLesson } from '../utils/journalRecords';
import { useJournalData } from '../hooks/useJournalData';

const isToday = (date: Timestamp): boolean => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lessonDate = date.toDate();
  lessonDate.setHours(0, 0, 0, 0);
  return today.getTime() === lessonDate.getTime();
};

const formatDate = (date: Timestamp): string =>
  date.toDate().toLocaleDateString('kk-KZ', { day: '2-digit', month: '2-digit', year: '2-digit' });

export const JournalPage = () => {
  const { journalId } = useParams<{ journalId: string }>();
  const navigate = useNavigate();

  // One live source for the sidebar, the mobile sheet and the grades table
  const { journal, journalStatus, retry, className, students, savedLessons, records, loading } =
    useJournalData(journalId);

  // Today is always listed; its document is created with the first record
  const today = useMemo(() => (journalId ? lessonService.lessonFor(journalId) : null), [journalId]);
  const lessons = useMemo(() => (today ? withLesson(savedLessons, today) : savedLessons), [savedLessons, today]);

  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const currentLessonIndex = Math.max(0, lessons.findIndex(l => l.id === (selectedLessonId ?? today?.id)));
  const currentLesson = lessons[currentLessonIndex] ?? null;
  const { attendance, grades } = (currentLesson && records.get(currentLesson.id)) || EMPTY_RECORDS;

  // Text being typed, by `${lessonId}_${studentId}`; saved values come from `records`
  const [drafts, setDrafts] = useState<Map<string, string>>(new Map());
  const gradeInputs = useMemo(() => {
    const inputs = new Map<string, string>();
    if (!currentLesson) return inputs;
    students.forEach(s => {
      inputs.set(s.id, gradeText(drafts.get(lessonRecordId(currentLesson.id, s.id)), grades.get(s.id)));
    });
    return inputs;
  }, [students, drafts, grades, currentLesson]);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'randomizer' | 'seating' | 'group' | 'allGrades'>('randomizer');
  const [showLessonMenu, setShowLessonMenu] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showBottomSheet, setShowBottomSheet] = useState(false);

  // Close menu on click outside
  useEffect(() => {
    const handleClickOutside = () => {
      if (openMenuId) {
        setOpenMenuId(null);
      }
      if (showLessonMenu) {
        setShowLessonMenu(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [openMenuId, showLessonMenu]);

  const handlePrevLesson = () => {
    const older = lessons[currentLessonIndex + 1];
    if (older) setSelectedLessonId(older.id);
  };

  const handleNextLesson = () => {
    const newer = lessons[currentLessonIndex - 1];
    if (newer) setSelectedLessonId(newer.id);
  };

  const handleDeleteLesson = async () => {
    if (!currentLesson || !today) return;

    // Today stays listed (empty); otherwise move to the newer neighbour
    const deletingToday = currentLesson.id === today.id;
    const neighbour = lessons[currentLessonIndex - 1] ?? lessons[currentLessonIndex + 1];
    setSelectedLessonId(deletingToday ? today.id : neighbour?.id ?? today.id);
    setShowDeleteModal(false);
    setShowLessonMenu(false);

    try {
      await lessonService.delete(currentLesson.id);
      toast.success('Сабақ жойылды');
    } catch (error) {
      console.error('Error deleting lesson:', error);
      toast.error('Сабақты жою кезінде қате кетті');
    }
  };

  const handleToggleAttendance = async (studentId: string) => {
    if (!currentLesson) return;

    const newStatus = !(attendance.get(studentId) ?? true);

    try {
      await lessonService.setAttendance(currentLesson, studentId, newStatus);
      toast.success(newStatus ? 'Оқушы сабақта деп белгіленді' : 'Оқушы сабақта жоқ деп белгіленді');
    } catch (error) {
      console.error('Error updating attendance:', error);
      toast.error('Сабаққа қатысуды жаңарту мүмкін емес');
    }
  };

  const handleGradeChange = (studentId: string, value: string) => {
    if (!currentLesson) return;
    const sanitized = sanitizeGradeInput(value);
    if (sanitized === null) return; // ignore keystrokes that can't form a valid value
    const key = lessonRecordId(currentLesson.id, studentId);
    setDrafts(prev => new Map(prev).set(key, sanitized));
  };

  const handleSaveGrade = async (studentId: string) => {
    if (!currentLesson) return;

    const key = lessonRecordId(currentLesson.id, studentId);
    const draft = drafts.get(key);
    if (draft === undefined) return; // nothing typed

    try {
      const outcome = await lessonService.applyGradeInput(currentLesson, studentId, draft, {
        grade: grades.get(studentId)?.grade,
        isPresent: attendance.get(studentId),
      });
      notifyGradeOutcome(outcome);
    } catch (error) {
      console.error('Error saving grade:', error);
      toast.error('Сақтау кезінде қате кетті');
    } finally {
      // Drop the draft unless the teacher has already typed something newer
      setDrafts(prev => {
        if (prev.get(key) !== draft) return prev;
        const next = new Map(prev);
        next.delete(key);
        return next;
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!journal) {
    const canRetry = journalStatus === 'unavailable' || journalStatus === 'error';
    return (
      <div className="text-center py-12 px-4">
        <p className="text-red-600 font-medium">
          {canRetry ? 'Журнал жүктелмеді' : 'Журнал табылмады'}
        </p>
        {canRetry && (
          <>
            <p className="text-sm text-gray-600 mt-2">Интернетке қосылуды тексеріп, қайталап көріңіз.</p>
            <button
              onClick={retry}
              className="mt-4 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700"
            >
              Қайталау
            </button>
          </>
        )}
        <div className="mt-4">
          <button onClick={() => navigate('/dashboard')} className="text-sm text-indigo-600 hover:underline">
            Басты бетке
          </button>
        </div>
      </div>
    );
  }

  const isStudentPresent = (studentId: string): boolean => {
    return attendance.get(studentId) ?? true;
  };

  const absentCount = students.filter(s => !isStudentPresent(s.id)).length;
  const currentGrade = (studentId: string) => grades.get(studentId);

  return (
    <div className="flex flex-col md:flex-row h-screen md:h-[calc(100vh-4rem)]">
      {/* Mobile Header (hidden on desktop) */}
      <div className="md:hidden flex items-center gap-2 px-3 py-2 bg-white border-b border-gray-200">
        <button
          onClick={() => navigate('/dashboard')}
          className="p-2 rounded-lg hover:bg-gray-100"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-semibold text-gray-900 truncate">{className}</h2>
          <p className="text-xs text-gray-600 truncate">{journal.name}</p>
        </div>
        <button
          onClick={() => navigate(`/classes/${journal.classId}/settings?journal=${journalId}`)}
          className="p-2 rounded-lg hover:bg-gray-100"
        >
          <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </button>
      </div>

      {/* Desktop Sidebar (hidden on mobile) */}
      <div className="hidden md:flex md:w-64 bg-white border-r border-gray-200 overflow-y-auto flex-col">
        <div className="p-4 border-b flex gap-2 items-center border-gray-200">
          <div>
            <button
                onClick={() => navigate('/dashboard')}
                className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{className}</h2>
            <p className="text-sm text-gray-600">{journal.name}</p>
          </div>
        </div>

        <div className="p-4 flex-1">
          <div className="space-y-1">
            {students.map((student) => {
              const isPresent = isStudentPresent(student.id);
              const gradeInput = gradeInputs.get(student.id) || '';
              const savedGrade = currentGrade(student.id);

              return (
                <div
                  key={student.id}
                  className={`px-1 py-1 flex items-center gap-2 rounded ${
                    isPresent
                      ? 'bg-white'
                      : 'bg-gray-50'
                  }`}
                >
                  {/* Attendance Toggle */}
                  <button
                    onClick={() => handleToggleAttendance(student.id)}
                    className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-colors ${
                      isPresent
                        ? 'border-green-400 bg-green-50 hover:bg-green-100'
                        : 'border-red-400 bg-red-50 hover:bg-red-100'
                    }`}
                    title={isPresent ? 'Отметить отсутствующим' : 'Отметить присутствующим'}
                  >
                    {!isPresent && (
                      <svg className="w-3 h-3 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    )}
                  </button>

                  {/* Student Name */}
                  <div className={`flex-1 text-sm font-medium truncate ${
                    isPresent ? 'text-gray-900' : 'text-gray-400 line-through'
                  }`}>
                    {student.firstName} {student.lastName[0]+'.'}
                  </div>

                  {/* Grade Input */}
                  <input
                    type="text"
                    value={gradeInput}
                    onChange={(e) => handleGradeChange(student.id, e.target.value)}
                    onBlur={() => handleSaveGrade(student.id)}
                    disabled={!isPresent}
                    placeholder="-"
                    className={`w-10 px-2 py-1 text-sm text-center border rounded-md transition-colors ${
                      savedGrade
                        ? 'border-indigo-300 bg-indigo-50'
                        : 'border-gray-300'
                    } disabled:bg-gray-100 disabled:cursor-not-allowed disabled:text-gray-400`}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Settings Button */}
        <div className="p-4 border-t border-gray-200">
          <button
            onClick={() => navigate(`/classes/${journal.classId}/settings?journal=${journalId}`)}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span>Журналды баптау</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <LessonToolbar />

        <div className="flex-1 overflow-y-auto">
          <div className="p-3 md:p-6">
            {/* Date Navigation */}
            {currentLesson && (
              <div className="mb-3 md:mb-6 flex items-center justify-between bg-white rounded-lg shadow px-3 py-2 md:p-4">
                <button
                  onClick={handlePrevLesson}
                  disabled={currentLessonIndex >= lessons.length - 1}
                  className="p-1.5 md:p-2 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>

                <div className="text-center">
                  {isToday(currentLesson.date) && (
                    <p className="text-xs md:text-sm text-indigo-600 font-medium">Бүгін</p>
                  )}
                  <p className="text-lg md:text-2xl font-bold text-gray-900">
                    {formatDate(currentLesson.date)}
                  </p>
                </div>

                <div className="flex items-center gap-1 md:gap-2">
                  <button
                    onClick={handleNextLesson}
                    disabled={currentLessonIndex <= 0}
                    className="p-1.5 md:p-2 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>

                  {/* Lesson Menu */}
                  <div className="relative">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowLessonMenu(!showLessonMenu);
                      }}
                      className="p-1.5 md:p-2 rounded-lg hover:bg-gray-100"
                    >
                      <svg className="w-4 h-4 md:w-5 md:h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                      </svg>
                    </button>

                    {showLessonMenu && (
                      <div
                        className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-10"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => {
                            setShowDeleteModal(true);
                            setShowLessonMenu(false);
                          }}
                          className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 rounded-lg flex items-center gap-2"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          Сабақты жою
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Tabs */}
            <div className="border-b border-gray-200 mb-3 md:mb-6">
              <nav className="flex overflow-x-auto gap-1 md:gap-0 md:space-x-8 pb-px -mb-px scrollbar-hide">
                <button
                  onClick={() => setActiveTab('randomizer')}
                  className={`py-2 md:py-4 px-3 md:px-1 border-b-2 font-medium text-xs md:text-sm whitespace-nowrap flex-shrink-0 ${
                    activeTab === 'randomizer'
                      ? 'border-indigo-500 text-indigo-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Рандомайзер
                </button>
                <button
                  onClick={() => setActiveTab('seating')}
                  className={`py-2 md:py-4 px-3 md:px-1 border-b-2 font-medium text-xs md:text-sm whitespace-nowrap flex-shrink-0 ${
                    activeTab === 'seating'
                      ? 'border-indigo-500 text-indigo-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Отырғызу
                </button>
                <button
                  onClick={() => setActiveTab('group')}
                  className={`py-2 md:py-4 px-3 md:px-1 border-b-2 font-medium text-xs md:text-sm whitespace-nowrap flex-shrink-0 ${
                    activeTab === 'group'
                      ? 'border-indigo-500 text-indigo-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Топтар
                </button>
                <button
                  onClick={() => setActiveTab('allGrades')}
                  className={`py-2 md:py-4 px-3 md:px-1 border-b-2 font-medium text-xs md:text-sm whitespace-nowrap flex-shrink-0 ${
                    activeTab === 'allGrades'
                      ? 'border-indigo-500 text-indigo-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Барлық бағалар
                </button>
              </nav>
            </div>

            {/* Tab Content — keep mounted, hide with CSS to avoid remount/refetch.
                Lesson tools are keyed by lesson so each lesson keeps its own session state. */}
            <div>
              {journalId && currentLesson && (
                <div style={{ display: activeTab === 'randomizer' ? 'block' : 'none' }}>
                  <RandomizerTab
                    key={currentLesson.id}
                    journalId={journalId}
                    lessonId={currentLesson.id}
                    students={students}
                    attendance={attendance}
                  />
                </div>
              )}

              {journal && journalId && currentLesson && (
                <div style={{ display: activeTab === 'seating' ? 'block' : 'none' }}>
                  <SeatingTab
                    journalId={journalId}
                    classId={journal.classId}
                    students={students}
                    attendance={attendance}
                  />
                </div>
              )}

              {journal && journalId && currentLesson && (
                <div style={{ display: activeTab === 'group' ? 'block' : 'none' }}>
                  <GroupsTab
                    key={currentLesson.id}
                    journalId={journalId}
                    lessonId={currentLesson.id}
                    classId={journal.classId}
                    students={students}
                    attendance={attendance}
                  />
                </div>
              )}

              {journalId && (
                <div style={{ display: activeTab === 'allGrades' ? 'block' : 'none' }}>
                  <GradesTab students={students} lessons={lessons} records={records} />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Bar (hidden on desktop) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-lg z-30">
        <button
          onClick={() => setShowBottomSheet(true)}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-gray-700 active:bg-gray-50"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <span>Оқушылар ({students.length})</span>
          {absentCount > 0 && (
            <span className="bg-red-100 text-red-700 text-xs font-medium px-1.5 py-0.5 rounded-full">
              -{absentCount}
            </span>
          )}
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
          </svg>
        </button>
      </div>

      {/* Mobile Bottom Sheet */}
      <StudentBottomSheet
        isOpen={showBottomSheet}
        onClose={() => setShowBottomSheet(false)}
        students={students}
        attendance={attendance}
        grades={grades}
        gradeInputs={gradeInputs}
        onToggleAttendance={handleToggleAttendance}
        onGradeChange={handleGradeChange}
        onSaveGrade={handleSaveGrade}
      />

      {/* Delete Lesson Modal */}
      <ConfirmModal
        isOpen={showDeleteModal}
        onConfirm={handleDeleteLesson}
        onCancel={() => setShowDeleteModal(false)}
        title="Сабақты жою керек пе?"
        message={`${currentLesson ? formatDate(currentLesson.date) : ''} күнгі сабақты жойғыңыз келе ме?`}
        description="Осы сабақтың барлық бағалары мен қатысулары жойылады. Бұл әрекетті қайта қалпына келтіру мүмкін емес."
        confirmLabel="Жою"
        cancelLabel="Кері қайту"
        variant="danger"
      />
    </div>
  );
};
