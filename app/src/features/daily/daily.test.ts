import { beforeEach, expect, it } from 'vitest';
import { dailyKey, dailyMatch, dailySeed, loadDailyResult, recordDaily } from './daily';

beforeEach(() => {
  const store = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  } as Storage;
});

it('names the local day and seeds the same game for everyone that day', () => {
  expect(dailyKey(new Date(2026, 11, 4, 23, 59))).toBe('2026-12-04');
  expect(dailySeed('2026-12-04')).toBe(dailySeed('2026-12-04'));
  expect(dailySeed('2026-12-04')).not.toBe(dailySeed('2026-12-05'));
  expect(dailyMatch('2026-12-04')).toEqual({ mode: 'ai', level: 'medium', human: 1, first: 'ai', seed: dailySeed('2026-12-04'), daily: '2026-12-04' });
});

it('keeps the first result of the day, and only for that day', () => {
  expect(loadDailyResult('2026-12-04')).toBeNull();
  recordDaily({ day: '2026-12-04', won: false, words: 3 });
  expect(recordDaily({ day: '2026-12-04', won: true, words: 7 })).toEqual({ day: '2026-12-04', won: false, words: 3 });
  expect(loadDailyResult('2026-12-04')).toEqual({ day: '2026-12-04', won: false, words: 3 });
  expect(loadDailyResult('2026-12-05')).toBeNull();
});
