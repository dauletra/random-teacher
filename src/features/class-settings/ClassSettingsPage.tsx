import { useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useClass } from '@/hooks/useClass';
import { useClasses } from '@/hooks/useClasses';
import { useJournals } from '@/hooks/useJournals';
import { useStudents } from '@/hooks/useStudents';
import { useJournalMembers } from '@/hooks/useJournalMembers';
import { useConfirm } from '@/hooks/useConfirm';
import { classService } from '@/services/classService';
import { journalService } from '@/services/journalService';
import { studentService } from '@/services/studentService';
import { reportError } from '@/services/monitoring';
import { parseFullName } from '@/utils/studentNames';
import type { Journal } from '@/types/journal.types';
import type { Student } from '@/types/student.types';
import { Spinner } from '@/components/ui/Spinner';
import { Tabs, TabPanel } from '@/components/ui/Tabs';
import { t } from '@/i18n';
import { ClassHeader } from './ClassHeader';
import { ConflictsTab } from './ConflictsTab';
import { ImportStudentsModal } from './ImportStudentsModal';
import { JournalList } from './JournalList';
import { JournalMembers, StudentRoster } from './StudentRoster';

const T = t.classSettings;

type TabKey = 'students' | 'conflicts';
const TABS: { key: TabKey; label: string }[] = [
  { key: 'students', label: T.tabStudents },
  { key: 'conflicts', label: T.tabConflicts },
];

/** Writes are not awaited (offline they finish only when the network is back): errors become a toast. */
const fireAndReport = (write: Promise<unknown>, context: string, message: string) => {
  write.catch(error => {
    reportError(error, context);
    toast.error(message);
  });
};

export const ClassSettingsPage = () => {
  const { classId = '' } = useParams<{ classId: string }>();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const [searchParams] = useSearchParams();
  const { classes } = useClasses();
  const { classData, loading: classLoading } = useClass(classId);
  const { journals, loading: journalsLoading, createJournal, deleteJournal } = useJournals(classId);
  const { students, loading: studentsLoading } = useStudents(classId);
  const [pickedJournalId, setPickedJournalId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('students');
  const [showImport, setShowImport] = useState(false);

  const defaultJournal = journals.find(j => j.isDefault);

  // Derived, not synced in an effect: the picked journal while it exists,
  // otherwise the one from ?journal=, otherwise the default one
  const journalFromQuery = searchParams.get('journal');
  const selectedJournalId =
    [pickedJournalId, journalFromQuery].find(id => id && journals.some(j => j.id === id)) ??
    defaultJournal?.id ??
    journals[0]?.id ??
    null;
  const selectedJournal = journals.find(j => j.id === selectedJournalId);

  // Live membership of the selected journal: updates itself after add/remove
  const journalStudents = useJournalMembers(selectedJournalId);

  // Returns false when the name is not «Тегі Аты», so the field keeps its text
  const addStudent = (input: string) => {
    const name = parseFullName(input);
    if (!name) {
      toast.error(T.nameNeedsTwoWords);
      return false;
    }
    // Student and default-journal membership go in one batch
    fireAndReport(
      studentService.create(classId, name.firstName, name.lastName, defaultJournal?.id),
      'Error adding student',
      T.studentAddError,
    );
    return true;
  };

  const renameStudent = (studentId: string, input: string) => {
    const name = parseFullName(input);
    if (!name) {
      toast.error(T.nameNeedsTwoWords);
      return false;
    }
    fireAndReport(studentService.update(studentId, name), 'Error updating student', T.studentUpdateError);
    return true;
  };

  const deleteStudent = async (student: Student) => {
    const ok = await confirm({
      title: T.deleteStudentConfirm.title,
      message: T.deleteStudentConfirm.message(`${student.lastName} ${student.firstName}`),
      description: t.common.irreversible,
      confirmLabel: t.common.delete,
    });
    if (!ok) return;
    fireAndReport(studentService.delete(student.id, classId), 'Error deleting student', T.studentDeleteError);
  };

  const toggleMembership = (studentId: string) => {
    if (!selectedJournalId) return;
    const write = journalStudents.includes(studentId)
      ? journalService.removeStudent(selectedJournalId, studentId)
      : journalService.addStudent(selectedJournalId, studentId);
    fireAndReport(write, 'Error toggling student', T.membershipError);
  };

  const createNewJournal = async (name: string) => {
    try {
      await createJournal(name, false);
    } catch (error) {
      reportError(error, 'Error creating journal');
      toast.error(T.journalCreateError);
    }
  };

  const deleteExtraJournal = async (journal: Journal) => {
    if (journal.isDefault) {
      toast.error(T.cannotDeleteDefault);
      return;
    }
    const ok = await confirm({
      ...T.deleteJournalConfirm,
      description: t.common.irreversible,
      confirmLabel: t.common.delete,
    });
    if (!ok) return;

    if (selectedJournalId === journal.id) setPickedJournalId(null);
    try {
      await deleteJournal(journal.id);
    } catch (error) {
      reportError(error, 'Error deleting journal');
      toast.error(T.journalDeleteError);
    }
  };

  const renameClass = (name: string) => {
    fireAndReport(classService.update(classId, { name }), 'Error updating class name', T.renameError);
  };

  const deleteClass = async () => {
    const ok = await confirm({
      ...T.deleteClassConfirm,
      description: t.common.irreversible,
      confirmLabel: t.common.delete,
    });
    if (!ok) return;

    try {
      await classService.delete(classId);
      navigate('/dashboard');
    } catch (error) {
      reportError(error, 'Error deleting class');
      toast.error(T.classDeleteError);
    }
  };

  if (journalsLoading || studentsLoading || classLoading) return <Spinner className="py-12" />;

  return (
    <div className="max-w-6xl mx-auto">
      <ClassHeader
        classes={classes}
        classId={classId}
        name={classData?.name ?? ''}
        onRename={renameClass}
        onDelete={deleteClass}
      />

      <div className="mb-6 bg-white rounded-lg shadow border-b border-gray-200">
        <Tabs
          id="class-settings"
          tabs={TABS}
          active={activeTab}
          onChange={setActiveTab}
          tabClassName="py-4 px-6 text-sm"
        />
      </div>

      <TabPanel id="class-settings" tabKey="students" active={activeTab === 'students'}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <JournalList
              journals={journals}
              selectedId={selectedJournalId}
              onSelect={setPickedJournalId}
              onCreate={createNewJournal}
              onDelete={deleteExtraJournal}
            />
          </div>

          <section className="lg:col-span-2 bg-white rounded-lg shadow p-6" aria-labelledby="journal-students-heading">
            <h2 id="journal-students-heading" className="text-xl font-semibold mb-4">
              {selectedJournal?.name || T.journalFallbackName}
            </h2>
            {selectedJournal?.isDefault ? (
              <StudentRoster
                students={students}
                onAdd={addStudent}
                onRename={renameStudent}
                onDelete={deleteStudent}
                onImport={() => setShowImport(true)}
              />
            ) : (
              <JournalMembers students={students} memberIds={journalStudents} onToggle={toggleMembership} />
            )}
          </section>
        </div>
      </TabPanel>

      <TabPanel id="class-settings" tabKey="conflicts" active={activeTab === 'conflicts'}>
        <ConflictsTab classId={classId} students={students} />
      </TabPanel>

      <ImportStudentsModal
        isOpen={showImport}
        onClose={() => setShowImport(false)}
        classId={classId}
        defaultJournalId={defaultJournal?.id}
        existing={students}
      />
    </div>
  );
};
