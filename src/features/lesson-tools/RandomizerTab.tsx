import React, { useState, useMemo, useEffect, useEffectEvent, useRef } from 'react';
import toast from 'react-hot-toast';
import type { Student } from '@/types/student.types';
import type { RandomizerPlan } from '@/types/remote.types';
import { usePresentStudents } from '@/hooks/usePresentStudents';
import { useLiveDoc } from '@/hooks/useLive';
import { sleep } from '@/utils/async';
import { COLLECTIONS } from '@/utils/firestore';
import { DEFAULT_RANDOMIZER, availableIds, chooseWinner } from '@/utils/randomizerPick';
import { t } from '@/i18n';
import { reportError } from '@/services/monitoring';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useRandomizerState } from './useRandomizerState';

const T = t.randomizer;

const SPIN_STEP_MS = 120;
const WINNER_PAUSE_MS = 1000;
const ANIMATION_CANCELLED = new Error('Randomizer animation cancelled');

interface RandomizerTabProps {
  journalId: string;
  lessonId: string;
  students: Student[];
  attendance: Map<string, boolean>;
  /** This browser tab is the teacher's board: it answers pick requests from the phone. */
  isBoard?: boolean;
  /** Called before a pick requested from the phone, to bring the randomizer to the front. */
  onRemotePick?: () => void;
}

