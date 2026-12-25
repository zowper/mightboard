import type { ComponentType } from 'react';

export type GameSource = 'pdf' | 'requested' | 'recommended';

export type GameDifficulty = 'Easy' | 'Medium' | 'Hard';

export type GameMode = 'Competitive' | 'Cooperative' | 'Teams' | 'Hidden Role';

export type GameCategory =
  | 'Word'
  | 'Drawing'
  | 'Deduction'
  | 'Bluffing'
  | 'Trivia'
  | 'Party'
  | 'Co-op'
  | 'Speed'
  | 'Teams'
  | 'Spectrum'
  | 'Social Deduction'
  | 'Investing'
  | 'Puzzle'
  | 'Stunts';

export type PlayerCountFilter = 'all' | '2' | '3-4' | '5-6' | '7-12';

export interface GameSupplies {
  whiteboards: string;
  markers: string;
  extras: string[];
}

export interface GameCardRules {
  overview: string;
  setup: string[];
  howToPlay: string[];
  scoringAndWin: string[];
  appCompanionTip: string;
}

export interface GameAppModuleSpec {
  moduleType: string;
  widgets: string[];
  datasets: string[];
  timers: string[];
  passAndPlay: boolean;
  scoreHelper: string;
  notes: string;
}

export interface GameArtDirection {
  visualConcept: string;
  focalSubject: string;
  paletteNotes: string;
  mood: string;
}

/**
 * Shared 20-game catalog contract aligned with docs/GAME_CATALOG.json.
 * Phase 2 game workers drop definitions matching this exact interface into the registry.
 */
export interface GameDefinition {
  id: string; // URL slug, e.g. "blank-slate"
  number: number; // 1..20
  title: string;
  tagline: string;
  source: GameSource;
  players: string; // Display label, e.g. "3–8" or "4–12"
  minPlayers: number;
  maxPlayers: number;
  playTime: string; // e.g. "15–30 min"
  difficulty: GameDifficulty;
  mode: GameMode;
  /** True when a Competitive or Teams game also includes a built-in Co-op Mode variant */
  hasCoopMode?: boolean;
  categories: GameCategory[];
  accentColor: string; // Vibrant dry-erase marker hex
  supplies: GameSupplies;
  cardRules: GameCardRules;
  fullRulesMarkdown: string;
  appModuleSpec?: string | GameAppModuleSpec;
  artDirection?: GameArtDirection;
  /** Optional custom artwork path override; defaults to `./artwork/${id}.png` */
  artworkUrl?: string;
  /** Optional default timer duration in seconds when launching timer from this game */
  defaultTimerSeconds?: number;
}

export type MarkerColorId =
  | 'cobalt'
  | 'coral'
  | 'emerald'
  | 'marigold'
  | 'plum'
  | 'teal'
  | 'crimson'
  | 'indigo'
  | 'cyan'
  | 'lime'
  | 'magenta'
  | 'slate';

export interface MarkerColor {
  id: MarkerColorId;
  name: string;
  hex: string;
  /** Darkened accessible button background ensuring >= 4.5:1 contrast with white text */
  buttonBg: string;
  /** Soft tinted surface for badges/cards */
  softBg: string;
  /** High-contrast dark ink text for softBg badges */
  softText: string;
  borderHex: string;
}

export interface Player {
  id: string;
  name: string;
  colorId: MarkerColorId;
  score: number;
  teamId?: string;
}

export interface Team {
  id: string;
  name: string;
  colorId: MarkerColorId;
}

export interface ScoreHistoryEntry {
  id: string;
  timestamp: number;
  playerId: string;
  playerName: string;
  delta: number;
  previousScore: number;
  reason?: string;
}

/**
 * Props injected into every bespoke game Play Companion component.
 */
export interface GameCompanionProps {
  game: GameDefinition;
  players: Player[];
  awardPoints: (playerId: string, delta: number, reason?: string) => void;
  openScorekeeper: () => void;
  openTimer: (initialSeconds?: number, autoStart?: boolean) => void;
  soundEnabled: boolean;
}

export interface GameRegistryEntry {
  definition: GameDefinition;
  Component?: ComponentType<GameCompanionProps>;
  /** True for initial Phase 1 placeholder entries that Phase 2 replaces */
  isDemo?: boolean;
}
