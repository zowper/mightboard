import type {
  ComputedSessionMetric,
  GameLeaderboardConfig,
  LeaderboardEntry,
  LeaderboardPlayerScore,
  PlayerStandingRow,
  StatCardData,
} from '../types/leaderboard';

function num(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function round1(n: number): string {
  return (Math.round(n * 10) / 10).toFixed(1);
}

function round2(n: number): string {
  return (Math.round(n * 100) / 100).toFixed(2);
}

function pct(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 100);
}

function topPlayerScore(entry: LeaderboardEntry): { winner: string; score: number } {
  if (entry.players.length === 0) return { winner: '—', score: entry.teamOrGroupScore ?? 0 };
  const explicitWinners = entry.players.filter((p) => p.isWinner);
  if (explicitWinners.length > 0) {
    const score = Math.max(...explicitWinners.map((p) => num(p.score, entry.teamOrGroupScore ?? 0)));
    const names = explicitWinners.map((p) => p.name.trim()).filter(Boolean);
    return { winner: names.length > 0 ? names.join(' & ') : '—', score };
  }
  const sorted = [...entry.players].sort((a, b) => num(b.score, -Infinity) - num(a.score, -Infinity));
  const bestScore = num(sorted[0].score, entry.teamOrGroupScore ?? 0);
  const tied = sorted.filter((p) => num(p.score, -Infinity) === bestScore);
  const names = tied.map((p) => p.name.trim()).filter(Boolean);
  return { winner: names.length > 0 ? names.join(' & ') : '—', score: bestScore };
}

function defaultCompetitiveSummary(
  entries: LeaderboardEntry[],
  standings: PlayerStandingRow[],
  unit = 'pts'
): [StatCardData, StatCardData, StatCardData] {
  if (entries.length === 0) {
    return [
      { label: 'Top Average Leader', value: '—', subtext: 'Log a game to start rankings', tone: 'accent' },
      { label: 'High Score', value: '—', subtext: 'No scores logged yet', tone: 'gold' },
      { label: 'Games Logged', value: '0', subtext: 'Ready for game night', tone: 'default' },
    ];
  }
  const leader = standings[0];
  let bestScore = -Infinity;
  let bestPlayer = '—';
  for (const row of standings) {
    if (row.bestScore > bestScore) {
      bestScore = row.bestScore;
      bestPlayer = row.name;
    }
  }
  return [
    {
      label: 'Top Average Leader',
      value: leader ? `${leader.name} (${leader.averageDisplay})` : '—',
      subtext: leader ? `${leader.winRate}% win rate • ${leader.gamesPlayed} played` : '—',
      tone: 'accent',
    },
    {
      label: 'Best Single Game',
      value: Number.isFinite(bestScore) ? `${bestScore} ${unit}` : '—',
      subtext: `Set by ${bestPlayer}`,
      tone: 'gold',
    },
    {
      label: 'Games Logged',
      value: String(entries.length),
      subtext: `${standings.length} unique ${standings.length === 1 ? 'player' : 'players'}`,
      tone: 'default',
    },
  ];
}

function defaultCompetitiveMetric(entry: LeaderboardEntry, unit = 'pts'): ComputedSessionMetric {
  const { winner, score } = topPlayerScore(entry);
  return {
    value: score,
    display: `${score} ${unit}`,
    subtext: `Winner: ${winner}`,
    sortable: score,
  };
}

function gridCellsFromLabel(label: unknown): number {
  const s = String(label || '');
  if (s.includes('3×3') || s.includes('3x3')) return 9;
  if (s.includes('5×5') || s.includes('5x5')) return 25;
  return 16;
}

/**
 * Tailored smart leaderboard configurations for all 20 Mightboard Games.
 * Each game highlights the metric that makes the most sense (averages, solve rates,
 * fastest round, unicorns kept %, avg pts/round, etc.) instead of raw cumulative totals.
 */
