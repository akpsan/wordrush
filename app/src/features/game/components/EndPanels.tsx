import { Fragment, useEffect, useState } from 'react';
import { playerName, t } from '../../../copy';
import { otherPlayer, squares, type GameState, type Player } from '../../../engine';
import { aiParams, challengeCode, challengeVerdict, dailyDay, type AiMatch, type Match, type Rival } from '../model/match';
import { Icon } from '../../../ui/Icon';
import { RichText } from '../../../ui/RichText';
import { appLink } from '../../../platform/link';
import { shareText, type ShareOutcome } from '../../../platform/share';
import '../styles/panels.css';

/** The moment a player is boxed in, before the results. */
export function BoxedInPanel({ game, onContinue }: { game: GameState; onContinue: () => void }) {
  const result = game.result!;
  const word = result.boxedWord !== undefined ? game.words[result.boxedWord]!.word.toUpperCase() : '';
  return (
    <div className="panel alert" role="alert">
      <div className="ph">
        <Icon name="lock" />
        <span>{t('boxed.title')}</span>
      </div>
      <p>
        <RichText text={t('boxed.body', { WORD: word })} />
      </p>
      <div className="prow">
        <div className="keyrow">
          <span className="lk">
            <i className="kw" />
            {t('boxed.key.inway')}
          </span>
          <span className="lk">
            <i className="kg" />
            {t('boxed.key.toosmall')}
          </span>
        </div>
        {/* The screen's accent is the winner's colour once the game is over. */}
        <button type="button" className="btn pri sm" onClick={onContinue}>
          {t('boxed.continue')}
        </button>
      </div>
    </div>
  );
}

function headline(game: GameState, match: Match): { title: string; sub: string; score: string } {
  if (match.mode === 'ai') return aiHeadline(game, match);
  const result = game.result!;
  const winner = playerName(result.winner);
  const loser = playerName(otherPlayer(result.winner));
  const sa = squares(game, 0);
  const sb = squares(game, 1);
  switch (result.reason) {
    case 'boxed-in': {
      const word = result.boxedWord !== undefined ? game.words[result.boxedWord]!.word.toUpperCase() : '';
      return {
        title: t('over.boxed.title', { winner, loser }),
        sub: t('over.boxed.sub', { WORD: word, n: game.turn }),
        score: '',
      };
    }
    case 'gave-up':
      return { title: t('over.gaveup.title.pp', { loser }), sub: t('over.gaveup.sub.pp', { winner }), score: '' };
    case 'full-board':
      return sa === sb
        ? { title: t('over.full.title'), sub: t('over.full.sub'), score: `${sa} – ${sb}` }
        : { title: t('over.full.win.title', { player: winner }), sub: '', score: `${sa} – ${sb}` };
  }
}

/** The vs-AI results, told to the person ("You boxed Rex in!"). */
function aiHeadline(game: GameState, match: AiMatch): { title: string; sub: string; score: string } {
  const result = game.result!;
  const params = aiParams(match);
  const won = result.winner === match.human;
  const sa = squares(game, 0);
  const sb = squares(game, 1);
  switch (result.reason) {
    case 'boxed-in': {
      const WORD = result.boxedWord !== undefined ? game.words[result.boxedWord]!.word.toUpperCase() : '';
      const n = game.turn;
      // Today's game: the title says which game was won.
      const daily = match.daily !== undefined;
      return won
        ? { title: t(daily ? 'daily.over.won.title' : 'cpu.over.won.title', params), sub: t('cpu.over.won.sub', { WORD, n }), score: '' }
        : { title: t(daily ? 'daily.over.lost.title' : 'cpu.over.lost.title', params), sub: t(daily ? 'daily.over.lost.sub' : 'cpu.over.lost.sub', { WORD, n }), score: '' };
    }
    case 'gave-up':
      // Today's game's button says Play again, so its line does too.
      return { title: t('cpu.over.gaveup.title'), sub: t(match.daily ? 'daily.over.gaveup.sub' : 'cpu.over.gaveup.sub', params), score: '' };
    case 'full-board':
      return { title: won ? t('cpu.over.full.won') : t('cpu.over.full.lost', params), sub: '', score: `${sa} – ${sb}` };
  }
}

