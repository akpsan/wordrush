/**
 * Play vs AI, end to end. The AI's words vary from game to game, so these tests check the flow
 * (setup, the AI's turn, results, records), not particular words. Runs with reduced motion.
 */
import { expect, test, type Page } from '@playwright/test';
import { keys, openApp } from './helpers';

const AI_TURN = { timeout: 15_000 };
const feedback = (page: Page) => page.locator('p.fb');
const setup = (page: Page) => page.getByRole('dialog', { name: 'Play vs AI' });

test('first time: Play vs AI opens setup; number keys pick, Enter starts, and the AI answers', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: /Play vs AI/ }).click();
  await expect(setup(page)).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Juno, Medium' })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('3');
  await expect(page.getByRole('radio', { name: 'Rex, Hard' })).toHaveAttribute('aria-checked', 'true');
  await expect(setup(page)).toContainText('Rex plans ahead');
  await page.keyboard.press('Enter');
  await expect(page.locator('.pl.cpu')).toContainText('Rex');
  await expect(page.locator('.pl.cpu')).toContainText('Hard');
  await keys(page, 'team\n');
  await expect(page.locator('.typing')).toHaveText('Rex is thinking');
  await expect(feedback(page)).toHaveText(/^Rex played [A-Z]+\. Start or end with T, E, A or M/, AI_TURN);
});

test('keys pressed during the AI\'s turn are ignored, not queued', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: /Play vs AI/ }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await keys(page, 'team\nzzz');
  await page.locator('.kb').getByRole('button', { name: 'Q' }).click({ force: true });
  await expect(feedback(page)).toHaveText(/^Juno played/, AI_TURN);
  await expect(page.getByRole('textbox', { name: 'Your word: empty' })).toBeVisible();
});

test('the AI can go first, and Continue and the menu remember the game', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: /Play vs AI/ }).click();
  await setup(page).getByRole('button', { name: 'Juno', exact: true }).click();
  await expect(setup(page)).toContainText("You'll be Orange.");
  await page.getByRole('button', { name: 'Start game' }).click();
  // Juno's first word is on the board; the person's first word still has to end in the corner.
  await expect(page.locator('.cell.a').first()).toBeVisible(AI_TURN);
  await expect(feedback(page)).toHaveText('End your word in the bottom-right corner', AI_TURN);
  await expect(page.locator('.pl.b')).toContainText('You');
  await page.getByRole('button', { name: 'Menu and settings' }).click();
  await page.getByRole('button', { name: 'Back to menu' }).click();
  await expect(page.getByRole('button', { name: /Continue/ })).toContainText('vs Juno (Medium) · Turn 2 · your move');
  await expect(page.getByRole('button', { name: /Play vs AI/ })).toContainText('Juno · Medium · Juno goes first');
  await page.getByRole('button', { name: /Continue/ }).click();
  await expect(feedback(page)).toHaveText('End your word in the bottom-right corner');
});

test('giving up: results, record, rematch, change difficulty', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: /Play vs AI/ }).click();
  await page.keyboard.press('1');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: 'Give up' }).click();
  await expect(page.getByRole('dialog')).toContainText('Pip wins if you give up.');
  await page.getByRole('dialog').getByRole('button', { name: 'Give up' }).click();
  await expect(page.getByText('You gave up')).toBeVisible();
  await expect(page.getByText('Pip takes this one. Rematch?')).toBeVisible();
  await expect(page.getByText('No wins vs Pip yet')).toBeVisible();

  await page.getByRole('button', { name: 'Rematch' }).click();
  await expect(page.locator('.tnum')).toHaveText('1');
  await expect(page.locator('.pl.cpu')).toContainText('Pip');

  await page.getByRole('button', { name: 'Give up' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Give up' }).click();
  await page.getByRole('button', { name: 'Change difficulty' }).click();
  await expect(setup(page)).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Pip, Easy' })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /Play vs AI/ })).toContainText('Pip · Easy · you go first');
  await expect(page.getByRole('button', { name: 'Change AI opponent' })).toBeVisible();
});

test('starting a new game asks before replacing the saved one', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: /Play a friend/ }).click();
  await keys(page, 'team\n');
  await page.getByRole('button', { name: 'Menu and settings' }).click();
  await page.getByRole('button', { name: 'Back to menu' }).click();
  await page.getByRole('button', { name: /Play vs AI/ }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('dialog')).toContainText(/new game/i);
});

/** The AI's letters on the board, in board order: the same string means the same word in the same place. */
const aiWord = (p: Page) => p.locator('.cell.a').evaluateAll((cells) => cells.map((c) => c.textContent).join(''));

