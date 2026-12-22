/**
 * Discovery-night playtest: plays the game in a real browser like a newcomer, at phone and desktop sizes,
 * and reports friction it can measure (page errors, layout that moves, text that overflows, AI waits).
 *
 * The person's side plays an everyday word each turn, picked by a fixed rule from the legal ones (not the
 * best one), typed on desktop and tapped on the on-screen keys on phones.
 *
 * Usage (from app/): npx vite-node scripts/playtest.ts <outDir> [viewport] [--daily]
 *   viewport: phone-390x844, phone-360x664 or desktop-1440x900 (default: all three)
 *   --daily: play Today's game as a returning player instead of the tutorial and the four games
 * Env: PW_CHROMIUM sets Chromium's path (cloud sessions: /opt/pw-browsers/chromium); SHOTS caps the
 * screenshots (default 6). Writes report-<viewport>[-daily].json and a few screenshots to outDir.
 *
 * After each game it presses See results and reads the results (title, milestone line, whether the panel fits).
 *
 * AI wait: from tapping (or pressing) Play until the entry is empty and the AI isn't thinking, which
 * includes the AI's pacing and the reveal of its word. Keep this definition so nights stay comparable.
 */

import { writeFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
import { createServer } from 'vite';

/** What `window.__load` (set up below) returns for each module path: the app's own module types. */
interface LoadModule {
  (path: '/src/engine/index.ts'): Promise<typeof import('../src/engine/index.ts')>;
  (path: '/src/dictionary/index.ts'): Promise<typeof import('../src/dictionary/index.ts')>;
}

const OUT = process.argv[2];
if (!OUT) throw new Error('Usage: npx vite-node scripts/playtest.ts <outDir> [viewport] [--daily]');
const ONLY = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : undefined;
const DAILY = process.argv.includes('--daily');
const PORT = 5300;
let shots = Number(process.env.SHOTS ?? 6);

const VIEWPORTS = [
  { name: 'phone-390x844', width: 390, height: 844, phone: true },
  { name: 'phone-360x664', width: 360, height: 664, phone: true },
  { name: 'desktop-1440x900', width: 1440, height: 900, phone: false },
].filter((v) => !ONLY || v.name === ONLY);

interface GameReport {
  readonly label: string;
  readonly ended?: boolean;
  readonly plies?: number;
  readonly aiWaitsMs?: readonly number[];
  /** Turns where the board, keyboard, entry or player cards moved or resized since the first turn. */
  readonly shifts?: number;
  /** Turns where the page scrolled sideways or down, or a status line overflowed its box. */
  readonly overflows?: number;
  readonly texts?: readonly string[];
  readonly endText?: string;
  /** The results panel, opened with See results: its text, any milestone line, and whether it fits on screen. */
  readonly results?: { readonly title: string; readonly text: string; readonly milestone: string | null; readonly fits: boolean };
  readonly error?: string;
}

const shot = async (page: Page, name: string) => {
  if (shots <= 0) return;
  shots--;
  await page.screenshot({ path: `${OUT}/${name}.png` });
};

/** Everyday words that are legal for the player to move, sorted; the picking rule rotates through them. */
function candidates(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const load = (globalThis as unknown as { __load: LoadModule }).__load;
    const eng = await load('/src/engine/index.ts');
    const dict = await load('/src/dictionary/index.ts');
    const lex = dict.getLexicon();
    const familiar = dict.getHintWords();
    const saved = JSON.parse(localStorage.getItem('wordrush:v1:game') ?? 'null') as {
      shape?: 'square' | 'hex';
      moves?: { word: string; row: number; col: number; dir: 'right' | 'down' | 'downleft' }[];
    } | null;
    const settings = JSON.parse(localStorage.getItem('wordrush:v1:settings') ?? '{}') as { board?: 'square' | 'hex' };
    let s = eng.newGame(eng.rulesFor(saved?.shape ?? settings.board ?? 'hex'));
    for (const m of saved?.moves ?? []) s = eng.play(s, lex, { ...m, anchor: 0, anchorAt: 'start' } as never);
    if (s.result) return [];
    return [...new Set(eng.legalMoves(s, lex).filter((m) => familiar.has(m.word)).map((m) => m.word))].sort();
  });
}

const isOver = (page: Page) => page.evaluate(() => document.querySelector('.tnum')?.textContent === 'END' || !!document.querySelector('.panel'));
/** The entry's feedback: the spot label when a word fits in several places, else the feedback line. */
const feedback = (page: Page) =>
  page
    .locator('p.steplabel, p.fb')
    .allInnerTexts()
    .then((t) => t.join(' ').trim())
    .catch(() => '');

/** A letter key, by the letter it shows (its label varies: "E, one of your letters"). */
const key = (page: Page, ch: string) => page.locator('.kb button.key', { hasText: new RegExp(`^${ch.toUpperCase()}$`) });

