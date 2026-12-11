import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { ChevronRight, EyeOff, Shuffle, X } from 'lucide-react';
import type { RandomizerPlan, RandomizerState } from '@/types/remote.types';
import type { Student } from '@/types/student.types';
import { useJournalData } from '@/hooks/useJournalData';
import { useLiveDoc } from '@/hooks/useLive';
import { randomizerService } from '@/services/randomizerService';
import { reportError } from '@/services/monitoring';
import { COLLECTIONS } from '@/utils/firestore';
import { dateKey } from '@/utils/ids';
import { EMPTY_RECORDS } from '@/utils/journalRecords';
import {
  DEFAULT_RANDOMIZER,
  availableIds,
  pickStatus,
  schedulePick,
  unschedulePick,
  upcomingPicks,
  upcomingSlots,
  type RandomizerFields,
} from '@/utils/randomizerPick';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Spinner } from '@/components/ui/Spinner';
import { t } from '@/i18n';
import { SlotPickerDialog } from './SlotPickerDialog';
import { StudentPlanDialog } from './StudentPlanDialog';

const T = t.remote;

/** How many upcoming draws the teacher can plan. */
const PLAN_SLOTS = 4;

const TAB_LABELS: Record<string, string> = {
  randomizer: t.journal.tabs.randomizer,
  seating: t.journal.tabs.seating,
  group: t.journal.tabs.groups,
  allGrades: t.journal.tabs.allGrades,
};

const fullName = (s: Student) => `${s.lastName} ${s.firstName}`;

interface RemoteRandomizerProps {
  journalId: string;
  lessonId: string;
  boardTab: string | null;
  online: boolean;
}

