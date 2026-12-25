import type { GameDefinition } from '../../types/game';

/**
 * Phase 1 temporary showcase catalog (3 games) so the app shell, filters,
 * rules view, and interactive companion widgets can be verified immediately.
 * Phase 2 replaces this with the full 20-game catalog from docs/GAME_CATALOG.json.
 */
export const DEMO_GAME_DEFINITIONS: GameDefinition[] = [
  {
    id: 'blank-slate',
    number: 1,
    title: 'Blank Slate',
    tagline: 'Think alike — but not TOO alike — to match exactly one player',
    source: 'pdf',
    players: '3–8',
    minPlayers: 3,
    maxPlayers: 8,
    playTime: '20–35 min',
    difficulty: 'Easy',
    mode: 'Competitive',
    categories: ['Word', 'Party'],
    accentColor: '#2563EB',
    defaultTimerSeconds: 30,
    supplies: {
      whiteboards: '1 whiteboard per player',
      markers: '1 dry-erase marker per player',
      extras: ['Tissues or board erasers'],
    },
    cardRules: {
      overview:
        'Reveal a word cue with a blank before or after it. Everyone secretly writes one word on their whiteboard to complete the phrase — score big by matching exactly ONE other player!',
      setup: [
        'Give each player 1 whiteboard and 1 dry-erase marker.',
        'Open Blank Slate in the companion app and add everyone to the Scorekeeper.',
        'Place the phone or tablet where everyone can read the Word Cue.',
      ],
      howToPlay: [
        'Draw a new Word Cue (e.g. "_____ CAKE" or "HOT _____").',
        'Without talking or hinting, every player secretly writes ONE word on their whiteboard to fill in the blank.',
        'When all boards are face-down, count "3, 2, 1, Flip!" and reveal simultaneously.',
        'Compare answers: exact matches (ignoring minor plurals if agreed) score points.',
        'Award points in the Scorekeeper, wipe boards clean, and draw the next cue.',
      ],
      scoringAndWin: [
        'Matched with EXACTLY 1 other player: +3 points each.',
        'Matched in a group of 3 or more players: +1 point each.',
        'No match at all: 0 points. First player to 25 points wins!',
      ],
      appCompanionTip:
        'Use the Play Companion to deal fresh Word Cues and tap any player to award +3 or +1 points straight to the Scorekeeper.',
    },
    fullRulesMarkdown: `## Full Tabletop Rules

### Word Guidelines
- Write **one single word** (no spaces or slashes). Compound words normally written as one word (like *pancake* or *sunflower*) are allowed.
- Do **not** write the cue word itself as your answer.
- Decide as a group before round 1 whether singular/plural pairs (e.g., *cat* vs *cats*) count as a match.

### Scoring Breakdown
- **Exact Pair (2 players wrote the same word):** Both players earn **+3 points**.
- **Crowd Match (3+ players wrote the same word):** Each matching player earns **+1 point**.
- **Odd One Out (unique word):** **0 points**.

### Winning the Game
Play continues until at least one player reaches **25 points** at the end of a round. In case of a tie, play sudden-death tiebreaker rounds among tied leaders.`,
  },
  {
    id: 'wavelength',
    number: 2,
    title: 'Wavelength',
    tagline: 'Read your team’s mind on a razor-thin spectrum dial',
    source: 'pdf',
    players: '2–12',
    minPlayers: 2,
    maxPlayers: 12,
    playTime: '30–45 min',
    difficulty: 'Easy',
    mode: 'Teams',
    categories: ['Party', 'Deduction'],
    accentColor: '#E11D48',
    defaultTimerSeconds: 60,
    supplies: {
      whiteboards: '1–2 whiteboards (for jotting brainstormed clues or Left/Right calls)',
      markers: '2 dry-erase markers (one per team)',
      extras: ['Pass-the-phone device for the secret spectrum dial'],
    },
    cardRules: {
      overview:
        'One Broadcaster secretly sees a hidden bullseye on a spectrum (like Cold ↔ Hot) and gives a single clue. Their team rotates the dial to land on the bullseye while the rival team calls Left or Right.',
      setup: [
        'Split into two teams (toggle Team Mode in the Scorekeeper!).',
        'Give the opposing team a whiteboard to write "LEFT" or "RIGHT" for their bonus call.',
        'Hand the phone to Round 1’s Broadcaster.',
      ],
      howToPlay: [
        'The Broadcaster draws a Spectrum Card and holds the Privacy Curtain to peek at the secret target zone.',
        'The Broadcaster gives ONE verbal clue that sits right at the target’s spot on the spectrum (no numbers or percentages!).',
        'The Broadcaster’s team discusses and drags the dial needle to their final guess.',
        'Before revealing, the opposing team holds up their whiteboard calling LEFT or RIGHT of the needle.',
        'Reveal the hidden target zone and award points!',
      ],
      scoringAndWin: [
        'Bullseye center: +4 pts • Adjacent wedge: +3 pts • Outer wedge: +2 pts.',
        'Opposing team scores +1 pt if their Left/Right call is correct (unless the Broadcaster’s team hit a 4-pt bullseye).',
        'First team to 10 points wins!',
      ],
      appCompanionTip:
        'The companion app replaces the entire plastic Wavelength wheel with a Pass-the-Phone Privacy Curtain and interactive scoring dial.',
    },
    fullRulesMarkdown: `## Full Tabletop Rules

### Giving a Great Broadcaster Clue
- Your clue can be a word, phrase, person, movie, or everyday object — anything that sits cleanly on the spectrum.
- **No numbers, percentages, or meta-hints** (don’t say "8 out of 10" or "slightly left of center").
- Once you speak your clue, keep a straight face while your team debates!

### Catch-Up Rule
If the guessing team scores **4 points** and is **still behind** the other team, they immediately take a bonus turn!`,
  },
  {
    id: 'just-one',
    number: 3,
    title: 'Just One',
    tagline: 'Write unique one-word clues — duplicates vanish before the guess!',
    source: 'pdf',
    players: '3–7',
    minPlayers: 3,
    maxPlayers: 7,
    playTime: '20 min',
    difficulty: 'Easy',
    mode: 'Cooperative',
    categories: ['Word', 'Co-op'],
    accentColor: '#059669',
    defaultTimerSeconds: 45,
    supplies: {
      whiteboards: '1 whiteboard per player (perfect as clue easels!)',
      markers: '1 dry-erase marker per player',
      extras: ['13-card cooperative tracker built into the app'],
    },
    cardRules: {
      overview:
        'Work together to help one Guesser identify a Mystery Word — but every clue-giver writes secretly on their whiteboard, and ANY identical clues get erased before the Guesser sees them!',
      setup: [
        'Everyone takes 1 whiteboard and 1 dry-erase marker.',
        'Choose the first Guesser and start a 13-card cooperative deck in the companion app.',
      ],
      howToPlay: [
        'The Guesser picks a number from 1 to 5 without looking at the phone.',
        'All other players peek at that Mystery Word using the Privacy Curtain.',
        'Without conferring, each clue-giver writes ONE single-word clue on their whiteboard.',
        'Before the Guesser opens their eyes, clue-givers compare boards and erase/flip face-down any duplicate or invalid clues.',
        'The Guesser views the surviving boards and makes ONE guess (or passes).',
      ],
      scoringAndWin: [
        'Correct guess: +1 card scored! Wrong guess: discard this card PLUS 1 extra card from the deck.',
        'Pass: discard only this card (no penalty).',
        'Finish all 13 cards together — 11+ is legendary!',
      ],
      appCompanionTip:
        'Use the Play Companion to deal 5-word Mystery Cards behind the Privacy Curtain and track your 13-card cooperative score.',
    },
    fullRulesMarkdown: `## Full Tabletop Rules

### Valid Clues
- Must be a **single word** (proper nouns, numbers, acronyms, and onomatopoeia are allowed).
- **Invalid clues:** Same word family as the Mystery Word (*Prince* for *Princess*), direct translations, homophones, or made-up words.

### Duplicate Elimination
Identical words — including plurals, gender variants, or minor spelling differences — cancel each other out! Be clever enough to be unique, yet clear enough for the Guesser to nail it.`,
  },
];
