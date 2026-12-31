/**
 * Wires the features into an app: which screen is showing, and moving between them.
 * Features never navigate themselves; they report what happened and the app decides.
 */

import { useMemo, useState } from 'react';
import { aiName, t } from '../copy';
import { getLexicon } from '../dictionary';
import type { GameState, Lexicon } from '../engine';
import { challengeMatch, clearSavedGame, FRIEND, GameScreen, loadSavedGame, type Match, type SavedSession } from '../features/game';
import { dailyKey, dailyMatch, loadDailyResult, loadStreak, recordDaily, streakOn, useToday } from '../features/daily';
import { MenuScreen } from '../features/menu';
import { SettingsProvider } from '../features/settings';
import {
  FIRST_GAME_SETUP,
  humanColour,
  loadAiSetup,
  loadRecords,
  recordGame,
  saveAiSetup,
  type AiRecords,
  type AiSetup,
} from '../features/setup';
import { TutorialScreen } from '../features/tutorial';
import { takeLinkFlag, takeLinkValue } from '../platform/link';
import { loadMilestones, newMilestones, saveMilestones, shownMilestones, type Milestone } from './milestones';
import { loadProgress, saveProgress, type Progress } from './progress';

type Screen =
  | { readonly name: 'menu'; readonly showSetup?: boolean }
  | { readonly name: 'game'; readonly saved: SavedSession | null; readonly match: Match; readonly id: number }
  | { readonly name: 'tutorial' };

/** A vs-AI game from a setup: Random is resolved now, and the AI gets a fresh seed. */
const aiMatch = (setup: AiSetup): Match => ({
  mode: 'ai',
  level: setup.level,
  first: setup.first,
  human: humanColour(setup.first),
  seed: Math.floor(Math.random() * 2 ** 31),
});

/** The results' line for a milestone reached for the first time. */
function milestoneLine(m: Milestone): string {
  if (m === 'streak-7' || m === 'streak-3') return t('milestone.streak', { n: m === 'streak-7' ? 7 : 3 });
  if (m === 'daily-win') return t('milestone.daily');
  return t('milestone.win', { ai: aiName(m === 'win-easy' ? 'easy' : m === 'win-medium' ? 'medium' : 'hard') });
}

/**
 * Where a shared daily link lands. A returning player goes into today's game, continuing it if it's the
 * game in progress; another game in progress isn't replaced (the menu shows, with Today's game on it).
 * A first-time player sees the first-launch menu, which then shows Today's game too.
 */
function invitedScreen(lex: Lexicon, progress: Progress): Screen {
  if (!progress.tutorialSeen && !progress.hasPlayed) return { name: 'menu' };
  const today = dailyKey();
  const saved = loadSavedGame(lex);
  if (saved?.match.mode === 'ai' && saved.match.daily === today) return { name: 'game', saved, match: saved.match, id: Date.now() };
  if (saved) return { name: 'menu' };
  clearSavedGame();
  return { name: 'game', saved: null, match: dailyMatch(today), id: Date.now() };
}

/** Where a challenge link lands: its game, unless another game is in progress (then the menu, so it isn't lost). */
function challengeScreen(lex: Lexicon, match: Match): Screen {
  if (loadSavedGame(lex)) return { name: 'menu' };
  return { name: 'game', saved: null, match, id: Date.now() };
}