export const RemoteRandomizer = ({ journalId, lessonId, boardTab, online }: RemoteRandomizerProps) => {
  const { journal, className, students, records, loading } = useJournalData(journalId);
  const stateDoc = useLiveDoc<RandomizerState>(COLLECTIONS.RANDOMIZER_STATES, lessonId);
  const planDoc = useLiveDoc<RandomizerPlan>(COLLECTIONS.RANDOMIZER_PLANS, lessonId);
  const [openStudentId, setOpenStudentId] = useState<string | null>(null);
  const [openSlot, setOpenSlot] = useState<number | null>(null);
  const [todayKey] = useState(() => dateKey(new Date()));

  const state: RandomizerFields = stateDoc.data ?? DEFAULT_RANDOMIZER;
  const plan = planDoc.data;
  const { attendance } = records.get(lessonId) ?? EMPTY_RECORDS;
  const isPresent = (id: string) => attendance.get(id) ?? true;

  const byId = useMemo(() => new Map(students.map(s => [s.id, s])), [students]);
  const presentIds = students.filter(s => isPresent(s.id)).map(s => s.id);
  const available = availableIds(presentIds, state);
  const slots = upcomingSlots(plan?.picks, state.pickCount, PLAN_SLOTS);
  const upcoming = upcomingPicks(plan?.picks, state.pickCount);
  const slotOf = (id: string) => {
    const entry = upcoming.find(p => p.studentId === id);
    return entry ? entry.atPick - state.pickCount : null;
  };
  const statusOf = (id: string) => pickStatus(id, isPresent(id), state, plan);

  const failed = (message: string) => (error: unknown) => {
    reportError(error, 'Remote control write failed');
    toast.error(message);
  };

  const setSlot = (studentId: string, slot: number | null) => {
    const picks =
      slot === null
        ? unschedulePick(plan?.picks, state.pickCount, studentId)
        : schedulePick(plan?.picks, state.pickCount, studentId, slot);
    randomizerService.setPicks(journalId, lessonId, picks).catch(failed(T.saveError));
  };

  const setHidden = (studentId: string, hidden: boolean) => {
    randomizerService.setHidden(journalId, lessonId, studentId, hidden).catch(failed(T.saveError));
  };

  const requestPick = () => {
    randomizerService.requestPick(journalId, lessonId).catch(failed(T.requestError));
  };

  if (loading) return <Spinner className="py-12" />;

  const lessonDay = lessonId.slice(journalId.length + 1);
  const [y, m, d] = lessonDay.split('-').map(Number);
  const selected = state.selectedStudents.map(id => byId.get(id)).filter((s): s is Student => Boolean(s));
  const openStudent = openStudentId ? byId.get(openStudentId) : undefined;

  return (
    <div className="max-w-md mx-auto px-4 py-4 space-y-4">
      {/* What the board shows */}
      <section className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-gray-900 truncate">{className}</h1>
            <p className="text-sm text-gray-600 truncate">{journal?.name}</p>
            {lessonDay !== todayKey && (
              <p className="text-sm text-gray-600">{T.lessonDate(t.dates.short(new Date(y, m - 1, d)))}</p>
            )}
          </div>
          <span
            className={`flex-shrink-0 inline-flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded-full ${
              online ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${online ? 'bg-green-600' : 'bg-gray-500'}`} aria-hidden="true" />
            {online ? T.online : T.offline}
          </span>
        </div>
        {!online && <p className="mt-2 text-sm text-gray-600">{T.offlineHint}</p>}
        {boardTab && boardTab !== 'randomizer' && TAB_LABELS[boardTab] && (
          <p className="mt-2 text-sm text-gray-600">{T.boardTab(TAB_LABELS[boardTab])}</p>
        )}

        <div className="mt-4 rounded-lg bg-green-50 border border-green-200 px-3 py-2" aria-live="polite">
          <p className="text-xs font-medium text-green-800">{T.onBoard}</p>
          <p className="text-lg font-bold text-green-900">
            {selected.length > 0 ? selected.map(fullName).join(' · ') : T.nobodyPicked}
          </p>
        </div>

        <Button size="lg" className="w-full mt-4" onClick={requestPick} disabled={available.length === 0}>
          <Shuffle className="w-5 h-5" aria-hidden="true" />
          {T.pick}
        </Button>
        <p className="mt-2 text-xs text-gray-600 text-center">
          {state.mode === 'two' ? T.modeTwo : T.modeOne} · {T.available(available.length, presentIds.length)}
        </p>
      </section>

      {/* The hidden plan */}
      <section className="bg-white rounded-lg border border-gray-200 p-4">
        <h2 className="text-base font-semibold text-gray-900">{T.plan}</h2>
        <p className="text-xs text-gray-600 mt-1">{T.planHint}</p>
        <ol className="mt-3 divide-y divide-gray-100">
          {slots.map((studentId, i) => {
            const student = studentId ? byId.get(studentId) : undefined;
            const status = studentId ? statusOf(studentId) : 'available';
            return (
              <li key={i} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setOpenSlot(i + 1)}
                  aria-haspopup="dialog"
                  className="flex-1 min-w-0 min-h-11 flex items-center gap-3 py-1 -ml-2 pl-2 rounded-md text-left active:bg-gray-50"
                >
                  <span className="w-20 flex-shrink-0 text-sm font-medium text-indigo-700">{T.slot(i + 1)}</span>
                  {student ? (
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm text-gray-900 truncate">{fullName(student)}</span>
                      {status !== 'available' && <span className="block text-xs text-red-700">{T.status[status]}</span>}
                    </span>
                  ) : (
                    <span className="flex-1 text-sm text-gray-500">{T.random}</span>
                  )}
                  <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" aria-hidden="true" />
                </button>
                {student && (
                  <IconButton
                    label={T.removeFromPlan(fullName(student))}
                    onClick={() => setSlot(student.id, null)}
                    className="text-gray-500 hover:bg-gray-100"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </IconButton>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {/* Students */}
      <section className="bg-white rounded-lg border border-gray-200 p-4">
        <h2 className="text-base font-semibold text-gray-900 mb-2">{T.students}</h2>
        <ul className="divide-y divide-gray-100">
          {students.map(student => {
            const status = statusOf(student.id);
            const slot = slotOf(student.id);
            const dimmed = status === 'absent' || status === 'excluded' || status === 'picked';
            return (
              <li key={student.id}>
                <button
                  type="button"
                  onClick={() => setOpenStudentId(student.id)}
                  aria-haspopup="dialog"
                  className="w-full min-h-11 flex items-center gap-2 py-2 text-left active:bg-gray-50"
                >
                  <span className={`flex-1 min-w-0 truncate text-sm ${dimmed ? 'text-gray-500' : 'text-gray-900'}`}>
                    {fullName(student)}
                  </span>
                  {status === 'hidden' && <EyeOff className="w-4 h-4 text-gray-500" aria-hidden="true" />}
                  {status !== 'available' && <span className="text-xs text-gray-600">{T.status[status]}</span>}
                  {slot !== null && slot <= PLAN_SLOTS && (
                    <span className="text-xs font-medium bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full">
                      {T.slot(slot)}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {openStudent && (
        <StudentPlanDialog
          student={openStudent}
          name={fullName(openStudent)}
          slot={slotOf(openStudent.id)}
          slotCount={PLAN_SLOTS}
          status={statusOf(openStudent.id)}
          hidden={Boolean(plan?.hidden?.includes(openStudent.id))}
          onSlot={slot => {
            setSlot(openStudent.id, slot);
            setOpenStudentId(null);
          }}
          onHidden={hidden => setHidden(openStudent.id, hidden)}
          onClose={() => setOpenStudentId(null)}
        />
      )}

      {openSlot !== null && (
        <SlotPickerDialog
          slot={openSlot}
          currentId={slots[openSlot - 1]}
          candidates={students.map(s => ({
            id: s.id,
            name: fullName(s),
            status: statusOf(s.id),
            plannedSlot: slotOf(s.id),
          }))}
          onPick={studentId => {
            setSlot(studentId, openSlot);
            setOpenSlot(null);
          }}
          onClear={() => {
            const current = slots[openSlot - 1];
            if (current) setSlot(current, null);
            setOpenSlot(null);
          }}
          onClose={() => setOpenSlot(null)}
        />
      )}
    </div>
  );
};
