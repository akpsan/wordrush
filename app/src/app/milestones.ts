/**
 * Milestones: light goals a player reaches once (first win against each AI, first daily win, streaks).
 * The results say "New: …" the first time one is reached. Kept on this device with the other progress.
 */

import type { Level } from '../ai';
import { load, save } from '../platform/storage';

export type Milestone = 'streak-7' | 'streak-3' | 'daily-win' | 'win-hard' | 'win-medium' | 'win-easy';

/** Most notable first: when a game reaches several, the results name them in this order. */
const ORDER: readonly Milestone[] = ['streak-7', 'streak-3', 'daily-win', 'win-hard', 'win-medium', 'win-easy'];

/** What a finished vs-AI game did, as far as milestones care. */
export interface GameOutcome {
  readonly level: Level;
  readonly won: boolean;
  /** Wins against this level before this game (so a player who won before milestones existed isn't told "first win"). */
  readonly winsBefore: number;
  readonly daily: boolean;
  /** Today's streak after this game (0 when not a daily game). */
  readonly streak: number;
}

/** The milestones this game reaches for the first time, most notable first. */
export function newMilestones(earned: ReadonlySet<Milestone>, o: GameOutcome): Milestone[] {
  const reached = new Set<Milestone>();
  if (o.won && o.winsBefore === 0) reached.add(`win-${o.level}`);
  if (o.won && o.daily) reached.add('daily-win');
  if (o.streak >= 3) reached.add('streak-3');
  if (o.streak >= 7) reached.add('streak-7');
  return ORDER.filter((m) => reached.has(m) && !earned.has(m));
}

/** At most this many new milestones are named on one game's results. */
const SHOWN = 2;

/**
 * The new milestones the results name, most notable first: at most two, and a 3-day streak isn't named
 * beside a 7-day one (it's implied). All of `fresh` is still saved as reached.
 */
export function shownMilestones(fresh: readonly Milestone[]): Milestone[] {
  return fresh.filter((m) => !(m === 'streak-3' && fresh.includes('streak-7'))).slice(0, SHOWN);
}

const KEY = 'milestones';

export function loadMilestones(): Set<Milestone> {
  const raw = load<unknown>(KEY, []);
  return new Set(Array.isArray(raw) ? raw.filter((m): m is Milestone => ORDER.includes(m as Milestone)) : []);
}

export function saveMilestones(earned: ReadonlySet<Milestone>): void {
  save(KEY, [...earned]);
}