async function typeWord(page: Page, word: string, phone: boolean) {
  for (const ch of word) {
    // force: the key to press next pulses, and Playwright would wait for it to stop moving.
    if (phone) await key(page, ch).tap({ force: true });
    else await page.keyboard.press(ch);
  }
}
async function clear(page: Page, n: number, phone: boolean) {
  for (let i = 0; i < n; i++) {
    if (phone) await page.locator('.kb').getByRole('button', { name: 'Delete' }).tap();
    else await page.keyboard.press('Backspace');
  }
}
async function submit(page: Page, phone: boolean) {
  if (phone) await page.locator('.kb').getByRole('button', { name: /^Play/ }).tap();
  else await page.keyboard.press('Enter');
}

/** Wait until it is a person's turn (empty entry, no AI thinking) or the game is over. */
async function waitTurn(page: Page) {
  await page.waitForFunction(
    () =>
      document.querySelector('.tnum')?.textContent === 'END' ||
      !!document.querySelector('.panel') ||
      (!document.querySelector('.typing') && !!document.querySelector('[role=textbox][aria-label*="empty"]')),
    null,
    { timeout: 20_000 },
  );
}

const boxes = (page: Page) =>
  page.evaluate(() =>
    ['.board', '.kb', '.entry', '.score']
      .map((s) => {
        const r = document.querySelector(s)?.getBoundingClientRect();
        return r ? `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}` : '-';
      })
      .join('|'),
  );
const overflows = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth > innerWidth + 1 ||
      document.documentElement.scrollHeight > innerHeight + 1 ||
      [...document.querySelectorAll<HTMLElement>('p.fb, .rlbl, .pname, .tlbl')].some((e) => e.scrollWidth > e.clientWidth + 1),
  );

async function playGame(page: Page, label: string, phone: boolean, vsAi: boolean, seed: number): Promise<GameReport> {
  const waits: number[] = [];
  const texts = new Set<string>();
  let shifts = 0;
  let overflowTurns = 0;
  let plies = 0;
  let first: string | null = null;
  await waitTurn(page);
  for (let k = 0; k < 40 && !(await isOver(page)); k++) {
    const b = await boxes(page);
    if (first !== null && b !== first) shifts++;
    first ??= b;
    if (await overflows(page)) overflowTurns++;
    const words = await candidates(page);
    if (!words.length) break;
    let played = false;
    for (let t = 0; t < 6 && !played; t++) {
      const w = words[((k + seed) * 7919 + t * 104_729) % words.length]!;
      await typeWord(page, w, phone);
      const f = await feedback(page);
      texts.add(f);
      if (!/fits/i.test(f)) {
        await clear(page, w.length, phone);
        continue;
      }
      const t0 = Date.now();
      await submit(page, phone);
      plies++;
      await page.waitForTimeout(50);
      await waitTurn(page);
      if (vsAi && !(await isOver(page))) {
        waits.push(Date.now() - t0);
        plies++;
      }
      played = true;
    }
    if (!played) break;
    for (const s of await page.locator('[role=status]').allInnerTexts()) if (s.trim()) texts.add(s.trim().replace(/\s+/g, ' '));
  }
  const ended = await isOver(page);
  // Let the last word finish appearing, as a person would watch it (the game is recorded after that).
  await page.waitForTimeout(1500);
  const endText = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300);
  const results = ended ? await openResults(page) : undefined;
  if (ended && label.includes('360') && /hard|friend|daily/.test(label)) await shot(page, `${label}-results`);
  return { label, ended, plies, aiWaitsMs: waits, shifts, overflows: overflowTurns, texts: [...texts], endText, results };
}

/** Open the results the way a person does (See results on the Boxed in panel) and read them. */
async function openResults(page: Page): Promise<GameReport['results']> {
  const see = page.getByRole('button', { name: 'See results' });
  if (await see.isVisible().catch(() => false)) await see.click();
  await page.locator('.panel').waitFor({ timeout: 5000 });
  return page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>('.panel')!;
    const r = panel.getBoundingClientRect();
    const clean = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
    return {
      title: clean(panel.querySelector<HTMLElement>('.otitle')?.innerText),
      text: clean(panel.innerText).slice(0, 300),
      milestone: clean(panel.querySelector<HTMLElement>('.milestone')?.innerText) || null,
      fits: r.top >= 0 && r.bottom <= innerHeight + 1 && document.documentElement.scrollHeight <= innerHeight + 1,
    };
  });
}

/** Start a new game from the menu, confirming "Start a new game?" if one is saved. */
async function confirmNewGame(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Start a new game?' });
  if (await dialog.isVisible().catch(() => false)) await dialog.getByRole('button', { name: 'New game' }).click();
}

