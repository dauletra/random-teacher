import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RANDOMIZER,
  availableIds,
  chooseWinner,
  pickStatus,
  schedulePick,
  unschedulePick,
  upcomingSlots,
} from './randomizerPick';

const POOL = ['a', 'b', 'c', 'd', 'e'];
const RUNS = 500;

/** Draws many times and returns every student that came up. */
const drawn = (...args: Parameters<typeof chooseWinner>) => {
  const seen = new Set<string | null>();
  for (let i = 0; i < RUNS; i++) seen.add(chooseWinner(...args));
  return seen;
};

describe('availableIds', () => {
  it('skips excluded students and, with "do not repeat", picked ones', () => {
    const state = { ...DEFAULT_RANDOMIZER, excludedStudents: ['b'], pickedStudents: ['c'] };
    expect(availableIds(POOL, state)).toEqual(['a', 'd', 'e']);
    expect(availableIds(POOL, { ...state, removeAfterPick: false })).toEqual(['a', 'c', 'd', 'e']);
  });
});

describe('chooseWinner', () => {
  it('without a plan draws from the whole pool', () => {
    expect(drawn(POOL, null, 1)).toEqual(new Set(POOL));
    expect(chooseWinner([], null, 1)).toBeNull();
  });

  it('lands on the student planned for this draw', () => {
    const plan = { picks: [{ studentId: 'd', atPick: 3 }] };
    expect(drawn(POOL, plan, 3)).toEqual(new Set(['d']));
  });

  it('keeps a student planned for later out of earlier draws', () => {
    const plan = { picks: [{ studentId: 'd', atPick: 3 }] };
    for (const pickNumber of [1, 2]) {
      expect(drawn(POOL, plan, pickNumber)).toEqual(new Set(['a', 'b', 'c', 'e']));
    }
  });

  it('draws randomly when the planned student cannot be drawn', () => {
    const plan = { picks: [{ studentId: 'z', atPick: 1 }] };
    expect(drawn(POOL, plan, 1)).toEqual(new Set(POOL));
  });

  it('never draws hidden students, even when planned', () => {
    const plan = { picks: [{ studentId: 'a', atPick: 1 }], hidden: ['a', 'b'] };
    expect(drawn(POOL, plan, 1)).toEqual(new Set(['c', 'd', 'e']));
    expect(chooseWinner(['a', 'b'], plan, 1)).toBeNull();
  });

  it('uses reserved students when nobody else is left', () => {
    const plan = { picks: [{ studentId: 'a', atPick: 5 }] };
    expect(drawn(['a'], plan, 1)).toEqual(new Set(['a']));
  });

  it('ignores entries already passed', () => {
    const plan = { picks: [{ studentId: 'a', atPick: 1 }] };
    expect(drawn(POOL, plan, 2)).toEqual(new Set(POOL));
  });
});

describe('plan editing', () => {
  it('schedules relative to the draws made so far', () => {
    expect(schedulePick([], 4, 'a', 1)).toEqual([{ studentId: 'a', atPick: 5 }]);
    expect(schedulePick([], 4, 'a', 3)).toEqual([{ studentId: 'a', atPick: 7 }]);
  });

  it('a student keeps one slot and a slot keeps one student', () => {
    let picks = schedulePick([], 0, 'a', 1);
    picks = schedulePick(picks, 0, 'b', 2);
    picks = schedulePick(picks, 0, 'a', 3);
    expect(picks).toEqual([
      { studentId: 'b', atPick: 2 },
      { studentId: 'a', atPick: 3 },
    ]);
    picks = schedulePick(picks, 0, 'c', 2);
    expect(picks).toEqual([
      { studentId: 'c', atPick: 2 },
      { studentId: 'a', atPick: 3 },
    ]);
  });

  it('drops passed entries on every change', () => {
    const picks = [
      { studentId: 'a', atPick: 1 },
      { studentId: 'b', atPick: 4 },
    ];
    expect(schedulePick(picks, 2, 'c', 1)).toEqual([
      { studentId: 'c', atPick: 3 },
      { studentId: 'b', atPick: 4 },
    ]);
    expect(unschedulePick(picks, 2, 'b')).toEqual([]);
  });

  it('lists the next draws with their planned students', () => {
    const picks = [
      { studentId: 'a', atPick: 1 },
      { studentId: 'b', atPick: 4 },
    ];
    expect(upcomingSlots(picks, 2, 3)).toEqual([null, 'b', null]);
  });
});

describe('pickStatus', () => {
  it('explains why a student cannot be drawn', () => {
    const state = { ...DEFAULT_RANDOMIZER, excludedStudents: ['b'], pickedStudents: ['c'] };
    const plan = { hidden: ['d'] };
    expect(pickStatus('a', false, state, plan)).toBe('absent');
    expect(pickStatus('b', true, state, plan)).toBe('excluded');
    expect(pickStatus('c', true, state, plan)).toBe('picked');
    expect(pickStatus('d', true, state, plan)).toBe('hidden');
    expect(pickStatus('e', true, state, plan)).toBe('available');
  });
});
