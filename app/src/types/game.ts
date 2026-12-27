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

export interface CanonicalRuleStep {
  /** Short 2–4 word scannable action title, e.g. "Write 1 Clue" (ALWAYS required, no markdown asterisks) */
  label: string;
  /** Single crisp sentence (target <= 115 chars for 2-up print card legibility; inline **bold** allowed) */
  text: string;
  /** Optional phase/branch header (e.g. "Option A — Ask", "Option B — Guess", "Round 1–3") */
  group?: string;
  /** Optional extra nuance shown on Web & 8.5x11 Full-Page only (kept off 2-up cardstock) */
  detail?: string;
}

export interface CanonicalBoardTemplate {
  /** Short title, e.g. "30-Second Whiteboard Sheet" or "7×7 Exit Grid" */
  title: string;
  /** 2–4 crisp drawing instructions shown inline in Quick Setup */
  steps: string[];
}

export type CanonicalExampleStatus =
  | 'neutral'
  | 'win'
  | 'cancelled'
  | 'warning'
  | 'callout';

export interface CanonicalExampleLine {
  /** Short role or player label, e.g. "Spymaster", "Alex & Sam", "Real Prompt" */
  label: string;
  /** Concise dry-erase text */
  text: string;
  /** Semantic status — replaces the broken boolean highlight -> "★ Winner" bug */
  status?: CanonicalExampleStatus;
  /** Optional explicit badge pill text, e.g. "Exact Pair +3", "Cancelled!", "Pink Cow!", "Suspicious?" */
  badge?: string;
}

export interface CanonicalWorkedExample {
  /** Short scenario header, e.g. "Mystery Word: CAMPFIRE" */
  scenario: string;
  /** 2–4 concise lines */
  lines: CanonicalExampleLine[];
  /** 1 concise takeaway sentence */
  takeaway: string;
}

export interface CanonicalScoringTable {
  title: string;
  /** 'inline' renders directly in Layer 4 & QuickRulesSheet; 'appendix' renders in Layer 5 & 8.5x11 Full-Page */
  display: 'inline' | 'appendix';
  columns: string[];
  rows: string[][];
}

export interface CanonicalCoopMode {
  /** Co-op variant name, e.g. "Perfect Pairs", "Protect the Herd" */
  name: string;
  /** 1 crisp sentence (<= 135 chars) for 2-up print card & Web Co-op banner */
  cardSummary: string;
  /** Optional 2–4 extra bullets for Web & 8.5x11 (do NOT repeat cardSummary verbatim) */
  fullRules?: string[];
}

export interface CanonicalAppHandoff {
  /** 1 crisp sentence (<= 125 chars) for 2-up Print QR footer & compact summary */
  cardSummary: string;
  /** Pass-the-Phone (single device) handoff note for Web */
  soloNote?: string;
  /** Live Table (multi-phone sync) handoff note for Web */
  liveTableNote?: string;
}

export interface CanonicalRuleReference {
  scoringTable?: CanonicalScoringTable;
  clueOrAnswerRules?: {
    allowed: string[];
    notAllowed: string[];
  };
  playerCountTweaks?: string[];
  variants?: Array<{ name: string; description: string }>;
  edgeCases?: string[];
}

export interface CanonicalGameRules {
  /** 1 punchy sentence (<= 24 words): who plays, what you do, how you win */
  oneLiner: string;
  /** 2–3 short setup bullets (<= 95 chars each); do NOT repeat whiteboard/marker counts from supplies */
  setup: string[];
  /** Inline whiteboard drawing blueprint for grid/sheet games */
  boardTemplate?: CanonicalBoardTemplate;
  /** 3–5 clean, uniform bold-labeled steps */
  turnSteps: CanonicalRuleStep[];
  /** 1–2 critical "Watch Out" rules; goldenRules[0] prints on the 2-up card! */
  goldenRules: string[];
  /** Optional explicit "Game ends when…" distinct from winCondition */
  endTrigger?: string;
  /** Clear winning condition (crowned with ★ Trophy) */
  winCondition: string;
  /** 1–3 crisp scoring bullets (NEVER mix Co-op text into scoringBullets!) */
  scoringBullets: string[];
  /** Dedicated Co-op block — ONLY set on the 13 hasCoopMode:true games (omit on 5 native Co-op & 15 non-Co-op) */
  coopMode?: CanonicalCoopMode;
  /** App companion role + Pass-the-Phone vs Live Table split */
  appHandoff: CanonicalAppHandoff;
  /** Canonical worked example (shared across Web RulesView & 8.5x11 Full-Page print) */
  workedExample: CanonicalWorkedExample;
  /** Delta-only appendix (never rewrites Goal/Setup/Turn Flow!) */
  reference?: CanonicalRuleReference;
  /** Canonical role/mechanic glossary terms for this game */
  canonicalTerms?: string[];
}

export type RulePeekSection = 'setup' | 'turn' | 'scoring' | 'clue-rules';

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
 * Shared 33-game catalog contract aligned with docs/GAME_CATALOG.json.
 * Every game definition in the registry conforms to this interface.
 */
export interface GameDefinition {
  id: string; // URL slug, e.g. "blank-slate"
  number: number; // 1..33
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
  /** Canonical structured rules (single source of truth for Web, QuickRulesSheet, and Print Studio) */
  rules?: CanonicalGameRules;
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
