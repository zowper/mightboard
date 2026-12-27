export type RouteSide = 'N' | 'E' | 'S' | 'W';
export type RouteKind = 'highway' | 'rail';

export interface RouteTileDef {
  id: string;
  name: string;
  shortLabel: string;
  /** Edges connected by Highway */
  highways: RouteSide[];
  /** Edges connected by Railway */
  rails: RouteSide[];
  /** True when Highway bridges cleanly over Railway without connecting */
  isOverpass?: boolean;
  /** True when Highways and Railways meet & transfer at a center Station square */
  hasStation?: boolean;
  /** Helpful tip for drawing on whiteboard */
  hint: string;
}

export interface RolledRouteDie {
  dieIndex: number; // 0, 1, 2 = Standard Route Dice; 3 = Overpass / Station Die
  dieType: 'standard' | 'connector';
  face: RouteTileDef;
}

/**
 * 6 authentic faces on each of the 3 Standard Route Dice.
 */
export const STANDARD_ROUTE_DIE_FACES: readonly RouteTileDef[] = [
  {
    id: 'h-straight',
    name: 'Straight Highway',
    shortLabel: 'Hwy Straight',
    highways: ['N', 'S'],
    rails: [],
    hint: 'Connects two opposite edges with a dashed Highway.',
  },
  {
    id: 'h-curve',
    name: 'Curved Highway',
    shortLabel: 'Hwy Curve',
    highways: ['N', 'E'],
    rails: [],
    hint: '90° Highway turn — rotate to any corner.',
  },
  {
    id: 'h-tee',
    name: 'Highway T-Junction',
    shortLabel: 'Hwy T-Jct',
    highways: ['N', 'E', 'W'],
    rails: [],
    hint: '3-way Highway branch — great for splitting toward multiple exits.',
  },
  {
    id: 'r-straight',
    name: 'Straight Railway',
    shortLabel: 'Rail Straight',
    highways: [],
    rails: ['N', 'S'],
    hint: 'Connects two opposite edges with a cross-hatched Railway.',
  },
  {
    id: 'r-curve',
    name: 'Curved Railway',
    shortLabel: 'Rail Curve',
    highways: [],
    rails: ['N', 'E'],
    hint: '90° Railway curve — rotate or flip freely.',
  },
  {
    id: 'r-tee',
    name: 'Railway T-Junction',
    shortLabel: 'Rail T-Jct',
    highways: [],
    rails: ['N', 'E', 'W'],
    hint: '3-way Railway branch for linking outer rail exits.',
  },
] as const;

/**
 * 6 authentic faces on the 4th Overpass & Station Connector Die
 * (2× Overpass, 2× Straight Station, 2× Curved Station).
 */
export const CONNECTOR_ROUTE_DIE_FACES: readonly RouteTileDef[] = [
  {
    id: 'overpass-a',
    name: 'Highway Overpass',
    shortLabel: 'Overpass',
    highways: ['N', 'S'],
    rails: ['W', 'E'],
    isOverpass: true,
    hint: 'Highway bridges OVER Railway — they cross without connecting!',
  },
  {
    id: 'overpass-b',
    name: 'Highway Overpass',
    shortLabel: 'Overpass',
    highways: ['N', 'S'],
    rails: ['W', 'E'],
    isOverpass: true,
    hint: 'Highway bridges OVER Railway — they cross without connecting!',
  },
  {
    id: 'station-straight-a',
    name: 'Straight Station',
    shortLabel: 'Straight Stn',
    highways: ['N'],
    rails: ['S'],
    hasStation: true,
    hint: 'Transfers a Highway directly into a Railway across a center Station.',
  },
  {
    id: 'station-straight-b',
    name: 'Straight Station',
    shortLabel: 'Straight Stn',
    highways: ['N'],
    rails: ['S'],
    hasStation: true,
    hint: 'Transfers a Highway directly into a Railway across a center Station.',
  },
  {
    id: 'station-curve-a',
    name: 'Curved Station',
    shortLabel: 'Curved Stn',
    highways: ['N'],
    rails: ['E'],
    hasStation: true,
    hint: '90° Station turning a Highway into a Railway (or vice versa!).',
  },
  {
    id: 'station-curve-b',
    name: 'Curved Station',
    shortLabel: 'Curved Stn',
    highways: ['N'],
    rails: ['E'],
    hasStation: true,
    hint: '90° Station turning a Highway into a Railway (or vice versa!).',
  },
] as const;

/**
 * All 6 authentic Special Route 4-way Junctions.
 * Rules: Max 3 used per game, max 1 per round, each unique Special Route may only be used once!
 */
export const SPECIAL_ROUTE_TILES: readonly RouteTileDef[] = [
  {
    id: 'sp-4h',
    name: 'Highway Crossroads',
    shortLabel: '4-Way Hwy',
    highways: ['N', 'E', 'S', 'W'],
    rails: [],
    hint: 'Connects all 4 sides with Highways.',
  },
  {
    id: 'sp-4r',
    name: 'Grand Rail Hub',
    shortLabel: '4-Way Rail',
    highways: [],
    rails: ['N', 'E', 'S', 'W'],
    hint: 'Connects all 4 sides with Railways.',
  },
  {
    id: 'sp-3h1r',
    name: 'Highway Hub Station',
    shortLabel: '3 Hwy + 1 Rail',
    highways: ['N', 'E', 'W'],
    rails: ['S'],
    hasStation: true,
    hint: '3 Highways and 1 Railway linked together via a Station.',
  },
  {
    id: 'sp-3r1h',
    name: 'Rail Hub Station',
    shortLabel: '3 Rail + 1 Hwy',
    highways: ['S'],
    rails: ['N', 'E', 'W'],
    hasStation: true,
    hint: '3 Railways and 1 Highway linked together via a Station.',
  },
  {
    id: 'sp-2h2r-opp',
    name: 'Cross-Transfer Station',
    shortLabel: '2 Opp Hwy + 2 Rail',
    highways: ['N', 'S'],
    rails: ['E', 'W'],
    hasStation: true,
    hint: 'Opposite Highways & opposite Railways all connected at a Station!',
  },
  {
    id: 'sp-2h2r-adj',
    name: 'Corner-Transfer Station',
    shortLabel: '2 Adj Hwy + 2 Rail',
    highways: ['N', 'E'],
    rails: ['S', 'W'],
    hasStation: true,
    hint: 'Two adjacent Highways & two adjacent Railways joined at a Station.',
  },
] as const;