const GAME_CONFIGS: Record<string, GameLeaderboardConfig> = {
  // #01 Blank Slate
  'blank-slate': {
    gameId: 'blank-slate',
    style: 'competitive',
    defaultView: 'standings',
    primaryMetricLabel: 'Player Average Score & Win Rate',
    primaryMetricHint:
      'Ranked by average score per game so everyone stays competitive regardless of how many nights they played.',
    playerScoreLabel: 'Final Score',
    commentPlaceholder: 'e.g., "Melinda & Sam matched PANCAKE three rounds in a row!"',
    extraFields: [
      { key: 'rounds', label: 'Rounds Played', type: 'number', defaultValue: 10, min: 1, max: 40 },
      { key: 'exactPairs', label: 'Exact Pairs (+3s)', type: 'number', placeholder: 'e.g. 6', min: 0 },
    ],
    computeSessionMetric: (entry) => defaultCompetitiveMetric(entry, 'pts'),
    computeSummaryCards: (entries, standings) => defaultCompetitiveSummary(entries, standings, 'pts'),
  },

  // #02 Cross Clues
  'cross-clues': {
    gameId: 'cross-clues',
    style: 'coop',
    defaultView: 'sessions',
    primaryMetricLabel: 'Grid Solve Rate %',
    primaryMetricHint:
      'Ranked by percentage of grid coordinates solved, filterable by Express 3×3, Classic 4×4, and Expert 5×5.',
    groupScoreLabel: 'Coordinates Solved',
    groupScorePlaceholder: 'e.g. 14',
    playerScoreLabel: 'Clues Given (opt)',
    filterFieldKey: 'gridSize',
    commentPlaceholder: 'e.g., "Nailed 15/16 on Classic 4×4 with 22 seconds to spare!"',
    extraFields: [
      {
        key: 'gridSize',
        label: 'Grid Difficulty',
        type: 'select',
        options: ['Express 3×3 (9)', 'Classic 4×4 (16)', 'Expert 5×5 (25)'],
        defaultValue: 'Classic 4×4 (16)',
        filterable: true,
      },
      { key: 'timeRemaining', label: 'Time Remaining', type: 'text', placeholder: 'e.g. 0:45 left' },
    ],
    computeSessionMetric: (entry) => {
      const total = entry.denominator || gridCellsFromLabel(entry.details.gridSize);
      const solved = num(entry.teamOrGroupScore, 0);
      const rate = pct(solved, total);
      return {
        value: rate,
        display: `${rate}% (${solved}/${total})`,
        subtext: String(entry.details.gridSize || 'Classic 4×4 (16)'),
        sortable: rate * 100 + solved,
      };
    },
    computeSummaryCards: (entries) => {
      if (entries.length === 0) {
        return [
          { label: 'Avg Solve Rate', value: '—', subtext: 'Log a Cross Clues grid', tone: 'accent' },
          { label: 'Best Grid Run', value: '—', subtext: 'No runs logged yet', tone: 'emerald' },
          { label: 'Grids Logged', value: '0', subtext: 'Filterable by 3×3, 4×4, 5×5', tone: 'default' },
        ];
      }
      const metrics = entries.map((e) => GAME_CONFIGS['cross-clues'].computeSessionMetric(e));
      const avgRate = Math.round(metrics.reduce((s, m) => s + m.value, 0) / metrics.length);
      const best = [...metrics].sort((a, b) => b.sortable - a.sortable)[0];
      return [
        { label: 'All-Time Avg Solve Rate', value: `${avgRate}%`, subtext: `Across ${entries.length} grids`, tone: 'accent' },
        { label: 'Best Grid Run', value: best.display, subtext: best.subtext || '', tone: 'emerald' },
        { label: 'Grids Logged', value: String(entries.length), subtext: 'Co-op word matrix', tone: 'default' },
      ];
    },
    getPlayerEntryMetric: (entry) => {
      const total = entry.denominator || gridCellsFromLabel(entry.details.gridSize);
      return pct(num(entry.teamOrGroupScore, 0), total);
    },
    formatPlayerAvg: (v) => `${Math.round(v)}%`,
    formatPlayerBest: (v) => `${Math.round(v)}%`,
  },

  // #03 Herd Mentality
  'herd-mentality': {
    gameId: 'herd-mentality',
    style: 'competitive',
    defaultView: 'standings',
    primaryMetricLabel: 'Win Rate, Avg Cows & Pink Cow Tracker',
    primaryMetricHint:
      'Ranked by average Cows scored per game, with a playful Pink Cow badge showing who gets stranded most!',
    playerScoreLabel: 'Cows',
    commentPlaceholder: 'e.g., "Everyone wrote Pizza except Alex who wrote Kale — instant Pink Cow!"',
    extraFields: [
      {
        key: 'pinkCowHolder',
        label: 'Stuck with Pink Cow',
        type: 'player-select',
        placeholder: 'Who ended with the Pink Cow?',
      },
      { key: 'rounds', label: 'Rounds Played', type: 'number', defaultValue: 10, min: 1 },
    ],
    computeSessionMetric: (entry) => {
      const { winner, score } = topPlayerScore(entry);
      const cow = entry.details.pinkCowHolder ? ` • 🐄 ${entry.details.pinkCowHolder}` : '';
      return {
        value: score,
        display: `${score} Cows`,
        subtext: `Winner: ${winner}${cow}`,
        sortable: score,
      };
    },
    computeSummaryCards: (entries, standings) => {
      const base = defaultCompetitiveSummary(entries, standings, 'Cows');
      if (entries.length === 0) return base;
      const mostCow = [...standings].sort((a, b) => b.pinkCowCount - a.pinkCowCount)[0];
      if (mostCow && mostCow.pinkCowCount > 0) {
        base[1] = {
          label: 'Most Pink Cows 🐄',
          value: `${mostCow.name} (${mostCow.pinkCowCount}×)`,
          subtext: 'Stranded outside the herd!',
          tone: 'coral',
        };
      }
      return base;
    },
  },

  // #04 Just One — EXPLICIT USER EXAMPLE (Average Score instead of raw total!)
  'just-one': {
    gameId: 'just-one',
    style: 'coop',
    defaultView: 'sessions',
    primaryMetricLabel: 'Average Score (13-Card Normalized)',
    primaryMetricHint:
      'Highlights All-Time Group Average and per-player session average (normalized to a 13-card deck) instead of raw totals.',
    groupScoreLabel: 'Cards Scored',
    groupScorePlaceholder: 'e.g. 11',
    denominatorLabel: 'Cards Played',
    defaultDenominator: 13,
    playerScoreLabel: 'Bonus Note (opt)',
    commentPlaceholder: 'e.g., "Three of us wrote TOWER for Eiffel and cancelled out — still hit 11/13!"',
    extraFields: [
      { key: 'cardsPlayed', label: 'Cards Played', type: 'number', defaultValue: 13, min: 1, max: 30 },
      { key: 'cluesCancelled', label: 'Duplicate Clues Cancelled', type: 'number', placeholder: 'e.g. 4', min: 0 },
    ],
    computeSessionMetric: (entry) => {
      const played = num(entry.details.cardsPlayed ?? entry.denominator, 13) || 13;
      const scored = num(entry.teamOrGroupScore, 0);
      const norm13 = (scored / played) * 13;
      const accuracy = pct(scored, played);
      return {
        value: norm13,
        display: `${scored} / ${played} (${accuracy}%)`,
        subtext: played !== 13 ? `Normalized: ${round1(norm13)} / 13` : `${accuracy}% accuracy`,
        sortable: norm13 * 100 + scored,
      };
    },
    computeSummaryCards: (entries) => {
      if (entries.length === 0) {
        return [
          { label: 'All-Time Group Average', value: '—', subtext: 'Average out of 13 cards', tone: 'accent' },
          { label: 'Best Session', value: '—', subtext: '11+ is legendary!', tone: 'emerald' },
          { label: 'Sessions Logged', value: '0', subtext: 'Focused on averages, not totals', tone: 'default' },
        ];
      }
      const norms = entries.map((e) => {
        const played = num(e.details.cardsPlayed ?? e.denominator, 13) || 13;
        const scored = num(e.teamOrGroupScore, 0);
        return { scored, played, norm13: (scored / played) * 13 };
      });
      const avgNorm = norms.reduce((s, r) => s + r.norm13, 0) / norms.length;
      const avgPct = Math.round((avgNorm / 13) * 100);
      const best = [...norms].sort((a, b) => b.norm13 - a.norm13)[0];
      return [
        {
          label: 'All-Time Group Average',
          value: `${round1(avgNorm)} / 13 avg`,
          subtext: `${avgPct}% average accuracy`,
          tone: 'accent',
        },
        {
          label: 'Best Co-op Run',
          value: `${best.scored} / ${best.played}`,
          subtext: `${pct(best.scored, best.played)}% accuracy`,
          tone: 'emerald',
        },
        {
          label: 'Sessions Logged',
          value: String(entries.length),
          subtext: 'Ranked by session average',
          tone: 'default',
        },
      ];
    },
    getPlayerEntryMetric: (entry) => {
      const played = num(entry.details.cardsPlayed ?? entry.denominator, 13) || 13;
      return (num(entry.teamOrGroupScore, 0) / played) * 13;
    },
    formatPlayerAvg: (v) => `${round1(v)} / 13`,
    formatPlayerBest: (v) => `${round1(v)} / 13`,
  },

  // #05 Master Word
  'master-word': {
    gameId: 'master-word',
    style: 'coop',
    defaultView: 'sessions',
    primaryMetricLabel: 'Win Rate % & Fastest Solve Round',
    primaryMetricHint:
      'Lower solve rounds (1–7) rank higher! Filterable by Easy, Medium, and Hard mystery words.',
    groupScoreLabel: 'Solve Round (1–7)',
    groupScorePlaceholder: 'e.g. 4',
    playerScoreLabel: 'Hot Clues (opt)',
    lowerIsBetter: true,
    filterFieldKey: 'difficulty',
    commentPlaceholder: 'e.g., "Guessed PLATYPUS in Round 4 off a single Joker hint!"',
    extraFields: [
      {
        key: 'difficulty',
        label: 'Difficulty',
        type: 'select',
        options: ['Easy', 'Medium', 'Hard'],
        defaultValue: 'Medium',
        filterable: true,
      },
      {
        key: 'outcome',
        label: 'Outcome',
        type: 'select',
        options: ['Solved', 'Unsolved'],
        defaultValue: 'Solved',
      },
      { key: 'secretWord', label: 'Secret Master Word', type: 'text', placeholder: 'e.g. Platypus' },
    ],
    computeSessionMetric: (entry) => {
      const solved = String(entry.details.outcome || 'Solved') === 'Solved';
      const rd = Math.max(1, Math.min(7, num(entry.teamOrGroupScore, 7)));
      if (!solved) {
        return {
          value: 8,
          display: 'Unsolved',
          subtext: `${entry.details.difficulty || 'Medium'}${entry.details.secretWord ? ` • ${entry.details.secretWord}` : ''}`,
          sortable: -10,
        };
      }
      const rank = rd <= 4 ? 'Master Fox' : rd <= 6 ? 'Bloodhound' : 'Eagle Eye';
      return {
        value: rd,
        display: `Round ${rd} (${rank})`,
        subtext: `${entry.details.difficulty || 'Medium'}${entry.details.secretWord ? ` • ${entry.details.secretWord}` : ''}`,
        sortable: 10 - rd,
      };
    },
    computeSummaryCards: (entries) => {
      if (entries.length === 0) {
        return [
          { label: 'Win Rate', value: '—', subtext: 'Solved vs. Unsolved', tone: 'accent' },
          { label: 'Fastest Solve', value: '—', subtext: 'Lower round = better', tone: 'emerald' },
          { label: 'Mysteries Logged', value: '0', subtext: 'Filterable by Difficulty', tone: 'default' },
        ];
      }
      const solvedEntries = entries.filter((e) => String(e.details.outcome || 'Solved') === 'Solved');
      const winRate = pct(solvedEntries.length, entries.length);
      const fastest = solvedEntries.length
        ? Math.min(...solvedEntries.map((e) => Math.max(1, num(e.teamOrGroupScore, 7))))
        : null;
      const avgRd = solvedEntries.length
        ? solvedEntries.reduce((s, e) => s + Math.max(1, num(e.teamOrGroupScore, 7)), 0) / solvedEntries.length
        : null;
      return [
        { label: 'Solve Win Rate', value: `${winRate}%`, subtext: `${solvedEntries.length} of ${entries.length} solved`, tone: 'accent' },
        {
          label: 'Fastest Solve',
          value: fastest ? `Round ${fastest}` : '—',
          subtext: avgRd ? `Avg solve: Round ${round1(avgRd)}` : 'No solves yet',
          tone: 'emerald',
        },
        { label: 'Mysteries Logged', value: String(entries.length), subtext: '7-round deduction', tone: 'default' },
      ];
    },
    getPlayerEntryMetric: (entry) =>
      String(entry.details.outcome || 'Solved') === 'Solved' ? Math.max(1, num(entry.teamOrGroupScore, 7)) : null,
    formatPlayerAvg: (v) => `Rd ${round1(v)}`,
    formatPlayerBest: (v) => `Rd ${Math.round(v)}`,
  },

  // #06 Word Bridges
  'word-bridges': {
    gameId: 'word-bridges',
    style: 'competitive',
    defaultView: 'standings',
    primaryMetricLabel: 'Avg Points per Bridge Match',
    primaryMetricHint:
      'Focuses on average word-connection efficiency per Bridge Match alongside top winning pairs.',
    playerScoreLabel: 'Total Score',
    commentPlaceholder: 'e.g., "Instant 1st-try Bridge Match on LIGHTNING + OCEAN → STORM!"',
    extraFields: [
      { key: 'winningPair', label: 'Winning Pair', type: 'text', placeholder: 'e.g. Melinda & Jordan' },
      { key: 'melds', label: 'Bridge Matches Built', type: 'number', defaultValue: 6, min: 1 },
      {
        key: 'goldenKeystones',
        label: 'Golden Keystones (0–3)',
        type: 'select',
        options: ['0', '1', '2', '3'],
        defaultValue: '3',
      },
    ],
    computeSessionMetric: (entry) => {
      const matches = Math.max(1, num(entry.details.melds, 6));
      const { winner, score } = topPlayerScore(entry);
      const perMatch = score / matches;
      return {
        value: perMatch,
        display: `${round2(perMatch)} pts/bridge`,
        subtext: `${score} pts (${entry.details.winningPair || winner})`,
        sortable: perMatch,
      };
    },
    computeSummaryCards: (entries, standings) => {
      if (entries.length === 0) {
        return [
          { label: 'Top Bridge Avg', value: '—', subtext: 'Avg pts per Bridge Match', tone: 'accent' },
          { label: 'Best Efficiency', value: '—', subtext: 'Max 6.0 pts/bridge', tone: 'gold' },
          { label: 'Games Logged', value: '0', subtext: 'Golden Keystone sessions', tone: 'default' },
        ];
      }
      const metrics = entries.map((e) => GAME_CONFIGS['word-bridges'].computeSessionMetric(e));
      const best = [...metrics].sort((a, b) => b.value - a.value)[0];
      const leader = standings[0];
      return [
        {
          label: 'Top Bridge Avg',
          value: leader ? `${leader.name} (${leader.averageDisplay})` : '—',
          subtext: 'Average per Bridge Match',
          tone: 'accent',
        },
        { label: 'Best Session Rate', value: best.display, subtext: best.subtext || '', tone: 'gold' },
        { label: 'Games Logged', value: String(entries.length), subtext: 'Partner word bridges', tone: 'default' },
      ];
    },
    getPlayerEntryMetric: (entry, p) => {
      if (p.score === undefined) return null;
      const matches = Math.max(1, num(entry.details.melds, 6));
      return p.score / matches;
    },
    formatPlayerAvg: (v) => `${round2(v)}/brg`,
    formatPlayerBest: (v) => `${round2(v)}/brg`,
  },

  // #07 Invisible Ink
  'invisible-ink': {
    gameId: 'invisible-ink',
    style: 'teams',
    defaultView: 'sessions',
    primaryMetricLabel: 'Team Win Rate & Fewest Letters Revealed',
    primaryMetricHint:
      'Tracks Sun vs. Star detective victories and spotlights the sharpest cases solved with the fewest letters!',
    groupScoreLabel: 'Letters Revealed',
    groupScorePlaceholder: 'e.g. 9',
    playerScoreLabel: 'Team (opt)',
    lowerIsBetter: true,
    filterFieldKey: 'winningTeam',
    commentPlaceholder: 'e.g., "Sun Team guessed UMBRELLA after just 6 letters — iconic Freeze!"',
    extraFields: [
      {
        key: 'winningTeam',
        label: 'Winning Team',
        type: 'select',
        options: ['Sun Team', 'Star Team'],
        defaultValue: 'Sun Team',
        filterable: true,
      },
      { key: 'secretObject', label: 'Secret Object', type: 'text', placeholder: 'e.g. Umbrella' },
    ],
    computeSessionMetric: (entry) => {
      const letters = Math.max(1, num(entry.teamOrGroupScore, 10));
      const team = String(entry.details.winningTeam || 'Sun Team');
      return {
        value: letters,
        display: `${team} • ${letters} letters`,
        subtext: entry.details.secretObject ? `Object: ${entry.details.secretObject}` : undefined,
        sortable: 100 - letters,
      };
    },
    computeSummaryCards: (entries) => {
      if (entries.length === 0) {
        return [
          { label: 'Sun vs. Star', value: '0 – 0', subtext: 'All-time team record', tone: 'accent' },
          { label: 'Fewest Letters Win', value: '—', subtext: 'Sharpest detective case', tone: 'emerald' },
          { label: 'Cases Logged', value: '0', subtext: 'Filterable by winning team', tone: 'default' },
        ];
      }
      const sunWins = entries.filter((e) => String(e.details.winningTeam) === 'Sun Team').length;
      const starWins = entries.length - sunWins;
      const lettersList = entries.map((e) => Math.max(1, num(e.teamOrGroupScore, 10)));
      const fewest = Math.min(...lettersList);
      const avgLetters = lettersList.reduce((a, b) => a + b, 0) / lettersList.length;
      return [
        { label: 'Sun vs. Star Record', value: `${sunWins} – ${starWins}`, subtext: `${pct(sunWins, entries.length)}% Sun wins`, tone: 'accent' },
        { label: 'Fewest Letters Win', value: `${fewest} letters`, subtext: `Avg: ${round1(avgLetters)} letters`, tone: 'emerald' },
        { label: 'Cases Logged', value: String(entries.length), subtext: 'Scribes & Detectives', tone: 'default' },
      ];
    },
    getPlayerEntryMetric: (entry) => Math.max(1, num(entry.teamOrGroupScore, 10)),
    formatPlayerAvg: (v) => `${round1(v)} ltrs`,
    formatPlayerBest: (v) => `${Math.round(v)} ltrs`,
  },

  // #08 Pictionary
  pictionary: {
    gameId: 'pictionary',
    style: 'competitive',
    defaultView: 'standings',
    primaryMetricLabel: 'Win Rate & Average Score',
    primaryMetricHint:
      'Ranked by average score per game across Teams or Free-for-All sketching sessions.',
    playerScoreLabel: 'Score',
    filterFieldKey: 'mode',
    commentPlaceholder: 'e.g., "That stick-figure flamingo somehow got guessed in 4 seconds!"',
    extraFields: [
      {
        key: 'mode',
        label: 'Mode',
        type: 'select',
        options: ['Teams', 'Free-for-All'],
        defaultValue: 'Teams',
        filterable: true,
      },
      { key: 'bestSketch', label: 'Best / Funniest Sketch', type: 'text', placeholder: 'e.g. Astronaut riding a dachshund' },
    ],
    computeSessionMetric: (entry) => defaultCompetitiveMetric(entry, 'pts'),
    computeSummaryCards: (entries, standings) => defaultCompetitiveSummary(entries, standings, 'pts'),
  },

  // #09 Scattergories
  scattergories: {
    gameId: 'scattergories',
    style: 'competitive',
    defaultView: 'standings',
    primaryMetricLabel: 'Average Points per Round',
    primaryMetricHint:
      'Normalizes scores by Rounds Played (Total ÷ Rounds) so 2-round sprints and 3-round classics compare fairly!',
    playerScoreLabel: 'Total Score',
    commentPlaceholder: 'e.g., "Double alliteration bonus on Letter M: Mighty Mango Milkshake!"',
    extraFields: [
      { key: 'rounds', label: 'Rounds Played', type: 'number', defaultValue: 3, min: 1, max: 12 },
      { key: 'letters', label: 'Letters Rolled', type: 'text', placeholder: 'e.g. M, S, B' },
    ],
    computeSessionMetric: (entry) => {
      const rounds = Math.max(1, num(entry.details.rounds, 3));
      const { winner, score } = topPlayerScore(entry);
      const perRd = score / rounds;
      return {
        value: perRd,
        display: `${round1(perRd)} pts/rd`,
        subtext: `${winner}: ${score} pts over ${rounds} rds`,
        sortable: perRd,
      };
    },
    computeSummaryCards: (entries, standings) => {
      if (entries.length === 0) {
        return [
          { label: 'Top Avg / Round', value: '—', subtext: 'Total ÷ Rounds Played', tone: 'accent' },
          { label: 'Best Round Pace', value: '—', subtext: 'No rounds logged yet', tone: 'gold' },
          { label: 'Games Logged', value: '0', subtext: '12-category speed lists', tone: 'default' },
        ];
      }
      const leader = standings[0];
      const validBests = standings.map((s) => s.bestScore).filter(Number.isFinite);
      const bestPace = validBests.length > 0 ? Math.max(...validBests) : null;
      return [
        {
          label: 'Top Avg / Round',
          value: leader ? `${leader.name} (${leader.averageDisplay})` : '—',
          subtext: `${leader?.gamesPlayed ?? 0} games played`,
          tone: 'accent',
        },
        {
          label: 'Best Round Pace',
          value: bestPace !== null ? `${round1(bestPace)} pts/rd` : '—',
          subtext: 'Highest normalized session',
          tone: 'gold',
        },
        { label: 'Games Logged', value: String(entries.length), subtext: 'Normalized per round', tone: 'default' },
      ];
    },
    getPlayerEntryMetric: (entry, p) => {
      if (p.score === undefined) return null;
      const rounds = Math.max(1, num(entry.details.rounds, 3));
      return p.score / rounds;
    },
    formatPlayerAvg: (v) => `${round1(v)}/rd`,
    formatPlayerBest: (v) => `${round1(v)}/rd`,
  },

  // #10 Top Ten
  'top-ten': {
    gameId: 'top-ten',
    style: 'coop',
    defaultView: 'sessions',
    primaryMetricLabel: 'Average Unicorns Kept %',
    primaryMetricHint:
      'Normalizes Unicorns Kept by Starting Unicorns so 4-player and 8-player tables compare cleanly!',
    groupScoreLabel: 'Unicorns Kept',
    groupScorePlaceholder: 'e.g. 5',
    denominatorLabel: 'Starting Unicorns',
    defaultDenominator: 5,
    playerScoreLabel: 'Note (opt)',
    filterFieldKey: 'difficulty',
    commentPlaceholder: 'e.g., "Surviving 5 rounds on Expert with 4 Unicorns still standing!"',
    extraFields: [
      {
        key: 'difficulty',
        label: 'Difficulty',
        type: 'select',
        options: ['Normal', 'Expert'],
        defaultValue: 'Normal',
        filterable: true,
      },
      { key: 'startingUnicorns', label: 'Starting Unicorns', type: 'number', defaultValue: 5, min: 1, max: 8 },
      { key: 'capnMvp', label: "Cap'n MVP", type: 'player-select', placeholder: 'Best Cap’n of the night' },
    ],
    computeSessionMetric: (entry) => {
      const start = Math.max(1, num(entry.details.startingUnicorns ?? entry.denominator, 5));
      const kept = Math.max(0, num(entry.teamOrGroupScore, 0));
      const rate = pct(kept, start);
      return {
        value: rate,
        display: `${rate}% (${kept}/${start} 🦄)`,
        subtext: `${entry.details.difficulty || 'Normal'}${entry.details.capnMvp ? ` • Cap'n: ${entry.details.capnMvp}` : ''}`,
        sortable: rate * 100 + kept,
      };
    },
    computeSummaryCards: (entries) => {
      if (entries.length === 0) {
        return [
          { label: 'Avg Unicorns Kept', value: '—', subtext: 'Unicorns Kept ÷ Starting', tone: 'accent' },
          { label: 'Best Survival Rate', value: '—', subtext: '100% = flawless 5 rounds', tone: 'emerald' },
          { label: 'Games Logged', value: '0', subtext: 'Normal & Expert modes', tone: 'default' },
        ];
      }
      const metrics = entries.map((e) => GAME_CONFIGS['top-ten'].computeSessionMetric(e));
      const avgPct = Math.round(metrics.reduce((s, m) => s + m.value, 0) / metrics.length);
      const best = [...metrics].sort((a, b) => b.sortable - a.sortable)[0];
      return [
        { label: 'Avg Unicorns Kept', value: `${avgPct}%`, subtext: `Across ${entries.length} games`, tone: 'accent' },
        { label: 'Best Survival Run', value: best.display, subtext: best.subtext || '', tone: 'emerald' },
        { label: 'Games Logged', value: String(entries.length), subtext: 'Co-op 1–10 intensity', tone: 'default' },
      ];
    },
    getPlayerEntryMetric: (entry) => {
      const start = Math.max(1, num(entry.details.startingUnicorns ?? entry.denominator, 5));
      return pct(Math.max(0, num(entry.teamOrGroupScore, 0)), start);
    },
    formatPlayerAvg: (v) => `${Math.round(v)}%`,
    formatPlayerBest: (v) => `${Math.round(v)}%`,
  },

  // #11 Wavelength
  wavelength: {
    gameId: 'wavelength',
    style: 'teams',
    defaultView: 'sessions',
    primaryMetricLabel: 'Average Points per Dial',
    primaryMetricHint:
      'Compares Teams races and 7-Card Co-op runs by average points earned per spectrum dial.',
    groupScoreLabel: 'Winning / Co-op Score',
    groupScorePlaceholder: 'e.g. 11',
    playerScoreLabel: 'Score',
    filterFieldKey: 'mode',
    commentPlaceholder: 'e.g., "Clue: Fruitcake on Holiday Gift spectrum — dead-center 4pt bullseye!"',
    extraFields: [
      {
        key: 'mode',
        label: 'Mode',
        type: 'select',
        options: ['Teams', '7-Card Co-op'],
        defaultValue: 'Teams',
        filterable: true,
      },
      { key: 'dials', label: 'Dials Played', type: 'number', defaultValue: 6, min: 1, max: 30 },
      { key: 'bullseyes', label: 'Bullseyes (4-pt)', type: 'number', placeholder: 'e.g. 3', min: 0 },
      { key: 'bestClue', label: 'Best Broadcaster Clue', type: 'text', placeholder: 'e.g. "Fruitcake" on Underrated↔Overrated' },
    ],
    computeSessionMetric: (entry) => {
      const dials = Math.max(1, num(entry.details.dials, 6));
      const score = entry.teamOrGroupScore ?? topPlayerScore(entry).score;
      const perDial = score / dials;
      return {
        value: perDial,
        display: `${round2(perDial)} pts/dial`,
        subtext: `${score} pts (${entry.details.mode || 'Teams'})`,
        sortable: perDial,
      };
    },
    computeSummaryCards: (entries) => {
      if (entries.length === 0) {
        return [
          { label: 'Avg Points / Dial', value: '—', subtext: 'Out of 4.00 max', tone: 'accent' },
          { label: 'Total Bullseyes', value: '0', subtext: '4-point dead centers', tone: 'gold' },
          { label: 'Sessions Logged', value: '0', subtext: 'Teams & 7-Card Co-op', tone: 'default' },
        ];
      }
      const metrics = entries.map((e) => GAME_CONFIGS.wavelength.computeSessionMetric(e));
      const avgDial = metrics.reduce((s, m) => s + m.value, 0) / metrics.length;
      const totalBullseyes = entries.reduce((s, e) => s + num(e.details.bullseyes, 0), 0);
      return [
        { label: 'All-Time Avg / Dial', value: `${round2(avgDial)} pts`, subtext: 'Across all logged dials', tone: 'accent' },
        { label: 'Total 4-Pt Bullseyes', value: String(totalBullseyes), subtext: 'Same-wavelength perfection', tone: 'gold' },
        { label: 'Sessions Logged', value: String(entries.length), subtext: 'Filterable by Mode', tone: 'default' },
      ];
    },
    getPlayerEntryMetric: (entry) => {
      const dials = Math.max(1, num(entry.details.dials, 6));
      const score = entry.teamOrGroupScore ?? topPlayerScore(entry).score;
      return score / dials;
    },
    formatPlayerAvg: (v) => `${round2(v)}/dial`,
    formatPlayerBest: (v) => `${round2(v)}/dial`,
  },

  // #12 Back to Back
  'back-to-back': {
    gameId: 'back-to-back',
    style: 'coop',
    defaultView: 'sessions',
    primaryMetricLabel: 'Average Points per Round (Max 2.00)',
    primaryMetricHint:
      'Normalizes total score by rounds (6, 8, or 10) — scoring above 1.50 pts/round means huge Back-to-Back 2× bonuses!',
    groupScoreLabel: 'Total Co-op Score',
    groupScorePlaceholder: 'e.g. 13',
    playerScoreLabel: 'Note (opt)',
    filterFieldKey: 'difficulty',
    commentPlaceholder: 'e.g., "Guessed PIRATE on Slate 2 and called PARROT face-down for 2×!"',
    extraFields: [
      {
        key: 'difficulty',
        label: 'Difficulty',
        type: 'select',
        options: ['Family', 'Classic', 'Tricky'],
        defaultValue: 'Classic',
        filterable: true,
      },
      {
        key: 'rounds',
        label: 'Rounds',
        type: 'select',
        options: ['6', '8', '10'],
        defaultValue: '8',
      },
      { key: 'bonuses', label: 'Back-to-Back 2× Bonuses', type: 'number', placeholder: 'e.g. 5', min: 0 },
    ],
    computeSessionMetric: (entry) => {
      const rounds = Math.max(1, num(entry.details.rounds ?? entry.denominator, 8));
      const score = num(entry.teamOrGroupScore, 0);
      const perRd = score / rounds;
      return {
        value: perRd,
        display: `${round2(perRd)} / 2.00`,
        subtext: `${score} pts in ${rounds} rds (${entry.details.difficulty || 'Classic'})`,
        sortable: perRd * 100 + score,
      };
    },
    computeSummaryCards: (entries) => {
      if (entries.length === 0) {
        return [
          { label: 'All-Time Avg / Round', value: '—', subtext: 'Scale: 0.00 to 2.00', tone: 'accent' },
          { label: 'Best Co-op Rate', value: '—', subtext: 'Hit 2× hidden-clue bonuses!', tone: 'emerald' },
          { label: 'Sessions Logged', value: '0', subtext: 'Filterable by Difficulty', tone: 'default' },
        ];
      }
      const metrics = entries.map((e) => GAME_CONFIGS['back-to-back'].computeSessionMetric(e));
      const avg = metrics.reduce((s, m) => s + m.value, 0) / metrics.length;
      const best = [...metrics].sort((a, b) => b.sortable - a.sortable)[0];
      return [
        { label: 'All-Time Avg / Round', value: `${round2(avg)} pts`, subtext: 'Max possible: 2.00 / rd', tone: 'accent' },
        { label: 'Best Run Rate', value: best.display, subtext: best.subtext || '', tone: 'emerald' },
        { label: 'Sessions Logged', value: String(entries.length), subtext: '5-slate co-op', tone: 'default' },
      ];
    },
    getPlayerEntryMetric: (entry) => {
      const rounds = Math.max(1, num(entry.details.rounds ?? entry.denominator, 8));
      return num(entry.teamOrGroupScore, 0) / rounds;
    },
    formatPlayerAvg: (v) => `${round2(v)}/rd`,
    formatPlayerBest: (v) => `${round2(v)}/rd`,
  },

  // #13 A Fake Artist Goes to New York
  'fake-artist-goes-to-new-york': {
    gameId: 'fake-artist-goes-to-new-york',
    style: 'competitive',
    defaultView: 'standings',
    primaryMetricLabel: 'Player Average Score & Win Rate',
    primaryMetricHint:
      'Tracks player average score, win rate, and iconic Fake Artist escapes & word guesses.',
    playerScoreLabel: 'Score',
    filterFieldKey: 'outcome',
    commentPlaceholder: 'e.g., "Fake Artist drew a random squiggle and STILL guessed Giraffe!"',
    extraFields: [
      { key: 'fakeArtist', label: 'Fake Artist', type: 'player-select', placeholder: 'Who was the Fake Artist?' },
      {
        key: 'outcome',
        label: 'Outcome',
        type: 'select',
        options: ['Artists Won', 'Fake Escaped', 'Fake Guessed Word'],
        defaultValue: 'Artists Won',
        filterable: true,
      },
      { key: 'secretWord', label: 'Secret Word', type: 'text', placeholder: 'e.g. Giraffe' },
    ],
    computeSessionMetric: (entry) => {
      const { winner, score } = topPlayerScore(entry);
      return {
        value: score,
        display: `${entry.details.outcome || 'Artists Won'}`,
        subtext: `Top: ${winner} (${score} pts)${entry.details.fakeArtist ? ` • Fake: ${entry.details.fakeArtist}` : ''}`,
        sortable: score,
      };
    },
    computeSummaryCards: (entries, standings) => defaultCompetitiveSummary(entries, standings, 'pts'),
  },

  // #14 Telestrations
  telestrations: {
    gameId: 'telestrations',
    style: 'competitive',
    defaultView: 'standings',
    primaryMetricLabel: 'Average Score & Funniest Mutations',
    primaryMetricHint:
      'Preserves your hilarious drawing-telephone mutations alongside player average scores.',
    playerScoreLabel: 'Score',
    filterFieldKey: 'mode',
    commentPlaceholder: 'e.g., "How did SNOWMAN turn into ANGRY BROCCOLI in 4 passes?!"',
    extraFields: [
      {
        key: 'mode',
        label: 'Mode',
        type: 'select',
        options: ['Casual', 'Friendly', 'Competitive'],
        defaultValue: 'Friendly',
        filterable: true,
      },
      {
        key: 'funniestMutation',
        label: 'Funniest Prompt Mutation',
        type: 'text',
        placeholder: 'e.g. Banana → Alien Taco',
      },
    ],
    computeSessionMetric: (entry) => {
      const { winner, score } = topPlayerScore(entry);
      return {
        value: score,
        display: score > 0 ? `${score} pts` : String(entry.details.mode || 'Friendly'),
        subtext: entry.details.funniestMutation
          ? String(entry.details.funniestMutation)
          : `Winner: ${winner}`,
        sortable: score,
      };
    },
    computeSummaryCards: (entries, standings) => defaultCompetitiveSummary(entries, standings, 'pts'),
  },

  // #15 Wits & Wagers
  'wits-and-wagers': {
    gameId: 'wits-and-wagers',
    style: 'competitive',
    defaultView: 'standings',
    primaryMetricLabel: 'Average Final Bankroll & High Score',
    primaryMetricHint:
      'Ranked by average Vegas bankroll per game, plus biggest long-shot odds hit!',
    playerScoreLabel: 'Bankroll',
    commentPlaceholder: 'e.g., "Went ALL-IN on 6:1 ALL TOO HIGH on Question 7 and swept the table!"',
    extraFields: [
      {
        key: 'biggestOdds',
        label: 'Biggest Odds Hit',
        type: 'select',
        options: ['2:1', '3:1', '4:1', '5:1', '6:1 All Too High'],
        defaultValue: '4:1',
      },
      { key: 'questions', label: 'Questions Played', type: 'number', defaultValue: 7, min: 1, max: 20 },
    ],
    computeSessionMetric: (entry) => defaultCompetitiveMetric(entry, 'chips'),
    computeSummaryCards: (entries, standings) => defaultCompetitiveSummary(entries, standings, 'chips'),
  },

  // #16 MonsDRAWsity
  monsdrawsity: {
    gameId: 'monsdrawsity',
    style: 'competitive',
    defaultView: 'standings',
    primaryMetricLabel: 'Average Score per Round',
    primaryMetricHint:
      'Normalizes sketch-artist points by Rounds Played, filterable by Classic, Wild, and Chaos doodle creatures!',
    playerScoreLabel: 'Total Score',
    filterFieldKey: 'difficulty',
    commentPlaceholder: 'e.g., "Everyone remembered the top hat and polka dots, but forgot the teacup!"',
    extraFields: [
      {
        key: 'difficulty',
        label: 'Difficulty',
        type: 'select',
        options: ['Classic', 'Wild', 'Chaos'],
        defaultValue: 'Classic',
        filterable: true,
      },
      { key: 'rounds', label: 'Rounds Played', type: 'number', defaultValue: 5, min: 1, max: 20 },
      { key: 'funniestCreature', label: 'Funniest Doodle Creature', type: 'text', placeholder: 'e.g. Sir Pancake Hat' },
    ],
    computeSessionMetric: (entry) => {
      const rounds = Math.max(1, num(entry.details.rounds, 5));
      const { winner, score } = topPlayerScore(entry);
      const perRd = score / rounds;
      return {
        value: perRd,
        display: `${round2(perRd)} pts/rd`,
        subtext: `${winner}: ${score} pts (${entry.details.difficulty || 'Classic'})`,
        sortable: perRd,
      };
    },
    computeSummaryCards: (entries, standings) => {
      if (entries.length === 0) {
        return [
          { label: 'Top Artist Avg/Rd', value: '—', subtext: 'Score ÷ Rounds Played', tone: 'accent' },
          { label: 'Best Session Rate', value: '—', subtext: 'Filterable by Difficulty', tone: 'gold' },
          { label: 'Sketches Logged', value: '0', subtext: '20-sec memory doodles', tone: 'default' },
        ];
      }
      const leader = standings[0];
      const validBests = standings.map((s) => s.bestScore).filter(Number.isFinite);
      const best = validBests.length > 0 ? Math.max(...validBests) : null;
      return [
        {
          label: 'Top Artist Avg/Rd',
          value: leader ? `${leader.name} (${leader.averageDisplay})` : '—',
          subtext: `${leader?.winRate ?? 0}% win rate`,
          tone: 'accent',
        },
        {
          label: 'Best Round Rate',
          value: best !== null ? `${round2(best)} pts/rd` : '—',
          subtext: 'Highest normalized game',
          tone: 'gold',
        },
        { label: 'Sketches Logged', value: String(entries.length), subtext: 'Silly doodle creatures', tone: 'default' },
      ];
    },
    getPlayerEntryMetric: (entry, p) => {
      if (p.score === undefined) return null;
      const rounds = Math.max(1, num(entry.details.rounds, 5));
      return p.score / rounds;
    },
    formatPlayerAvg: (v) => `${round2(v)}/rd`,
    formatPlayerBest: (v) => `${round2(v)}/rd`,
  },

  // #17 Balderdash
  balderdash: {
    gameId: 'balderdash',
    style: 'competitive',
    defaultView: 'standings',
    primaryMetricLabel: 'Average Score & Win Rate',
    primaryMetricHint:
      'Ranked by average score per game, plus a hall of fame for your most convincing fake definitions!',
    playerScoreLabel: 'Score',
    filterFieldKey: 'favoriteCategory',
    commentPlaceholder: 'e.g., "4 people voted for my fake definition of SNURFLE — cried laughing!"',
    extraFields: [
      { key: 'bestBluff', label: 'Best Winning Bluff', type: 'text', placeholder: 'e.g. "A tiny brass spoon for Victorian marmalade"' },
      {
        key: 'favoriteCategory',
        label: 'Favorite Category',
        type: 'select',
        options: ['Obscure Words', 'Real People', 'Acronyms', 'Weird Laws & Dates', 'Quirky Movies'],
        defaultValue: 'Obscure Words',
        filterable: true,
      },
    ],
    computeSessionMetric: (entry) => defaultCompetitiveMetric(entry, 'pts'),
    computeSummaryCards: (entries, standings) => defaultCompetitiveSummary(entries, standings, 'pts'),
  },

  // #18 The Chameleon
  'the-chameleon': {
    gameId: 'the-chameleon',
    style: 'competitive',
    defaultView: 'standings',
    primaryMetricLabel: 'Average Score & Win Rate',
    primaryMetricHint:
      'Tracks player average scores and Chameleon escapes/catches across your 4×4 topic cards.',
    playerScoreLabel: 'Score',
    filterFieldKey: 'outcome',
    commentPlaceholder: 'e.g., "Said COLD on the Pizza Toppings grid and somehow blended right in!"',
    extraFields: [
      { key: 'chameleon', label: 'Chameleon', type: 'player-select', placeholder: 'Who was the Chameleon?' },
      { key: 'topicCard', label: 'Topic Card', type: 'text', placeholder: 'e.g. Pizza Toppings' },
      {
        key: 'outcome',
        label: 'Outcome',
        type: 'select',
        options: ['Caught', 'Escaped', 'Guessed Word'],
        defaultValue: 'Caught',
        filterable: true,
      },
    ],
    computeSessionMetric: (entry) => {
      const { winner, score } = topPlayerScore(entry);
      return {
        value: score,
        display: `${score} pts (${entry.details.outcome || 'Caught'})`,
        subtext: `Winner: ${winner}${entry.details.topicCard ? ` • ${entry.details.topicCard}` : ''}`,
        sortable: score,
      };
    },
    computeSummaryCards: (entries, standings) => defaultCompetitiveSummary(entries, standings, 'pts'),
  },

  // #19 Say Anything
  'say-anything': {
    gameId: 'say-anything',
    style: 'competitive',
    defaultView: 'standings',
    primaryMetricLabel: 'Average Score & Win Rate',
    primaryMetricHint:
      'Ranked by average score per game and saves your funniest winning answers forever.',
    playerScoreLabel: 'Score',
    commentPlaceholder: 'e.g., "Melinda picked Napping in a Sunbeam over Teleportation!"',
    extraFields: [
      { key: 'funniestAnswer', label: 'Funniest Winning Answer', type: 'text', placeholder: 'e.g. "Endless warm garlic knots"' },
      { key: 'rounds', label: 'Rounds Played', type: 'number', defaultValue: 6, min: 1 },
    ],
    computeSessionMetric: (entry) => defaultCompetitiveMetric(entry, 'pts'),
    computeSummaryCards: (entries, standings) => defaultCompetitiveSummary(entries, standings, 'pts'),
  },

  // #20 Decrypto
  decrypto: {
    gameId: 'decrypto',
    style: 'teams',
    defaultView: 'sessions',
    primaryMetricLabel: 'Team Win Rate & Fewest Miscommunications',
    primaryMetricHint:
      'Tracks White vs. Black espionage wins and rewards clean transmissions with 0 Miscommunications!',
    groupScoreLabel: 'Miscommunications (0–2)',
    groupScorePlaceholder: 'e.g. 0',
    playerScoreLabel: 'Team (opt)',
    lowerIsBetter: true,
    filterFieldKey: 'winningTeam',
    commentPlaceholder: 'e.g., "White intercepted Black’s 3-1-4 code in Round 4 with zero miscommunications!"',
    extraFields: [
      {
        key: 'winningTeam',
        label: 'Winning Team',
        type: 'select',
        options: ['White Team', 'Black Team'],
        defaultValue: 'White Team',
        filterable: true,
      },
      { key: 'rounds', label: 'Rounds Played', type: 'number', defaultValue: 5, min: 1, max: 8 },
      { key: 'interceptions', label: 'Interceptions (0–2)', type: 'number', defaultValue: 2, min: 0, max: 2 },
    ],
    computeSessionMetric: (entry) => {
      const miscomms = Math.max(0, num(entry.teamOrGroupScore, 0));
      const team = String(entry.details.winningTeam || 'White Team');
      const intercepts = num(entry.details.interceptions, 0);
      return {
        value: miscomms,
        display: `${team} (${miscomms} miscomm)`,
        subtext: `${intercepts} interceptions • ${entry.details.rounds || 5} rounds`,
        sortable: 100 - miscomms * 20 + intercepts * 5,
      };
    },
    computeSummaryCards: (entries) => {
      if (entries.length === 0) {
        return [
          { label: 'White vs. Black', value: '0 – 0', subtext: 'Codebreaker record', tone: 'accent' },
          { label: 'Cleanest Signal', value: '—', subtext: 'Fewest miscommunications', tone: 'emerald' },
          { label: 'Missions Logged', value: '0', subtext: 'Filterable by team', tone: 'default' },
        ];
      }
      const whiteWins = entries.filter((e) => String(e.details.winningTeam) === 'White Team').length;
      const blackWins = entries.length - whiteWins;
      const avgMiscomm =
        entries.reduce((s, e) => s + Math.max(0, num(e.teamOrGroupScore, 0)), 0) / entries.length;
      const zeroMiscomms = entries.filter((e) => num(e.teamOrGroupScore, 0) === 0).length;
      return [
        { label: 'White vs. Black', value: `${whiteWins} – ${blackWins}`, subtext: `${pct(whiteWins, entries.length)}% White wins`, tone: 'accent' },
        { label: 'Avg Miscommunications', value: round2(avgMiscomm), subtext: `${zeroMiscomms} clean 0-error wins`, tone: 'emerald' },
        { label: 'Missions Logged', value: String(entries.length), subtext: 'Team code-breaking', tone: 'default' },
      ];
    },
    getPlayerEntryMetric: (entry) => Math.max(0, num(entry.teamOrGroupScore, 0)),
    formatPlayerAvg: (v) => `${round2(v)} err`,
    formatPlayerBest: (v) => `${Math.round(v)} err`,
  },
};