export default function App() {
  const lex = getLexicon();
  const [progress, setProgress] = useState<Progress>(loadProgress);
  // Opened from a shared daily result (…/?daily): a returning player goes straight to today's game.
  const [dailyInvite] = useState(() => takeLinkFlag('daily'));
  // Opened from a challenge (…/?challenge=…): the same vs-AI game a friend played.
  const [challenge] = useState(() => {
    const code = takeLinkValue('challenge');
    return code ? challengeMatch(code) : null;
  });
  const [screen, setScreen] = useState<Screen>(() =>
    challenge ? challengeScreen(lex, challenge) : dailyInvite ? invitedScreen(lex, progress) : { name: 'menu' },
  );
  const [aiSetup, setAiSetup] = useState<AiSetup | null>(loadAiSetup);
  const [records, setRecords] = useState<AiRecords>(loadRecords);
  const [streak, setStreak] = useState(loadStreak);
  // The milestones the game just over reached for the first time, for its results (most notable first).
  const [milestones, setMilestones] = useState<readonly Milestone[]>([]);
  // Re-read the saved game whenever the menu or tutorial is shown (a game may have just been saved or finished).
  const saved = useMemo(() => (screen.name !== 'game' ? loadSavedGame(lex) : null), [screen, lex]);
  // Today's result, re-read with the menu too (a daily game may have just finished, or the day changed).
  // Today's day, kept current past midnight, so a menu left open moves on to the new day's game.
  const today = useToday();
  const daily = useMemo(() => (screen.name === 'menu' ? loadDailyResult(today) : null), [screen, today]);

  // Functional update: the tutorial's last button and the game it starts both update progress.
  const updateProgress = (patch: Partial<Progress>) =>
    setProgress((current) => {
      const next = { ...current, ...patch };
      saveProgress(next);
      return next;
    });

  const openGame = (saved: SavedSession | null, match: Match) => {
    if (!saved) clearSavedGame();
    updateProgress({ hasPlayed: true, lastMode: match.mode });
    setMilestones([]);
    setScreen({ name: 'game', saved, match, id: Date.now() });
  };
  const playAi = (setup: AiSetup) => {
    saveAiSetup(setup);
    setAiSetup(setup);
    openGame(null, aiMatch(setup));
  };
  const continueGame = (game: SavedSession) => openGame(game, game.match);
  const playDaily = (day: string = today) => openGame(null, dailyMatch(day));

  const onGameOver = (game: GameState, match: Match) => {
    if (match.mode !== 'ai' || !game.result) return;
    const won = game.result.winner === match.human;
    const winsBefore = records[match.level].wins;
    setRecords((r) => recordGame(r, match.level, won));
    let streakNow = 0;
    if (match.daily) {
      recordDaily({ day: match.daily, won, words: game.words.filter((w) => w.player === match.human).length });
      const s = loadStreak();
      setStreak(s);
      streakNow = streakOn(s, match.daily);
    }
    const earned = loadMilestones();
    const fresh = newMilestones(earned, { level: match.level, won, winsBefore, daily: match.daily !== undefined, streak: streakNow });
    if (fresh.length) {
      saveMilestones(new Set([...earned, ...fresh]));
      setMilestones(shownMilestones(fresh));
    }
  };

  const game = screen.name === 'game' ? screen : null;
  const gameMatch = game ? (game.saved?.match ?? game.match) : FRIEND;

  return (
    <SettingsProvider>
      {screen.name === 'menu' && (
        <MenuScreen
          lex={lex}
          firstLaunch={!progress.tutorialSeen && !progress.hasPlayed}
          dailyInvite={dailyInvite}
          saved={saved}
          aiSetup={aiSetup}
          lastMode={progress.lastMode}
          records={records}
          daily={daily}
          dailyStreak={streakOn(streak, today)}
          showSetup={screen.showSetup}
          onContinue={() => saved && continueGame(saved)}
          onPlayAi={playAi}
          onPlayFriend={() => openGame(null, FRIEND)}
          onPlayDaily={() => playDaily()}
          onLearn={() => setScreen({ name: 'tutorial' })}
        />
      )}
      {game && (
        <GameScreen
          key={game.id}
          lex={lex}
          saved={game.saved ?? undefined}
          match={game.match}
          onMenu={() => setScreen({ name: 'menu' })}
          onHelp={() => setScreen({ name: 'tutorial' })}
          onGameOver={onGameOver}
          aiWins={gameMatch.mode === 'ai' ? records[gameMatch.level].wins : undefined}
          dailyStreak={gameMatch.mode === 'ai' && gameMatch.daily ? streakOn(streak, gameMatch.daily) : undefined}
          milestones={milestones.map(milestoneLine)}
          onRematch={
            gameMatch.mode !== 'ai'
              ? undefined
              : gameMatch.daily
                ? () => playDaily(gameMatch.daily)
                : () => playAi({ level: gameMatch.level, first: gameMatch.first })
          }
          onChangeOpponent={() => setScreen({ name: 'menu', showSetup: true })}
        />
      )}
      {screen.name === 'tutorial' && (
        <TutorialScreen
          lex={lex}
          hasSavedGame={saved !== null}
          onExit={(to) => {
            updateProgress({ tutorialSeen: true });
            if (to === 'menu') setScreen({ name: 'menu' });
            else if (saved) continueGame(saved);
            else playAi(FIRST_GAME_SETUP);
          }}
        />
      )}
    </SettingsProvider>
  );
}
