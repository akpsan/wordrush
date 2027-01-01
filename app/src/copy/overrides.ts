/**
 * Strings that aren't a 1:1 row in the copy deck. Keep this list short, and record every
 * addition or change in docs/ui-decisions.md.
 */

/** Deck rows that describe several strings at once, split into one ID per string. */
const composite = {
  // The {across/down} slot of cpu.sr.played, one per direction (hex "down" runs down-right on screen).
  'dir.across': 'across',
  'dir.down': 'down',
  'dir.hex.down': 'down to the right',
  'dir.downLeft': 'down to the left',
  'dir.left': 'right to left',
  'dir.up': 'up',
  'dir.hex.up': 'up to the left',
  'dir.upRight': 'up to the right',
  'settings.theme.auto': 'Auto',
  'settings.theme.light': 'Light',
  'settings.theme.dark': 'Dark',
  'settings.hints.off': 'Off',
  'learn.flip': 'Flip',
  'learn.play': 'Play',
  'menu.cpu.whoFirst.you': 'you go first',
  'menu.cpu.whoFirst.ai': '{ai} goes first',
  'menu.cpu.whoFirst.random': 'random start',
  'menu.continue.cpu.turn.you': 'your move',
  'menu.continue.cpu.turn.ai': "{ai}'s move",
  'cpu.setup.first.you': 'You',
  'cpu.setup.first.ai': '{ai}',
  'cpu.setup.first.random': 'Random',
} as const;

/** The AI opponents table (copy deck section 5) has its own shape, so its rows are listed here. */
const opponents = {
  'ai.easy.name': 'Pip',
  'ai.medium.name': 'Juno',
  'ai.hard.name': 'Rex',
  'ai.easy.level': 'Easy',
  'ai.medium.level': 'Medium',
  'ai.hard.level': 'Hard',
  'ai.easy.desc': 'Pip plays short, everyday words and sometimes forgets to leave room. Great for warming up.',
  'ai.medium.desc': 'Juno plays solid words and always keeps a way out.',
  'ai.hard.desc': 'Rex plans ahead and tries to box you in. Good luck!',
} as const;

/** Changes to deck wording, required by decisions in docs/ui-decisions.md. */
const changed = {
  // Tab stays reserved for focus; Space flips.
  'desk.keys': 'Just type! **Enter** to play · **Space** to flip · **⌫** to delete',
  // One line on a 360px phone with five letter chips (docs/ui-decisions.md, feedback line on one line).
  'type.nospot': 'No spot. Start or end with **{letters}**',
  'oops.played': '**{WORD}** was already played. Try another?',
  'oops.notword': "**{WORD}** isn't a word we know. Try another?",
  'oops.noroom': 'No room for **{WORD}**. Try a shorter word?',
  'oops.notyourletter': 'Start or end with **{letters}**',
} as const;

/**
 * Pass and play on one device: both players are "you", so results are told in the third person.
 * Same voice as the deck's "you" versions (over.lost.*, over.won.*, over.gaveup.*). The lines end
 * "Play again?" to match the results' Play again button (2026-12-26).
 */
const passAndPlay = {
  'over.boxed.title': '{winner} boxed {loser} in!',
  'over.boxed.sub': '{WORD} ran out of room on turn {n}. Play again?',
  'over.gaveup.title.pp': '{loser} gave up',
  'over.gaveup.sub.pp': '{winner} takes this one. Play again?',
  'boxed.continue.aria': 'See results',
} as const;

