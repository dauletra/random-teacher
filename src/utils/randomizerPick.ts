import type { PlannedPick, RandomizerPlan, RandomizerState } from '@/types/remote.types';

/**
 * Pure rules of the randomizer, shared by the board (which draws) and the phone
 * (which plans). The plan is hidden: the board never shows it, it only changes
 * who the draw lands on.
 */

export type RandomizerFields = Pick<
  RandomizerState,
  'mode' | 'removeAfterPick' | 'excludedStudents' | 'pickedStudents' | 'selectedStudents' | 'pickCount'
>;

export const DEFAULT_RANDOMIZER: RandomizerFields = {
  mode: 'one',
  removeAfterPick: true,
  excludedStudents: [],
  pickedStudents: [],
  selectedStudents: [],
  pickCount: 0,
};

export type PlanFields = Pick<RandomizerPlan, 'picks' | 'hidden'>;

/** Present students the next draw may land on, as the board shows them (hidden ones included). */
export const availableIds = (presentIds: string[], state: RandomizerFields): string[] => {
  const excluded = new Set(state.excludedStudents);
  const picked = new Set(state.removeAfterPick ? state.pickedStudents : []);
  return presentIds.filter(id => !excluded.has(id) && !picked.has(id));
};

/**
 * Who draw number `pickNumber` lands on, or null if nobody can be drawn.
 * - the student planned for this number, if they can be drawn;
 * - otherwise a random one, skipping hidden students and students planned for a
 *   later number (so they are not used up before their turn), unless nobody else is left.
 */
export const chooseWinner = (
  pool: string[],
  plan: PlanFields | null | undefined,
  pickNumber: number,
  random: () => number = Math.random,
): string | null => {
  const hidden = new Set(plan?.hidden ?? []);
  const candidates = pool.filter(id => !hidden.has(id));
  if (candidates.length === 0) return null;

  const picks = plan?.picks ?? [];
  const planned = picks.find(p => p.atPick === pickNumber);
  if (planned && candidates.includes(planned.studentId)) return planned.studentId;

  const reserved = new Set(picks.filter(p => p.atPick > pickNumber).map(p => p.studentId));
  const free = candidates.filter(id => !reserved.has(id));
  const from = free.length > 0 ? free : candidates;
  return from[Math.floor(random() * from.length)];
};

/** Plan entries still ahead of the board. */
export const upcomingPicks = (picks: PlannedPick[] | undefined, pickCount: number): PlannedPick[] =>
  (picks ?? []).filter(p => p.atPick > pickCount).sort((a, b) => a.atPick - b.atPick);

/**
 * The next `count` draws: for each, the planned student or null (random).
 * Index 0 is the very next draw.
 */
export const upcomingSlots = (picks: PlannedPick[] | undefined, pickCount: number, count: number): (string | null)[] =>
  Array.from({ length: count }, (_, i) => picks?.find(p => p.atPick === pickCount + 1 + i)?.studentId ?? null);

/**
 * Plans `studentId` for the draw `slot` positions ahead (1 = the next one).
 * A student has one slot at most and a slot one student; passed entries are dropped.
 */
export const schedulePick = (
  picks: PlannedPick[] | undefined,
  pickCount: number,
  studentId: string,
  slot: number,
): PlannedPick[] => {
  const atPick = pickCount + slot;
  const kept = upcomingPicks(picks, pickCount).filter(p => p.studentId !== studentId && p.atPick !== atPick);
  return [...kept, { studentId, atPick }].sort((a, b) => a.atPick - b.atPick);
};

/** Removes the student from the plan; passed entries are dropped too. */
export const unschedulePick = (picks: PlannedPick[] | undefined, pickCount: number, studentId: string): PlannedPick[] =>
  upcomingPicks(picks, pickCount).filter(p => p.studentId !== studentId);

export type PickStatus = 'available' | 'absent' | 'excluded' | 'picked' | 'hidden';

/** Why a student can or cannot be drawn right now (shown on the phone only). */
export const pickStatus = (
  studentId: string,
  isPresent: boolean,
  state: RandomizerFields,
  plan: PlanFields | null | undefined,
): PickStatus => {
  if (!isPresent) return 'absent';
  if (state.excludedStudents.includes(studentId)) return 'excluded';
  if (state.removeAfterPick && state.pickedStudents.includes(studentId)) return 'picked';
  if (plan?.hidden?.includes(studentId)) return 'hidden';
  return 'available';
};
