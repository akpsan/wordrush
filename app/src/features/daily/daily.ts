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

/** Keep the first result of the day: replays don't replace it. Returns the result kept. */
export function recordDaily(result: DailyResult): DailyResult {
  const kept = loadDailyResult(result.day);
  if (kept) return kept;
  save(KEY, result);
  return result;
}
