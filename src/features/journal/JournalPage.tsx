import { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ChevronLeft, ChevronUp, Settings, Users } from 'lucide-react';
import { lessonService } from '@/services/lessonService';
import { reportError } from '@/services/monitoring';
import { useConfirm } from '@/hooks/useConfirm';
import { useJournalData } from '@/hooks/useJournalData';
import { EMPTY_RECORDS, withLesson } from '@/utils/journalRecords';
import { Spinner } from '@/components/ui/Spinner';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Tabs, TabPanel } from '@/components/ui/Tabs';
import { RandomizerTab } from '@/features/lesson-tools/RandomizerTab';
import { SeatingTab } from '@/features/lesson-tools/SeatingTab';
import { GroupsTab } from '@/features/lesson-tools/GroupsTab';
import { t } from '@/i18n';
import { GradesTab } from './GradesTab';
import { LessonToolbar } from './LessonToolbar';
import { StudentBottomSheet } from './StudentBottomSheet';
import { JournalSidebar } from './JournalSidebar';
import { LessonNavigator } from './LessonNavigator';
import { useGradeEditing } from './useGradeEditing';
import { useBoardPresence } from './useBoardPresence';

const T = t.journal;

type TabKey = 'randomizer' | 'seating' | 'group' | 'allGrades';
const TABS: { key: TabKey; label: string }[] = [
  { key: 'randomizer', label: T.tabs.randomizer },
  { key: 'seating', label: T.tabs.seating },
  { key: 'group', label: T.tabs.groups },
  { key: 'allGrades', label: T.tabs.allGrades },
];

