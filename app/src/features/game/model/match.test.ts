import { expect, it } from 'vitest';
import { challengeCode, challengeMatch, type AiMatch } from './match';

it('turns a vs-AI game into a challenge code and back', () => {
  const m: AiMatch = { mode: 'ai', level: 'medium', human: 1, first: 'ai', seed: 1234567, daily: undefined };
  const code = challengeCode(m, 'hex');
  expect(code).toBe('medium-1234567-1-hex');
  expect(challengeMatch(code)).toEqual({ mode: 'ai', level: 'medium', human: 1, first: 'ai', seed: 1234567, board: 'hex' });
});

it('ignores a damaged challenge code', () => {
  for (const bad of ['', 'expert-1-0-hex', 'easy-x-0-hex', 'easy-1-2-hex', 'easy-1-0-round', 'easy-1-0']) expect(challengeMatch(bad)).toBeNull();
});
