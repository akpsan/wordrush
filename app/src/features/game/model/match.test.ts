import { expect, it } from 'vitest';
import { challengeCode, challengeMatch, challengeVerdict, type AiMatch } from './match';

it('turns a vs-AI game into a challenge code and back', () => {
  const m: AiMatch = { mode: 'ai', level: 'medium', human: 1, first: 'ai', seed: 1234567, daily: undefined };
  const code = challengeCode(m, 'hex');
  expect(code).toBe('medium-1234567-1-hex');
  expect(challengeMatch(code)).toEqual({ mode: 'ai', level: 'medium', human: 1, first: 'ai', seed: 1234567, board: 'hex' });
});

it('ignores a damaged challenge code', () => {
  for (const bad of ['', 'expert-1-0-hex', 'easy-x-0-hex', 'easy-1-2-hex', 'easy-1-0-round', 'easy-1-0', 'easy-1-0-hex-x7', 'easy-1-0-hex-w', 'easy-1-0-hex-w7-1']) expect(challengeMatch(bad)).toBeNull();
});

it("carries the sharer's result in a challenge code", () => {
  const m: AiMatch = { mode: 'ai', level: 'easy', human: 0, first: 'you', seed: 42 };
  expect(challengeCode(m, 'hex', { won: true, words: 7 })).toBe('easy-42-0-hex-w7');
  expect(challengeMatch('easy-42-0-hex-w7')?.rival).toEqual({ won: true, words: 7 });
  expect(challengeMatch('easy-42-0-hex-l3')?.rival).toEqual({ won: false, words: 3 });
  expect(challengeMatch('easy-42-0-hex')?.rival).toBeUndefined();
});

it('compares a challenge with the sharer: a win beats a loss, fewer words win between wins', () => {
  const won = (words: number) => ({ won: true, words });
  const lost = (words: number) => ({ won: false, words });
  expect(challengeVerdict(won(9), lost(3))).toBe('ahead');
  expect(challengeVerdict(lost(9), won(3))).toBe('behind');
  expect(challengeVerdict(won(5), won(7))).toBe('ahead');
  expect(challengeVerdict(won(8), won(7))).toBe('behind');
  expect(challengeVerdict(won(7), won(7))).toBe('level');
  expect(challengeVerdict(lost(2), lost(6))).toBe('level');
});