/**
 * Official Railroad Ink Exit Network scoring table (index = connected exits in one network).
 */
export const EXIT_NETWORK_POINTS: Record<number, number> = {
  2: 4,
  3: 8,
  4: 12,
  5: 16,
  6: 20,
  7: 24,
  8: 28,
  9: 32,
  10: 36,
  11: 40,
  12: 45,
};

export function getExitNetworkPoints(exits: number): number {
  if (exits < 2) return 0;
  if (exits >= 12) return 45;
  return EXIT_NETWORK_POINTS[exits] ?? 0;
}

export interface BoardExitMarker {
  edge: RouteSide;
  /** 0..6 cell index along that edge */
  index: number;
  kind: RouteKind;
}

/**
 * Official 7×7 Whiteboard Exit Blueprint (12 alternating Highway & Railway edge exits).
 */
export const BOARD_7X7_EXITS: readonly BoardExitMarker[] = [
  // Top edge (row 0)
  { edge: 'N', index: 1, kind: 'highway' },
  { edge: 'N', index: 3, kind: 'rail' },
  { edge: 'N', index: 5, kind: 'highway' },
  // Bottom edge (row 6)
  { edge: 'S', index: 1, kind: 'highway' },
  { edge: 'S', index: 3, kind: 'rail' },
  { edge: 'S', index: 5, kind: 'highway' },
  // Left edge (col 0)
  { edge: 'W', index: 1, kind: 'rail' },
  { edge: 'W', index: 3, kind: 'highway' },
  { edge: 'W', index: 5, kind: 'rail' },
  // Right edge (col 6)
  { edge: 'E', index: 1, kind: 'rail' },
  { edge: 'E', index: 3, kind: 'highway' },
  { edge: 'E', index: 5, kind: 'rail' },
] as const;

export function rollFourRouteDice(): RolledRouteDie[] {
  const stdPick = () =>
    STANDARD_ROUTE_DIE_FACES[Math.floor(Math.random() * STANDARD_ROUTE_DIE_FACES.length)];
  const connPick = () =>
    CONNECTOR_ROUTE_DIE_FACES[Math.floor(Math.random() * CONNECTOR_ROUTE_DIE_FACES.length)];

  return [
    { dieIndex: 0, dieType: 'standard', face: stdPick() },
    { dieIndex: 1, dieType: 'standard', face: stdPick() },
    { dieIndex: 2, dieType: 'standard', face: stdPick() },
    { dieIndex: 3, dieType: 'connector', face: connPick() },
  ];
}

export interface RailroadInkGoalCard {
  id: string;
  title: string;
  rule: string;
  points: number;
}

/**
 * 10 optional Challenge Goal Cards (inspired by Railroad Ink Challenge).
 * Deal 3 per game for optional bonus objectives (+3 pts each)!
 */
export const RAILROAD_INK_GOALS: readonly RailroadInkGoalCard[] = [
  {
    id: 'goal-center-hub',
    title: 'Downtown Core',
    rule: 'Fill at least 6 of the 9 squares inside your 3×3 Center Box.',
    points: 3,
  },
  {
    id: 'goal-four-borders',
    title: 'Coast to Coast',
    rule: 'Connect at least 1 exit on ALL FOUR sides of the board into a single network.',
    points: 3,
  },
  {
    id: 'goal-highway-stretch',
    title: 'Interstate Express',
    rule: 'Build a continuous Highway stretching at least 7 connected spaces long.',
    points: 3,
  },
  {
    id: 'goal-rail-stretch',
    title: 'Transcontinental Line',
    rule: 'Build a continuous Railway stretching at least 7 connected spaces long.',
    points: 3,
  },
  {
    id: 'goal-station-master',
    title: 'Grand Central Network',
    rule: 'Draw at least 5 Station squares on your 7×7 grid.',
    points: 3,
  },
  {
    id: 'goal-clean-craft',
    title: 'Zero Loose Ends',
    rule: 'Finish Round 7 with 2 or fewer Open-End errors across your entire board.',
    points: 3,
  },
  {
    id: 'goal-corner-visit',
    title: 'Four Corners',
    rule: 'Draw routes into at least 3 of the 4 outer corner squares of the 7×7 grid.',
    points: 3,
  },
  {
    id: 'goal-overpass-pro',
    title: 'Bridge Builder',
    rule: 'Draw at least 2 Highway Overpasses on your board.',
    points: 3,
  },
  {
    id: 'goal-full-row',
    title: 'Completed Corridor',
    rule: 'Fill all 7 squares of any single horizontal row or vertical column.',
    points: 3,
  },
  {
    id: 'goal-loop',
    title: 'Scenic Beltway',
    rule: 'Create a closed loop of connected Highways and/or Railways spanning at least 4 squares.',
    points: 3,
  },
] as const;

export function dealRailroadInkGoals(count = 3): RailroadInkGoalCard[] {
  const pool = [...RAILROAD_INK_GOALS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}