export const RandomizerTab: React.FC<RandomizerTabProps> = ({
  journalId,
  lessonId,
  students,
  attendance,
  isBoard = false,
  onRemotePick,
}) => {
  // Stored in Firestore so the teacher's phone sees it; null until loaded
  const { state, update } = useRandomizerState(journalId, lessonId);
  const savedState = state ?? DEFAULT_RANDOMIZER;

  // The teacher's hidden plan: used to choose the winner, never shown here
  const plan = useLiveDoc<RandomizerPlan>(COLLECTIONS.RANDOMIZER_PLANS, lessonId);

  // Local UI state (not persisted)
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  // A pick lasts a few seconds. When the tab unmounts (another lesson or
  // journal) the animation stops instead of finishing into stale state.
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const step = async (ms: number) => {
    await sleep(ms);
    if (!mountedRef.current) throw ANIMATION_CANCELLED;
  };

  const presentStudents = usePresentStudents(students, attendance);

  const mode = savedState.mode;
  const setMode = (newMode: 'one' | 'two') => {
    update(prev => ({ ...prev, mode: newMode }));
  };

  const removeAfterPick = savedState.removeAfterPick;
  // Turning "do not repeat" on also retires the students picked right now
  const setRemoveAfterPick = (value: boolean) => {
    update(prev => ({
      ...prev,
      removeAfterPick: value,
      pickedStudents: value ? [...new Set([...prev.pickedStudents, ...prev.selectedStudents])] : prev.pickedStudents,
    }));
  };

  const excludedStudents = useMemo(() => new Set(savedState.excludedStudents), [savedState.excludedStudents]);
  const pickedStudents = useMemo(() => new Set(savedState.pickedStudents), [savedState.pickedStudents]);

  const selectedStudents = useMemo(() => {
    return savedState.selectedStudents.map(id => students.find(s => s.id === id)).filter(Boolean) as Student[];
  }, [savedState.selectedStudents, students]);

  // Students the next pick can land on, as the class sees it
  const availableStudents = useMemo(() => {
    const ids = new Set(
      availableIds(
        presentStudents.map(s => s.id),
        savedState,
      ),
    );
    return presentStudents.filter(s => ids.has(s.id));
  }, [presentStudents, savedState]);

  // Who draw number `pickNumber` lands on: the plan decides, otherwise chance
  const draw = (pool: Student[], pickNumber: number): Student | null => {
    const id = chooseWinner(
      pool.map(s => s.id),
      plan.data,
      pickNumber,
    );
    return pool.find(s => s.id === id) ?? null;
  };

  // Flicker through the pool, then hold on the winner for a moment
  const spin = async (pool: Student[], winner: Student, iterations: number) => {
    for (let i = 0; i < iterations; i++) {
      setHighlightedId(pool[Math.floor(Math.random() * pool.length)].id);
      await step(SPIN_STEP_MS);
    }
    setHighlightedId(winner.id);
    await step(WINNER_PAUSE_MS);
  };

  const finishPick = (picked: Student[], pickCount: number) => {
    const ids = picked.map(s => s.id);
    update(prev => ({
      ...prev,
      selectedStudents: ids,
      pickedStudents: prev.removeAfterPick ? [...new Set([...prev.pickedStudents, ...ids])] : prev.pickedStudents,
      pickCount,
    }));
    setHighlightedId(null);
    setIsAnimating(false);
  };

  const runAnimation = async (pool: Student[], winners: Student[], firstPick: number) => {
    if (winners.length === 1) {
      await spin(pool, winners[0], 20);
      finishPick(winners, firstPick);
      return;
    }
    const [first, second] = winners;
    await spin(pool, first, 15);
    update(prev => ({ ...prev, selectedStudents: [first.id] }));
    setHighlightedId(null);
    await step(500);
    await spin(
      pool.filter(s => s.id !== first.id),
      second,
      15,
    );
    finishPick(winners, firstPick + 1);
  };

  const handleRandomPick = () => {
    const available = availableStudents;
    const firstPick = savedState.pickCount + 1;

    // Winners are chosen up front; the animation only shows the way there
    const first = draw(available, firstPick);
    if (!first) {
      toast.error(T.noneLeft);
      return;
    }
    const second =
      mode === 'two'
        ? draw(
            available.filter(s => s.id !== first.id),
            firstPick + 1,
          )
        : null;
    if (mode === 'two' && !second) {
      toast.error(T.notEnoughForTwo);
      return;
    }

    setIsAnimating(true);
    update(prev => ({ ...prev, selectedStudents: [] }));

    runAnimation(available, second ? [first, second] : [first], firstPick).catch(error => {
      if (error !== ANIMATION_CANCELLED) reportError(error, 'Randomizer animation failed');
    });
  };

  // A pick requested from the phone. Requests already there when the board
  // opened are old and ignored; only the board tab answers.
  const seenRequest = useRef<{ value: string | undefined } | null>(null);
  const pickRequest = plan.data?.pickRequest;
  const planLoaded = plan.status !== 'loading';
  const onPickRequest = useEffectEvent((request: string | undefined) => {
    if (seenRequest.current === null) {
      seenRequest.current = { value: request };
      return;
    }
    if (request === seenRequest.current.value) return;
    seenRequest.current = { value: request };
    if (!request || !isBoard || isAnimating || !state) return;
    onRemotePick?.();
    handleRandomPick();
  });
  useEffect(() => {
    if (planLoaded) onPickRequest(pickRequest);
  }, [planLoaded, pickRequest]);

  const toggleExcluded = (studentId: string) => {
    if (isAnimating) return;
    update(prev => ({
      ...prev,
      excludedStudents: prev.excludedStudents.includes(studentId)
        ? prev.excludedStudents.filter(id => id !== studentId)
        : [...prev.excludedStudents, studentId],
    }));
  };

  const handleReset = () => {
    update(prev => ({ ...prev, pickedStudents: [], selectedStudents: [] }));
  };

  const getStudentStatus = (studentId: string): 'available' | 'excluded' | 'picked' | 'selected' => {
    if (selectedStudents.some(s => s.id === studentId)) return 'selected';
    if (excludedStudents.has(studentId)) return 'excluded';
    if (removeAfterPick && pickedStudents.has(studentId)) return 'picked';
    return 'available';
  };

  if (!state) return <Spinner className="py-12" />;

  if (presentStudents.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 text-lg">{T.noPresent}</p>
          <p className="text-gray-500 text-sm mt-2">{T.noPresentHint}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Compact Control Panel */}
      <div className="flex flex-wrap items-center gap-2 md:gap-3 px-3 md:px-6 py-2 md:py-3 bg-white border-b border-gray-200">
        {/* Mode Selection */}
        <div className="flex gap-1 md:gap-2">
          <button
            onClick={() => setMode('one')}
            disabled={isAnimating}
            aria-pressed={mode === 'one'}
            className={`
              px-2 md:px-3 py-1.5 rounded-md text-xs md:text-sm font-medium transition-all
              ${
                mode === 'one'
                  ? 'bg-indigo-100 text-indigo-700 border border-indigo-300'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }
              ${isAnimating ? 'opacity-50 cursor-not-allowed' : ''}
            `}
          >
            {T.one}
          </button>
          <button
            onClick={() => setMode('two')}
            disabled={isAnimating}
            aria-pressed={mode === 'two'}
            className={`
              px-2 md:px-3 py-1.5 rounded-md text-xs md:text-sm font-medium transition-all
              ${
                mode === 'two'
                  ? 'bg-indigo-100 text-indigo-700 border border-indigo-300'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }
              ${isAnimating ? 'opacity-50 cursor-not-allowed' : ''}
            `}
          >
            {T.two}
          </button>
        </div>

        {/* Remove After Pick Option */}
        <label
          className="flex items-center gap-1.5 text-xs md:text-sm text-gray-700 cursor-pointer"
          title={T.removePickedTitle}
        >
          <input
            type="checkbox"
            checked={removeAfterPick}
            onChange={e => setRemoveAfterPick(e.target.checked)}
            disabled={isAnimating}
            className="h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
          />
          {T.removePicked}
        </label>

        {/* Divider - hidden on small screens */}
        <div className="hidden md:block h-6 w-px bg-gray-300" />

        {/* Action Buttons */}
        <Button
          onClick={handleRandomPick}
          disabled={isAnimating || availableStudents.length === 0}
          variant="primary"
          size="sm"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          {isAnimating ? T.picking : T.pick}
        </Button>

        <Button
          onClick={handleReset}
          title={T.resetTitle}
          disabled={isAnimating || pickedStudents.size === 0}
          variant="secondary"
          size="sm"
        >
          {T.reset}
        </Button>

        {/* Statistics */}
        <div className="ml-auto text-xs md:text-sm text-gray-600">
          <span className="font-medium">{availableStudents.length}</span>
          <span className="text-gray-500 mx-1">/</span>
          <span>{presentStudents.length}</span>
        </div>
      </div>

      {/* Result Display Area */}
      {selectedStudents.length > 0 && (
        <div
          aria-live="polite"
          className="px-3 md:px-6 py-3 md:py-4 bg-gradient-to-r from-green-50 to-emerald-50 border-b border-green-200"
        >
          <div className="flex items-center justify-center gap-4 md:gap-8">
            {selectedStudents.length === 1 ? (
              <div className="text-center">
                <p className="text-xs md:text-sm text-green-700 font-medium mb-1">{T.picked}</p>
                <p className="text-2xl md:text-4xl font-bold text-green-900">
                  {selectedStudents[0].firstName} {selectedStudents[0].lastName[0]}.
                </p>
              </div>
            ) : (
              <>
                <div className="text-center">
                  <p className="text-xs md:text-sm text-green-700 font-medium mb-1">{T.first}</p>
                  <p className="text-xl md:text-3xl font-bold text-green-900">
                    {selectedStudents[0].firstName} {selectedStudents[0].lastName[0]}.
                  </p>
                </div>
                <div className="text-3xl md:text-5xl font-bold text-green-400">VS</div>
                <div className="text-center">
                  <p className="text-xs md:text-sm text-green-700 font-medium mb-1">{T.second}</p>
                  <p className="text-xl md:text-3xl font-bold text-green-900">
                    {selectedStudents[1].firstName} {selectedStudents[1].lastName[0]}.
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Student Grid */}
      <div className="flex-1 overflow-y-auto p-3 md:p-6 bg-gray-50 pb-16 md:pb-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2 md:gap-3">
          {presentStudents.map(student => {
            const status = getStudentStatus(student.id);
            const isExcluded = excludedStudents.has(student.id);
            const isHighlighted = highlightedId === student.id;
            const isSelected = selectedStudents.some(s => s.id === student.id);

            return (
              <div
                key={student.id}
                className={`
                  relative p-3 md:p-4 rounded-lg border-2 transition-all duration-200
                  ${
                    isHighlighted
                      ? 'border-indigo-500 bg-indigo-50 shadow-lg ring-4 ring-indigo-200 scale-105'
                      : status === 'selected'
                        ? 'border-green-500 bg-green-100 ring-4 ring-green-200 shadow-xl'
                        : status === 'picked'
                          ? 'border-gray-400 bg-gray-100'
                          : status === 'excluded'
                            ? 'border-gray-200 bg-gray-50 opacity-60'
                            : 'border-gray-200 bg-white hover:border-indigo-300'
                  }
                `}
              >
                {/* Checkbox */}
                <input
                  type="checkbox"
                  checked={!isExcluded}
                  onChange={e => {
                    e.stopPropagation();
                    toggleExcluded(student.id);
                  }}
                  disabled={isAnimating}
                  aria-label={T.include(`${student.lastName} ${student.firstName}`)}
                  className="absolute top-2 left-2 h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-0 cursor-pointer disabled:cursor-not-allowed"
                />

                {/* Student Name */}
                <div className="text-center pt-3 md:pt-4">
                  <p
                    className={`font-bold text-sm md:text-lg whitespace-nowrap truncate ${
                      status === 'excluded' ? 'text-gray-400' : 'text-gray-900'
                    }`}
                  >
                    {student.firstName} {student.lastName[0]}.
                  </p>
                </div>

                {/* Status Indicator */}
                {isSelected && (
                  <div className="absolute top-1 right-1 md:top-2 md:right-2 text-green-600 font-bold text-xl md:text-2xl">
                    ✓
                  </div>
                )}

                {status === 'picked' && !isSelected && (
                  <div className="absolute top-1 right-1 md:top-2 md:right-2 text-gray-500 font-bold text-base md:text-lg">
                    ✓
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