export const JournalPage = () => {
  const { journalId } = useParams<{ journalId: string }>();
  const navigate = useNavigate();
  const confirm = useConfirm();

  // One live source for the sidebar, the mobile sheet and the grades table
  const { journal, journalStatus, retry, className, students, savedLessons, records, loading } =
    useJournalData(journalId);

  // Today is always listed; its document is created with the first record
  const today = useMemo(() => (journalId ? lessonService.lessonFor(journalId) : null), [journalId]);
  const lessons = useMemo(() => (today ? withLesson(savedLessons, today) : savedLessons), [savedLessons, today]);

  // Lessons are sorted newest first
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const currentLessonIndex = Math.max(
    0,
    lessons.findIndex(l => l.id === (selectedLessonId ?? today?.id)),
  );
  const currentLesson = lessons[currentLessonIndex] ?? null;
  const { attendance, grades } = (currentLesson && records.get(currentLesson.id)) || EMPTY_RECORDS;

  const editing = useGradeEditing(currentLesson, students, attendance, grades);
  const [activeTab, setActiveTab] = useState<TabKey>('randomizer');
  const [showBottomSheet, setShowBottomSheet] = useState(false);

  // On a large screen this page is the board the teacher's phone controls
  const { isBoard } = useBoardPresence(journal ? (journalId ?? null) : null, currentLesson?.id ?? null, activeTab);

  const handleDeleteLesson = async () => {
    if (!currentLesson || !today) return;

    const ok = await confirm({
      title: T.deleteLessonConfirm.title,
      message: T.deleteLessonConfirm.message(t.dates.short(currentLesson.date.toDate())),
      description: T.deleteLessonConfirm.description,
      confirmLabel: t.common.delete,
    });
    if (!ok) return;

    // Today stays listed (empty); otherwise move to the newer neighbour
    const deletingToday = currentLesson.id === today.id;
    const neighbour = lessons[currentLessonIndex - 1] ?? lessons[currentLessonIndex + 1];
    setSelectedLessonId(deletingToday ? today.id : (neighbour?.id ?? today.id));

    try {
      await lessonService.delete(currentLesson.id);
    } catch (error) {
      reportError(error, 'Error deleting lesson');
      toast.error(T.lessonDeleteError);
    }
  };

  if (loading) return <Spinner className="py-12" />;

  if (!journal || !journalId) {
    const canRetry = journalStatus === 'unavailable' || journalStatus === 'error';
    return (
      <div className="text-center py-12 px-4">
        <p className="text-red-600 font-medium">{canRetry ? T.loadFailed : T.notFound}</p>
        {canRetry && (
          <>
            <p className="text-sm text-gray-600 mt-2">{T.checkConnection}</p>
            <Button onClick={retry} className="mt-4">
              {t.common.retry}
            </Button>
          </>
        )}
        <div className="mt-4">
          <button onClick={() => navigate('/dashboard')} className="text-sm text-indigo-600 hover:underline">
            {t.common.home}
          </button>
        </div>
      </div>
    );
  }

  const goBack = () => navigate('/dashboard');
  const goToSettings = () => navigate(`/classes/${journal.classId}/settings?journal=${journalId}`);
  const absentCount = students.filter(s => !(attendance.get(s.id) ?? true)).length;

  return (
    <div className="flex flex-col md:flex-row h-screen md:h-[calc(100vh-4rem)] print:block print:h-auto">
      {/* Mobile header */}
      <div className="md:hidden print:hidden flex items-center gap-2 px-3 py-2 bg-white border-b border-gray-200">
        <IconButton label={t.common.back} onClick={goBack} className="hover:bg-gray-100 -ml-2">
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </IconButton>
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-semibold text-gray-900 truncate">{className}</h2>
          <p className="text-xs text-gray-600 truncate">{journal.name}</p>
        </div>
        <IconButton label={T.settings} onClick={goToSettings} className="hover:bg-gray-100 text-gray-600">
          <Settings className="w-5 h-5" aria-hidden="true" />
        </IconButton>
      </div>

      <JournalSidebar
        className={className}
        journalName={journal.name}
        students={students}
        attendance={attendance}
        grades={grades}
        editing={editing}
        onBack={goBack}
        onSettings={goToSettings}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden print:overflow-visible">
        <LessonToolbar />

        <div className="flex-1 overflow-y-auto print:overflow-visible">
          <div className="p-3 md:p-6 print:p-0">
            {currentLesson && (
              <LessonNavigator
                date={currentLesson.date}
                hasOlder={currentLessonIndex < lessons.length - 1}
                hasNewer={currentLessonIndex > 0}
                onOlder={() => setSelectedLessonId(lessons[currentLessonIndex + 1].id)}
                onNewer={() => setSelectedLessonId(lessons[currentLessonIndex - 1].id)}
                onDelete={handleDeleteLesson}
              />
            )}

            <div className="border-b border-gray-200 mb-3 md:mb-6 print:hidden">
              <Tabs
                id="journal"
                tabs={TABS}
                active={activeTab}
                onChange={setActiveTab}
                className="overflow-x-auto gap-1 md:gap-8 pb-px -mb-px scrollbar-hide"
                tabClassName="py-2 md:py-4 px-3 md:px-1 text-xs md:text-sm"
              />
            </div>

            {/* Panels stay mounted (hidden) so each tool keeps its state; lesson tools
                are keyed by lesson so each lesson keeps its own session state. */}
            {currentLesson && (
              <>
                <TabPanel id="journal" tabKey="randomizer" active={activeTab === 'randomizer'}>
                  <RandomizerTab
                    key={currentLesson.id}
                    journalId={journalId}
                    lessonId={currentLesson.id}
                    students={students}
                    attendance={attendance}
                    isBoard={isBoard}
                    onRemotePick={() => setActiveTab('randomizer')}
                  />
                </TabPanel>
                <TabPanel id="journal" tabKey="seating" active={activeTab === 'seating'}>
                  <SeatingTab
                    journalId={journalId}
                    classId={journal.classId}
                    students={students}
                    attendance={attendance}
                  />
                </TabPanel>
                <TabPanel id="journal" tabKey="group" active={activeTab === 'group'}>
                  <GroupsTab
                    key={currentLesson.id}
                    journalId={journalId}
                    lessonId={currentLesson.id}
                    classId={journal.classId}
                    students={students}
                    attendance={attendance}
                  />
                </TabPanel>
              </>
            )}
            <TabPanel id="journal" tabKey="allGrades" active={activeTab === 'allGrades'}>
              <GradesTab
                students={students}
                lessons={lessons}
                records={records}
                title={`${className} · ${journal.name}`}
              />
            </TabPanel>
          </div>
        </div>
      </div>

      {/* Mobile bottom bar */}
      <div className="md:hidden print:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-lg z-30">
        <button
          type="button"
          onClick={() => setShowBottomSheet(true)}
          aria-haspopup="dialog"
          className="w-full min-h-11 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-gray-700 active:bg-gray-50"
        >
          <Users className="w-5 h-5" aria-hidden="true" />
          <span>{T.students(students.length)}</span>
          {absentCount > 0 && (
            <span className="bg-red-100 text-red-700 text-xs font-medium px-1.5 py-0.5 rounded-full">
              -{absentCount}
            </span>
          )}
          <ChevronUp className="w-4 h-4 text-gray-400" aria-hidden="true" />
        </button>
      </div>

      <StudentBottomSheet
        isOpen={showBottomSheet}
        onClose={() => setShowBottomSheet(false)}
        students={students}
        attendance={attendance}
        grades={grades}
        editing={editing}
      />
    </div>
  );
};
