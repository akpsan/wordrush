/**
 * Today's game: the same vs-AI game for everyone on a given day, and this device's first result
 * of the day. The AI's choices are seeded (match seed plus turn), so the same seed and the same
 * words give the same replies on every device. Pure helpers plus storage; no UI.
 */

import type { Level } from '../../ai';
import { load, save } from '../../platform/storage';
import type { Match } from '../game';

/**
 * Today's opponent: Pip (Easy), moving first. Measured 2026-12-06 over 30 days of daily seeds: a careful
 * newcomer wins 52% and a random-word newcomer 60%; against Juno (Medium) it was 30% and 18% (docs/product.md).
 */
export const DAILY_LEVEL: Level = 'easy';

/** The local calendar day, e.g. "2026-12-04". A new game starts at the player's midnight. */
export function dailyKey(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** A seed from the day (FNV-1a hash), the same on every device. */
export function dailySeed(day: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < day.length; i++) {
    h ^= day.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) % 2 ** 31;
}

/** The day's game. The AI goes first, so everyone starts from the same word. */
export const dailyMatch = (day: string): Match => ({ mode: 'ai', level: DAILY_LEVEL, human: 1, first: 'ai', seed: dailySeed(day), daily: day });

/** How the first game of the day went. Giving up counts as a loss. */
export interface DailyResult {
  readonly day: string;
  readonly won: boolean;
  /** Words the person played. */
  readonly words: number;
}

const KEY = 'daily';

/** This device's result for that day, or null if it hasn't been played (or finished) yet. */
export function loadDailyResult(day: string): DailyResult | null {
  const r = load<Partial<DailyResult> | null>(KEY, null);
  if (!r || r.day !== day || typeof r.won !== 'boolean' || typeof r.words !== 'number') return null;
  return { day, won: r.won, words: r.words };
}

/** Keep the first result of the day: replays don't replace it. The first one also extends the streak. */
export function recordDaily(result: DailyResult): DailyResult {
  const kept = loadDailyResult(result.day);
  if (kept) return kept;
  save(KEY, result);
  save(STREAK_KEY, nextStreak(loadStreak(), result.day));
  return result;
}

/**
 * Days in a row with today's game played (won or lost). One missed day pauses the streak instead of
 * ending it, at most once a week: a low bar and a safety valve, so a streak motivates without nagging.
 */
export interface DailyStreak {
  /** The last day played. */
  readonly last: string;
  /** Days played in this streak. */
  readonly count: number;
  /** The day a missed day was last forgiven. */
  readonly paused?: string;
}

const STREAK_KEY = 'dailyStreak';
const DAY_MS = 86_400_000;

/** Days since 1970 for a day key, so gaps between days are plain subtraction. */
const dayNumber = (day: string): number => {
  const [y, m, d] = day.split('-').map(Number);
  return Math.round(Date.UTC(y!, m! - 1, d!) / DAY_MS);
};

/** A missed day may be forgiven on `day` if none was forgiven in the week before. */
const canPause = (s: DailyStreak, day: string): boolean => !s.paused || dayNumber(day) - dayNumber(s.paused) >= 7;

/** The streak after playing on `day`. */
export function nextStreak(prev: DailyStreak | null, day: string): DailyStreak {
  if (!prev) return { last: day, count: 1 };
  const gap = dayNumber(day) - dayNumber(prev.last);
  if (gap <= 0) return prev;
  if (gap === 1) return { ...prev, last: day, count: prev.count + 1 };
  if (gap === 2 && canPause(prev, day)) return { last: day, count: prev.count + 1, paused: day };
  return { last: day, count: 1 };
}

/** The streak to show on `today`: still alive if played today or yesterday, or one forgivable day ago. */
export function streakOn(s: DailyStreak | null, today: string): number {
  if (!s) return 0;
  const gap = dayNumber(today) - dayNumber(s.last);
  if (gap <= 1) return s.count;
  if (gap === 2 && canPause(s, today)) return s.count;
  return 0;
}

export function loadStreak(): DailyStreak | null {
  const s = load<Partial<DailyStreak> | null>(STREAK_KEY, null);
  if (!s || typeof s.last !== 'string' || typeof s.count !== 'number' || s.count < 1) return null;
  return { last: s.last, count: s.count, ...(typeof s.paused === 'string' ? { paused: s.paused } : {}) };
}