async function tutorial(page: Page, phone: boolean): Promise<string[]> {
  const notes: string[] = [];
  const t0 = Date.now();
  const step = async (what: string, run: () => Promise<unknown>) => {
    try {
      await run();
    } catch (e) {
      throw new Error(`${what}: ${String(e).slice(0, 160)}`);
    }
  };
  try {
    await step('open', () => page.getByRole('button', { name: /Learn to play/ }).click());
    await step("let's go", () => page.getByRole('button', { name: "Let's go" }).click());
    // The tutorial has its own Play and Flip buttons under the keyboard.
    const play = () => (phone ? page.locator('.actions .btn.pri').tap({ force: true }) : page.keyboard.press('Enter'));
    await step('TEA', async () => {
      await typeWord(page, 'tea', phone);
      await play();
    });
    await step('your turn 1', () => page.getByRole('button', { name: 'Your turn' }).click());
    await step('ARM', async () => {
      await typeWord(page, 'arm', phone);
      for (let i = 0; i < 4 && !(await page.getByRole('status').filter({ hasText: 'ARM fits!' }).isVisible()); i++) {
        if (phone) await page.locator('.actions .btn.sec').tap({ force: true });
        else await page.keyboard.press('Space');
      }
      await play();
    });
    await step('your turn 2', () => page.getByRole('button', { name: 'Your turn' }).click());
    await step('CAR', async () => {
      await typeWord(page, 'car', phone);
      await play();
    });
    await step('SEA', async () => {
      await typeWord(page, 'sea', phone);
      notes.push(`bump: ${await feedback(page)}`);
    });
    await step('got it', () => page.getByRole('button', { name: 'Got it' }).click());
    await step('RACE', async () => {
      await typeWord(page, 'race', phone);
      await play();
      await page.getByText('Boxed in', { exact: true }).waitFor({ timeout: 5000 });
    });
    notes.push(`done in ${Date.now() - t0}ms`);
  } catch (e) {
    notes.push(`tutorial stopped at ${String(e).replace(/^Error: /, '').slice(0, 220)}`);
  }
  return notes;
}

const server = await createServer({ root: new URL('..', import.meta.url).pathname, server: { port: PORT, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
try {
  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, isMobile: vp.phone, hasTouch: vp.phone });
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    // The page loads the app's modules itself. Defined from a string: vite-node would rewrite an import() here.
    await page.addInitScript({ content: 'window.__load = (path) => import(path);' });
    await page.goto(`http://localhost:${PORT}/`);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForTimeout(500);
    const report: Record<string, unknown> = { viewport: vp.name, menuText: (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300) };
    const games: GameReport[] = [];
    const game = async (label: string, start: () => Promise<void>, vsAi: boolean, seed: number) => {
      await page.goto(`http://localhost:${PORT}/`);
      await page.waitForTimeout(400);
      try {
        await start();
        games.push(await playGame(page, `${vp.name}-${label}`, vp.phone, vsAi, seed));
      } catch (e) {
        games.push({ label, error: String(e).slice(0, 300) });
      }
    };
    if (!DAILY) {
      report.tutorial = await tutorial(page, vp.phone);
      const vsAi = (level: string) => async () => {
        const change = page.getByRole('button', { name: 'Change AI opponent' });
        if (await change.count()) await change.click();
        else await page.getByRole('button', { name: /Play vs AI/ }).first().click();
        await page.getByRole('radio', { name: new RegExp(level) }).click();
        await page.getByRole('button', { name: 'Start game' }).click();
        await confirmNewGame(page);
      };
      await game('easy', vsAi('Easy'), true, 1);
      await game('medium', vsAi('Medium'), true, 2);
      await game('hard', vsAi('Hard'), true, 3);
      await game(
        'friend',
        async () => {
          await page.getByRole('button', { name: /Play a friend/ }).click();
          await confirmNewGame(page);
        },
        false,
        4,
      );
    } else {
      await page.evaluate(() => localStorage.setItem('wordrush:v1:progress', JSON.stringify({ tutorialSeen: true, hasPlayed: true })));
      await page.reload();
      await page.waitForTimeout(400);
      const daily = page.getByRole('button', { name: /Today's game/ });
      report.menuBefore = (await daily.innerText()).replace(/\s+/g, ' ');
      await game(
        'daily',
        async () => {
          await daily.click();
          await confirmNewGame(page);
        },
        true,
        5,
      );
      await page.goto(`http://localhost:${PORT}/`);
      await page.waitForTimeout(400);
      report.menuAfter = (await daily.innerText()).replace(/\s+/g, ' ');
    }
    report.games = games;
    report.errors = errors;
    writeFileSync(`${OUT}/report-${vp.name}${DAILY ? '-daily' : ''}.json`, JSON.stringify(report, null, 1));
    console.log(`${vp.name}${DAILY ? ' (daily)' : ''}: ${games.map((g) => `${g.label.split('-').pop()} ${g.error ? 'ERROR' : `${g.plies} plies`}`).join(', ')}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  await server.close();
}
