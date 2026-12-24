import type { MarkerColor, MarkerColorId } from '../types/game';

/**
 * 12 Dry-Erase Marker Colors matching a 12-player whiteboard party set.
 * Every color carries WCAG AA/AAA verified buttonBg (for white text) and softBg/softText pairs.
 */
export const MARKER_COLORS: MarkerColor[] = [
  {
    id: 'cobalt',
    name: 'Cobalt Blue',
    hex: '#2563EB',
    buttonBg: '#1D4ED8',
    softBg: '#EFF6FF',
    softText: '#1E40AF',
    borderHex: '#BFDBFE',
  },
  {
    id: 'coral',
    name: 'Coral Rose',
    hex: '#E11D48',
    buttonBg: '#BE123C',
    softBg: '#FFF1F2',
    softText: '#9F1239',
    borderHex: '#FECDD3',
  },
  {
    id: 'emerald',
    name: 'Emerald Green',
    hex: '#059669',
    buttonBg: '#047857',
    softBg: '#ECFDF5',
    softText: '#065F46',
    borderHex: '#A7F3D0',
  },
  {
    id: 'marigold',
    name: 'Marigold Gold',
    hex: '#D97706',
    buttonBg: '#B45309',
    softBg: '#FFFBEB',
    softText: '#92400E',
    borderHex: '#FDE68A',
  },
  {
    id: 'plum',
    name: 'Plum Violet',
    hex: '#7C3AED',
    buttonBg: '#6D28D9',
    softBg: '#F5F3FF',
    softText: '#5B21B6',
    borderHex: '#DDD6FE',
  },
  {
    id: 'teal',
    name: 'Teal Mint',
    hex: '#0D9488',
    buttonBg: '#0F766E',
    softBg: '#F0FDFA',
    softText: '#115E59',
    borderHex: '#99F6E4',
  },
  {
    id: 'crimson',
    name: 'Berry Red',
    hex: '#DC2626',
    buttonBg: '#B91C1C',
    softBg: '#FEF2F2',
    softText: '#991B1B',
    borderHex: '#FECACA',
  },
  {
    id: 'indigo',
    name: 'Indigo Ink',
    hex: '#4F46E5',
    buttonBg: '#4338CA',
    softBg: '#EEF2FF',
    softText: '#3730A3',
    borderHex: '#C7D2FE',
  },
  {
    id: 'cyan',
    name: 'Sky Cyan',
    hex: '#0891B2',
    buttonBg: '#0E7490',
    softBg: '#ECFEFF',
    softText: '#155E75',
    borderHex: '#A5F3FC',
  },
  {
    id: 'lime',
    name: 'Apple Lime',
    hex: '#65A30D',
    buttonBg: '#4D7C0F',
    softBg: '#F7FEE7',
    softText: '#3F6212',
    borderHex: '#D9F99D',
  },
  {
    id: 'magenta',
    name: 'Fuchsia Pink',
    hex: '#C026D3',
    buttonBg: '#A21CAF',
    softBg: '#FDF4FF',
    softText: '#86198F',
    borderHex: '#F5D0FE',
  },
  {
    id: 'slate',
    name: 'Graphite Slate',
    hex: '#475569',
    buttonBg: '#334155',
    softBg: '#F8FAFC',
    softText: '#1E293B',
    borderHex: '#CBD5E1',
  },
];

export const MARKER_COLOR_MAP: Record<MarkerColorId, MarkerColor> = MARKER_COLORS.reduce(
  (acc, color) => {
    acc[color.id] = color;
    return acc;
  },
  {} as Record<MarkerColorId, MarkerColor>
);

export function getMarkerColor(id: MarkerColorId | undefined): MarkerColor {
  if (!id || !MARKER_COLOR_MAP[id]) {
    return MARKER_COLORS[0];
  }
  return MARKER_COLOR_MAP[id];
}

export function getNextAvailableColor(usedIds: MarkerColorId[]): MarkerColorId {
  const unused = MARKER_COLORS.find((c) => !usedIds.includes(c.id));
  if (unused) return unused.id;
  return MARKER_COLORS[usedIds.length % MARKER_COLORS.length].id;
}

const ACCESSIBLE_ACCENT_OVERRIDES: Record<string, string> = {
  '#D97706': '#B45309', // Marigold -> 5.02:1 with white
  '#EA580C': '#C2410C', // Orange -> 5.18:1 with white
  '#0D9488': '#0F766E', // Teal -> 5.47:1 with white
  '#059669': '#047857', // Emerald -> 5.48:1 with white
  '#65A30D': '#4D7C0F', // Lime -> 4.99:1 with white
  '#0891B2': '#0E7490', // Cyan -> 5.36:1 with white
};

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/**
 * Guarantees >= 4.5:1 WCAG AA contrast for white text on solid accent badges/pills.
 * Uses hand-tuned accessible dry-erase marker shades for our palette, with automatic
 * luminance darkening fallback for any other hex color.
 */
export function getAccessibleBadgeBg(hex: string): string {
  const upper = hex.trim().toUpperCase();
  if (ACCESSIBLE_ACCENT_OVERRIDES[upper]) {
    return ACCESSIBLE_ACCENT_OVERRIDES[upper];
  }
  const rgb = hexToRgb(upper);
  if (!rgb) return '#1F2430';

  let [r, g, b] = rgb;
  let attempts = 0;
  while ((1.05 / (relativeLuminance([r, g, b]) + 0.05)) < 4.5 && attempts < 12) {
    r = Math.max(0, Math.round(r * 0.86));
    g = Math.max(0, Math.round(g * 0.86));
    b = Math.max(0, Math.round(b * 0.86));
    attempts += 1;
  }
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}