const LEGACY_CONFIG_ALIASES: Record<string, string> = {
  medium: 'word-bridges',
  'phantom-ink': 'invisible-ink',
};

export function getLeaderboardConfig(gameId: string): GameLeaderboardConfig {
  const resolvedId = LEGACY_CONFIG_ALIASES[gameId] ?? gameId;
  if (GAME_CONFIGS[resolvedId]) return GAME_CONFIGS[resolvedId];
  return {
    gameId: resolvedId,
    style: 'competitive',
    defaultView: 'standings',
    primaryMetricLabel: 'Player Average Score',
    primaryMetricHint: 'Ranked by average score per game.',
    playerScoreLabel: 'Score',
    commentPlaceholder: 'Add a fun memory from game night!',
    extraFields: [],
    computeSessionMetric: (entry) => defaultCompetitiveMetric(entry, 'pts'),
    computeSummaryCards: (entries, standings) => defaultCompetitiveSummary(entries, standings, 'pts'),
  };
}

/**
 * Aggregates player standings across entries for a given game, focusing on
 * Average Score (not cumulative raw totals) + Win Rate + Best Run + Pink Cow count.
 */
export function computePlayerStandings(
  entries: LeaderboardEntry[],
  config: GameLeaderboardConfig
): PlayerStandingRow[] {
  const map = new Map<
    string,
    {
      name: string;
      colorId?: LeaderboardPlayerScore['colorId'];
      gamesPlayed: number;
      wins: number;
      metrics: number[];
      pinkCowCount: number;
    }
  >();

  for (const entry of entries) {
    const pinkCowName = String(entry.details.pinkCowHolder || '').trim().toLowerCase();

    // Determine implicit winners if none explicitly marked on competitive games
    const hasExplicitWinner = entry.players.some((p) => p.isWinner);
    const maxScore =
      config.style === 'competitive' && entry.players.length > 0
        ? Math.max(...entry.players.map((p) => num(p.score, -Infinity)))
        : null;

    for (const p of entry.players) {
      const trimmed = p.name.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      let rec = map.get(key);
      if (!rec) {
        rec = {
          name: trimmed,
          colorId: p.colorId,
          gamesPlayed: 0,
          wins: 0,
          metrics: [],
          pinkCowCount: 0,
        };
        map.set(key, rec);
      } else if (p.colorId && !rec.colorId) {
        rec.colorId = p.colorId;
      }

      rec.gamesPlayed += 1;

      const isWin = hasExplicitWinner
        ? Boolean(p.isWinner)
        : config.style === 'competitive' && maxScore !== null && num(p.score, -Infinity) === maxScore && maxScore > 0;
      if (isWin) rec.wins += 1;

      if (pinkCowName && pinkCowName === key) {
        rec.pinkCowCount += 1;
      }

      const metricVal = config.getPlayerEntryMetric
        ? config.getPlayerEntryMetric(entry, p)
        : p.score !== undefined
          ? p.score
          : entry.teamOrGroupScore;

      if (metricVal !== null && Number.isFinite(metricVal)) {
        rec.metrics.push(metricVal);
      }
    }
  }

  const rowsWithMeta: { row: PlayerStandingRow; hasMetrics: boolean }[] = [];
  for (const rec of map.values()) {
    const hasMetrics = rec.metrics.length > 0;
    const avg = hasMetrics
      ? rec.metrics.reduce((a, b) => a + b, 0) / rec.metrics.length
      : NaN;
    const best = hasMetrics
      ? config.lowerIsBetter
        ? Math.min(...rec.metrics)
        : Math.max(...rec.metrics)
      : NaN;

    rowsWithMeta.push({
      hasMetrics,
      row: {
        name: rec.name,
        colorId: rec.colorId,
        gamesPlayed: rec.gamesPlayed,
        wins: rec.wins,
        winRate: pct(rec.wins, rec.gamesPlayed),
        averageScore: hasMetrics ? avg : 0,
        averageDisplay: hasMetrics
          ? config.formatPlayerAvg
            ? config.formatPlayerAvg(avg)
            : `${round1(avg)} avg`
          : '—',
        bestScore: hasMetrics ? best : NaN,
        bestDisplay: hasMetrics
          ? config.formatPlayerBest
            ? config.formatPlayerBest(best)
            : String(Math.round(best * 10) / 10)
          : '—',
        pinkCowCount: rec.pinkCowCount,
      },
    });
  }

  rowsWithMeta.sort((a, b) => {
    if (a.hasMetrics !== b.hasMetrics) return a.hasMetrics ? -1 : 1;
    if (a.hasMetrics && b.hasMetrics) {
      const diff = config.lowerIsBetter
        ? a.row.averageScore - b.row.averageScore
        : b.row.averageScore - a.row.averageScore;
      if (Math.abs(diff) > 0.001) return diff;
    }
    if (b.row.winRate !== a.row.winRate) return b.row.winRate - a.row.winRate;
    return b.row.gamesPlayed - a.row.gamesPlayed;
  });

  return rowsWithMeta.map((item) => item.row);
}