test("today's game: the same opening for everyone, on hex, and the first result is kept and shared without the words", async ({ page, browser }) => {
  // Two players on two devices (fresh storage each), both on the square board setting.
  const other = await browser.newPage();
  const opening: string[] = [];
  for (const p of [page, other]) {
    await openApp(p, 'returning', { board: 'square' });
    if (p === page) {
      // This player played yesterday and the day before: a 2-day streak.
      await p.evaluate(() => {
        const d = new Date(Date.now() - 86_400_000);
        const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        localStorage.setItem('wordrush:v1:dailyStreak', JSON.stringify({ last: day, count: 2 }));
      });
      await p.reload();
      await expect(p.getByRole('button', { name: /Today's game/ })).toContainText('2 days');
    }
    // Not played yet today: the button is marked new; beside a streak pill its line is the short one.
    await expect(p.getByRole('button', { name: /Today's game/ })).toContainText(p === page ? 'New today · vs Pip' : 'Same game for everyone · vs Pip');
    await expect(p.locator('.mbtn.daily.new')).toBeVisible();
    await p.getByRole('button', { name: /Today's game/ }).click();
    await expect(p.locator('.board.hex')).toBeVisible();
    await expect(p.locator('.pl.cpu')).toContainText('Pip');
    await expect(p.locator('.pl.cpu')).toContainText('Today');
    // Pip goes first: its word is on the board, and the person's first word ends in the corner.
    await expect(feedback(p)).toHaveText('End your word in the bottom-right corner', AI_TURN);
    opening.push(await aiWord(p));
  }
  expect(opening[0]).toMatch(/^[a-z]{3,}$/i);
  expect(opening[1]).toBe(opening[0]);
  await other.close();

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (s: string) => ((window as unknown as { shared: string }).shared = s, Promise.resolve()) }, configurable: true });
  });
  await page.getByRole('button', { name: 'Give up' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Give up' }).click();
  await expect(page.locator('.panel')).toContainText(/Today's game · \S/);
  await expect(page.locator('.panel')).toContainText('Pip takes this one. Play again?');
  // The 2-day streak became 3: a milestone, said once on these results.
  await expect(page.locator('.panel .milestone')).toHaveText('New: a 3-day streak!');
  // The opponent is fixed: Share result is a button next to Play again, and there's no Change difficulty.
  await expect(page.locator('.panel .orow').getByRole('button', { name: 'Share result' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change difficulty' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Share result' }).click();
  const shared = await page.evaluate(() => (window as unknown as { shared: string }).shared);
  // The day and the result, never the words.
  expect(shared.split('\n')[0]).toMatch(/^WordRush · today's game, [^:]+: Pip won this time · 3-day streak$/);
  // The link opens today's game.
  expect(shared.split('\n')[1]).toMatch(/\/\?daily$/);

  // A replay doesn't replace the day's first result.
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(feedback(page)).toHaveText('End your word in the bottom-right corner', AI_TURN);
  expect(await aiWord(page)).toBe(opening[0]);
  await page.getByRole('button', { name: 'Menu and settings' }).click();
  await page.getByRole('button', { name: 'Back to menu' }).click();
  await expect(page.getByRole('button', { name: /Today's game/ })).toContainText('Pip won today · replay');
  await expect(page.getByRole('button', { name: /Today's game/ })).toContainText('3 days');
  await expect(page.locator('.mbtn.daily.new')).toHaveCount(0);
});

test("today's game moves on at midnight while the menu is open", async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-14T23:58:00') });
  await openApp(page, 'returning');
  const daily = page.getByRole('button', { name: /Today's game/ });
  await daily.click();
  await expect(feedback(page)).toHaveText('End your word in the bottom-right corner', AI_TURN);
  await page.getByRole('button', { name: 'Give up' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Give up' }).click();
  await page.getByRole('button', { name: 'Back to menu' }).click();
  await expect(daily).toContainText('Pip won today · replay');
  // Past midnight, without a reload: the new day's game is waiting.
  await page.clock.runFor('03:00');
  await expect(daily).toContainText('Same game for everyone · vs Pip');
});

test("a shared daily link opens today's game for a returning player, and shows it to a new one", async ({ page, browser }) => {
  await openApp(page, 'returning');
  await page.goto('/?daily');
  await expect(page.locator('.pl.cpu')).toContainText('Today');
  await expect(feedback(page)).toHaveText('End your word in the bottom-right corner', AI_TURN);
  expect(new URL(page.url()).search).toBe(''); // the flag is used once: a reload doesn't start it again

  const newcomer = await browser.newPage();
  await newcomer.goto('/?daily');
  await expect(newcomer.getByRole('button', { name: /Learn to play/ })).toBeVisible();
  await expect(newcomer.getByRole('button', { name: /Today's game/ })).toBeVisible();
  await newcomer.close();
});

test('a challenge link starts the same game for a friend', async ({ page, browser }) => {
  await openApp(page, 'returning', { board: 'square' });
  await page.getByRole('button', { name: /Play vs AI/ }).click();
  await setup(page).getByRole('button', { name: 'Juno', exact: true }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(feedback(page)).toHaveText('End your word in the bottom-right corner', AI_TURN);
  const opening = await aiWord(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (s: string) => ((window as unknown as { shared: string }).shared = s, Promise.resolve()) }, configurable: true });
  });
  await page.getByRole('button', { name: 'Give up' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Give up' }).click();
  await page.getByRole('button', { name: 'Share result' }).click();
  const [line, link] = (await page.evaluate(() => (window as unknown as { shared: string }).shared)).split('\n');
  expect(line).toBe('Juno boxed me in on WordRush. Can you beat Juno in this same game?');
  // The link carries the sharer's result (lost, words played) for the friend to compare with.
  expect(link).toMatch(/\?challenge=medium-\d+-1-square-l\d+$/);

  // A friend on another device, with the hex board setting: the same game, on the sharer's board.
  const friend = await browser.newPage();
  await openApp(friend, 'returning', { board: 'hex' });
  await friend.goto(new URL(link!).pathname + new URL(link!).search);
  await expect(friend.locator('.pl.cpu')).toContainText('Juno');
  await expect(feedback(friend)).toHaveText('End your word in the bottom-right corner', AI_TURN);
  await expect(friend.locator('.board.hex')).toHaveCount(0);
  expect(await aiWord(friend)).toBe(opening);
  expect(new URL(friend.url()).search).toBe('');
  // The friend's results say how the sharer did, and how this game compares (two losses are level).
  await friend.getByRole('button', { name: 'Give up' }).click();
  await friend.getByRole('dialog').getByRole('button', { name: 'Give up' }).click();
  await expect(friend.locator('.panel .rival')).toHaveText("Juno beat your friend. That's a tie!");
  await friend.close();
});
