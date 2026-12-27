export type QwixxColorId = 'red' | 'yellow' | 'green' | 'blue';

export interface QwixxRowConfig {
  id: QwixxColorId;
  label: string;
  direction: 'asc' | 'desc';
  numbers: number[];
  lockNumber: number;
  /** High-contrast WCAG AA solid button/die fill for crisp white pips/text */
  solidBg: string;
  dieBorder: string;
  softBg: string;
  softText: string;
  borderHex: string;
  chipBg: string;
}

export const QWIXX_ROWS: readonly QwixxRowConfig[] = [
  {
    id: 'red',
    label: 'Red',
    direction: 'asc',
    numbers: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    lockNumber: 12,
    solidBg: '#BE123C',
    dieBorder: '#881337',
    softBg: '#FFF1F2',
    softText: '#9F1239',
    borderHex: '#FECDD3',
    chipBg: '#BE123C',
  },
  {
    id: 'yellow',
    label: 'Yellow',
    direction: 'asc',
    numbers: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    lockNumber: 12,
    solidBg: '#B45309',
    dieBorder: '#78350F',
    softBg: '#FFFBEB',
    softText: '#92400E',
    borderHex: '#FDE68A',
    chipBg: '#B45309',
  },
  {
    id: 'green',
    label: 'Green',
    direction: 'desc',
    numbers: [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2],
    lockNumber: 2,
    solidBg: '#047857',
    dieBorder: '#064E3B',
    softBg: '#ECFDF5',
    softText: '#065F46',
    borderHex: '#A7F3D0',
    chipBg: '#047857',
  },
  {
    id: 'blue',
    label: 'Blue',
    direction: 'desc',
    numbers: [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2],
    lockNumber: 2,
    solidBg: '#1D4ED8',
    dieBorder: '#1E3A8A',
    softBg: '#EFF6FF',
    softText: '#1E40AF',
    borderHex: '#BFDBFE',
    chipBg: '#1D4ED8',
  },
] as const;

export const QWIXX_ROW_MAP: Record<QwixxColorId, QwixxRowConfig> = QWIXX_ROWS.reduce(
  (acc, row) => {
    acc[row.id] = row;
    return acc;
  },
  {} as Record<QwixxColorId, QwixxRowConfig>
);

export type QwixxVariantId = 'classic' | 'mixed';

/**
 * Official Qwixx Mixed Numbers variant sheet layout.
 * Same 6 dice & rules, but each row has 2..12 in a fresh scrambled order (rightmost number locks the row!).
 */
export const QWIXX_MIXED_ROWS: readonly QwixxRowConfig[] = [
  {
    ...QWIXX_ROW_MAP.red,
    numbers: [10, 6, 2, 8, 3, 4, 12, 5, 9, 7, 11],
    lockNumber: 11,
  },
  {
    ...QWIXX_ROW_MAP.yellow,
    numbers: [9, 12, 4, 6, 7, 2, 5, 8, 11, 3, 10],
    lockNumber: 10,
  },
  {
    ...QWIXX_ROW_MAP.green,
    numbers: [8, 2, 10, 12, 6, 9, 7, 4, 5, 11, 3],
    lockNumber: 3,
  },
  {
    ...QWIXX_ROW_MAP.blue,
    numbers: [5, 7, 11, 9, 12, 3, 8, 10, 2, 6, 4],
    lockNumber: 4,
  },
] as const;

export function getQwixxRowsForVariant(variant: QwixxVariantId): readonly QwixxRowConfig[] {
  return variant === 'mixed' ? QWIXX_MIXED_ROWS : QWIXX_ROWS;
}

export interface QwixxDiceState {
  white1: number;
  white2: number;
  red: number;
  yellow: number;
  green: number;
  blue: number;
}

/**
 * Official Qwixx triangular row scoring table:
 * 1 X = 1, 2 = 3, 3 = 6, 4 = 10, 5 = 15, 6 = 21, 7 = 28, 8 = 36, 9 = 45, 10 = 55, 11 = 66, 12 = 78.
 */
export const QWIXX_TRIANGULAR_TABLE: readonly number[] = [
  0, 1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66, 78,
] as const;

export function getQwixxRowPoints(marks: number): number {
  const clamped = Math.max(0, Math.min(12, Math.floor(marks)));
  return QWIXX_TRIANGULAR_TABLE[clamped] ?? 0;
}

export function rollDieFace(): number {
  return Math.floor(Math.random() * 6) + 1;
}

export function rollQwixxDice(
  prev: QwixxDiceState,
  lockedRows: Record<QwixxColorId, boolean>
): QwixxDiceState {
  return {
    white1: rollDieFace(),
    white2: rollDieFace(),
    red: lockedRows.red ? prev.red : rollDieFace(),
    yellow: lockedRows.yellow ? prev.yellow : rollDieFace(),
    green: lockedRows.green ? prev.green : rollDieFace(),
    blue: lockedRows.blue ? prev.blue : rollDieFace(),
  };
}

export interface QwixxLegalCombos {
  whiteSum: number;
  byColor: Record<QwixxColorId, number[]>;
}

/**
 * Computes the universal White Sum plus all legal White + Color sums for every unlocked row.
 */
export function computeQwixxLegalCombos(
  dice: QwixxDiceState,
  lockedRows: Record<QwixxColorId, boolean>
): QwixxLegalCombos {
  const whiteSum = dice.white1 + dice.white2;
  const byColor = {} as Record<QwixxColorId, number[]>;

  (['red', 'yellow', 'green', 'blue'] as QwixxColorId[]).forEach((color) => {
    if (lockedRows[color]) {
      byColor[color] = [];
      return;
    }
    const s1 = dice.white1 + dice[color];
    const s2 = dice.white2 + dice[color];
    byColor[color] = s1 === s2 ? [s1] : [Math.min(s1, s2), Math.max(s1, s2)];
  });

  return { whiteSum, byColor };
}
