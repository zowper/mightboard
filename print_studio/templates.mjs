import QRCode from 'qrcode';
import { getBasePrintCss } from './styles.mjs';

export const APP_BASE_URL = 'https://zowper.github.io/mightboard/';
export const APP_DISPLAY_URL = 'zowper.github.io/mightboard';

export function getGameDeepLink(slug) {
  return `${APP_BASE_URL}#/game/${slug}`;
}

/**
 * Generates a razor-sharp single-path vector SVG QR code (Error Correction M)
 * with clean white quiet zone and #1F2430 dark modules for effortless phone scanning on cardstock.
 */
export function renderQrSvg(url, { quietModules = 2, fg = '#1F2430', bg = '#FFFFFF' } = {}) {
  const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const total = size + quietModules * 2;

  const parts = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (data[y * size + x]) {
        parts.push(`M${x + quietModules} ${y + quietModules}h1v1h-1z`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="QR code for ${escapeHtml(url)}"><rect width="${total}" height="${total}" fill="${bg}"/><path d="${parts.join('')}" fill="${fg}"/></svg>`;
}

/* ============================================================
   PER-GAME PRINT THEME REGISTRY (ALL 33 GAMES + BONUS #34)
   ============================================================ */

export const GAME_PRINT_THEMES = {
  'back-to-back': {
    primary: '#2563EB',
    secondary: '#D97706',
    paperTint: '#F7FAFE',
    pattern: 'seal',
    cardStyle: 'ribbon',
    vibeLabel: 'Push Your Luck',
  },
  balderdash: {
    primary: '#B45309',
    secondary: '#BE123C',
    paperTint: '#FDFBF4',
    pattern: 'diamonds',
    cardStyle: 'stamp',
    vibeLabel: 'Bluff & Laugh',
  },
  'blank-slate': {
    primary: '#1D4ED8',
    secondary: '#0284C7',
    paperTint: '#F6FAFF',
    pattern: 'waves',
    cardStyle: 'notebook',
    vibeLabel: 'Mind Sync',
  },
  boggle: {
    primary: '#C26B0A',
    secondary: '#0D9488',
    paperTint: '#FDFBF3',
    pattern: 'grid',
    cardStyle: 'stamp',
    vibeLabel: 'Word Sprint',
  },
  cartographers: {
    primary: '#047857',
    secondary: '#D97706',
    paperTint: '#F6FBF8',
    pattern: 'contour',
    cardStyle: 'banner',
    vibeLabel: 'Map Maker',
  },
  'catch-phrase': {
    primary: '#D9480F',
    secondary: '#EAB308',
    paperTint: '#FFF9F5',
    pattern: 'radio',
    cardStyle: 'ribbon',
    vibeLabel: 'Hot Potato',
  },
  'the-chameleon': {
    primary: '#059669',
    secondary: '#0891B2',
    paperTint: '#F5FCF8',
    pattern: 'cipher',
    cardStyle: 'stamp',
    vibeLabel: 'Blend In',
  },
  codenames: {
    primary: '#B91C1C',
    secondary: '#1D4ED8',
    paperTint: '#FDF8F7',
    pattern: 'cipher',
    cardStyle: 'banner',
    vibeLabel: 'Secret Agents',
  },
  cranium: {
    primary: '#7C3AED',
    secondary: '#DB2777',
    paperTint: '#FAF8FF',
    pattern: 'stars',
    cardStyle: 'ribbon',
    vibeLabel: '4-Way Party',
  },
  'cross-clues': {
    primary: '#0F766E',
    secondary: '#EA580C',
    paperTint: '#F5FBFA',
    pattern: 'grid',
    cardStyle: 'notebook',
    vibeLabel: 'Grid Links',
  },
  decrypto: {
    primary: '#1E40AF',
    secondary: '#059669',
    paperTint: '#F6F8FE',
    pattern: 'cipher',
    cardStyle: 'stamp',
    vibeLabel: 'Code Breakers',
  },
  drawful: {
    primary: '#4338CA',
    secondary: '#E11D48',
    paperTint: '#F8F8FF',
    pattern: 'diagonal',
    cardStyle: 'notebook',
    vibeLabel: 'Goofy Doodles',
  },
  'fake-artist-goes-to-new-york': {
    primary: '#DC2626',
    secondary: '#D97706',
    paperTint: '#FFF8F7',
    pattern: 'grid',
    cardStyle: 'stamp',
    vibeLabel: 'Hidden Faker',
  },
  fishbowl: {
    primary: '#0E7490',
    secondary: '#EA580C',
    paperTint: '#F5FBFC',
    pattern: 'stars',
    cardStyle: 'banner',
    vibeLabel: '3-Round Chaos',
  },
  'herd-mentality': {
    primary: '#E11D48',
    secondary: '#DB2777',
    paperTint: '#FFF7F9',
    pattern: 'waves',
    cardStyle: 'ribbon',
    vibeLabel: 'Think Herd',
  },
  'invisible-ink': {
    primary: '#3730A3',
    secondary: '#D97706',
    paperTint: '#F8F7FE',
    pattern: 'cipher',
    cardStyle: 'banner',
    vibeLabel: 'Speed Sleuths',
  },
  'just-one': {
    primary: '#B45309',
    secondary: '#059669',
    paperTint: '#FEFCF4',
    pattern: 'waves',
    cardStyle: 'notebook',
    vibeLabel: 'Unique Clues',
  },
  'master-word': {
    primary: '#4F46E5',
    secondary: '#0891B2',
    paperTint: '#F8F8FF',
    pattern: 'cipher',
    cardStyle: 'ribbon',
    vibeLabel: 'Clue Funnel',
  },
  'minute-to-win-it': {
    primary: '#0D9488',
    secondary: '#EA580C',
    paperTint: '#F5FCFB',
    pattern: 'stars',
    cardStyle: 'banner',
    vibeLabel: '60s Stunts',
  },
  monsdrawsity: {
    primary: '#7E22CE',
    secondary: '#059669',
    paperTint: '#FBF7FF',
    pattern: 'diagonal',
    cardStyle: 'stamp',
    vibeLabel: 'Sketch Witness',
  },
  pictionary: {
    primary: '#EA580C',
    secondary: '#2563EB',
    paperTint: '#FFF9F5',
    pattern: 'diagonal',
    cardStyle: 'notebook',
    vibeLabel: 'Fast Sketch',
  },
  'prove-it': {
    primary: '#A16207',
    secondary: '#DC2626',
    paperTint: '#FDFBF3',
    pattern: 'diamonds',
    cardStyle: 'stamp',
    vibeLabel: 'Bold Bids',
  },
  qwixx: {
    primary: '#BE123C',
    secondary: '#2563EB',
    paperTint: '#FFF7F8',
    pattern: 'grid',
    cardStyle: 'ribbon',
    vibeLabel: 'Dice Locks',
  },
  'railroad-ink': {
    primary: '#1D4ED8',
    secondary: '#D97706',
    paperTint: '#F6F9FE',
    pattern: 'contour',
    cardStyle: 'banner',
    vibeLabel: 'Route Builder',
  },
  'say-anything': {
    primary: '#C2410C',
    secondary: '#7C3AED',
    paperTint: '#FFF9F4',
    pattern: 'stars',
    cardStyle: 'notebook',
    vibeLabel: 'Witty Judge',
  },
  scattergories: {
    primary: '#15803D',
    secondary: '#EA580C',
    paperTint: '#F6FBF7',
    pattern: 'dots',
    cardStyle: 'stamp',
    vibeLabel: 'Letter Dash',
  },
  taboo: {
    primary: '#6D28D9',
    secondary: '#E11D48',
    paperTint: '#FAF7FF',
    pattern: 'seal',
    cardStyle: 'banner',
    vibeLabel: "Don't Say It",
  },
  taskmaster: {
    primary: '#991B1B',
    secondary: '#B45309',
    paperTint: '#FDF8F5',
    pattern: 'seal',
    cardStyle: 'stamp',
    vibeLabel: 'Royal Tasks',
  },
  telestrations: {
    primary: '#D97706',
    secondary: '#0284C7',
    paperTint: '#FFFBF3',
    pattern: 'diagonal',
    cardStyle: 'ribbon',
    vibeLabel: 'Doodle Chain',
  },
  'top-ten': {
    primary: '#B45309',
    secondary: '#0D9488',
    paperTint: '#FDFBF4',
    pattern: 'radio',
    cardStyle: 'notebook',
    vibeLabel: '1–10 Scale',
  },
  wavelength: {
    primary: '#0F766E',
    secondary: '#E11D48',
    paperTint: '#F5FBFA',
    pattern: 'radio',
    cardStyle: 'banner',
    vibeLabel: 'Psychic Dial',
  },
  'wits-and-ventures': {
    primary: '#047857',
    secondary: '#B45309',
    paperTint: '#F6FBF7',
    pattern: 'diamonds',
    cardStyle: 'ribbon',
    vibeLabel: 'Smart Bets',
  },
  'word-bridges': {
    primary: '#6D28D9',
    secondary: '#D97706',
    paperTint: '#FAF7FF',
    pattern: 'waves',
    cardStyle: 'notebook',
    vibeLabel: 'Word Chain',
  },
  'party-toolkit': {
    primary: '#047857',
    secondary: '#D97706',
    paperTint: '#F6FBF8',
    pattern: 'stars',
    cardStyle: 'banner',
    vibeLabel: 'App Toolkit',
  },
};

export function getPrintTheme(game) {
  const entry = GAME_PRINT_THEMES[game.id];
  if (entry) return entry;
  return {
    primary: game.accentColor || '#2563EB',
    secondary: '#D97706',
    paperTint: '#FCF9F2',
    pattern: 'dots',
    cardStyle: 'ribbon',
    vibeLabel: (game.categories && game.categories[0]) || 'Party Game',
  };
}

/* ============================================================
   COLOR & TEXT UTILITIES
   ============================================================ */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function hexToRgb(hex) {
  const clean = String(hex || '#2563EB').replace('#', '').trim();
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return { r: 37, g: 99, b: 235 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex({ r, g, b }) {
  return (
    '#' +
    [r, g, b]
      .map((x) => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixRgb(c1, c2, weight) {
  return {
    r: c1.r * (1 - weight) + c2.r * weight,
    g: c1.g * (1 - weight) + c2.g * weight,
    b: c1.b * (1 - weight) + c2.b * weight,
  };
}

export function buildAccentVars(primaryHex, secondaryHex = '#D97706', paperTint = '#FCF9F2') {
  const base = hexToRgb(primaryHex);
  const sec = hexToRgb(secondaryHex);
  const white = { r: 255, g: 255, b: 255 };
  const dark = { r: 20, g: 24, b: 34 };

  const accent = rgbToHex(base);
  const accentSoft = rgbToHex(mixRgb(base, white, 0.90));
  const accentBorder = rgbToHex(mixRgb(base, white, 0.72));
  const accentInk = rgbToHex(mixRgb(base, dark, 0.28));

  const secondary = rgbToHex(sec);
  const secondarySoft = rgbToHex(mixRgb(sec, white, 0.91));
  const secondaryBorder = rgbToHex(mixRgb(sec, white, 0.72));
  const secondaryInk = rgbToHex(mixRgb(sec, dark, 0.30));

  return [
    `--accent:${accent}`,
    `--accent-soft:${accentSoft}`,
    `--accent-border:${accentBorder}`,
    `--accent-ink:${accentInk}`,
    `--secondary:${secondary}`,
    `--secondary-soft:${secondarySoft}`,
    `--secondary-border:${secondaryBorder}`,
    `--secondary-ink:${secondaryInk}`,
    `--paper-tint:${paperTint}`,
  ].join(';') + ';';
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatInline(str) {
  let out = escapeHtml(str);
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/`([^`]+)`/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return out;
}

export function padNum(num) {
  return String(num).padStart(2, '0');
}

/* ============================================================
   MINIMALIST INLINE SVG ICONS
   ============================================================ */

const ICONS = {
  players: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  mode: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  board: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3"/></svg>`,
  trophy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2.5"/><path d="M12 18h.01"/></svg>`,
  scissors: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>`,
};

/* ============================================================
   10 PRINT-SAFE SUBTLE VECTOR BACKGROUND MOTIFS
   ============================================================ */

function renderCardBackPatternSvg(gameId, theme) {
  const safeId = `bgpat-${String(gameId || 'g').replace(/[^a-z0-9]/gi, '')}`;
  const c1 = theme.primary;
  const c2 = theme.secondary;

  const patterns = {
    dots: `<pattern id="${safeId}" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="5" cy="5" r="1.25" fill="${c1}" opacity="0.11"/>
      <circle cx="16" cy="16" r="0.95" fill="${c2}" opacity="0.10"/>
    </pattern>`,
    grid: `<pattern id="${safeId}" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M24 0H0V24" fill="none" stroke="${c1}" stroke-width="0.65" opacity="0.09"/>
      <circle cx="0" cy="0" r="1.1" fill="${c2}" opacity="0.12"/>
    </pattern>`,
    contour: `<pattern id="${safeId}" width="64" height="64" patternUnits="userSpaceOnUse">
      <path d="M0 32 Q16 14 32 32 T64 32" fill="none" stroke="${c1}" stroke-width="0.9" opacity="0.09"/>
      <path d="M0 52 Q16 38 32 52 T64 52" fill="none" stroke="${c2}" stroke-width="0.7" opacity="0.08"/>
      <path d="M0 12 Q16 0 32 12 T64 12" fill="none" stroke="${c1}" stroke-width="0.65" opacity="0.07"/>
    </pattern>`,
    radio: `<pattern id="${safeId}" width="56" height="56" patternUnits="userSpaceOnUse">
      <circle cx="28" cy="28" r="10" fill="none" stroke="${c1}" stroke-width="0.7" opacity="0.08"/>
      <circle cx="28" cy="28" r="21" fill="none" stroke="${c2}" stroke-width="0.65" stroke-dasharray="3 4" opacity="0.09"/>
    </pattern>`,
    diamonds: `<pattern id="${safeId}" width="28" height="28" patternUnits="userSpaceOnUse">
      <path d="M14 2 L26 14 L14 26 L2 14 Z" fill="none" stroke="${c1}" stroke-width="0.7" opacity="0.08"/>
      <circle cx="14" cy="14" r="1.1" fill="${c2}" opacity="0.10"/>
    </pattern>`,
    stars: `<pattern id="${safeId}" width="44" height="44" patternUnits="userSpaceOnUse">
      <path d="M12 6 L13.4 10.6 L18 12 L13.4 13.4 L12 18 L10.6 13.4 L6 12 L10.6 10.6 Z" fill="${c1}" opacity="0.09"/>
      <circle cx="34" cy="30" r="1.4" fill="${c2}" opacity="0.11"/>
      <circle cx="34" cy="12" r="0.9" fill="${c1}" opacity="0.08"/>
    </pattern>`,
    diagonal: `<pattern id="${safeId}" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
      <line x1="0" y1="0" x2="0" y2="20" stroke="${c1}" stroke-width="0.8" opacity="0.07"/>
      <line x1="10" y1="0" x2="10" y2="20" stroke="${c2}" stroke-width="0.6" stroke-dasharray="2 4" opacity="0.08"/>
    </pattern>`,
    waves: `<pattern id="${safeId}" width="40" height="24" patternUnits="userSpaceOnUse">
      <path d="M0 12 Q10 4 20 12 T40 12" fill="none" stroke="${c1}" stroke-width="0.8" opacity="0.09"/>
      <circle cx="20" cy="4" r="1" fill="${c2}" opacity="0.10"/>
    </pattern>`,
    cipher: `<pattern id="${safeId}" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M4 10 L10 4 L16 10" fill="none" stroke="${c1}" stroke-width="0.8" opacity="0.08"/>
      <rect x="20" y="20" width="5" height="5" rx="1" fill="none" stroke="${c2}" stroke-width="0.7" opacity="0.09"/>
      <circle cx="24" cy="8" r="1" fill="${c1}" opacity="0.09"/>
    </pattern>`,
    seal: `<pattern id="${safeId}" width="36" height="36" patternUnits="userSpaceOnUse">
      <rect x="3" y="3" width="30" height="30" rx="5" fill="none" stroke="${c1}" stroke-width="0.55" opacity="0.07"/>
      <circle cx="18" cy="18" r="4" fill="none" stroke="${c2}" stroke-width="0.65" opacity="0.09"/>
      <circle cx="18" cy="18" r="1" fill="${c1}" opacity="0.10"/>
    </pattern>`,
  };

  const patDef = patterns[theme.pattern] || patterns.dots;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" aria-hidden="true">
    <defs>${patDef}</defs>
    <rect width="100%" height="100%" fill="url(#${safeId})"/>
    <!-- Delicate corner flourish dots -->
    <circle cx="18" cy="18" r="34" fill="${c1}" opacity="0.035"/>
    <circle cx="96%" cy="94%" r="44" fill="${c2}" opacity="0.04"/>
  </svg>`;
}

/* ============================================================
   34 BESPOKE PRINT-SHARP MINI RULE DIAGRAMS (viewBox="0 0 180 76")
   ============================================================ */

export function renderMiniRuleDiagramSvg(game, theme) {
  const p = theme.primary;
  const s = theme.secondary;
  const ink = '#1B202C';
  const cream = '#FFFDF8';
  const soft = rgbToHex(mixRgb(hexToRgb(p), { r: 255, g: 255, b: 255 }, 0.86));
  const soft2 = rgbToHex(mixRgb(hexToRgb(s), { r: 255, g: 255, b: 255 }, 0.86));

  const scenes = {
    'back-to-back': `
      <!-- 5 tilted clue boards: 2 face-up, 3 face-down + bonus arrow -->
      <rect x="8" y="16" width="26" height="34" rx="4" fill="${cream}" stroke="${p}" stroke-width="1.6" transform="rotate(-5 21 33)"/>
      <line x1="13" y1="28" x2="29" y2="28" stroke="${p}" stroke-width="2" stroke-linecap="round"/>
      <line x1="13" y1="35" x2="25" y2="35" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" opacity="0.5"/>
      <rect x="38" y="14" width="26" height="34" rx="4" fill="${cream}" stroke="${p}" stroke-width="1.6" transform="rotate(3 51 31)"/>
      <path d="M45 31 L50 36 L59 25" fill="none" stroke="#059669" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="70" y="16" width="24" height="34" rx="4" fill="${p}" stroke="${ink}" stroke-width="1.2"/>
      <text x="82" y="38" text-anchor="middle" font-size="13" font-weight="800" fill="${cream}">?</text>
      <rect x="98" y="16" width="24" height="34" rx="4" fill="${p}" stroke="${ink}" stroke-width="1.2" opacity="0.82"/>
      <text x="110" y="38" text-anchor="middle" font-size="13" font-weight="800" fill="${cream}">?</text>
      <rect x="126" y="16" width="24" height="34" rx="4" fill="${p}" stroke="${ink}" stroke-width="1.2" opacity="0.64"/>
      <text x="138" y="38" text-anchor="middle" font-size="13" font-weight="800" fill="${cream}">?</text>
      <path d="M62 52 Q104 61 142 50" fill="none" stroke="${s}" stroke-width="1.9" stroke-dasharray="3 2" stroke-linecap="round"/>
      <circle cx="158" cy="34" r="14" fill="${s}"/>
      <text x="158" y="38" text-anchor="middle" font-size="10.5" font-weight="800" fill="${cream}">+2</text>
      <text x="90" y="71" text-anchor="middle" font-size="6.8" font-weight="800" fill="${ink}" opacity="0.78">FLIP CLUES → BONUS HIDDEN GUESS</text>
    `,
    balderdash: `
      <!-- Open dictionary + 3 shuffled cards (2 bluffs + 1 truth star) -->
      <path d="M12 52 Q30 45 48 52 L48 16 Q30 11 12 16 Z" fill="${cream}" stroke="${p}" stroke-width="1.5"/>
      <path d="M48 52 Q66 45 84 52 L84 16 Q66 11 48 16 Z" fill="${soft}" stroke="${p}" stroke-width="1.5"/>
      <line x1="20" y1="26" x2="40" y2="24" stroke="${ink}" stroke-width="1.4" opacity="0.5"/>
      <line x1="20" y1="33" x2="38" y2="31" stroke="${ink}" stroke-width="1.4" opacity="0.5"/>
      <circle cx="66" cy="32" r="9" fill="none" stroke="${s}" stroke-width="1.8"/>
      <line x1="72" y1="39" x2="78" y2="46" stroke="${s}" stroke-width="2" stroke-linecap="round"/>
      <!-- 3 shuffled bluff/truth strips -->
      <rect x="96" y="10" width="74" height="14" rx="3.5" fill="${cream}" stroke="${ink}" stroke-width="1.1"/>
      <text x="103" y="20" font-size="7.5" font-weight="700" fill="${ink}">1. Fake bluff...</text>
      <rect x="96" y="29" width="74" height="15" rx="3.5" fill="${soft2}" stroke="${s}" stroke-width="1.5"/>
      <text x="103" y="39.5" font-size="7.5" font-weight="800" fill="${s}">2. ★ REAL TRUTH</text>
      <rect x="96" y="49" width="74" height="14" rx="3.5" fill="${cream}" stroke="${ink}" stroke-width="1.1"/>
      <text x="103" y="59" font-size="7.5" font-weight="700" fill="${ink}">3. Wild lie...</text>
      <text x="48" y="69" text-anchor="middle" font-size="6.8" font-weight="800" fill="${p}">SPOT THE TRUTH</text>
    `,
    'blank-slate': `
      <!-- Prompt pill + 3 whiteboards (2 exact pair +3, 1 solo 0) -->
      <rect x="46" y="4" width="88" height="15" rx="7.5" fill="${p}"/>
      <text x="90" y="14" text-anchor="middle" font-size="7.5" font-weight="800" fill="${cream}">SNOW ______</text>
      <rect x="10" y="27" width="46" height="31" rx="5" fill="${cream}" stroke="${p}" stroke-width="1.8"/>
      <text x="33" y="45" text-anchor="middle" font-size="8.5" font-weight="800" fill="${p}">BALL</text>
      <rect x="66" y="27" width="46" height="31" rx="5" fill="${cream}" stroke="${p}" stroke-width="1.8"/>
      <text x="89" y="45" text-anchor="middle" font-size="8.5" font-weight="800" fill="${p}">BALL</text>
      <path d="M33 61 Q61 73 89 61" fill="none" stroke="#059669" stroke-width="2"/>
      <rect x="47" y="58" width="28" height="13" rx="6.5" fill="#059669"/>
      <text x="61" y="67" text-anchor="middle" font-size="7.5" font-weight="800" fill="${cream}">+3 PT</text>
      <rect x="124" y="27" width="46" height="31" rx="5" fill="${cream}" stroke="#94A3B8" stroke-width="1.3" stroke-dasharray="3 2"/>
      <text x="147" y="45" text-anchor="middle" font-size="8" font-weight="700" fill="#64748B">CONE</text>
      <text x="147" y="68" text-anchor="middle" font-size="7" font-weight="700" fill="#64748B">0 pts</text>
    `,
    boggle: `
      <!-- 4x4 Boggle letter tray with glowing traced path + timer -->
      <rect x="14" y="8" width="60" height="60" rx="7" fill="${p}" opacity="0.16" stroke="${p}" stroke-width="1.5"/>
      ${[
        ['S', 'T', 'R', 'M'],
        ['E', 'A', 'N', 'P'],
        ['C', 'L', 'O', 'E'],
        ['D', 'I', 'Qu', 'S'],
      ]
        .map((row, r) =>
          row
            .map((ch, c) => {
              const x = 18 + c * 13.5;
              const y = 12 + r * 13.5;
              const hi = (r === 0 && c === 0) || (r === 0 && c === 1) || (r === 1 && c === 1) || (r === 0 && c === 2);
              return `<rect x="${x}" y="${y}" width="11.5" height="11.5" rx="2.5" fill="${hi ? s : cream}" stroke="${hi ? ink : p}" stroke-width="0.9"/>
                      <text x="${x + 5.75}" y="${y + 8.3}" text-anchor="middle" font-size="${ch === 'Qu' ? '5.5' : '6.8'}" font-weight="800" fill="${hi ? cream : ink}">${ch}</text>`;
            })
            .join('')
        )
        .join('')}
      <!-- Traced word & scoreboard -->
      <rect x="86" y="11" width="84" height="22" rx="6" fill="${cream}" stroke="${s}" stroke-width="1.4"/>
      <text x="128" y="25" text-anchor="middle" font-size="9.5" font-weight="800" fill="${s}" letter-spacing="1.5">S→T→A→R</text>
      <rect x="86" y="38" width="84" height="28" rx="6" fill="${soft}" stroke="${p}" stroke-width="1.1"/>
      <text x="128" y="50" text-anchor="middle" font-size="7.2" font-weight="800" fill="${ink}">3:00 TIMER</text>
      <text x="128" y="61" text-anchor="middle" font-size="6.8" font-weight="700" fill="${p}">UNIQUE WORDS SCORE</text>
    `,
    cartographers: `
      <!-- Mini colored kingdom map grid + terrain key -->
      <rect x="12" y="8" width="60" height="60" rx="5" fill="${cream}" stroke="${p}" stroke-width="1.5"/>
      ${[0, 1, 2, 3, 4]
        .map((r) =>
          [0, 1, 2, 3, 4]
            .map((c) => {
              const x = 14 + c * 11.2;
              const y = 10 + r * 11.2;
              let fill = cream;
              if ((r === 0 && c <= 1) || (r === 1 && c === 0)) fill = '#BBF7D0';
              if ((r === 2 && c >= 2 && c <= 3) || (r === 3 && c === 3)) fill = '#BFDBFE';
              if ((r === 3 && c <= 1) || (r === 4 && c === 1)) fill = '#FEF08A';
              if (r === 0 && c >= 3) fill = '#FECACA';
              const isMtn = r === 2 && c === 1;
              return `<rect x="${x}" y="${y}" width="10.4" height="10.4" rx="1.5" fill="${fill}" stroke="#CBD5E1" stroke-width="0.6"/>` +
                (isMtn ? `<polygon points="${x + 5.2},${y + 2} ${x + 9},${y + 9} ${x + 1.4},${y + 9}" fill="#475569"/>` : '');
            })
            .join('')
        )
        .join('')}
      <!-- Polyomino card + compass star -->
      <rect x="82" y="10" width="88" height="30" rx="6" fill="${soft}" stroke="${p}" stroke-width="1.2"/>
      <rect x="90" y="16" width="9" height="9" rx="1.5" fill="#15803D"/>
      <rect x="100" y="16" width="9" height="9" rx="1.5" fill="#15803D"/>
      <rect x="100" y="26" width="9" height="9" rx="1.5" fill="#15803D"/>
      <text x="140" y="23" text-anchor="middle" font-size="7.2" font-weight="800" fill="${ink}">FLIP &amp; DRAW</text>
      <text x="140" y="34" text-anchor="middle" font-size="6.8" font-weight="700" fill="${p}">4 SEASONS ★</text>
      <circle cx="96" cy="56" r="8" fill="${s}"/>
      <text x="96" y="59" text-anchor="middle" font-size="8" font-weight="800" fill="${cream}">$</text>
      <text x="137" y="59" text-anchor="middle" font-size="7.2" font-weight="800" fill="${ink}">A+B · B+C · C+D</text>
    `,
    'catch-phrase': `
      <!-- Hot potato buzzing disc flying between two team speech bubbles -->
      <rect x="8" y="16" width="44" height="24" rx="12" fill="${soft}" stroke="${p}" stroke-width="1.4"/>
      <text x="30" y="31" text-anchor="middle" font-size="7.5" font-weight="800" fill="${p}">TEAM A</text>
      <rect x="128" y="16" width="44" height="24" rx="12" fill="${soft2}" stroke="${s}" stroke-width="1.4"/>
      <text x="150" y="31" text-anchor="middle" font-size="7.5" font-weight="800" fill="${ink}">TEAM B</text>
      <path d="M55 24 Q90 4 125 24" fill="none" stroke="${p}" stroke-width="2" stroke-dasharray="4 3"/>
      <circle cx="90" cy="34" r="18" fill="${p}" stroke="${ink}" stroke-width="1.6"/>
      <circle cx="90" cy="34" r="12" fill="${cream}"/>
      <text x="90" y="37" text-anchor="middle" font-size="8" font-weight="800" fill="${p}">BZZT!</text>
      <path d="M67 24 Q62 34 67 44" fill="none" stroke="${s}" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M113 24 Q118 34 113 44" fill="none" stroke="${s}" stroke-width="1.8" stroke-linecap="round"/>
      <text x="90" y="67" text-anchor="middle" font-size="7" font-weight="800" fill="${ink}">SHOUT CLUES → PASS FAST!</text>
    `,
    'the-chameleon': `
      <!-- 4x4 topic grid with highlighted secret cell + chameleon eye -->
      <rect x="12" y="9" width="66" height="58" rx="6" fill="${cream}" stroke="${p}" stroke-width="1.5"/>
      ${[0, 1, 2, 3]
        .map((r) =>
          [0, 1, 2, 3]
            .map((c) => {
              const x = 16 + c * 15;
              const y = 13 + r * 13;
              const hit = r === 1 && c === 2;
              return `<rect x="${x}" y="${y}" width="13" height="10.5" rx="2" fill="${hit ? p : soft}" stroke="${hit ? ink : p}" stroke-width="${hit ? '1.3' : '0.6'}"/>`;
            })
            .join('')
        )
        .join('')}
      <text x="52.5" y="33.5" text-anchor="middle" font-size="6.5" font-weight="800" fill="${cream}">C2</text>
      <!-- Sneaky Chameleon eye & magnifying glass -->
      <circle cx="115" cy="32" r="17" fill="${soft2}" stroke="${s}" stroke-width="1.6"/>
      <circle cx="115" cy="32" r="9.5" fill="${cream}" stroke="${p}" stroke-width="1.6"/>
      <circle cx="118" cy="32" r="4" fill="${ink}"/>
      <circle cx="119.5" cy="30.5" r="1.4" fill="${cream}"/>
      <rect x="139" y="14" width="32" height="16" rx="4" fill="${p}"/>
      <text x="155" y="24.5" text-anchor="middle" font-size="6.8" font-weight="800" fill="${cream}">1 WORD</text>
      <rect x="139" y="36" width="32" height="16" rx="4" fill="${cream}" stroke="${s}" stroke-width="1.3"/>
      <text x="155" y="46.5" text-anchor="middle" font-size="6.8" font-weight="800" fill="${s}">VOTE!</text>
      <text x="128" y="68" text-anchor="middle" font-size="6.7" font-weight="800" fill="${ink}">BLEND IN OR GET CAUGHT</text>
    `,
    codenames: `
      <!-- 5x5 color key grid + Clue-3 badge + Trapdoor -->
      <rect x="12" y="8" width="62" height="60" rx="6" fill="${cream}" stroke="${ink}" stroke-width="1.4"/>
      ${[
        ['R', 'B', 'N', 'R', 'B'],
        ['N', 'R', 'N', 'B', 'R'],
        ['B', 'N', 'X', 'R', 'N'],
        ['R', 'B', 'R', 'N', 'B'],
        ['B', 'N', 'B', 'R', 'N'],
      ]
        .map((row, r) =>
          row
            .map((t, c) => {
              const x = 16 + c * 11;
              const y = 12 + r * 10.6;
              const col = t === 'R' ? '#DC2626' : t === 'B' ? '#2563EB' : t === 'X' ? '#1E293B' : '#E5DEC9';
              return `<rect x="${x}" y="${y}" width="9.2" height="8.8" rx="1.6" fill="${col}"/>` +
                (t === 'X' ? `<text x="${x + 4.6}" y="${y + 7}" text-anchor="middle" font-size="7" font-weight="800" fill="#FDE68A">!</text>` : '');
            })
            .join('')
        )
        .join('')}
      <rect x="84" y="10" width="86" height="22" rx="6" fill="${p}"/>
      <text x="127" y="24" text-anchor="middle" font-size="8.5" font-weight="800" fill="${cream}">OCEAN — 3</text>
      <rect x="84" y="38" width="40" height="26" rx="5" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.2"/>
      <text x="104" y="49" text-anchor="middle" font-size="7" font-weight="800" fill="#1D4ED8">LINK</text>
      <text x="104" y="59" text-anchor="middle" font-size="6.5" font-weight="700" fill="#1D4ED8">WORDS</text>
      <rect x="130" y="38" width="40" height="26" rx="5" fill="#1E293B"/>
      <text x="150" y="49" text-anchor="middle" font-size="6.8" font-weight="800" fill="#FDE68A">AVOID</text>
      <text x="150" y="59" text-anchor="middle" font-size="6.5" font-weight="700" fill="${cream}">TRAP!</text>
    `,
    cranium: `
      <!-- 4 playful category badges orbiting Cranium star -->
      <rect x="10" y="10" width="38" height="26" rx="6" fill="#DBEAFE" stroke="#2563EB" stroke-width="1.4"/>
      <text x="29" y="21" text-anchor="middle" font-size="7" font-weight="800" fill="#1D4ED8">DRAW</text>
      <text x="29" y="31" text-anchor="middle" font-size="6.2" font-weight="700" fill="#1D4ED8">Blue</text>
      <rect x="53" y="10" width="38" height="26" rx="6" fill="#FEE2E2" stroke="#DC2626" stroke-width="1.4"/>
      <text x="72" y="21" text-anchor="middle" font-size="7" font-weight="800" fill="#B91C1C">TRIVIA</text>
      <text x="72" y="31" text-anchor="middle" font-size="6.2" font-weight="700" fill="#B91C1C">Red</text>
      <rect x="96" y="10" width="38" height="26" rx="6" fill="#FEF3C7" stroke="#D97706" stroke-width="1.4"/>
      <text x="115" y="21" text-anchor="middle" font-size="7" font-weight="800" fill="#B45309">WORDS</text>
      <text x="115" y="31" text-anchor="middle" font-size="6.2" font-weight="700" fill="#B45309">Yellow</text>
      <rect x="139" y="10" width="33" height="26" rx="6" fill="#DCFCE7" stroke="#059669" stroke-width="1.4"/>
      <text x="155.5" y="21" text-anchor="middle" font-size="7" font-weight="800" fill="#047857">ACT</text>
      <text x="155.5" y="31" text-anchor="middle" font-size="6.2" font-weight="700" fill="#047857">Green</text>
      <!-- Orbit track to Cranium Central -->
      <path d="M18 54 H136" stroke="${p}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 10"/>
      <circle cx="152" cy="54" r="13" fill="${p}"/>
      <text x="152" y="57.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="#FDE68A">★</text>
      <text x="76" y="68" text-anchor="middle" font-size="6.8" font-weight="800" fill="${ink}">BEAT 60s CARDS → ROLL COLOR DIE</text>
    `,
    'cross-clues': `
      <!-- Coordinate grid A-C x 1-3 with intersecting clue arrows -->
      <text x="39" y="13" text-anchor="middle" font-size="7.5" font-weight="800" fill="${p}">A</text>
      <text x="61" y="13" text-anchor="middle" font-size="7.5" font-weight="800" fill="${s}">B</text>
      <text x="83" y="13" text-anchor="middle" font-size="7.5" font-weight="800" fill="${p}">C</text>
      <text x="20" y="28" text-anchor="middle" font-size="7.5" font-weight="800" fill="${p}">1</text>
      <text x="20" y="45" text-anchor="middle" font-size="7.5" font-weight="800" fill="${s}">2</text>
      <text x="20" y="62" text-anchor="middle" font-size="7.5" font-weight="800" fill="${p}">3</text>
      ${[0, 1, 2]
        .map((r) =>
          [0, 1, 2]
            .map((c) => {
              const x = 29 + c * 22;
              const y = 17 + r * 17;
              const hit = r === 1 && c === 1;
              return `<rect x="${x}" y="${y}" width="19" height="14" rx="3" fill="${hit ? s : cream}" stroke="${hit ? ink : p}" stroke-width="${hit ? '1.5' : '1'}"/>` +
                (hit ? `<text x="${x + 9.5}" y="${y + 10}" text-anchor="middle" font-size="7.5" font-weight="800" fill="${cream}">B2</text>` : '');
            })
            .join('')
        )
        .join('')}
      <rect x="104" y="16" width="66" height="44" rx="7" fill="${soft}" stroke="${p}" stroke-width="1.3"/>
      <text x="137" y="30" text-anchor="middle" font-size="7.5" font-weight="800" fill="${p}">ROW + COL</text>
      <text x="137" y="42" text-anchor="middle" font-size="8.5" font-weight="800" fill="${s}">= 1 CLUE</text>
      <text x="137" y="53" text-anchor="middle" font-size="6.4" font-weight="700" fill="${ink}">CO-OP FILL!</text>
    `,
    decrypto: `
      <!-- Retro cipher screen with 4 secret words + 3-digit transmission -->
      <rect x="10" y="10" width="90" height="56" rx="7" fill="#1E293B" stroke="${p}" stroke-width="1.6"/>
      <text x="55" y="21" text-anchor="middle" font-size="6.5" font-weight="800" fill="#93C5FD">SECRET KEYWORD SCREEN</text>
      ${[1, 2, 3, 4]
        .map((n, i) => {
          const x = 16 + i * 20.5;
          return `<rect x="${x}" y="26" width="17.5" height="32" rx="3" fill="#0F172A" stroke="#38BDF8" stroke-width="0.9"/>
                  <text x="${x + 8.75}" y="39" text-anchor="middle" font-size="8.5" font-weight="800" fill="#34D399">${n}</text>
                  <line x1="${x + 3.5}" y1="47" x2="${x + 14}" y2="47" stroke="#94A3B8" stroke-width="1.4" stroke-linecap="round"/>
                  <line x1="${x + 3.5}" y1="52" x2="${x + 12}" y2="52" stroke="#94A3B8" stroke-width="1.4" stroke-linecap="round"/>`;
        })
        .join('')}
      <rect x="110" y="12" width="60" height="22" rx="6" fill="${p}"/>
      <text x="140" y="26" text-anchor="middle" font-size="10" font-weight="800" fill="${cream}" letter-spacing="2">3-1-4</text>
      <rect x="110" y="40" width="60" height="24" rx="6" fill="${soft2}" stroke="${s}" stroke-width="1.3"/>
      <text x="140" y="51" text-anchor="middle" font-size="6.8" font-weight="800" fill="${s}">INTERCEPT</text>
      <text x="140" y="60" text-anchor="middle" font-size="6.4" font-weight="700" fill="${ink}">2× TO WIN</text>
    `,
    drawful: `
      <!-- Goofy doodle whiteboard + 3 fake caption speech bubbles -->
      <rect x="10" y="10" width="68" height="54" rx="6" fill="${cream}" stroke="${p}" stroke-width="1.8"/>
      <circle cx="44" cy="35" r="14" fill="${soft}" stroke="${ink}" stroke-width="1.5"/>
      <circle cx="39" cy="32" r="2.2" fill="${ink}"/>
      <circle cx="49" cy="31" r="3" fill="${ink}"/>
      <path d="M38 41 Q44 46 51 40" fill="none" stroke="${s}" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M35 22 L31 15 M53 22 L57 15" stroke="${p}" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="88" y="10" width="82" height="15" rx="7.5" fill="${cream}" stroke="${ink}" stroke-width="1.1"/>
      <text x="129" y="20" text-anchor="middle" font-size="6.8" font-weight="700" fill="${ink}">"Alien Cat?"</text>
      <rect x="88" y="30" width="82" height="16" rx="7.5" fill="${soft2}" stroke="${s}" stroke-width="1.5"/>
      <text x="129" y="40.5" text-anchor="middle" font-size="7" font-weight="800" fill="${s}">★ REAL PROMPT</text>
      <rect x="88" y="51" width="82" height="15" rx="7.5" fill="${cream}" stroke="${ink}" stroke-width="1.1"/>
      <text x="129" y="61" text-anchor="middle" font-size="6.8" font-weight="700" fill="${ink}">"Grumpy Owl?"</text>
    `,
    'fake-artist-goes-to-new-york': `
      <!-- Shared easel canvas with 3 colored strokes + 1 suspicious ? stroke -->
      <rect x="14" y="8" width="86" height="58" rx="6" fill="${cream}" stroke="${ink}" stroke-width="1.6"/>
      <path d="M28 52 L28 32 L52 18 L76 32 L76 52 Z" fill="none" stroke="#2563EB" stroke-width="2.4" stroke-linejoin="round"/>
      <rect x="45" y="38" width="14" height="14" fill="none" stroke="#059669" stroke-width="2.2"/>
      <circle cx="84" cy="20" r="6" fill="none" stroke="#D97706" stroke-width="2"/>
      <!-- Suspicious red squiggle -->
      <path d="M24 22 Q32 28 24 34" fill="none" stroke="${p}" stroke-width="2.4" stroke-dasharray="3 2" stroke-linecap="round"/>
      <circle cx="138" cy="28" r="15" fill="${p}"/>
      <text x="138" y="33" text-anchor="middle" font-size="14" font-weight="800" fill="${cream}">?</text>
      <text x="138" y="54" text-anchor="middle" font-size="7" font-weight="800" fill="${p}">1 STROKE EACH</text>
      <text x="138" y="65" text-anchor="middle" font-size="6.6" font-weight="700" fill="${ink}">SPOT THE FAKER!</text>
    `,
    fishbowl: `
      <!-- Glass fishbowl overflowing with folded slips + 3 round pills -->
      <ellipse cx="46" cy="43" rx="30" ry="23" fill="#E0F2FE" stroke="${p}" stroke-width="1.8"/>
      <ellipse cx="46" cy="21" rx="18" ry="5" fill="${cream}" stroke="${p}" stroke-width="1.6"/>
      <rect x="30" y="32" width="14" height="8" rx="2" fill="#FDE68A" stroke="${ink}" stroke-width="0.8" transform="rotate(-14 37 36)"/>
      <rect x="46" y="36" width="15" height="8" rx="2" fill="#FECACA" stroke="${ink}" stroke-width="0.8" transform="rotate(12 53 40)"/>
      <rect x="36" y="46" width="14" height="8" rx="2" fill="#BBF7D0" stroke="${ink}" stroke-width="0.8" transform="rotate(-6 43 50)"/>
      <rect x="50" y="25" width="12" height="7" rx="2" fill="${s}" transform="rotate(20 56 28)"/>
      <!-- 3 rounds -->
      <rect x="88" y="9" width="82" height="16" rx="5" fill="${soft}" stroke="${p}" stroke-width="1.2"/>
      <text x="129" y="19.5" text-anchor="middle" font-size="7" font-weight="800" fill="${p}">1. TABOO CLUES</text>
      <rect x="88" y="30" width="82" height="16" rx="5" fill="${soft2}" stroke="${s}" stroke-width="1.2"/>
      <text x="129" y="40.5" text-anchor="middle" font-size="7" font-weight="800" fill="${s}">2. CHARADES</text>
      <rect x="88" y="51" width="82" height="16" rx="5" fill="${p}"/>
      <text x="129" y="61.5" text-anchor="middle" font-size="7" font-weight="800" fill="${cream}">3. ONE WORD!</text>
    `,
    'herd-mentality': `
      <!-- 3 happy matching spotted cows + 1 lonely Pink Cow -->
      <rect x="8" y="10" width="106" height="56" rx="8" fill="${soft}" stroke="${p}" stroke-width="1.2" stroke-dasharray="3 2"/>
      ${[28, 61, 94]
        .map(
          (cx) => `
        <ellipse cx="${cx}" cy="35" rx="12" ry="10" fill="${cream}" stroke="${ink}" stroke-width="1.4"/>
        <ellipse cx="${cx - 10}" cy="28" rx="4" ry="2.2" fill="${ink}" transform="rotate(-25 ${cx - 10} 28)"/>
        <ellipse cx="${cx + 10}" cy="28" rx="4" ry="2.2" fill="${ink}" transform="rotate(25 ${cx + 10} 28)"/>
        <circle cx="${cx - 4}" cy="33" r="1.4" fill="${ink}"/>
        <circle cx="${cx + 4}" cy="33" r="1.4" fill="${ink}"/>
        <ellipse cx="${cx}" cy="40" rx="7" ry="4" fill="#FBCFE8" stroke="${ink}" stroke-width="0.9"/>
      `
        )
        .join('')}
      <text x="61" y="60" text-anchor="middle" font-size="7" font-weight="800" fill="${ink}">MAJORITY HERD +1</text>
      <!-- Lonely Pink Cow -->
      <ellipse cx="148" cy="34" rx="14" ry="11" fill="#F472B6" stroke="${p}" stroke-width="1.6"/>
      <circle cx="143" cy="32" r="1.6" fill="${ink}"/>
      <circle cx="153" cy="32" r="1.6" fill="${ink}"/>
      <ellipse cx="148" cy="39" rx="7.5" ry="4" fill="#FDE2F3" stroke="${p}" stroke-width="1"/>
      <text x="148" y="58" text-anchor="middle" font-size="6.8" font-weight="800" fill="${p}">PINK COW!</text>
      <text x="148" y="67" text-anchor="middle" font-size="6" font-weight="700" fill="${ink}">(Odd one out)</text>
    `,
    'invisible-ink': `
      <!-- Sun vs Star team pads + FREEZE stamp -->
      <rect x="10" y="12" width="54" height="52" rx="6" fill="#FEF3C7" stroke="#D97706" stroke-width="1.5"/>
      <circle cx="37" cy="25" r="7" fill="#D97706"/>
      <text x="37" y="28" text-anchor="middle" font-size="8" font-weight="800" fill="${cream}">☀</text>
      <line x1="20" y1="40" x2="54" y2="40" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="20" y1="48" x2="48" y2="48" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/>
      <line x1="20" y1="56" x2="50" y2="56" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/>
      <rect x="116" y="12" width="54" height="52" rx="6" fill="${soft}" stroke="${p}" stroke-width="1.5"/>
      <circle cx="143" cy="25" r="7" fill="${p}"/>
      <text x="143" y="28" text-anchor="middle" font-size="8" font-weight="800" fill="${cream}">★</text>
      <line x1="126" y1="40" x2="160" y2="40" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="126" y1="48" x2="154" y2="48" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/>
      <line x1="126" y1="56" x2="156" y2="56" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/>
      <!-- FREEZE stamp -->
      <g transform="rotate(-10 90 38)">
        <rect x="62" y="26" width="56" height="22" rx="4" fill="#DC2626" stroke="${cream}" stroke-width="1.5"/>
        <text x="90" y="40.5" text-anchor="middle" font-size="9" font-weight="800" fill="${cream}" letter-spacing="0.8">FREEZE!</text>
      </g>
    `,
    'just-one': `
      <!-- 4 clue whiteboards: 2 matching crossed out in red, 2 unique survive -->
      <rect x="8" y="12" width="36" height="38" rx="4" fill="${cream}" stroke="#DC2626" stroke-width="1.4"/>
      <text x="26" y="34" text-anchor="middle" font-size="7.5" font-weight="800" fill="#94A3B8">PIE</text>
      <line x1="12" y1="16" x2="40" y2="46" stroke="#DC2626" stroke-width="2.2" stroke-linecap="round"/>
      <rect x="49" y="12" width="36" height="38" rx="4" fill="${cream}" stroke="#DC2626" stroke-width="1.4"/>
      <text x="67" y="34" text-anchor="middle" font-size="7.5" font-weight="800" fill="#94A3B8">PIE</text>
      <line x1="53" y1="16" x2="81" y2="46" stroke="#DC2626" stroke-width="2.2" stroke-linecap="round"/>
      <rect x="92" y="12" width="38" height="38" rx="4" fill="${soft2}" stroke="${s}" stroke-width="1.7"/>
      <text x="111" y="34" text-anchor="middle" font-size="7.2" font-weight="800" fill="${s}">CIDER</text>
      <rect x="135" y="12" width="38" height="38" rx="4" fill="${soft2}" stroke="${s}" stroke-width="1.7"/>
      <text x="154" y="34" text-anchor="middle" font-size="7.2" font-weight="800" fill="${s}">TREE</text>
      <text x="46" y="64" text-anchor="middle" font-size="6.8" font-weight="800" fill="#DC2626">MATCHES CANCEL!</text>
      <text x="133" y="64" text-anchor="middle" font-size="6.8" font-weight="800" fill="${s}">UNIQUE CLUES STAY</text>
    `,
    'master-word': `
      <!-- Deduction funnel narrowing clues with checkmarks to glowing Secret Word -->
      <polygon points="14,12 96,12 72,56 38,56" fill="${soft}" stroke="${p}" stroke-width="1.5"/>
      <rect x="22" y="18" width="66" height="9" rx="3" fill="${cream}" stroke="${p}" stroke-width="0.9"/>
      <text x="55" y="25" text-anchor="middle" font-size="6.3" font-weight="700" fill="${ink}">ROUND 1 ✓✓</text>
      <rect x="30" y="31" width="50" height="9" rx="3" fill="${cream}" stroke="${p}" stroke-width="0.9"/>
      <text x="55" y="38" text-anchor="middle" font-size="6.3" font-weight="700" fill="${ink}">ROUND 2 ✓</text>
      <rect x="38" y="44" width="34" height="9" rx="3" fill="${s}"/>
      <text x="55" y="51" text-anchor="middle" font-size="6.2" font-weight="800" fill="${cream}">HOT!</text>
      <path d="M84 48 L112 48" stroke="${p}" stroke-width="2" stroke-linecap="round"/>
      <polygon points="112,44 120,48 112,52" fill="${p}"/>
      <rect x="122" y="20" width="48" height="44" rx="8" fill="${p}"/>
      <text x="146" y="39" text-anchor="middle" font-size="14" font-weight="800" fill="#FDE68A">★</text>
      <text x="146" y="54" text-anchor="middle" font-size="6.8" font-weight="800" fill="${cream}">SOLVED!</text>
      <text x="55" y="69" text-anchor="middle" font-size="6.5" font-weight="800" fill="${p}">7 ROUNDS · 3 SHOTS</text>
    `,
    'minute-to-win-it': `
      <!-- 60s Stopwatch + stacked party cup pyramid -->
      <circle cx="44" cy="40" r="24" fill="${cream}" stroke="${p}" stroke-width="2.2"/>
      <rect x="38" y="9" width="12" height="5" rx="2" fill="${ink}"/>
      <path d="M44 40 L44 25 M44 40 L56 44" stroke="${s}" stroke-width="2.2" stroke-linecap="round"/>
      <text x="44" y="56" text-anchor="middle" font-size="7.5" font-weight="800" fill="${p}">60s</text>
      <!-- Party cup pyramid -->
      <polygon points="104,58 110,42 122,42 128,58" fill="${s}" stroke="${ink}" stroke-width="1.1"/>
      <polygon points="130,58 136,42 148,42 154,58" fill="${p}" stroke="${ink}" stroke-width="1.1"/>
      <polygon points="117,41 123,25 135,25 141,41" fill="#F59E0B" stroke="${ink}" stroke-width="1.1"/>
      <text x="129" y="18" text-anchor="middle" font-size="8" font-weight="800" fill="${s}">★ STUNT! ★</text>
      <text x="129" y="69" text-anchor="middle" font-size="6.6" font-weight="800" fill="${ink}">BEAT THE CLOCK!</text>
    `,
    monsdrawsity: `
      <!-- Goofy 3-eyed monster card -> 20s timer -> 2 player sketch boards -->
      <rect x="10" y="10" width="46" height="56" rx="6" fill="${soft}" stroke="${p}" stroke-width="1.6"/>
      <ellipse cx="33" cy="39" rx="15" ry="14" fill="${s}" stroke="${ink}" stroke-width="1.3"/>
      <circle cx="26" cy="34" r="3" fill="${cream}"/><circle cx="26" cy="34" r="1.4" fill="${ink}"/>
      <circle cx="33" cy="31" r="3.4" fill="${cream}"/><circle cx="33" cy="31" r="1.5" fill="${ink}"/>
      <circle cx="40" cy="34" r="3" fill="${cream}"/><circle cx="40" cy="34" r="1.4" fill="${ink}"/>
      <path d="M27 44 Q33 49 39 44" fill="none" stroke="${cream}" stroke-width="1.8" stroke-linecap="round"/>
      <!-- 20s badge -->
      <circle cx="80" cy="38" r="14" fill="${p}"/>
      <text x="80" y="41.5" text-anchor="middle" font-size="8.5" font-weight="800" fill="${cream}">20s</text>
      <!-- 2 sketch boards -->
      <rect x="104" y="10" width="66" height="25" rx="5" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
      <text x="137" y="25.5" text-anchor="middle" font-size="7.2" font-weight="800" fill="${p}">DESCRIBE IT!</text>
      <rect x="104" y="41" width="66" height="25" rx="5" fill="${cream}" stroke="${s}" stroke-width="1.4"/>
      <text x="137" y="56.5" text-anchor="middle" font-size="7.2" font-weight="800" fill="${s}">SKETCH &amp; VOTE</text>
    `,
    pictionary: `
      <!-- Tilted sketch whiteboard with sailboat doodle + marker + guess bubbles -->
      <rect x="12" y="10" width="76" height="54" rx="6" fill="${cream}" stroke="${p}" stroke-width="1.8"/>
      <path d="M24 50 Q50 56 76 50" fill="none" stroke="${s}" stroke-width="2" stroke-linecap="round"/>
      <polygon points="34,47 64,47 58,53 40,53" fill="${p}"/>
      <polygon points="48,20 48,45 64,45" fill="${soft2}" stroke="${s}" stroke-width="1.5"/>
      <polygon points="46,24 46,45 35,45" fill="${soft}" stroke="${p}" stroke-width="1.3"/>
      <!-- Marker & speech bubbles -->
      <rect x="98" y="12" width="72" height="17" rx="8.5" fill="${p}"/>
      <text x="134" y="23" text-anchor="middle" font-size="7.5" font-weight="800" fill="${cream}">"SAILBOAT!"</text>
      <rect x="98" y="34" width="72" height="15" rx="7.5" fill="${soft2}" stroke="${s}" stroke-width="1.2"/>
      <text x="134" y="44" text-anchor="middle" font-size="6.8" font-weight="800" fill="${s}">NO LETTERS/TALK</text>
      <text x="134" y="63" text-anchor="middle" font-size="6.8" font-weight="800" fill="${ink}">60s RAPID SKETCH</text>
    `,
    'prove-it': `
      <!-- Dare bid card + YES / NO crowd paddles -->
      <rect x="10" y="10" width="84" height="56" rx="7" fill="${cream}" stroke="${p}" stroke-width="1.6"/>
      <text x="52" y="24" text-anchor="middle" font-size="6.8" font-weight="800" fill="${p}">MY BOLD BID</text>
      <text x="52" y="45" text-anchor="middle" font-size="18" font-weight="800" fill="${ink}">"14!"</text>
      <text x="52" y="59" text-anchor="middle" font-size="6.4" font-weight="700" fill="${ink}">IN 30 SECONDS</text>
      <!-- YES / NO Paddles -->
      <circle cx="122" cy="28" r="14" fill="#059669" stroke="${ink}" stroke-width="1.3"/>
      <text x="122" y="31" text-anchor="middle" font-size="7.8" font-weight="800" fill="${cream}">YES</text>
      <rect x="119.5" y="42" width="5" height="18" rx="2" fill="#92400E"/>
      <circle cx="154" cy="28" r="14" fill="${s}" stroke="${ink}" stroke-width="1.3"/>
      <text x="154" y="31" text-anchor="middle" font-size="7.8" font-weight="800" fill="${cream}">NO</text>
      <rect x="151.5" y="42" width="5" height="18" rx="2" fill="#92400E"/>
      <text x="138" y="69" text-anchor="middle" font-size="6.5" font-weight="800" fill="${ink}">CROWD BETS!</text>
    `,
    qwixx: `
      <!-- 4 colored lock tracks + 2 dice -->
      ${[
        { y: 10, bg: '#DC2626', nums: ['2', '3', '×', '×', '12'] },
        { y: 24, bg: '#D97706', nums: ['2', '×', '4', '×', '12'] },
        { y: 38, bg: '#15803D', nums: ['12', '×', '9', '8', '2'] },
        { y: 52, bg: '#2563EB', nums: ['12', '11', '×', '×', '2'] },
      ]
        .map(
          (row) => `
          <rect x="10" y="${row.y}" width="104" height="11" rx="3" fill="${row.bg}"/>
          ${row.nums
            .map(
              (n, i) => `
            <rect x="${13 + i * 19.6}" y="${row.y + 1.5}" width="16.5" height="8" rx="1.6" fill="${cream}"/>
            <text x="${21.25 + i * 19.6}" y="${row.y + 7.7}" text-anchor="middle" font-size="6.2" font-weight="800" fill="${n === '×' ? row.bg : ink}">${n}</text>
          `
            )
            .join('')}
        `
        )
        .join('')}
      <!-- Dice -->
      <rect x="124" y="14" width="21" height="21" rx="4" fill="${cream}" stroke="${ink}" stroke-width="1.4"/>
      <circle cx="130" cy="20" r="2" fill="${ink}"/><circle cx="139" cy="29" r="2" fill="${ink}"/><circle cx="134.5" cy="24.5" r="2" fill="${ink}"/>
      <rect x="148" y="24" width="21" height="21" rx="4" fill="${p}" stroke="${ink}" stroke-width="1.4"/>
      <circle cx="154" cy="30" r="2" fill="${cream}"/><circle cx="163" cy="39" r="2" fill="${cream}"/>
      <text x="146" y="61" text-anchor="middle" font-size="6.7" font-weight="800" fill="${ink}">LEFT → RIGHT</text>
      <text x="146" y="70" text-anchor="middle" font-size="6.2" font-weight="700" fill="${p}">LOCK ROWS!</text>
    `,
    'railroad-ink': `
      <!-- Blueprint grid with curving highway & dashed rail routes connecting exits -->
      <rect x="12" y="8" width="76" height="60" rx="6" fill="#EFF6FF" stroke="${p}" stroke-width="1.6"/>
      <line x1="37" y1="8" x2="37" y2="68" stroke="#93C5FD" stroke-width="0.7"/>
      <line x1="63" y1="8" x2="63" y2="68" stroke="#93C5FD" stroke-width="0.7"/>
      <line x1="12" y1="28" x2="88" y2="28" stroke="#93C5FD" stroke-width="0.7"/>
      <line x1="12" y1="48" x2="88" y2="48" stroke="#93C5FD" stroke-width="0.7"/>
      <!-- Highway road -->
      <path d="M12 18 H44 Q52 18 52 28 V68" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
      <path d="M12 18 H44 Q52 18 52 28 V68" fill="none" stroke="${cream}" stroke-width="1.2" stroke-dasharray="3 3"/>
      <!-- Railway track -->
      <path d="M88 38 H34 Q24 38 24 48 V68" fill="none" stroke="${s}" stroke-width="3.2"/>
      <path d="M88 38 H34 Q24 38 24 48 V68" fill="none" stroke="${cream}" stroke-width="1.2" stroke-dasharray="2 3"/>
      <!-- Route dice + goal -->
      <rect x="98" y="10" width="72" height="26" rx="6" fill="${cream}" stroke="${p}" stroke-width="1.3"/>
      <text x="134" y="21" text-anchor="middle" font-size="7.2" font-weight="800" fill="${p}">4 ROUTE DICE</text>
      <text x="134" y="31" text-anchor="middle" font-size="6.4" font-weight="700" fill="${ink}">DRAW ALL 4</text>
      <rect x="98" y="42" width="72" height="24" rx="6" fill="${soft2}" stroke="${s}" stroke-width="1.3"/>
      <text x="134" y="53" text-anchor="middle" font-size="7" font-weight="800" fill="${s}">LINK EXITS</text>
      <text x="134" y="62" text-anchor="middle" font-size="6.2" font-weight="700" fill="${ink}">7 ROUNDS</text>
    `,
    'say-anything': `
      <!-- Prompt card + 3 witty answer boards + Judge's Star -->
      <rect x="10" y="7" width="160" height="16" rx="5" fill="${p}"/>
      <text x="90" y="17.5" text-anchor="middle" font-size="7.2" font-weight="800" fill="${cream}">"WHAT'S THE BEST SUPERPOWER?"</text>
      <rect x="10" y="29" width="48" height="28" rx="5" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
      <text x="34" y="45" text-anchor="middle" font-size="7" font-weight="700" fill="${ink}">Flying</text>
      <rect x="66" y="29" width="48" height="28" rx="5" fill="${soft2}" stroke="${s}" stroke-width="1.8"/>
      <text x="90" y="45" text-anchor="middle" font-size="7" font-weight="800" fill="${s}">Naps!</text>
      <circle cx="110" cy="31" r="7.5" fill="#F59E0B" stroke="${ink}" stroke-width="1"/>
      <text x="110" y="34" text-anchor="middle" font-size="8" font-weight="800" fill="${cream}">★</text>
      <rect x="122" y="29" width="48" height="28" rx="5" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
      <text x="146" y="45" text-anchor="middle" font-size="7" font-weight="700" fill="${ink}">Snacks</text>
      <text x="90" y="69" text-anchor="middle" font-size="6.7" font-weight="800" fill="${ink}">JUDGE PICKS FAVORITE → TABLE BETS!</text>
    `,
    scattergories: `
      <!-- Faceted 20-sided letter die "S" + numbered list + timer -->
      <polygon points="36,10 58,22 58,48 36,60 14,48 14,22" fill="${p}" stroke="${ink}" stroke-width="1.5"/>
      <polygon points="36,16 52,25 52,45 36,54 20,45 20,25" fill="none" stroke="${cream}" stroke-width="0.9" opacity="0.5"/>
      <text x="36" y="42" text-anchor="middle" font-size="20" font-weight="800" fill="${cream}">S</text>
      <rect x="70" y="10" width="100" height="56" rx="6" fill="${cream}" stroke="${p}" stroke-width="1.4"/>
      <text x="80" y="23" font-size="7" font-weight="800" fill="${p}">1. Snack:</text>
      <text x="122" y="23" font-size="7" font-weight="700" fill="${ink}">S'mores</text>
      <text x="80" y="36" font-size="7" font-weight="800" fill="${p}">2. City:</text>
      <text x="122" y="36" font-size="7" font-weight="700" fill="${ink}">Seattle</text>
      <text x="80" y="49" font-size="7" font-weight="800" fill="${s}">3. Animal:</text>
      <text x="122" y="49" font-size="7" font-weight="800" fill="${s}">Sloth +2!</text>
      <text x="120" y="61" text-anchor="middle" font-size="6.2" font-weight="800" fill="${ink}" opacity="0.7">UNIQUE ANSWERS SCORE</text>
    `,
    taboo: `
      <!-- Target word card + forbidden red-slashed words + red buzzer -->
      <rect x="14" y="8" width="84" height="60" rx="7" fill="${cream}" stroke="${p}" stroke-width="1.6"/>
      <rect x="14" y="8" width="84" height="17" rx="6" fill="${p}"/>
      <text x="56" y="19.5" text-anchor="middle" font-size="8" font-weight="800" fill="${cream}">CAMPFIRE</text>
      ${['WOOD', 'SMOKE', 'TENT', 'FIRE']
        .map(
          (w, i) => `
          <text x="56" y="${34 + i * 9.5}" text-anchor="middle" font-size="6.6" font-weight="700" fill="#64748B">${w}</text>
          <line x1="32" y1="${31.8 + i * 9.5}" x2="80" y2="${31.8 + i * 9.5}" stroke="${s}" stroke-width="1.2"/>
        `
        )
        .join('')}
      <!-- Buzzer button -->
      <ellipse cx="138" cy="48" rx="26" ry="12" fill="#334155"/>
      <ellipse cx="138" cy="39" rx="22" ry="12" fill="${s}" stroke="${ink}" stroke-width="1.4"/>
      <text x="138" y="42" text-anchor="middle" font-size="7.5" font-weight="800" fill="${cream}">BUZZ!</text>
      <text x="138" y="68" text-anchor="middle" font-size="6.5" font-weight="800" fill="${s}">SKIP FORBIDDEN</text>
    `,
    taskmaster: `
      <!-- Cream envelope with crimson wax seal + 5-4-3-2-1 podium -->
      <rect x="10" y="14" width="76" height="48" rx="5" fill="#FEF9EC" stroke="${ink}" stroke-width="1.5"/>
      <path d="M10 15 L48 41 L86 15" fill="none" stroke="${ink}" stroke-width="1.3"/>
      <circle cx="48" cy="39" r="11" fill="${p}" stroke="#7F1D1D" stroke-width="1.5"/>
      <text x="48" y="42.5" text-anchor="middle" font-size="7.8" font-weight="800" fill="#FDE68A">TM</text>
      <!-- 5-4-3-2-1 Podium -->
      <rect x="98" y="44" width="14" height="22" rx="2" fill="${soft2}" stroke="${s}" stroke-width="1.1"/>
      <text x="105" y="58" text-anchor="middle" font-size="7.5" font-weight="800" fill="${ink}">3</text>
      <rect x="114" y="34" width="14" height="32" rx="2" fill="${soft}" stroke="${p}" stroke-width="1.1"/>
      <text x="121" y="52" text-anchor="middle" font-size="7.5" font-weight="800" fill="${ink}">4</text>
      <rect x="130" y="22" width="16" height="44" rx="2" fill="#F59E0B" stroke="${ink}" stroke-width="1.3"/>
      <text x="138" y="47" text-anchor="middle" font-size="9" font-weight="800" fill="${ink}">5</text>
      <rect x="148" y="50" width="12" height="16" rx="2" fill="#E2E8F0" stroke="${ink}" stroke-width="0.9"/>
      <text x="154" y="61" text-anchor="middle" font-size="6.8" font-weight="700" fill="${ink}">2</text>
      <rect x="162" y="55" width="10" height="11" rx="2" fill="#E2E8F0" stroke="${ink}" stroke-width="0.9"/>
      <text x="167" y="63" text-anchor="middle" font-size="6.5" font-weight="700" fill="${ink}">1</text>
      <text x="138" y="16" text-anchor="middle" font-size="7" font-weight="800" fill="${p}">★ JUDGE AWARDS</text>
    `,
    telestrations: `
      <!-- 3-step comic flip-chain: Word -> Doodle -> Wild Guess -->
      <rect x="8" y="14" width="44" height="40" rx="5" fill="${cream}" stroke="${p}" stroke-width="1.5"/>
      <text x="30" y="26" text-anchor="middle" font-size="6" font-weight="800" fill="${p}">WORD</text>
      <text x="30" y="41" text-anchor="middle" font-size="7.8" font-weight="800" fill="${ink}">"TACO"</text>
      <path d="M55 34 H64" stroke="${s}" stroke-width="2" stroke-linecap="round"/>
      <polygon points="63,30 68,34 63,38" fill="${s}"/>
      <rect x="70" y="14" width="44" height="40" rx="5" fill="${soft}" stroke="${p}" stroke-width="1.5"/>
      <text x="92" y="25" text-anchor="middle" font-size="6" font-weight="800" fill="${p}">DRAW</text>
      <path d="M78 44 Q92 28 106 44 Z" fill="#FDE68A" stroke="${ink}" stroke-width="1.3"/>
      <path d="M117 34 H126" stroke="${s}" stroke-width="2" stroke-linecap="round"/>
      <polygon points="125,30 130,34 125,38" fill="${s}"/>
      <rect x="132" y="14" width="40" height="40" rx="5" fill="${soft2}" stroke="${s}" stroke-width="1.5"/>
      <text x="152" y="26" text-anchor="middle" font-size="6" font-weight="800" fill="${s}">GUESS</text>
      <text x="152" y="41" text-anchor="middle" font-size="7.2" font-weight="800" fill="${ink}">"HAT?!"</text>
      <text x="90" y="67" text-anchor="middle" font-size="6.7" font-weight="800" fill="${ink}">PASS LEFT → DRAW → GUESS → LAUGH!</text>
    `,
    'top-ten': `
      <!-- Colorful 1-to-10 intensity meter + Cap'n order check -->
      <rect x="14" y="24" width="152" height="18" rx="9" fill="url(#tt-grad)" stroke="${ink}" stroke-width="1.4"/>
      <defs>
        <linearGradient id="tt-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#0D9488"/>
          <stop offset="50%" stop-color="#F59E0B"/>
          <stop offset="100%" stop-color="#DC2626"/>
        </linearGradient>
      </defs>
      <circle cx="28" cy="33" r="7" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
      <text x="28" y="36" text-anchor="middle" font-size="8" font-weight="800" fill="#0D9488">1</text>
      <circle cx="72" cy="33" r="7" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
      <text x="72" y="36" text-anchor="middle" font-size="8" font-weight="800" fill="#B45309">4</text>
      <circle cx="114" cy="33" r="7" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
      <text x="114" y="36" text-anchor="middle" font-size="8" font-weight="800" fill="#D97706">7</text>
      <circle cx="152" cy="33" r="7.5" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
      <text x="152" y="36" text-anchor="middle" font-size="7.5" font-weight="800" fill="#DC2626">10</text>
      <text x="28" y="16" text-anchor="middle" font-size="6.8" font-weight="800" fill="#0D9488">MILD</text>
      <text x="152" y="16" text-anchor="middle" font-size="6.8" font-weight="800" fill="#DC2626">EXTREME</text>
      <text x="90" y="58" text-anchor="middle" font-size="7" font-weight="800" fill="${ink}">RANK ANSWERS LOW → HIGH!</text>
      <text x="90" y="68" text-anchor="middle" font-size="6.3" font-weight="700" fill="${p}">KEEP UNICORNS SAFE</text>
    `,
    wavelength: `
      <!-- Iconic semicircular spectrum dial with 2-3-4-3-2 bullseye & red needle -->
      <defs>
        <clipPath id="wl-dial-clip">
          <path d="M25 61 A65 65 0 0 1 155 61 Z"/>
        </clipPath>
      </defs>
      <path d="M24 62 A66 66 0 0 1 156 62 Z" fill="#E6F4F1"/>
      <g clip-path="url(#wl-dial-clip)">
        <path d="M90 62 L52 4 L128 4 Z" fill="#FDE68A"/>
        <path d="M90 62 L68 4 L112 4 Z" fill="#FB923C"/>
        <path d="M90 62 L81 4 L99 4 Z" fill="${p}"/>
      </g>
      <path d="M24 62 A66 66 0 0 1 156 62 Z" fill="none" stroke="${ink}" stroke-width="1.6"/>
      <text x="90" y="21" text-anchor="middle" font-size="7.5" font-weight="800" fill="${cream}">4</text>
      <text x="73" y="25" text-anchor="middle" font-size="6.5" font-weight="800" fill="${ink}">3</text>
      <text x="107" y="25" text-anchor="middle" font-size="6.5" font-weight="800" fill="${ink}">3</text>
      <!-- Movable red needle -->
      <line x1="90" y1="62" x2="102" y2="15" stroke="${s}" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="90" cy="62" r="5.5" fill="${s}" stroke="${ink}" stroke-width="1.4"/>
      <text x="20" y="73" font-size="6.5" font-weight="800" fill="${p}">COLD</text>
      <text x="160" y="73" text-anchor="end" font-size="6.5" font-weight="800" fill="${s}">HOT</text>
    `,
    'wits-and-ventures': `
      <!-- Ordered guess cards on green/gold multiplier betting mat -->
      <rect x="8" y="8" width="164" height="60" rx="7" fill="#ECFDF5" stroke="${p}" stroke-width="1.5"/>
      ${[
        { x: 14, g: '12', m: '4×', bg: '#FDE68A' },
        { x: 54, g: '45', m: '3×', bg: '#BBF7D0' },
        { x: 94, g: '80', m: '2×', bg: '#A7F3D0' },
        { x: 134, g: '120', m: '3×', bg: '#BBF7D0' },
      ]
        .map(
          (c) => `
          <rect x="${c.x}" y="13" width="32" height="22" rx="4" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
          <text x="${c.x + 16}" y="27.5" text-anchor="middle" font-size="8.5" font-weight="800" fill="${ink}">${c.g}</text>
          <rect x="${c.x}" y="38" width="32" height="16" rx="3" fill="${c.bg}" stroke="${p}" stroke-width="1"/>
          <text x="${c.x + 16}" y="49" text-anchor="middle" font-size="7.5" font-weight="800" fill="${p}">${c.m}</text>
        `
        )
        .join('')}
      <circle cx="70" cy="54" r="5" fill="${s}" stroke="${cream}" stroke-width="1"/>
      <text x="90" y="64.5" text-anchor="middle" font-size="6.5" font-weight="800" fill="${ink}">CLOSEST WITHOUT GOING OVER!</text>
    `,
    'word-bridges': `
      <!-- Two end-words stepping inward across arches to Golden Keystone -->
      <rect x="8" y="34" width="38" height="22" rx="5" fill="${p}"/>
      <text x="27" y="48" text-anchor="middle" font-size="8" font-weight="800" fill="${cream}">SUN</text>
      <rect x="134" y="34" width="38" height="22" rx="5" fill="${p}"/>
      <text x="153" y="48" text-anchor="middle" font-size="8" font-weight="800" fill="${cream}">MOON</text>
      <path d="M46 44 Q68 20 90 26 Q112 20 134 44" fill="none" stroke="${s}" stroke-width="2.4" stroke-dasharray="3 2"/>
      <!-- Golden Keystone -->
      <polygon points="90,10 108,26 102,48 78,48 72,26" fill="#F59E0B" stroke="${ink}" stroke-width="1.5"/>
      <text x="90" y="31" text-anchor="middle" font-size="7.5" font-weight="800" fill="${cream}">STAR</text>
      <text x="90" y="41" text-anchor="middle" font-size="6.2" font-weight="800" fill="${ink}">★</text>
      <text x="90" y="67" text-anchor="middle" font-size="6.7" font-weight="800" fill="${ink}">3-2-1! CONVERGE ON 1 WORD</text>
    `,
    'party-toolkit': `
      <!-- Smartphone + rainbow marker dots + dice & timer -->
      <rect x="18" y="8" width="36" height="60" rx="6" fill="${ink}" stroke="${p}" stroke-width="1.6"/>
      <rect x="22" y="14" width="28" height="44" rx="3" fill="${cream}"/>
      <rect x="25" y="18" width="10" height="10" rx="2" fill="${p}"/>
      <rect x="37" y="18" width="10" height="10" rx="2" fill="${s}"/>
      <rect x="25" y="31" width="10" height="10" rx="2" fill="#2563EB"/>
      <rect x="37" y="31" width="10" height="10" rx="2" fill="#E11D48"/>
      <rect x="25" y="44" width="22" height="10" rx="2" fill="${soft}"/>
      <text x="116" y="24" text-anchor="middle" font-size="8" font-weight="800" fill="${p}">LIVE SYNC · TIMERS</text>
      <text x="116" y="37" text-anchor="middle" font-size="7.5" font-weight="800" fill="${ink}">DICE · SCOREKEEPER</text>
      ${['#E11D48', '#D97706', '#059669', '#0D9488', '#2563EB', '#7C3AED']
        .map((c, i) => `<circle cx="${76 + i * 16}" cy="54" r="5.5" fill="${c}"/>`)
        .join('')}
    `,
  };

  const inner =
    scenes[game.id] ||
    `<rect x="18" y="14" width="144" height="48" rx="8" fill="${soft}" stroke="${p}" stroke-width="1.5"/>
     <text x="90" y="42" text-anchor="middle" font-size="9" font-weight="800" fill="${p}">${escapeHtml(game.title)}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 76" role="img" aria-label="${escapeHtml(game.title)} visual diagram">
    <style>text { font-family: 'Plus Jakarta Sans', -apple-system, sans-serif; }</style>
    ${inner}
  </svg>`;
}

/* ============================================================
   DESIGNER FALLBACK ARTWORK SVGs (USED UNTIL REAL ART LANDS)
   ============================================================ */

export function renderFallbackArtworkSvg(game) {
  const theme = getPrintTheme(game);
  const base = hexToRgb(theme.primary);
  const white = { r: 255, g: 255, b: 255 };
  const cream = { r: 250, g: 245, b: 235 };
  const deep = { r: 22, g: 28, b: 42 };

  const cBg1 = rgbToHex(mixRgb(base, cream, 0.78));
  const cBg2 = rgbToHex(mixRgb(base, cream, 0.56));
  const cMid = rgbToHex(mixRgb(base, white, 0.25));
  const cPrimary = rgbToHex(base);
  const cDeep = rgbToHex(mixRgb(base, deep, 0.55));
  const cGold = theme.secondary || '#E6A835';

  const seed = Number(game.number || 1);
  const variant = seed % 4;
  const motif =
    variant === 0
      ? `
        <circle cx="275" cy="310" r="170" fill="${cMid}" opacity="0.28"/>
        <circle cx="275" cy="310" r="122" fill="${cPrimary}" opacity="0.90"/>
        <rect x="190" y="225" width="170" height="170" rx="24" fill="${cBg1}" transform="rotate(14 275 310)"/>
        <rect x="215" y="250" width="120" height="120" rx="16" fill="${cDeep}" transform="rotate(-10 275 310)"/>
        <circle cx="275" cy="310" r="34" fill="${cGold}"/>
      `
      : variant === 1
      ? `
        <path d="M-20 470 L275 130 L570 470 Z" fill="${cMid}" opacity="0.32"/>
        <circle cx="275" cy="295" r="136" fill="${cDeep}"/>
        <circle cx="275" cy="295" r="98" fill="${cPrimary}"/>
        <path d="M275 182 L310 262 L392 270 L328 324 L348 405 L275 360 L202 405 L222 324 L158 270 L240 262 Z" fill="${cBg1}" opacity="0.94"/>
        <circle cx="275" cy="295" r="26" fill="${cGold}"/>
      `
      : variant === 2
      ? `
        <rect x="75" y="120" width="400" height="390" rx="48" fill="${cPrimary}" opacity="0.16"/>
        <circle cx="205" cy="285" r="115" fill="${cPrimary}" opacity="0.88"/>
        <circle cx="345" cy="325" r="115" fill="${cDeep}" opacity="0.88"/>
        <circle cx="275" cy="305" r="56" fill="${cBg1}"/>
        <circle cx="275" cy="305" r="24" fill="${cGold}"/>
      `
      : `
        <polygon points="275,135 435,295 275,455 115,295" fill="${cDeep}" opacity="0.92"/>
        <polygon points="275,175 395,295 275,415 155,295" fill="${cPrimary}"/>
        <circle cx="275" cy="295" r="64" fill="${cBg1}"/>
        <rect x="247" y="267" width="56" height="56" rx="12" fill="${cGold}" transform="rotate(45 275 295)"/>
      `;

  return `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 550 850" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="bg-${seed}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${cBg1}"/>
        <stop offset="100%" stop-color="${cBg2}"/>
      </linearGradient>
      <pattern id="dots-${seed}" width="26" height="26" patternUnits="userSpaceOnUse">
        <circle cx="13" cy="13" r="1.4" fill="${cDeep}" opacity="0.11"/>
      </pattern>
    </defs>
    <rect width="550" height="850" fill="url(#bg-${seed})"/>
    <rect width="550" height="850" fill="url(#dots-${seed})"/>
    <path d="M0 0 H550 V140 Q275 210 0 140 Z" fill="${cPrimary}" opacity="0.14"/>
    <path d="M0 580 Q275 510 550 580 V850 H0 Z" fill="${cDeep}" opacity="0.16"/>
    ${motif}
  </svg>`;
}

export function renderGiftCoverFallbackSvg() {
  return `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 850 1100" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="festive-bg" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stop-color="#143D33"/>
        <stop offset="52%" stop-color="#1A4D3E"/>
        <stop offset="100%" stop-color="#0F2D25"/>
      </linearGradient>
      <radialGradient id="festive-glow" cx="50%" cy="34%" r="48%">
        <stop offset="0%" stop-color="#FDE68A" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#143D33" stop-opacity="0"/>
      </radialGradient>
      <pattern id="star-dots" width="44" height="44" patternUnits="userSpaceOnUse">
        <circle cx="22" cy="22" r="1.4" fill="#FDE68A" opacity="0.25"/>
      </pattern>
    </defs>
    <rect width="850" height="1100" fill="url(#festive-bg)"/>
    <rect width="850" height="1100" fill="url(#star-dots)"/>
    <rect width="850" height="1100" fill="url(#festive-glow)"/>
    <g transform="translate(425, 395)">
      <circle r="215" fill="none" stroke="#D97706" stroke-width="2" stroke-dasharray="6 10" opacity="0.65"/>
      <circle r="182" fill="none" stroke="#FAF6EE" stroke-width="1.5" opacity="0.35"/>
      ${Array.from({ length: 12 })
        .map((_, i) => {
          const angle = i * 30;
          const colors = ['#E11D48', '#2563EB', '#059669', '#D97706', '#7C3AED', '#0D9488'];
          const col = colors[i % colors.length];
          return `
            <g transform="rotate(${angle}) translate(0, -142)">
              <rect x="-24" y="-34" width="48" height="62" rx="8" fill="#FCFBF8" stroke="${col}" stroke-width="4"/>
              <line x1="-12" y1="-12" x2="12" y2="-12" stroke="${col}" stroke-width="3" stroke-linecap="round"/>
              <line x1="-12" y1="0" x2="8" y2="0" stroke="#94A3B8" stroke-width="2.5" stroke-linecap="round"/>
              <circle cx="0" cy="14" r="5" fill="${col}"/>
            </g>`;
        })
        .join('')}
      <circle r="76" fill="#FCFBF8" opacity="0.96"/>
      <circle r="66" fill="#B91C1C"/>
      <path d="M0 -44 L11 -11 L44 0 L11 11 L0 44 L-11 11 L-44 0 L-11 -11 Z" fill="#FDE68A"/>
      <circle r="9" fill="#FCFBF8"/>
    </g>
  </svg>`;
}

/* ============================================================
   CARD FRONT & CARD BACK TEMPLATES
   ============================================================ */

export function renderCardFront(game, artDataUri) {
  const theme = getPrintTheme(game);
  const accentStyle = buildAccentVars(theme.primary, theme.secondary, theme.paperTint);
  const categoriesLabel = (game.categories || []).slice(0, 2).join(' · ') || game.mode || 'Party';
  const titleClass = (game.title || '').length > 22 ? 'placard-title title-long' : 'placard-title';

  const artMarkup = artDataUri
    ? `<img src="${artDataUri}" alt="${escapeHtml(game.title)} artwork" />`
    : renderFallbackArtworkSvg(game);

  return `
  <article class="card-front style-${theme.cardStyle}" style="${accentStyle}" data-game-id="${escapeHtml(game.id)}">
    <div class="card-front-art">${artMarkup}</div>
    <div class="card-front-frame"></div>

    <div class="card-front-top">
      <div class="front-num-badge">
        <span class="front-num-dot"></span>
        <span class="front-num-text">#${padNum(game.number)}</span>
      </div>
      <div class="front-vibe-stamp">
        <span class="front-vibe-star">★</span>
        <span>${escapeHtml(theme.vibeLabel)}</span>
      </div>
    </div>

    <div class="card-front-placard">
      <div class="placard-stripe"></div>
      <div class="placard-body">
        <div class="placard-kicker-row">
          <span class="placard-cat-text">${escapeHtml(categoriesLabel)}</span>
          <span class="placard-dots" aria-hidden="true">
            <span style="background:${theme.primary}"></span>
            <span style="background:${theme.secondary}"></span>
          </span>
        </div>
        <h1 class="${titleClass}">${escapeHtml(game.title)}</h1>
        <p class="placard-tagline">${escapeHtml(game.tagline)}</p>
        <div class="placard-meta">
          <div class="placard-meta-left">
            <span class="meta-item">${ICONS.players}<span>${escapeHtml(game.players)} Players</span></span>
            <span class="meta-item">${ICONS.clock}<span>${escapeHtml(game.playTime)}</span></span>
          </div>
          <span class="meta-mode-pill">${escapeHtml(game.hasCoopMode && game.mode !== 'Cooperative' ? `${game.mode} + Co-op` : game.mode)}</span>
        </div>
      </div>
    </div>
  </article>`;
}

export function renderCardBack(game, density = 'normal') {
  const theme = getPrintTheme(game);
  const accentStyle = buildAccentVars(theme.primary, theme.secondary, theme.paperTint);
  const densityClass = density === 'normal' ? '' : `density-${density}`;
  const rules = game.cardRules || {};
  const supplies = game.supplies || {};
  const wbShort = supplies.whiteboards || '1 per player';

  const setupItems = Array.isArray(rules.setup) ? rules.setup : rules.setup ? [rules.setup] : [];
  const howItems = Array.isArray(rules.howToPlay) ? rules.howToPlay : rules.howToPlay ? [rules.howToPlay] : [];
  const winItems = Array.isArray(rules.scoringAndWin)
    ? rules.scoringAndWin
    : rules.scoringAndWin
    ? [rules.scoringAndWin]
    : [];

  return `
  <article class="card-back style-${theme.cardStyle} ${densityClass}" style="${accentStyle}" data-game-id="${escapeHtml(game.id)}" data-density="${density}">
    <div class="card-back-pattern">${renderCardBackPatternSvg(game.id, theme)}</div>
    <div class="card-back-border-frame"></div>

    <div class="back-accent-bar"></div>

    <header class="back-header">
      <div class="back-header-left">
        <span class="back-num-pill">#${padNum(game.number)}</span>
        <h2 class="back-title">${escapeHtml(game.title)}</h2>
      </div>
      <div class="back-header-badges">
        <span class="back-vibe-pill">★ ${escapeHtml(theme.vibeLabel)}</span>
        <span class="back-diff-pill">${escapeHtml(game.difficulty || 'Easy')}</span>
      </div>
    </header>

    <div class="back-glance">
      <div class="glance-cell">
        <span class="glance-k">${ICONS.players} Players</span>
        <span class="glance-v">${escapeHtml(game.players)}</span>
      </div>
      <div class="glance-cell">
        <span class="glance-k">${ICONS.clock} Time</span>
        <span class="glance-v">${escapeHtml(game.playTime)}</span>
      </div>
      <div class="glance-cell">
        <span class="glance-k">${ICONS.mode} Mode</span>
        <span class="glance-v">${
          game.hasCoopMode && game.mode !== 'Cooperative'
            ? `${escapeHtml(game.mode)} <span style="white-space:nowrap">+ Co&#8209;op</span>`
            : escapeHtml(game.mode)
        }</span>
      </div>
      <div class="glance-cell">
        <span class="glance-k">${ICONS.board} Boards</span>
        <span class="glance-v">${escapeHtml(wbShort)}</span>
      </div>
    </div>

    <div class="back-flow">
      <div class="back-hero-box">
        <div class="back-hero-copy">
          <span class="back-hero-label">★ The Big Idea</span>
          <div class="back-overview-text">${formatInline(rules.overview || '')}</div>
        </div>
        <div class="back-mini-diagram">
          ${renderMiniRuleDiagramSvg(game, theme)}
        </div>
      </div>

      <section class="setup-card">
        <div class="sec-heading">
          <span class="sec-icon-pill">${ICONS.board}</span>
          <span>Whiteboard Setup</span>
        </div>
        <ul class="bullet-list">
          ${setupItems.map((item) => `<li>${formatInline(item)}</li>`).join('')}
        </ul>
      </section>

      <section class="back-section">
        <div class="sec-heading">
          <span class="sec-icon-pill">${ICONS.play}</span>
          <span>How to Play</span>
        </div>
        <ol class="step-list">
          ${howItems
            .map(
              (step, idx) =>
                `<li><span class="step-num">${idx + 1}</span><span class="step-text">${formatInline(step)}</span></li>`
            )
            .join('')}
        </ol>
      </section>

      <section class="scoring-box">
        <div class="sec-heading">
          <span class="sec-icon-pill">${ICONS.trophy}</span>
          <span>Winning &amp; Scoring</span>
        </div>
        <ul class="bullet-list">
          ${winItems
            .map((item) => {
              const isCoop = /^\*\*Co-op/i.test(String(item).trim());
              return `<li${isCoop ? ' class="coop-highlight"' : ''}>${formatInline(item)}</li>`;
            })
            .join('')}
        </ul>
      </section>
    </div>

    <div class="back-footer-wrap">
      <div class="app-callout">
        <div class="app-icon-badge">${ICONS.phone}</div>
        <div class="app-callout-body">
          <div class="app-callout-head">
            <span class="app-callout-title">Mightboard Games App</span>
            <span class="app-url-inline">${APP_DISPLAY_URL}</span>
          </div>
          <div class="app-callout-text">${formatInline(rules.appCompanionTip || 'Use the built-in scorekeeper and party timer.')}</div>
        </div>
        <div class="app-qr-box" data-qr-url="${escapeHtml(getGameDeepLink(game.id))}">
          ${renderQrSvg(getGameDeepLink(game.id))}
        </div>
      </div>
      <div class="back-micro-footer">
        <span>
          <span class="back-micro-dots" aria-hidden="true">
            <span style="background:${theme.primary}"></span>
            <span style="background:${theme.secondary}"></span>
          </span>
          Mightboard Games · ${APP_DISPLAY_URL}
        </span>
        <span>Card #${padNum(game.number)} · ${escapeHtml((game.categories || []).slice(0, 2).join(' / '))}</span>
      </div>
    </div>
  </article>`;
}

/* ============================================================
   DOCUMENT WRAPPERS
   ============================================================ */

function wrapHtml(title, pageCss, bodyHtml, bodyClass = '') {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    ${pageCss}
    ${getBasePrintCss()}
  </style>
</head>
<body class="${bodyClass}">
  ${bodyHtml}
</body>
</html>`;
}

export function renderBonusToolkitFront() {
  const dots = ['#2563EB', '#E11D48', '#059669', '#D97706', '#7C3AED', '#0D9488', '#DC2626', '#4F46E5', '#0891B2', '#65A30D', '#C026D3', '#475569'];
  return `
  <article class="bonus-front-card">
    <div class="bonus-front-pattern">
      <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" aria-hidden="true">
        <defs>
          <pattern id="bonus-stars" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M12 6 L13.4 10.6 L18 12 L13.4 13.4 L12 18 L10.6 13.4 L6 12 L10.6 10.6 Z" fill="#FDE68A" opacity="0.16"/>
            <circle cx="32" cy="30" r="1.4" fill="#FDE68A" opacity="0.22"/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#bonus-stars)"/>
      </svg>
    </div>
    <div class="bonus-front-frame"></div>
    <div class="bonus-front-top">
      <span class="bonus-pill">★ Bonus Card</span>
      <span class="bonus-pill">33 Games</span>
    </div>
    <div class="bonus-front-center">
      <div class="bonus-qr-hero" data-qr-url="${APP_BASE_URL}">
        ${renderQrSvg(APP_BASE_URL)}
      </div>
      <div style="font-family:ui-monospace,'DejaVu Sans Mono',monospace;font-size:9pt;font-weight:700;color:#FDE68A;letter-spacing:0.03em;">
        ${APP_DISPLAY_URL}
      </div>
    </div>
    <div class="bonus-front-placard">
      <div class="cover-color-strip">
        <span style="background:#E11D48"></span>
        <span style="background:#D97706"></span>
        <span style="background:#059669"></span>
        <span style="background:#0D9488"></span>
        <span style="background:#2563EB"></span>
        <span style="background:#7C3AED"></span>
      </div>
      <div class="bonus-front-placard-body">
        <h1>Phone App &amp; Tools</h1>
        <p>Scan to open <strong>Mightboard Games</strong> on your phone.</p>
        <div class="bonus-color-dots">
          ${dots.map((c) => `<span style="background:${c}"></span>`).join('')}
        </div>
      </div>
    </div>
  </article>`;
}

export function renderBonusToolkitBack() {
  const bonusGame = {
    id: 'party-toolkit',
    number: 34,
    title: 'Phone App & Tools',
    difficulty: 'Quick Guide',
    players: '1–12+',
    playTime: 'Anytime',
    mode: 'Extras',
    categories: ['App', 'Tools'],
    accentColor: '#047857',
    supplies: { whiteboards: '12 boards + markers' },
    cardRules: {
      overview: 'A quick cheat sheet for the phone companion app, Live Table Sync, and tabletop party tools.',
      setup: [
        'Save to your home screen: Scan the front code, then tap Share → Add to Home Screen (iPhone) or ⋮ → Install App (Android) so it works without Wi-Fi.',
        'Match your markers: Pick each player’s marker color in the Scorekeeper.',
      ],
      howToPlay: [
        'Multiple phones: Tap "Live" at the top to start a room and share the 4-letter code so everyone sees prompts and secret words on their own phone.',
        'One phone: Hidden-role games have a hold-to-peek screen so you can just pass one phone around.',
        'Extra tools: Open Toolkit anytime for dice, a random first-player picker, a color/letter spinner, coin flip, and timer.',
      ],
      scoringAndWin: [
        'Keep track: Open any game’s Leaderboard tab to save scores or funny moments.',
        '**Co-op mode:** Many games have a Co-op toggle if you’d rather play on the same team.',
      ],
      appCompanionTip: 'Scan to open all 33 games, timers, dice, and scorekeeper.',
    },
  };
  return renderCardBack(bonusGame, 'normal')
    .replace(
      `data-qr-url="${escapeHtml(getGameDeepLink('party-toolkit'))}"`,
      `data-qr-url="${APP_BASE_URL}"`
    )
    .replace(
      renderQrSvg(getGameDeepLink('party-toolkit')),
      renderQrSvg(APP_BASE_URL)
    );
}

/**
 * 2-Up US Letter Landscape (11in x 8.5in)
 * Mathematically exact Short-Edge Landscape Duplex Imposition:
 *   Odd Page (Front): [LEFT: Card A Front] | [RIGHT: Card B Front]
 *   Even Page (Back): [LEFT: Card B Back]  | [RIGHT: Card A Back]
 */
export function render2UpDocument(games, artMap, densityMap = {}) {
  const sheets = [];
  for (let i = 0; i < games.length; i += 2) {
    const cardA = games[i];
    const cardB = games[i + 1] || null;

    sheets.push(`
      <section class="sheet sheet-2up sheet-2up-front">
        <div class="card-slot">${renderCardFront(cardA, artMap[cardA.id])}</div>
        <div class="card-slot">${
          cardB
            ? renderCardFront(cardB, artMap[cardB.id])
            : renderBonusToolkitFront()
        }</div>
        <div class="trim-overlay">
          <div class="trim-tick-top"></div>
          <div class="trim-tick-bottom"></div>
        </div>
      </section>
    `);

    sheets.push(`
      <section class="sheet sheet-2up sheet-2up-back">
        <div class="card-slot">${
          cardB
            ? renderCardBack(cardB, densityMap[cardB.id] || 'normal')
            : renderBonusToolkitBack()
        }</div>
        <div class="card-slot">${renderCardBack(cardA, densityMap[cardA.id] || 'normal')}</div>
        <div class="trim-overlay">
          <div class="trim-center-dashed"></div>
          <div class="trim-scissor-badge">${ICONS.scissors}</div>
          <div class="corner-mark corner-tl"></div>
          <div class="corner-mark corner-tr"></div>
          <div class="corner-mark corner-bl"></div>
          <div class="corner-mark corner-br"></div>
        </div>
      </section>
    `);
  }

  return wrapHtml(
    'Mightboard Games — 2-Up Half-Letter Duplex Cards',
    `@page { size: 11in 8.5in; margin: 0; }`,
    sheets.join('\n')
  );
}

/**
 * Full-Page 8.5in x 11in US Letter Portrait (1 full card per sheet, front+back)
 */
export function renderFullPageDocument(games, artMap, densityMap = {}) {
  const sheets = [];
  for (const game of games) {
    sheets.push(`
      <section class="sheet sheet-fullpage">
        ${renderCardFront(game, artMap[game.id])}
      </section>
      <section class="sheet sheet-fullpage">
        ${renderCardBack(game, densityMap[game.id] || 'normal')}
      </section>
    `);
  }

  return wrapHtml(
    'Mightboard Games — Full-Page 8.5x11 Edition',
    `@page { size: 8.5in 11in; margin: 0; }`,
    sheets.join('\n'),
    'mode-fullpage'
  );
}

/**
 * Individual 2-Page Native Half-Letter Card (5.5in x 8.5in)
 */
export function renderIndividualCardDocument(game, artDataUri, density = 'normal') {
  const body = `
    <section class="sheet sheet-half">${renderCardFront(game, artDataUri)}</section>
    <section class="sheet sheet-half">${renderCardBack(game, density)}</section>
  `;
  return wrapHtml(
    `#${padNum(game.number)} ${game.title} — Rule Card`,
    `@page { size: 5.5in 8.5in; margin: 0; }`,
    body
  );
}

/**
 * Measurement Harness for Automated Overflow Guard
 */
export function renderBackMeasurementDocument(games, densityMap, isFullPage = false) {
  const sheetClass = isFullPage ? 'sheet sheet-fullpage' : 'sheet sheet-half';
  const pageSize = isFullPage ? '8.5in 11in' : '5.5in 8.5in';
  const body = games
    .map(
      (g) =>
        `<section class="${sheetClass}">${renderCardBack(g, densityMap[g.id] || 'normal')}</section>`
    )
    .join('\n');
  return wrapHtml(
    'Overflow Measurement Harness',
    `@page { size: ${pageSize}; margin: 0; }`,
    body,
    isFullPage ? 'mode-fullpage' : ''
  );
}

/* ============================================================
   2-PAGE GIFT COVER & GAME DIRECTORY (8.5in x 11in Front/Back)
   ============================================================ */

export function renderGiftGuideDocument(games, coverArtDataUri) {
  const totalGames = games.length;
  const coverMarkup = coverArtDataUri
    ? `<img src="${coverArtDataUri}" alt="Merry Christmas Melinda cover artwork" />`
    : renderGiftCoverFallbackSvg();

  const formatMode = (g) => {
    if (g.hasCoopMode && g.mode !== 'Cooperative') {
      const base = g.mode === 'Competitive' ? 'Comp.' : g.mode;
      return `${base}/Co-Op`;
    }
    return g.mode;
  };

  const renderDirTable = (list) => `
    <table class="dir-minimal-table">
      <thead>
        <tr>
          <th class="col-num">#</th>
          <th class="col-game">Game</th>
          <th class="col-players">Players</th>
          <th class="col-mode">Mode</th>
        </tr>
      </thead>
      <tbody>
        ${list
          .map((g) => {
            const t = getPrintTheme(g);
            return `
          <tr>
            <td class="col-num"><span class="dir-swatch" style="background:${t.primary}"></span>${padNum(g.number)}</td>
            <td class="col-game">${escapeHtml(g.title)}</td>
            <td class="col-players">${escapeHtml(g.players)}</td>
            <td class="col-mode">${escapeHtml(formatMode(g))}</td>
          </tr>`;
          })
          .join('')}
      </tbody>
    </table>`;

  const directoryMarkup =
    totalGames > 12
      ? (() => {
          const splitIdx = Math.ceil(games.length / 2);
          return `<div class="dir-minimal-grid">${renderDirTable(games.slice(0, splitIdx))}${renderDirTable(games.slice(splitIdx))}</div>`;
        })()
      : renderDirTable(games);

  const pages = `
    <!-- PAGE 1 (FRONT): FESTIVE GIFT COVER -->
    <section class="guide-page cover-page">
      <div class="cover-art-bg">${coverMarkup}</div>
      <div class="cover-inner-frame"></div>

      <div class="cover-ribbon-top">★ Merry Christmas, Melinda ★</div>

      <div class="cover-hero-card">
        <div class="cover-color-strip">
          <span style="background:#E11D48"></span>
          <span style="background:#D97706"></span>
          <span style="background:#059669"></span>
          <span style="background:#0D9488"></span>
          <span style="background:#2563EB"></span>
          <span style="background:#7C3AED"></span>
        </div>
        <div class="cover-hero-body">
          <div class="cover-kicker">Tabletop Party Game Box</div>
          <h1 class="cover-title">Mightboard Games</h1>
          <p class="cover-subtitle">
            Whiteboards, markers, and ${totalGames} illustrated games to play together.
          </p>
          <div class="cover-pill-row">
            <span class="cover-pill">${totalGames} Rule Cards</span>
            <span class="cover-pill">Dry-Erase Ready</span>
            <span class="cover-pill">Companion App</span>
          </div>
        </div>
      </div>
    </section>

    <!-- PAGE 2 (BACK): NOTE, COMPANION APP QR & COLOR-CODED GAME DIRECTORY -->
    <section class="guide-page guide-back-page">
      <div class="guide-back-pattern">
        <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" aria-hidden="true">
          <defs>
            <pattern id="guide-stars" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M12 7 L13.2 10.8 L17 12 L13.2 13.2 L12 17 L10.8 13.2 L7 12 L10.8 10.8 Z" fill="#B91C1C" opacity="0.06"/>
              <circle cx="36" cy="34" r="1.4" fill="#047857" opacity="0.08"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#guide-stars)"/>
        </svg>
      </div>
      <div class="guide-back-frame"></div>

      <header class="guide-top-bar">
        <div>
          <div class="guide-page-kicker">★ Mightboard Games Collection</div>
          <h2 class="guide-page-title">Merry Christmas, Melinda!</h2>
        </div>
        <span class="guide-top-badge">★ ${totalGames} Tabletop Games</span>
      </header>

      <div class="guide-intro-band">
        <div class="guide-note-col">
          <p class="guide-note-text">
            What does “Mightboard” come from? It’s&nbsp;“Melinda’s&nbsp;Whiteboard” — of course! A curated collection of games that I think you’ll love to play with family and friends.
          </p>
          <div class="guide-note-sign">I’m super excited to play with you!</div>
        </div>

        <div class="guide-qr-lockup">
          <div class="guide-qr-box" data-qr-url="${APP_BASE_URL}">
            ${renderQrSvg(APP_BASE_URL)}
          </div>
          <div class="guide-qr-meta">
            <div class="guide-qr-label">Companion App</div>
            <div class="guide-qr-sub">Scan for timers, decks &amp; Live Sync</div>
            <div class="guide-qr-url">${APP_DISPLAY_URL}</div>
          </div>
        </div>
      </div>

      <div class="guide-directory-section">
        <div class="guide-section-header">
          <div class="guide-section-label">★ Complete Game Index — All ${totalGames} Games</div>
          <div class="guide-rainbow-dots" aria-hidden="true">
            <span style="background:#E11D48"></span>
            <span style="background:#D97706"></span>
            <span style="background:#059669"></span>
            <span style="background:#0D9488"></span>
            <span style="background:#2563EB"></span>
            <span style="background:#7C3AED"></span>
          </div>
        </div>
        ${directoryMarkup}
        <div class="guide-directory-footer">
          <span>★ Flip any card for illustrated setup, step-by-step rules, scoring &amp; direct app QR code</span>
          <span>12 Whiteboards · Dry-Erase Ready</span>
        </div>
      </div>
    </section>
  `;

  return wrapHtml(
    'Mightboard Games — Cover & Game Directory',
    `@page { size: 8.5in 11in; margin: 0; }`,
    pages
  );
}
