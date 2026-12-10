import { beforeEach, expect, it } from 'vitest';
import { dailyKey, dailyMatch, dailySeed, loadDailyResult, loadStreak, nextStreak, recordDaily, streakOn } from './daily';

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
  expect(dailyMatch('2026-12-04')).toEqual({ mode: 'ai', level: 'easy', human: 1, first: 'ai', seed: dailySeed('2026-12-04'), daily: '2026-12-04' });
});

it('keeps the first result of the day, and only for that day', () => {
  expect(loadDailyResult('2026-12-04')).toBeNull();
  recordDaily({ day: '2026-12-04', won: false, words: 3 });
  expect(recordDaily({ day: '2026-12-04', won: true, words: 7 })).toEqual({ day: '2026-12-04', won: false, words: 3 });
  expect(loadDailyResult('2026-12-04')).toEqual({ day: '2026-12-04', won: false, words: 3 });
  expect(loadDailyResult('2026-12-05')).toBeNull();
});

it('counts days in a row, forgives one missed day a week, and starts over after a longer gap', () => {
  let s = nextStreak(null, '2026-12-01');
  s = nextStreak(s, '2026-12-02');
  expect(s.count).toBe(2);
  expect(nextStreak(s, '2026-12-02')).toEqual(s); // a replay the same day changes nothing
  s = nextStreak(s, '2026-12-04'); // missed the 3rd: paused, not reset
  expect(s).toEqual({ last: '2026-12-04', count: 3, paused: '2026-12-04' });
  expect(nextStreak(s, '2026-12-06').count).toBe(1); // a second miss within the week ends it
  for (const day of ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09']) s = nextStreak(s, day);
  expect(s.count).toBe(8);
  expect(nextStreak(s, '2026-12-11').count).toBe(9); // a week after the last pause, a miss is forgiven again
  expect(nextStreak(s, '2026-12-12').count).toBe(1); // two missed days end it
});

it('shows the streak while it is alive, across month ends', () => {
  const s = nextStreak(nextStreak(null, '2026-11-30'), '2026-12-01');
  expect(streakOn(s, '2026-12-01')).toBe(2);
  expect(streakOn(s, '2026-12-02')).toBe(2); // not played yet today
  expect(streakOn(s, '2026-12-03')).toBe(2); // one missed day can still be forgiven
  expect(streakOn(s, '2026-12-04')).toBe(0);
  expect(streakOn(null, '2026-12-01')).toBe(0);
});

it('extends the stored streak only with the first result of the day', () => {
  recordDaily({ day: '2026-12-04', won: false, words: 3 });
  recordDaily({ day: '2026-12-04', won: true, words: 7 });
  recordDaily({ day: '2026-12-05', won: true, words: 6 });
  expect(loadStreak()).toEqual({ last: '2026-12-05', count: 2 });
});
