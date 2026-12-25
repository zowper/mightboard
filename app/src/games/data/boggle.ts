export type BoggleBoardSize = 4 | 5;

export interface BoggleTile {
  id: number;
  letter: string;
  /** 0, 90, 180, or 270 degrees for optional physical cube tumble */
  rotation: 0 | 90 | 180 | 270;
}

export interface BoggleTimerPreset {
  id: 'classic' | 'turbo' | 'blitz';
  label: string;
  subtitle: string;
  seconds: number;
}

export interface BoggleScoreTier {
  id: string;
  label4: string;
  label5: string;
  points: number;
}

/**
 * Official 16-cube (4×4 Classic Boggle) letter distribution, including the 'Qu' face.
 */
export const BOGGLE_4X4_CUBES: readonly (readonly [string, string, string, string, string, string])[] = [
  ['A', 'A', 'E', 'E', 'G', 'N'],
  ['A', 'B', 'B', 'J', 'O', 'O'],
  ['A', 'C', 'H', 'O', 'P', 'S'],
  ['A', 'F', 'F', 'K', 'P', 'S'],
  ['A', 'O', 'O', 'T', 'T', 'W'],
  ['C', 'I', 'M', 'O', 'T', 'U'],
  ['D', 'E', 'I', 'L', 'R', 'X'],
  ['D', 'E', 'L', 'R', 'V', 'Y'],
  ['D', 'I', 'S', 'T', 'T', 'Y'],
  ['E', 'E', 'G', 'H', 'N', 'W'],
  ['E', 'E', 'I', 'N', 'S', 'U'],
  ['E', 'H', 'R', 'T', 'V', 'W'],
  ['E', 'I', 'O', 'S', 'S', 'T'],
  ['E', 'L', 'R', 'T', 'T', 'Y'],
  ['H', 'I', 'M', 'N', 'U', 'Qu'],
  ['H', 'L', 'N', 'N', 'R', 'Z'],
] as const;

/**
 * Official 25-cube (5×5 Big Boggle) letter distribution, including the 'Qu' face.
 */
export const BOGGLE_5X5_CUBES: readonly (readonly [string, string, string, string, string, string])[] = [
  ['A', 'A', 'A', 'F', 'R', 'S'],
  ['A', 'A', 'E', 'E', 'E', 'E'],
  ['A', 'A', 'F', 'I', 'R', 'S'],
  ['A', 'D', 'E', 'N', 'N', 'N'],
  ['A', 'E', 'E', 'E', 'E', 'M'],
  ['A', 'E', 'E', 'G', 'M', 'U'],
  ['A', 'E', 'G', 'M', 'N', 'N'],
  ['A', 'F', 'I', 'R', 'S', 'Y'],
  ['B', 'J', 'K', 'Qu', 'X', 'Z'],
  ['C', 'C', 'E', 'N', 'S', 'T'],
  ['C', 'E', 'I', 'I', 'L', 'T'],
  ['C', 'E', 'I', 'L', 'P', 'T'],
  ['C', 'E', 'I', 'P', 'S', 'T'],
  ['D', 'D', 'H', 'N', 'O', 'T'],
  ['D', 'H', 'H', 'L', 'O', 'R'],
  ['D', 'H', 'L', 'N', 'O', 'R'],
  ['D', 'H', 'L', 'N', 'O', 'R'],
  ['E', 'I', 'I', 'I', 'T', 'T'],
  ['E', 'M', 'O', 'T', 'T', 'T'],
  ['E', 'N', 'S', 'S', 'S', 'U'],
  ['F', 'I', 'P', 'R', 'S', 'Y'],
  ['G', 'O', 'R', 'R', 'V', 'W'],
  ['I', 'P', 'R', 'R', 'R', 'Y'],
  ['N', 'O', 'O', 'T', 'U', 'W'],
  ['O', 'O', 'O', 'T', 'T', 'U'],
] as const;

/**
 * Letters that benefit from an orientation baseline underline when physical cube rotation is active.
 */
export const BOGGLE_ORIENTATION_UNDERLINE_LETTERS = new Set(['M', 'W', 'N', 'Z']);

export const BOGGLE_TIMER_PRESETS: readonly BoggleTimerPreset[] = [
  { id: 'classic', label: '3:00', subtitle: 'Classic', seconds: 180 },
  { id: 'turbo', label: '2:00', subtitle: 'Turbo', seconds: 120 },
  { id: 'blitz', label: '1:30', subtitle: 'Blitz', seconds: 90 },
] as const;

export const BOGGLE_SCORE_TIERS: readonly BoggleScoreTier[] = [
  { id: 'len34', label4: '3–4 Letters', label5: '4 Letters', points: 1 },
  { id: 'len5', label4: '5 Letters', label5: '5 Letters', points: 2 },
  { id: 'len6', label4: '6 Letters', label5: '6 Letters', points: 3 },
  { id: 'len7', label4: '7 Letters', label5: '7 Letters', points: 5 },
  { id: 'len8', label4: '8+ Letters', label5: '8+ Letters', points: 11 },
] as const;

const ROTATIONS: readonly (0 | 90 | 180 | 270)[] = [0, 90, 180, 270];

/**
 * Shuffles the official cube set and tumbles each cube onto a random face + orientation.
 */
export function shakeBoggleBoard(size: BoggleBoardSize): BoggleTile[] {
  const cubes = [...(size === 5 ? BOGGLE_5X5_CUBES : BOGGLE_4X4_CUBES)];
  for (let i = cubes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cubes[i], cubes[j]] = [cubes[j], cubes[i]];
  }
  return cubes.map((cube, idx) => ({
    id: idx,
    letter: cube[Math.floor(Math.random() * cube.length)],
    rotation: ROTATIONS[Math.floor(Math.random() * ROTATIONS.length)],
  }));
}

/**
 * Rotates a flat N×N tile array clockwise by `quarterTurns` (0..3) for local tabletop viewing.
 */
export function rotateBoggleGrid(
  tiles: BoggleTile[],
  size: BoggleBoardSize,
  quarterTurns: 0 | 1 | 2 | 3
): BoggleTile[] {
  let current = tiles;
  for (let t = 0; t < quarterTurns; t++) {
    const next: BoggleTile[] = new Array(size * size);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const src = current[r * size + c];
        const newR = c;
        const newC = size - 1 - r;
        next[newR * size + newC] = src;
      }
    }
    current = next;
  }
  return current;
}