/** Results: who won, a few stats, and a rematch. */
export interface GameOverPanelProps {
  readonly game: GameState;
  /** Hints used by each player, when hints were on for this game. */
  readonly hintsUsed: readonly [number, number] | null;
  readonly match: Match;
  /** Play again (pass and play) or Rematch (vs AI). */
  readonly onPlayAgain: () => void;
  /** Vs AI: the person's wins against this opponent, including this game. */
  readonly aiWins?: number;
  /** Today's game: days in a row played, added to the share text from 2. */
  readonly dailyStreak?: number;
  /** Milestones this game reached for the first time, most notable first, said once above the record line. */
  readonly milestones?: readonly string[];
  /** Vs AI: open the setup sheet. */
  readonly onChangeOpponent?: () => void;
  /** Vs AI: back to the menu. */
  readonly onMenu?: () => void;
}


export function GameOverPanel({ game, hintsUsed, match, onPlayAgain, aiWins, dailyStreak, milestones = [], onChangeOpponent, onMenu }: GameOverPanelProps) {
  const { title, sub, score } = headline(game, match);
  const winner = game.result!.winner;
  const words = (p: Player) => game.words.filter((w) => w.player === p).length;
  const rows: [string, number, number][] = [
    [t('over.stats.words'), words(0), words(1)],
    [t('over.stats.squares'), squares(game, 0), squares(game, 1)],
  ];
  if (game.result!.reason === 'full-board') rows.reverse();
  if (hintsUsed) rows.push([t('over.stats.hints'), hintsUsed[0], hintsUsed[1]]);
  const day = dailyDay(match);
  const shareLine = shareTextFor(game, match, title, dailyStreak ?? 0);
  return (
    <div className="panel">
      {day && (
        <p className="reclabel">
          <Icon name="calendar" />
          {t('daily.over.label', { day })}
        </p>
      )}
      <div className="ohead">
        <div className="otext" role="status">
          <span className={winner === 0 ? 'otitle a' : 'otitle b'}>{title}</span>
          {sub && <span className="osub">{sub}</span>}
        </div>
        {score && <span className="oscore">{score}</span>}
      </div>
      <div className="stats">
        <span />
        <span className="h">
          <span className="mini a" aria-hidden="true" />
          {playerName(0)}
        </span>
        <span className="h">
          <span className="mini b" aria-hidden="true" />
          {playerName(1)}
        </span>
        {rows.map(([label, a, b]) => (
          <Fragment key={label}>
            <span>{label}</span>
            <span className="v">{a}</span>
            <span className="v">{b}</span>
          </Fragment>
        ))}
      </div>
      {match.mode === 'ai' ? (
        <>
          {match.rival && (
            <p className="reclabel rival">
              <Icon name="friends" />
              <span>{rivalLine(match, match.rival, resultOf(game, match))}</span>
            </p>
          )}
          {milestones.map((m) => (
            <p key={m} className="reclabel milestone" role="status">
              <Icon name="trophy" />
              <span>{m}</span>
            </p>
          ))}
          {aiWins !== undefined && (
            <p className="reclabel">
              <Icon name="trophy" />
              <span>{aiWins > 0 ? t('cpu.record', { ...aiParams(match), n: aiWins }) : t('cpu.record.none', aiParams(match))}</span>
            </p>
          )}
          {match.daily ? (
            // Today's game: the opponent is fixed, so sharing replaces Change difficulty.
            <div className="orow">
              <ShareButton text={shareLine} url={appLink('daily')} className="btn sec" />
              <button type="button" className="btn pri" onClick={onPlayAgain}>
                <Icon name="flip" />
                {t('daily.over.again')}
              </button>
            </div>
          ) : (
            <div className="orow">
              <button type="button" className="btn sec" onClick={onChangeOpponent}>
                {t('cpu.over.change')}
              </button>
              <button type="button" className="btn pri" onClick={onPlayAgain}>
                <Icon name="flip" />
                {t('cpu.over.rematch')}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="orow">
          <button type="button" className="btn pri" onClick={onPlayAgain}>
            <Icon name="flip" />
            {t('over.again')}
          </button>
        </div>
      )}
      <EndLinks text={shareLine} url={shareUrl(game, match)} share={!(match.mode === 'ai' && match.daily)} onMenu={onMenu} />
    </div>
  );
}

/** The person's result in a vs-AI game: whether they won, and how many words they played. */
const resultOf = (game: GameState, match: AiMatch): Rival => ({
  won: game.result?.winner === match.human,
  words: game.words.filter((w) => w.player === match.human).length,
});

/** A challenge's results: how the friend who shared it did, and how this game compares. */
const rivalLine = (match: AiMatch, rival: Rival, you: Rival): string =>
  t(rival.won ? 'challenge.rival.won' : 'challenge.rival.lost', { ...aiParams(match), n: rival.words }) +
  ' ' +
  t(`challenge.verdict.${challengeVerdict(you, rival)}`);

/**
 * What Share result sends. Today's game says the day and how it went, without the words, so it
 * doesn't spoil the game for anyone who hasn't played it yet.
 */
function shareTextFor(game: GameState, match: Match, title: string, streak: number): string {
  if (match.mode === 'ai' && !match.daily && game.result) {
    // A challenge: the link starts this same game for a friend.
    const n = game.words.filter((w) => w.player === match.human).length;
    return t(game.result.winner === match.human ? 'challenge.share.won' : 'challenge.share.lost', { ...aiParams(match), n });
  }
  if (match.mode !== 'ai' || !match.daily || !game.result) return t('over.share.text', { title: title.replace(/\*\*/g, '') });
  const day = dailyDay(match)!;
  const n = game.words.filter((w) => w.player === match.human).length;
  const won = game.result.winner === match.human;
  const line = t(won ? 'daily.share.won' : 'daily.share.lost', { ...aiParams(match), day, n });
  return streak >= 2 ? line + t('daily.share.streak', { n: streak }) : line;
}

/** Where Share result links: a vs-AI game links to a challenge (the same game for a friend), others to the app. */
const shareUrl = (game: GameState, match: Match): string =>
  match.mode === 'ai' && !match.daily ? appLink('challenge', challengeCode(match, game.rules.shape, resultOf(game, match))) : appLink();

/** Share result: shares (or copies) the text, then says "Copied!" for two seconds. */
/** url: where the shared link goes; today's game links straight to it (…/?daily). */
function ShareButton({ text, url = appLink(), className }: { text: string; url?: string; className: string }) {
  const [outcome, setOutcome] = useState<ShareOutcome | null>(null);
  useEffect(() => {
    if (outcome !== 'copied' && outcome !== 'failed') return;
    const id = setTimeout(() => setOutcome(null), 2000);
    return () => clearTimeout(id);
  }, [outcome]);
  const share = async () => {
    setOutcome(await shareText(text, url));
  };
  const label = outcome === 'copied' ? t('over.share.copied') : outcome === 'failed' ? t('over.share.failed') : t('over.share');
  return (
    <button type="button" className={className} onClick={() => void share()} aria-live="polite">
      {label}
    </button>
  );
}

/** Share the result (unless it's already a button above), and go back to the menu. */
function EndLinks({ text, url, share, onMenu }: { text: string; url: string; share: boolean; onMenu?: () => void }) {
  return (
    <div className="olinks">
      {share && <ShareButton text={text} url={url} className="linkbtn" />}
      {onMenu && (
        <button type="button" className="linkbtn" onClick={onMenu}>
          {t('cpu.over.menu')}
        </button>
      )}
    </div>
  );
}