/** Text the mockups show but the deck doesn't list (board marks, screen-reader labels). */
const missing = {
  'board.start': 'START',
  'board.end': 'END',
  'cell.aria': 'Row {row}, column {col}: {content}',
  'cell.aria.letter': '{L}, {owner}',
  'cell.aria.empty': 'empty',
  'cell.aria.preview': '{L}, preview',
  'entry.aria': 'Your word: {word}',
  'entry.aria.empty': 'empty',
  'keyboard.aria': 'Keyboard',
  'board.aria': 'Board',
  'status.aria': 'Turn and ways out',
  'nav.menu': 'Back to menu',
  // Learn to play: lines the tutorial needs that the deck's step list doesn't cover.
  'learn.7.empty': 'Type **CAT**',
  'learn.flip.generic': 'Tap **Flip** to try the next spot.',
  'learn.recap.aria': 'The rules',
  'over.stats.hints': 'Hints used',
  // Word impact: shown once a word is ready (docs/ui-decisions.md).
  'impact.both': 'After **{WORD}**: you {you}, {opp} {them}',
  'impact.you': 'After **{WORD}**: you {you} to play',
  'impact.boxes': '**{WORD}** boxes {opp} in!',
  'impact.lose': '**{WORD}** leaves you no words. You would lose!',
  // Dead ends: room for at most 1 or 2 more words, even if the opponent never moved again.
  // Player cards: words to play, but all into a dead end (docs/ui-decisions.md, dead end on the cards).
  'ways.deadend.one': 'Dead end: 1 word left',
  'ways.deadend.two': 'Dead end: 2 words left',
  'impact.deadend.one': '**{WORD}** is a dead end: room for 1 more word',
  'impact.deadend.two': '**{WORD}** is a dead end: room for 2 more words',
  'impact.n': '{n} words',
  'impact.one': '1 word',
  // Heatmap and words to play (docs/ui-decisions.md).
  'settings.heatmap.label': 'Show where words fit',
  'settings.heatmap.help': 'Empty squares glow where more of your words could go.',
  'settings.heatmap.aria': 'Show where words fit: {on/off}',
  // Direction marks: words only read left to right or downwards (docs/ui-decisions.md).
  'type.backwards': '**{WORD}** would read backwards. Words go → or ↓',
  // Learn to play on the hexagon (docs/ui-decisions.md): the steps whose words differ from the square board.
  'learn.hex.2.coach': 'Start in the top-left corner. Type **TEA**!',
  'learn.hex.2.note': 'First word: 3 letters max',
  'learn.hex.2.empty': 'Tap the letters to spell **TEA**',
  'learn.hex.2.ready': '**TEA** fits! Play it.',
  'learn.hex.4.coach': 'Start or end on any letter of your last word. Type **ARM**.',
  'learn.hex.4.flip': 'Nice! Now tap **Flip** to send it down from the A.',
  'learn.hex.4.ready': '**ARM** fits! Play it.',
  'learn.hex.6.coach': 'Your word can also end on one of your letters. Type **CAR**.',
  'learn.hex.6.ready': '**CAR** ends on your R. Play it!',
  'learn.hex.7.coach': 'Every letter blocks the way, even yours. Try **SEA**, ending on your A.',
  'learn.hex.7.empty': 'Type **SEA**',
  'learn.hex.7.bump.coach': "Your C is in the way, so SEA can't come across onto your A. Words can run any way, but never through a letter.",
  'learn.hex.7.bump.line': 'No room this way: your own **C** is in the way.',
  'learn.hex.8.coach': "Your opponent's last word, THEM, has two ways out left. **RACE** closes off both.",
  'learn.hex.8.ready': '**RACE** closes off THEM. Play it!',
  'learn.hex.8.won.coach': 'THEM has no room left: every gap is too small for a word. **You win!**',
  // Game screen redesign (docs/ui-decisions.md): the spot stepper and Play in the keyboard.
  'stepper.ready': '**{WORD}** fits · spot {i} of {n}',
  'stepper.partial': 'Spot {i} of {n}',
  'stepper.prev.aria': 'Previous spot',
  'stepper.next.aria': 'Next spot',
  // Hex mode (docs/ui-decisions.md).
  'settings.board.label': 'Board',
  'settings.board.help': 'For new games. On the hexagon, words run along all three lines, either way.',
  'settings.board.hex': 'Hexagon',
  'settings.board.square': 'Square',
  // Results: share the outcome (no board, no words: nothing to spoil).
  'over.share': 'Share result',
  'over.share.copied': 'Copied!',
  'over.share.failed': "Couldn't share",
  'over.share.text': '{title} · WordRush',
  // Today's game (Daily game, 2026-12-04): the same vs-AI game for everyone each day.
  'menu.daily.title': "Today's game",
  'menu.daily.sub': 'Same game for everyone · vs {ai}',
  'menu.daily.sub.streak': 'New today · vs {ai}',
  'menu.daily.sub.won': 'Won in {n} words · replay',
  'menu.daily.sub.lost': '{ai} won today · replay',
  'daily.share.won': "WordRush · today's game, {day}: I boxed {ai} in with {n} words",
  'daily.card.badge': 'Today',
  'challenge.share.won': 'I boxed {ai} in with {n} words on WordRush. Can you beat {ai} in this same game?',
  'challenge.rival.won': 'Your friend boxed {ai} in with {n} words.',
  'challenge.rival.lost': '{ai} beat your friend.',
  'challenge.verdict.ahead': 'You beat them!',
  'challenge.verdict.level': "That's a tie!",
  'challenge.verdict.behind': 'They did better this time.',
  'challenge.share.lost': '{ai} boxed me in on WordRush. Can you beat {ai} in this same game?',
  'milestone.win': 'New: your first win against {ai}!',
  'milestone.daily': "New: your first win in today's game!",
  'milestone.streak': 'New: a {n}-day streak!',
  'menu.daily.streak': '{n} days',
  'daily.share.streak': ' · {n}-day streak',
  'daily.over.again': 'Play again',
  'daily.over.lost.sub': '{WORD} ran out of room on turn {n}. Play again?',
  'daily.over.gaveup.sub': '{ai} takes this one. Play again?',
  'daily.over.label': "Today's game · {day}",
  'daily.over.won.title': "You won today's game!",
  'daily.over.lost.title': "{ai} won today's game",
  'daily.share.lost': "WordRush · today's game, {day}: {ai} won this time",
} as const;

export const overrides = { ...composite, ...opponents, ...changed, ...passAndPlay, ...missing };
