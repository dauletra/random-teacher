// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSessionState } from './useSessionState';

const stored = (key: string) => {
  const raw = sessionStorage.getItem(key);
  return raw === null ? null : JSON.parse(raw);
};

describe('useSessionState', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts from the stored value, or the default', () => {
    sessionStorage.setItem('a', JSON.stringify(7));
    expect(renderHook(() => useSessionState('a', 0)).result.current[0]).toBe(7);
    expect(renderHook(() => useSessionState('b', 0)).result.current[0]).toBe(0);
  });

  it('writes after the debounce, not on every change', () => {
    const { result } = renderHook(() => useSessionState('a', 0, 500));
    act(() => result.current[1](1));
    act(() => result.current[1](prev => prev + 1));
    expect(result.current[0]).toBe(2);
    expect(stored('a')).toBeNull();
    act(() => vi.advanceTimersByTime(500));
    expect(stored('a')).toBe(2);
  });

  it('loads the new key on key change and saves the pending value under the old key', () => {
    sessionStorage.setItem('lesson-2', JSON.stringify('saved for lesson 2'));
    const { result, rerender } = renderHook(({ k }) => useSessionState(k, 'empty', 500), {
      initialProps: { k: 'lesson-1' },
    });
    act(() => result.current[1]('typed in lesson 1'));

    rerender({ k: 'lesson-2' });
    expect(result.current[0]).toBe('saved for lesson 2');
    // Flushed at once, under the key it was typed for
    expect(stored('lesson-1')).toBe('typed in lesson 1');
    expect(stored('lesson-2')).toBe('saved for lesson 2');

    rerender({ k: 'lesson-3' });
    expect(result.current[0]).toBe('empty');
  });

  it('flushes the pending value on unmount', () => {
    const { result, unmount } = renderHook(() => useSessionState('a', 0, 500));
    act(() => result.current[1](5));
    unmount();
    expect(stored('a')).toBe(5);
  });
});
