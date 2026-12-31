import { expect, it } from 'vitest';
import { newMilestones, shownMilestones, type GameOutcome } from './milestones';

const game = (o: Partial<GameOutcome>): GameOutcome => ({ level: 'medium', won: true, winsBefore: 0, daily: false, streak: 0, ...o });

it('names a first win against each AI once, and not for players who won before', () => {
  expect(newMilestones(new Set(), game({}))).toEqual(['win-medium']);
  expect(newMilestones(new Set(['win-medium']), game({}))).toEqual([]);
  expect(newMilestones(new Set(), game({ winsBefore: 4 }))).toEqual([]);
  expect(newMilestones(new Set(), game({ won: false }))).toEqual([]);
});

it('puts the most notable first: streaks, then the first daily win, then first wins', () => {
  expect(newMilestones(new Set(), game({ level: 'easy', daily: true, streak: 3 }))).toEqual(['streak-3', 'daily-win', 'win-easy']);
  expect(newMilestones(new Set(['streak-3']), game({ won: false, daily: true, streak: 7 }))).toEqual(['streak-7']);
  expect(newMilestones(new Set(['streak-3', 'streak-7', 'daily-win']), game({ daily: true, streak: 9, winsBefore: 2 }))).toEqual([]);
});

it('names at most two new milestones on the results, and not a 3-day streak beside a 7-day one', () => {
  expect(shownMilestones(['daily-win', 'win-easy'])).toEqual(['daily-win', 'win-easy']);
  expect(shownMilestones(['streak-3', 'daily-win', 'win-easy'])).toEqual(['streak-3', 'daily-win']);
  expect(shownMilestones(['streak-7', 'streak-3', 'daily-win'])).toEqual(['streak-7', 'daily-win']);
  expect(shownMilestones([])).toEqual([]);
});
