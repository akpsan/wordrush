/**
 * Who's playing: two people on one device, or a person against an AI. Fixed for a game.
 * Every "who is this player called" question goes through here, so the rest of the game
 * never branches on the mode for names.
 */

import { aiLevelName, aiName, playerName } from '../../../copy';
import type { Player } from '../../../engine';
import { LEVELS, type Level } from '../../../ai';
import type { Shape } from '../../../engine';

/** Who goes first in a vs-AI game, as chosen in setup. Random is resolved when the game starts. */
export type FirstChoice = 'you' | 'ai' | 'random';

/** How the friend who shared a challenge did: whether they won, and how many words they played. */
export interface Rival {
  readonly won: boolean;
  readonly words: number;
}

export type Match =
  | { readonly mode: 'friend' }
  | {
      readonly mode: 'ai';
      readonly level: Level;
      /** The person's colour. Blue always moves first. */
      readonly human: Player;
      /** Kept for Rematch: the same choice again (Random re-rolls). */
      readonly first: FirstChoice;
      /** Seeds the AI's choices, so a saved game continues the same way. */
      readonly seed: number;
      /** Today's game: the day it belongs to ("2026-12-04"). Played on hex whatever the board setting. */
      readonly daily?: string;
      /** The board, when the game fixes it (a challenge plays on the sharer's board); otherwise the Board setting. */
      readonly board?: Shape;
      /** A challenge: how the friend who shared it did, shown on the results to compare. */
      readonly rival?: Rival;
    };

export type AiMatch = Extract<Match, { mode: 'ai' }>;

export const FRIEND: Match = { mode: 'friend' };

export const isAi = (m: Match, p: Player): boolean => m.mode === 'ai' && m.human !== p;

/** The person's colour, or null in pass and play (both players are people). */
export const humanOf = (m: Match): Player | null => (m.mode === 'ai' ? m.human : null);

/** What a player is called on screen: Blue or Orange, or the AI's name. */
export const nameOf = (m: Match, p: Player): string => (m.mode === 'ai' && m.human !== p ? aiName(m.level) : playerName(p));

/** Today's game's day for display ("Dec 8" or "8 Dec", by locale), or null for any other game. */
export const dailyDay = (m: Match): string | null =>
  m.mode === 'ai' && m.daily ? new Date(`${m.daily}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : null;

/**
 * A challenge: the same vs-AI game for a friend, as a short code for a link (level-seed-colour-board,
 * then the sharer's result: w or l and their words, e.g. "easy-12345-0-hex-w7"). The AI's choices are
 * seeded per turn, so the same words get the same replies.
 */
export const challengeCode = (m: AiMatch, board: Shape, result?: Rival): string =>
  `${m.level}-${m.seed}-${m.human}-${board}` + (result ? `-${result.won ? 'w' : 'l'}${result.words}` : '');

/** The game a challenge code starts, with the sharer's result when the code has it, or null if the code is damaged. */
export function challengeMatch(code: string): AiMatch | null {
  const [level, seed, human, board, result, ...rest] = code.split('-');
  if (!LEVELS.includes(level as Level) || !/^\d{1,10}$/.test(seed ?? '') || (human !== '0' && human !== '1') || (board !== 'hex' && board !== 'square')) return null;
  if (rest.length || (result !== undefined && !/^[wl]\d{1,2}$/.test(result))) return null;
  const h = human === '0' ? 0 : 1;
  const m: AiMatch = { mode: 'ai', level: level as Level, human: h, first: h === 0 ? 'you' : 'ai', seed: Number(seed), board };
  return result ? { ...m, rival: { won: result[0] === 'w', words: Number(result.slice(1)) } } : m;
}

/**
 * How a challenge went against the friend who shared it: a win beats a loss, and between two wins
 * the one that boxed the AI in with fewer words is ahead. Two losses are level.
 */
export function challengeVerdict(you: Rival, rival: Rival): 'ahead' | 'level' | 'behind' {
  if (you.won !== rival.won) return you.won ? 'ahead' : 'behind';
  if (!you.won || you.words === rival.words) return 'level';
  return you.words < rival.words ? 'ahead' : 'behind';
}

/** The AI's name and difficulty, for copy with {ai} and {level}. */
export const aiParams = (m: AiMatch) => ({ ai: aiName(m.level), level: aiLevelName(m.level) });
