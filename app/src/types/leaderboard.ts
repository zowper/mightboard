import type { MarkerColorId } from './game';

export interface LeaderboardPlayerScore {
  name: string;
  colorId?: MarkerColorId;
  score?: number;
  isWinner?: boolean;
}

export interface LeaderboardEntry {
  id: string;
  gameId: string;
  /** YYYY-MM-DD local date */
  date: string;
  players: LeaderboardPlayerScore[];
  /** Used by co-op and team-score games (e.g. Just One cards won, Cross Clues solved, Wavelength score) */
  teamOrGroupScore: number | null;
  /** Optional denominator for normalized averages / rates (e.g. 13 cards, 16 grid cells, 6 rounds) */
  denominator?: number | null;
  /** Game-specific structured details (difficulty, grid size, outcome, secret word, pink cow, etc.) */
  details: Record<string, string | number>;
  /** Fun memory note from game night */
  comment: string;
  createdAt: number;
  updatedAt: number;
}

export type ExtraFieldType = 'select' | 'number' | 'text' | 'player-select';

export interface ExtraFieldConfig {
  key: string;
  label: string;
  type: ExtraFieldType;
  options?: string[];
  defaultValue?: string | number;
  placeholder?: string;
  min?: number;
  max?: number;
  /** Shows as quick-filter pills on the game's leaderboard */
  filterable?: boolean;
}

export interface ComputedSessionMetric {
  /** Primary numeric value for sorting/averaging */
  value: number;
  /** Human-readable headline badge (e.g. "11 / 13 (85%)" or "1.67 pts/rd") */
  display: string;
  /** Optional secondary line (e.g. "13-card avg: 11.0" or "Solved Rd 3") */
  subtext?: string;
  /** Higher is better in sort order (already negated if lowerIsBetter) */
  sortable: number;
}

export interface StatCardData {
  label: string;
  value: string;
  subtext: string;
  tone?: 'default' | 'accent' | 'emerald' | 'gold' | 'coral';
}

export interface PlayerStandingRow {
  name: string;
  colorId?: MarkerColorId;
  gamesPlayed: number;
  wins: number;
  winRate: number;
  /** Primary smart average score for this game */
  averageScore: number;
  averageDisplay: string;
  bestScore: number;
  bestDisplay: string;
  /** Playful Herd Mentality tracker */
  pinkCowCount: number;
}

export interface GameLeaderboardConfig {
  gameId: string;
  style: 'coop' | 'competitive' | 'teams';
  /** Default view tab inside LeaderboardPanel */
  defaultView: 'standings' | 'sessions';
  primaryMetricLabel: string;
  primaryMetricHint: string;
  /** Label for the main group/session score input (coop/teams) */
  groupScoreLabel?: string;
  groupScorePlaceholder?: string;
  /** Optional denominator input label (e.g. Cards Played, Grid Size, Rounds Played) */
  denominatorLabel?: string;
  defaultDenominator?: number;
  /** Label for individual player score inputs */
  playerScoreLabel: string;
  lowerIsBetter?: boolean;
  /** Key in `details` to expose as quick-filter pills */
  filterFieldKey?: string;
  commentPlaceholder: string;
  extraFields: ExtraFieldConfig[];
  /** Computes the smart per-session metric */
  computeSessionMetric: (entry: LeaderboardEntry) => ComputedSessionMetric;
  /** Computes the 3 top summary cards for this game */
  computeSummaryCards: (
    entries: LeaderboardEntry[],
    standings: PlayerStandingRow[]
  ) => [StatCardData, StatCardData, StatCardData];
  /** Optional custom player-average extractor per entry (defaults to player's score or normalized session score) */
  getPlayerEntryMetric?: (
    entry: LeaderboardEntry,
    player: LeaderboardPlayerScore
  ) => number | null;
  formatPlayerAvg?: (avg: number) => string;
  formatPlayerBest?: (best: number) => string;
}
