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
   PER-GAME PRINT THEME REGISTRY (ALL 34 GAMES + BONUS)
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
  'smug-owls': {
    primary: '#3730A3',
    secondary: '#EA580C',
    paperTint: '#F6F7FE',
    pattern: 'stars',
    cardStyle: 'stamp',
    vibeLabel: 'Riddle Slap',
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
    vibeLabel: 'Spectrum Dial',
  },
  'wits-and-ventures': {
    primary: '#047857',
    secondary: '#B45309',
    paperTint: '#F6FBF7',
    pattern: 'diamonds',
    cardStyle: 'ribbon',
    vibeLabel: 'Market Investing',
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
  difficulty: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="14" width="4" height="7" rx="1"/><rect x="10" y="9" width="4" height="12" rx="1"/><rect x="17" y="4" width="4" height="17" rx="1"/></svg>`,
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
   35 BESPOKE PRINT-SHARP MINI RULE DIAGRAMS (viewBox="0 0 180 76")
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
      <rect x="8" y="12" width="26" height="34" rx="4" fill="${cream}" stroke="${p}" stroke-width="1.6" transform="rotate(-5 21 29)"/>
      <line x1="13" y1="24" x2="29" y2="24" stroke="${p}" stroke-width="2" stroke-linecap="round"/>
      <line x1="13" y1="31" x2="25" y2="31" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" opacity="0.5"/>
      <rect x="38" y="10" width="26" height="34" rx="4" fill="${cream}" stroke="${p}" stroke-width="1.6" transform="rotate(3 51 27)"/>
      <path d="M45 27 L50 32 L59 21" fill="none" stroke="#059669" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="70" y="12" width="24" height="34" rx="4" fill="${p}" stroke="${ink}" stroke-width="1.2"/>
      <text x="82" y="34" text-anchor="middle" font-size="13" font-weight="800" fill="${cream}">?</text>
      <rect x="98" y="12" width="24" height="34" rx="4" fill="${p}" stroke="${ink}" stroke-width="1.2" opacity="0.82"/>
      <text x="110" y="34" text-anchor="middle" font-size="13" font-weight="800" fill="${cream}">?</text>
      <rect x="126" y="12" width="24" height="34" rx="4" fill="${p}" stroke="${ink}" stroke-width="1.2" opacity="0.64"/>
      <text x="138" y="34" text-anchor="middle" font-size="13" font-weight="800" fill="${cream}">?</text>
      <path d="M62 49 Q104 58 142 47" fill="none" stroke="${s}" stroke-width="1.9" stroke-dasharray="3 2" stroke-linecap="round"/>
      <circle cx="158" cy="30" r="14" fill="${s}"/>
      <text x="158" y="34" text-anchor="middle" font-size="11" font-weight="800" fill="${cream}">+2</text>
      <text x="90" y="70" text-anchor="middle" font-size="9" font-weight="800" fill="${ink}">FLIP → BONUS GUESS!</text>
    `,
    balderdash: `
      <!-- Open dictionary + 3 shuffled cards (2 bluffs + 1 truth star) -->
      <path d="M8 48 Q26 41 44 48 L44 12 Q26 7 8 12 Z" fill="${cream}" stroke="${p}" stroke-width="1.5"/>
      <path d="M44 48 Q62 41 80 48 L80 12 Q62 7 44 12 Z" fill="${soft}" stroke="${p}" stroke-width="1.5"/>
      <line x1="16" y1="22" x2="36" y2="20" stroke="${ink}" stroke-width="1.4" opacity="0.5"/>
      <line x1="16" y1="29" x2="34" y2="27" stroke="${ink}" stroke-width="1.4" opacity="0.5"/>
      <circle cx="62" cy="28" r="9" fill="none" stroke="${s}" stroke-width="1.8"/>
      <line x1="68" y1="35" x2="74" y2="42" stroke="${s}" stroke-width="2" stroke-linecap="round"/>
      <rect x="88" y="6" width="84" height="17" rx="4" fill="${cream}" stroke="${ink}" stroke-width="1.1"/>
      <text x="95" y="18" font-size="9" font-weight="700" fill="${ink}">1. Bluff...</text>
      <rect x="88" y="27" width="84" height="18" rx="4" fill="${soft2}" stroke="${s}" stroke-width="1.6"/>
      <text x="95" y="39.5" font-size="9" font-weight="800" fill="${s}">2. ★ TRUTH</text>
      <rect x="88" y="49" width="84" height="17" rx="4" fill="${cream}" stroke="${ink}" stroke-width="1.1"/>
      <text x="95" y="61" font-size="9" font-weight="700" fill="${ink}">3. Bluff...</text>
      <text x="44" y="69" text-anchor="middle" font-size="8.6" font-weight="800" fill="${p}">SPOT TRUTH</text>
    `,
    'blank-slate': `
      <!-- Prompt pill + 3 whiteboards (2 exact pair +3, 1 solo 0) -->
      <rect x="38" y="3" width="104" height="17" rx="8.5" fill="${p}"/>
      <text x="90" y="14.5" text-anchor="middle" font-size="9.2" font-weight="800" fill="${cream}">SNOW _____</text>
      <rect x="8" y="25" width="48" height="30" rx="5" fill="${cream}" stroke="${p}" stroke-width="1.8"/>
      <text x="32" y="44" text-anchor="middle" font-size="10" font-weight="800" fill="${p}">BALL</text>
      <rect x="64" y="25" width="48" height="30" rx="5" fill="${cream}" stroke="${p}" stroke-width="1.8"/>
      <text x="88" y="44" text-anchor="middle" font-size="10" font-weight="800" fill="${p}">BALL</text>
      <path d="M32 58 Q60 72 88 58" fill="none" stroke="#059669" stroke-width="2"/>
      <rect x="42" y="57" width="36" height="15" rx="7.5" fill="#059669"/>
      <text x="60" y="67.5" text-anchor="middle" font-size="8.6" font-weight="800" fill="${cream}">+3 PT</text>
      <rect x="122" y="25" width="50" height="30" rx="5" fill="${cream}" stroke="#94A3B8" stroke-width="1.3" stroke-dasharray="3 2"/>
      <text x="147" y="44" text-anchor="middle" font-size="9.5" font-weight="700" fill="#64748B">CONE</text>
      <text x="147" y="69" text-anchor="middle" font-size="8.6" font-weight="700" fill="#64748B">0 pts</text>
    `,
    boggle: `
      <!-- 4x4 Boggle letter tray with glowing traced path + timer -->
      <rect x="8" y="5" width="66" height="66" rx="6" fill="${p}" opacity="0.16" stroke="${p}" stroke-width="1.5"/>
      ${[
        ['S', 'T', 'R', 'M'],
        ['E', 'A', 'N', 'P'],
        ['C', 'L', 'O', 'E'],
        ['D', 'I', 'Qu', 'S'],
      ]
        .map((row, r) =>
          row
            .map((ch, c) => {
              const x = 11 + c * 15.2;
              const y = 8 + r * 15.2;
              const hi = (r === 0 && c === 0) || (r === 0 && c === 1) || (r === 1 && c === 1) || (r === 0 && c === 2);
              return `<rect x="${x}" y="${y}" width="13.8" height="13.8" rx="2.5" fill="${hi ? s : cream}" stroke="${hi ? ink : p}" stroke-width="0.9"/>
                      <text x="${x + 6.9}" y="${y + 10.2}" text-anchor="middle" font-size="${ch === 'Qu' ? '8.2' : '9.2'}" font-weight="800" fill="${hi ? cream : ink}">${ch}</text>`;
            })
            .join('')
        )
        .join('')}
      <rect x="82" y="8" width="90" height="24" rx="6" fill="${cream}" stroke="${s}" stroke-width="1.5"/>
      <text x="127" y="23.5" text-anchor="middle" font-size="10.5" font-weight="800" fill="${s}" letter-spacing="1">S→T→A→R</text>
      <rect x="82" y="38" width="90" height="30" rx="6" fill="${soft}" stroke="${p}" stroke-width="1.1"/>
      <text x="127" y="51" text-anchor="middle" font-size="9" font-weight="800" fill="${ink}">3 MIN TIMER</text>
      <text x="127" y="63" text-anchor="middle" font-size="8.4" font-weight="800" fill="${p}">UNIQUE WINS</text>
    `,
    cartographers: `
      <!-- Mini colored kingdom map grid + terrain key -->
      <rect x="10" y="7" width="60" height="60" rx="5" fill="${cream}" stroke="${p}" stroke-width="1.5"/>
      ${[0, 1, 2, 3, 4]
        .map((r) =>
          [0, 1, 2, 3, 4]
            .map((c) => {
              const x = 12 + c * 11.2;
              const y = 9 + r * 11.2;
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
      <rect x="78" y="8" width="94" height="32" rx="6" fill="${soft}" stroke="${p}" stroke-width="1.2"/>
      <rect x="84" y="14" width="9" height="9" rx="1.5" fill="#15803D"/>
      <rect x="94" y="14" width="9" height="9" rx="1.5" fill="#15803D"/>
      <rect x="94" y="24" width="9" height="9" rx="1.5" fill="#15803D"/>
      <text x="138" y="22.5" text-anchor="middle" font-size="9" font-weight="800" fill="${ink}">DRAW MAP</text>
      <text x="138" y="34.5" text-anchor="middle" font-size="8.4" font-weight="800" fill="${p}">4 SEASONS</text>
      <circle cx="90" cy="56" r="9.5" fill="${s}"/>
      <text x="90" y="59.5" text-anchor="middle" font-size="10" font-weight="800" fill="${cream}">$</text>
      <text x="138" y="59.5" text-anchor="middle" font-size="8.8" font-weight="800" fill="${ink}">A+B · C+D</text>
    `,
    'catch-phrase': `
      <!-- Hot potato buzzing disc flying between two team speech bubbles -->
      <rect x="6" y="14" width="48" height="26" rx="13" fill="${soft}" stroke="${p}" stroke-width="1.4"/>
      <text x="30" y="30" text-anchor="middle" font-size="9" font-weight="800" fill="${p}">TEAM A</text>
      <rect x="126" y="14" width="48" height="26" rx="13" fill="${soft2}" stroke="${s}" stroke-width="1.4"/>
      <text x="150" y="30" text-anchor="middle" font-size="9" font-weight="800" fill="${ink}">TEAM B</text>
      <path d="M56 22 Q90 3 124 22" fill="none" stroke="${p}" stroke-width="2" stroke-dasharray="4 3"/>
      <circle cx="90" cy="31" r="19" fill="${p}" stroke="${ink}" stroke-width="1.6"/>
      <circle cx="90" cy="31" r="13.5" fill="${cream}"/>
      <text x="90" y="34.5" text-anchor="middle" font-size="9" font-weight="800" fill="${p}">BZZT!</text>
      <text x="90" y="68" text-anchor="middle" font-size="9" font-weight="800" fill="${ink}">CLUE → PASS FAST!</text>
    `,
    'the-chameleon': `
      <!-- 4x4 topic grid with highlighted secret cell + chameleon eye -->
      <rect x="8" y="8" width="66" height="58" rx="6" fill="${cream}" stroke="${p}" stroke-width="1.5"/>
      ${[0, 1, 2, 3]
        .map((r) =>
          [0, 1, 2, 3]
            .map((c) => {
              const x = 12 + c * 15;
              const y = 12 + r * 13;
              const hit = r === 1 && c === 2;
              return `<rect x="${x}" y="${y}" width="13" height="11" rx="2" fill="${hit ? p : soft}" stroke="${hit ? ink : p}" stroke-width="${hit ? '1.3' : '0.6'}"/>`;
            })
            .join('')
        )
        .join('')}
      <text x="48.5" y="33.5" text-anchor="middle" font-size="8.5" font-weight="800" fill="${cream}">C2</text>
      <circle cx="102" cy="30" r="16" fill="${soft2}" stroke="${s}" stroke-width="1.6"/>
      <circle cx="102" cy="30" r="9" fill="${cream}" stroke="${p}" stroke-width="1.6"/>
      <circle cx="105" cy="30" r="3.8" fill="${ink}"/>
      <circle cx="106.5" cy="28.5" r="1.4" fill="${cream}"/>
      <rect x="124" y="10" width="48" height="19" rx="4.5" fill="${p}"/>
      <text x="148" y="22.5" text-anchor="middle" font-size="8.6" font-weight="800" fill="${cream}">1 WORD</text>
      <rect x="124" y="34" width="48" height="19" rx="4.5" fill="${cream}" stroke="${s}" stroke-width="1.4"/>
      <text x="148" y="46.5" text-anchor="middle" font-size="8.8" font-weight="800" fill="${s}">VOTE!</text>
      <text x="128" y="68" text-anchor="middle" font-size="8.8" font-weight="800" fill="${ink}">BLEND IN!</text>
    `,
    codenames: `
      <!-- 5x5 color key grid + Clue-3 badge + Trapdoor -->
      <rect x="8" y="8" width="62" height="60" rx="6" fill="${cream}" stroke="${ink}" stroke-width="1.4"/>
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
              const x = 12 + c * 11;
              const y = 12 + r * 10.6;
              const col = t === 'R' ? '#DC2626' : t === 'B' ? '#2563EB' : t === 'X' ? '#1E293B' : '#E5DEC9';
              return `<rect x="${x}" y="${y}" width="9.2" height="8.8" rx="1.6" fill="${col}"/>` +
                (t === 'X' ? `<text x="${x + 4.6}" y="${y + 7.5}" text-anchor="middle" font-size="8.5" font-weight="800" fill="#FDE68A">!</text>` : '');
            })
            .join('')
        )
        .join('')}
      <rect x="78" y="8" width="94" height="24" rx="6" fill="${p}"/>
      <text x="125" y="23.5" text-anchor="middle" font-size="10" font-weight="800" fill="${cream}">OCEAN — 3</text>
      <rect x="78" y="38" width="42" height="28" rx="5" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.2"/>
      <text x="99" y="55" text-anchor="middle" font-size="9" font-weight="800" fill="#1D4ED8">LINK</text>
      <rect x="124" y="38" width="48" height="28" rx="5" fill="#1E293B"/>
      <text x="148" y="50" text-anchor="middle" font-size="8.2" font-weight="800" fill="#FDE68A">AVOID</text>
      <text x="148" y="61" text-anchor="middle" font-size="8.2" font-weight="800" fill="${cream}">TRAP!</text>
    `,
    cranium: `
      <!-- 4 playful category badges orbiting Cranium star -->
      <rect x="6" y="8" width="40" height="26" rx="6" fill="#DBEAFE" stroke="#2563EB" stroke-width="1.4"/>
      <text x="26" y="24" text-anchor="middle" font-size="8.8" font-weight="800" fill="#1D4ED8">DRAW</text>
      <rect x="50" y="8" width="41" height="26" rx="6" fill="#FEE2E2" stroke="#DC2626" stroke-width="1.4"/>
      <text x="70.5" y="24" text-anchor="middle" font-size="8.5" font-weight="800" fill="#B91C1C">TRIVIA</text>
      <rect x="95" y="8" width="40" height="26" rx="6" fill="#FEF3C7" stroke="#D97706" stroke-width="1.4"/>
      <text x="115" y="24" text-anchor="middle" font-size="8.5" font-weight="800" fill="#B45309">WORDS</text>
      <rect x="139" y="8" width="35" height="26" rx="6" fill="#DCFCE7" stroke="#059669" stroke-width="1.4"/>
      <text x="156.5" y="24" text-anchor="middle" font-size="8.8" font-weight="800" fill="#047857">ACT</text>
      <path d="M16 49 H132" stroke="${p}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 10"/>
      <circle cx="152" cy="52" r="14" fill="${p}"/>
      <text x="152" y="56.5" text-anchor="middle" font-size="12" font-weight="800" fill="#FDE68A">★</text>
      <text x="72" y="69" text-anchor="middle" font-size="8.8" font-weight="800" fill="${ink}">60s → ROLL DIE!</text>
    `,
    'cross-clues': `
      <!-- Coordinate grid A-C x 1-3 with intersecting clue arrows -->
      <text x="36" y="13" text-anchor="middle" font-size="9" font-weight="800" fill="${p}">A</text>
      <text x="58" y="13" text-anchor="middle" font-size="9" font-weight="800" fill="${s}">B</text>
      <text x="80" y="13" text-anchor="middle" font-size="9" font-weight="800" fill="${p}">C</text>
      <text x="17" y="28" text-anchor="middle" font-size="9" font-weight="800" fill="${p}">1</text>
      <text x="17" y="45" text-anchor="middle" font-size="9" font-weight="800" fill="${s}">2</text>
      <text x="17" y="62" text-anchor="middle" font-size="9" font-weight="800" fill="${p}">3</text>
      ${[0, 1, 2]
        .map((r) =>
          [0, 1, 2]
            .map((c) => {
              const x = 26 + c * 22;
              const y = 17 + r * 17;
              const hit = r === 1 && c === 1;
              return `<rect x="${x}" y="${y}" width="19" height="14.5" rx="3" fill="${hit ? s : cream}" stroke="${hit ? ink : p}" stroke-width="${hit ? '1.5' : '1'}"/>` +
                (hit ? `<text x="${x + 9.5}" y="${y + 10.5}" text-anchor="middle" font-size="8.8" font-weight="800" fill="${cream}">B2</text>` : '');
            })
            .join('')
        )
        .join('')}
      <rect x="98" y="13" width="74" height="50" rx="7" fill="${soft}" stroke="${p}" stroke-width="1.3"/>
      <text x="135" y="29" text-anchor="middle" font-size="8.8" font-weight="800" fill="${p}">ROW + COL</text>
      <text x="135" y="43" text-anchor="middle" font-size="10" font-weight="800" fill="${s}">1 CLUE</text>
      <text x="135" y="56" text-anchor="middle" font-size="8.5" font-weight="800" fill="${ink}">CO-OP!</text>
    `,
    decrypto: `
      <!-- Retro cipher screen with 4 secret words + 3-digit transmission -->
      <rect x="8" y="8" width="90" height="60" rx="7" fill="#1E293B" stroke="${p}" stroke-width="1.6"/>
      <text x="53" y="21" text-anchor="middle" font-size="8.5" font-weight="800" fill="#93C5FD">4 KEYWORDS</text>
      ${[1, 2, 3, 4]
        .map((n, i) => {
          const x = 14 + i * 20.5;
          return `<rect x="${x}" y="27" width="17.5" height="34" rx="3" fill="#0F172A" stroke="#38BDF8" stroke-width="0.9"/>
                  <text x="${x + 8.75}" y="42" text-anchor="middle" font-size="10" font-weight="800" fill="#34D399">${n}</text>
                  <line x1="${x + 3.5}" y1="50" x2="${x + 14}" y2="50" stroke="#94A3B8" stroke-width="1.5" stroke-linecap="round"/>
                  <line x1="${x + 3.5}" y1="55" x2="${x + 12}" y2="55" stroke="#94A3B8" stroke-width="1.5" stroke-linecap="round"/>`;
        })
        .join('')}
      <rect x="104" y="10" width="68" height="24" rx="6" fill="${p}"/>
      <text x="138" y="26" text-anchor="middle" font-size="11.5" font-weight="800" fill="${cream}" letter-spacing="1.5">3-1-4</text>
      <rect x="104" y="40" width="68" height="26" rx="6" fill="${soft2}" stroke="${s}" stroke-width="1.3"/>
      <text x="138" y="52" text-anchor="middle" font-size="8.4" font-weight="800" fill="${s}">2× CRACK</text>
      <text x="138" y="62.5" text-anchor="middle" font-size="8.2" font-weight="800" fill="${ink}">TO WIN</text>
    `,
    drawful: `
      <!-- Goofy doodle whiteboard + Fake Titles vs Real Prompt -->
      <rect x="8" y="9" width="66" height="56" rx="6" fill="${cream}" stroke="${p}" stroke-width="1.8"/>
      <circle cx="41" cy="36" r="14" fill="${soft}" stroke="${ink}" stroke-width="1.5"/>
      <circle cx="36" cy="33" r="2.2" fill="${ink}"/>
      <circle cx="46" cy="32" r="3" fill="${ink}"/>
      <path d="M35 42 Q41 47 48 41" fill="none" stroke="${s}" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M32 23 L28 16 M50 23 L54 16" stroke="${p}" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="82" y="7" width="90" height="17" rx="8.5" fill="${cream}" stroke="${ink}" stroke-width="1.1"/>
      <text x="127" y="18.5" text-anchor="middle" font-size="8.6" font-weight="700" fill="${ink}">Fake Title</text>
      <rect x="82" y="29" width="90" height="18" rx="9" fill="${soft2}" stroke="${s}" stroke-width="1.6"/>
      <text x="127" y="41" text-anchor="middle" font-size="9" font-weight="800" fill="${s}">★ REAL PROMPT</text>
      <rect x="82" y="51" width="90" height="17" rx="8.5" fill="${cream}" stroke="${ink}" stroke-width="1.1"/>
      <text x="127" y="62.5" text-anchor="middle" font-size="8.6" font-weight="700" fill="${ink}">Fake Title</text>
    `,
    'fake-artist-goes-to-new-york': `
      <!-- Shared easel canvas with 3 colored strokes + 1 suspicious ? stroke -->
      <rect x="8" y="8" width="84" height="58" rx="6" fill="${cream}" stroke="${ink}" stroke-width="1.6"/>
      <path d="M22 52 L22 32 L46 18 L70 32 L70 52 Z" fill="none" stroke="#2563EB" stroke-width="2.4" stroke-linejoin="round"/>
      <rect x="39" y="38" width="14" height="14" fill="none" stroke="#059669" stroke-width="2.2"/>
      <circle cx="78" cy="20" r="6" fill="none" stroke="#D97706" stroke-width="2"/>
      <path d="M18 22 Q26 28 18 34" fill="none" stroke="${p}" stroke-width="2.4" stroke-dasharray="3 2" stroke-linecap="round"/>
      <circle cx="136" cy="24" r="15" fill="${p}"/>
      <text x="136" y="29.5" text-anchor="middle" font-size="15" font-weight="800" fill="${cream}">?</text>
      <text x="136" y="52" text-anchor="middle" font-size="9" font-weight="800" fill="${p}">1 STROKE</text>
      <text x="136" y="65" text-anchor="middle" font-size="8.6" font-weight="800" fill="${ink}">SPOT FAKER!</text>
    `,
    fishbowl: `
      <!-- Glass fishbowl overflowing with folded slips + 3 canonical round pills -->
      <ellipse cx="42" cy="43" rx="30" ry="23" fill="#E0F2FE" stroke="${p}" stroke-width="1.8"/>
      <ellipse cx="42" cy="21" rx="18" ry="5" fill="${cream}" stroke="${p}" stroke-width="1.6"/>
      <rect x="26" y="32" width="14" height="8" rx="2" fill="#FDE68A" stroke="${ink}" stroke-width="0.8" transform="rotate(-14 33 36)"/>
      <rect x="42" y="36" width="15" height="8" rx="2" fill="#FECACA" stroke="${ink}" stroke-width="0.8" transform="rotate(12 49 40)"/>
      <rect x="32" y="46" width="14" height="8" rx="2" fill="#BBF7D0" stroke="${ink}" stroke-width="0.8" transform="rotate(-6 39 50)"/>
      <rect x="46" y="25" width="12" height="7" rx="2" fill="${s}" transform="rotate(20 52 28)"/>
      <rect x="80" y="6" width="92" height="18" rx="5" fill="${soft}" stroke="${p}" stroke-width="1.2"/>
      <text x="126" y="18" text-anchor="middle" font-size="8.8" font-weight="800" fill="${p}">1. DESCRIBE IT</text>
      <rect x="80" y="29" width="92" height="18" rx="5" fill="${soft2}" stroke="${s}" stroke-width="1.2"/>
      <text x="126" y="41" text-anchor="middle" font-size="8.8" font-weight="800" fill="${s}">2. CHARADES</text>
      <rect x="80" y="52" width="92" height="18" rx="5" fill="${p}"/>
      <text x="126" y="64" text-anchor="middle" font-size="8.8" font-weight="800" fill="${cream}">3. ONE WORD</text>
    `,
    'herd-mentality': `
      <!-- 3 happy matching spotted cows + 1 lonely Pink Cow -->
      <rect x="6" y="8" width="104" height="60" rx="8" fill="${soft}" stroke="${p}" stroke-width="1.2" stroke-dasharray="3 2"/>
      ${[25, 58, 91]
        .map(
          (cx) => `
        <ellipse cx="${cx}" cy="31" rx="12" ry="10" fill="${cream}" stroke="${ink}" stroke-width="1.4"/>
        <ellipse cx="${cx - 10}" cy="24" rx="4" ry="2.2" fill="${ink}" transform="rotate(-25 ${cx - 10} 24)"/>
        <ellipse cx="${cx + 10}" cy="24" rx="4" ry="2.2" fill="${ink}" transform="rotate(25 ${cx + 10} 24)"/>
        <circle cx="${cx - 4}" cy="29" r="1.4" fill="${ink}"/>
        <circle cx="${cx + 4}" cy="29" r="1.4" fill="${ink}"/>
        <ellipse cx="${cx}" cy="36" rx="7" ry="4" fill="#FBCFE8" stroke="${ink}" stroke-width="0.9"/>
      `
        )
        .join('')}
      <text x="58" y="60" text-anchor="middle" font-size="9" font-weight="800" fill="${ink}">HERD +1 PT</text>
      <ellipse cx="145" cy="30" rx="14" ry="11" fill="#F472B6" stroke="${p}" stroke-width="1.6"/>
      <circle cx="140" cy="28" r="1.6" fill="${ink}"/>
      <circle cx="150" cy="28" r="1.6" fill="${ink}"/>
      <ellipse cx="145" cy="35" rx="7.5" ry="4" fill="#FDE2F3" stroke="${p}" stroke-width="1"/>
      <text x="145" y="60" text-anchor="middle" font-size="8.8" font-weight="800" fill="${p}">PINK COW!</text>
    `,
    'invisible-ink': `
      <!-- Sun vs Star Clue Board + FREEZE! stamp -->
      <rect x="8" y="10" width="54" height="54" rx="6" fill="#FEF3C7" stroke="#D97706" stroke-width="1.5"/>
      <circle cx="35" cy="24" r="8" fill="#D97706"/>
      <text x="35" y="27.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="${cream}">☀</text>
      <text x="35" y="45" text-anchor="middle" font-size="9.5" font-weight="800" fill="${ink}">T U X</text>
      <line x1="18" y1="54" x2="52" y2="54" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/>
      <rect x="118" y="10" width="54" height="54" rx="6" fill="${soft}" stroke="${p}" stroke-width="1.5"/>
      <circle cx="145" cy="24" r="8" fill="${p}"/>
      <text x="145" y="27.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="${cream}">★</text>
      <text x="145" y="45" text-anchor="middle" font-size="9.5" font-weight="800" fill="${ink}">I C E .</text>
      <line x1="128" y1="54" x2="162" y2="54" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/>
      <g transform="rotate(-8 90 38)">
        <rect x="58" y="25" width="64" height="24" rx="4.5" fill="#DC2626" stroke="${cream}" stroke-width="1.6"/>
        <text x="90" y="41" text-anchor="middle" font-size="10.5" font-weight="800" fill="${cream}" letter-spacing="0.6">FREEZE!</text>
      </g>
    `,
    'just-one': `
      <!-- 4 clue whiteboards: 2 matching crossed out in red, 2 unique survive -->
      <rect x="6" y="10" width="38" height="38" rx="4" fill="${cream}" stroke="#DC2626" stroke-width="1.4"/>
      <text x="25" y="33" text-anchor="middle" font-size="9.2" font-weight="800" fill="#94A3B8">PIE</text>
      <line x1="10" y1="14" x2="40" y2="44" stroke="#DC2626" stroke-width="2.2" stroke-linecap="round"/>
      <rect x="48" y="10" width="38" height="38" rx="4" fill="${cream}" stroke="#DC2626" stroke-width="1.4"/>
      <text x="67" y="33" text-anchor="middle" font-size="9.2" font-weight="800" fill="#94A3B8">PIE</text>
      <line x1="52" y1="14" x2="82" y2="44" stroke="#DC2626" stroke-width="2.2" stroke-linecap="round"/>
      <rect x="92" y="10" width="40" height="38" rx="4" fill="${soft2}" stroke="${s}" stroke-width="1.7"/>
      <text x="112" y="33" text-anchor="middle" font-size="8.8" font-weight="800" fill="${s}">CIDER</text>
      <rect x="136" y="10" width="38" height="38" rx="4" fill="${soft2}" stroke="${s}" stroke-width="1.7"/>
      <text x="155" y="33" text-anchor="middle" font-size="8.8" font-weight="800" fill="${s}">TREE</text>
      <text x="46" y="65" text-anchor="middle" font-size="9" font-weight="800" fill="#DC2626">CANCEL!</text>
      <text x="133" y="65" text-anchor="middle" font-size="9" font-weight="800" fill="${s}">UNIQUE ✓</text>
    `,
    'master-word': `
      <!-- Deduction funnel narrowing Hot Clues to glowing Secret Word -->
      <polygon points="10,8 98,8 74,54 34,54" fill="${soft}" stroke="${p}" stroke-width="1.5"/>
      <rect x="18" y="13" width="72" height="12" rx="3" fill="${cream}" stroke="${p}" stroke-width="0.9"/>
      <text x="54" y="22.5" text-anchor="middle" font-size="8.4" font-weight="800" fill="${ink}">2 HOT CLUES</text>
      <rect x="28" y="28" width="52" height="12" rx="3" fill="${cream}" stroke="${p}" stroke-width="0.9"/>
      <text x="54" y="37.5" text-anchor="middle" font-size="8.4" font-weight="800" fill="${ink}">1 HOT</text>
      <rect x="37" y="43" width="34" height="11" rx="3" fill="${s}"/>
      <text x="54" y="51.5" text-anchor="middle" font-size="8.2" font-weight="800" fill="${cream}">HOT!</text>
      <path d="M84 44 L110 44" stroke="${p}" stroke-width="2" stroke-linecap="round"/>
      <polygon points="110,40 118,44 110,48" fill="${p}"/>
      <rect x="120" y="14" width="52" height="46" rx="8" fill="${p}"/>
      <text x="146" y="36" text-anchor="middle" font-size="14" font-weight="800" fill="#FDE68A">★</text>
      <text x="146" y="52" text-anchor="middle" font-size="8.8" font-weight="800" fill="${cream}">SOLVED</text>
      <text x="56" y="70" text-anchor="middle" font-size="8.4" font-weight="800" fill="${p}">7 RDS · 3 TRIES</text>
    `,
    'minute-to-win-it': `
      <!-- 60s Stopwatch + stacked party cup pyramid -->
      <circle cx="42" cy="40" r="24" fill="${cream}" stroke="${p}" stroke-width="2.2"/>
      <rect x="36" y="9" width="12" height="5" rx="2" fill="${ink}"/>
      <path d="M42 40 L42 25 M42 40 L54 44" stroke="${s}" stroke-width="2.2" stroke-linecap="round"/>
      <text x="42" y="57" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p}">60s</text>
      <polygon points="100,54 106,38 118,38 124,54" fill="${s}" stroke="${ink}" stroke-width="1.1"/>
      <polygon points="126,54 132,38 144,38 150,54" fill="${p}" stroke="${ink}" stroke-width="1.1"/>
      <polygon points="113,37 119,21 131,21 137,37" fill="#F59E0B" stroke="${ink}" stroke-width="1.1"/>
      <text x="125" y="16" text-anchor="middle" font-size="9.5" font-weight="800" fill="${s}">★ STUNT! ★</text>
      <text x="125" y="69" text-anchor="middle" font-size="9" font-weight="800" fill="${ink}">BEAT 60s!</text>
    `,
    monsdrawsity: `
      <!-- Goofy 3-eyed monster card -> 20s timer -> 2 player sketch boards -->
      <rect x="8" y="9" width="46" height="58" rx="6" fill="${soft}" stroke="${p}" stroke-width="1.6"/>
      <ellipse cx="31" cy="38" rx="15" ry="14" fill="${s}" stroke="${ink}" stroke-width="1.3"/>
      <circle cx="24" cy="33" r="3" fill="${cream}"/><circle cx="24" cy="33" r="1.4" fill="${ink}"/>
      <circle cx="31" cy="30" r="3.4" fill="${cream}"/><circle cx="31" cy="30" r="1.5" fill="${ink}"/>
      <circle cx="38" cy="33" r="3" fill="${cream}"/><circle cx="38" cy="33" r="1.4" fill="${ink}"/>
      <path d="M25 43 Q31 48 37 43" fill="none" stroke="${cream}" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="77" cy="38" r="15" fill="${p}"/>
      <text x="77" y="42" text-anchor="middle" font-size="9.5" font-weight="800" fill="${cream}">20s</text>
      <rect x="100" y="9" width="72" height="26" rx="5" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
      <text x="136" y="25.5" text-anchor="middle" font-size="9.2" font-weight="800" fill="${p}">DESCRIBE!</text>
      <rect x="100" y="41" width="72" height="26" rx="5" fill="${cream}" stroke="${s}" stroke-width="1.4"/>
      <text x="136" y="57.5" text-anchor="middle" font-size="9.2" font-weight="800" fill="${s}">SKETCH!</text>
    `,
    pictionary: `
      <!-- Tilted sketch whiteboard with sailboat doodle + guess bubbles -->
      <rect x="8" y="9" width="74" height="56" rx="6" fill="${cream}" stroke="${p}" stroke-width="1.8"/>
      <path d="M20 50 Q45 56 70 50" fill="none" stroke="${s}" stroke-width="2" stroke-linecap="round"/>
      <polygon points="30,47 60,47 54,53 36,53" fill="${p}"/>
      <polygon points="44,20 44,45 60,45" fill="${soft2}" stroke="${s}" stroke-width="1.5"/>
      <polygon points="42,24 42,45 31,45" fill="${soft}" stroke="${p}" stroke-width="1.3"/>
      <rect x="90" y="9" width="82" height="20" rx="10" fill="${p}"/>
      <text x="131" y="22.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="${cream}">"BOAT!"</text>
      <rect x="90" y="34" width="82" height="17" rx="8.5" fill="${soft2}" stroke="${s}" stroke-width="1.2"/>
      <text x="131" y="45.5" text-anchor="middle" font-size="8.6" font-weight="800" fill="${s}">NO LETTERS</text>
      <text x="131" y="66" text-anchor="middle" font-size="9" font-weight="800" fill="${ink}">60s SKETCH</text>
    `,
    'prove-it': `
      <!-- Blind Bid card + YES / NO crowd backing paddles -->
      <rect x="8" y="8" width="82" height="60" rx="7" fill="${cream}" stroke="${p}" stroke-width="1.6"/>
      <text x="49" y="22" text-anchor="middle" font-size="8.8" font-weight="800" fill="${p}">BLIND BID</text>
      <text x="49" y="45" text-anchor="middle" font-size="18" font-weight="800" fill="${ink}">"14!"</text>
      <text x="49" y="61" text-anchor="middle" font-size="8.4" font-weight="800" fill="${ink}">IN 30 SEC</text>
      <circle cx="118" cy="26" r="14" fill="#059669" stroke="${ink}" stroke-width="1.3"/>
      <text x="118" y="29.5" text-anchor="middle" font-size="9" font-weight="800" fill="${cream}">YES</text>
      <rect x="115.5" y="40" width="5" height="15" rx="2" fill="#92400E"/>
      <circle cx="152" cy="26" r="14" fill="${s}" stroke="${ink}" stroke-width="1.3"/>
      <text x="152" y="29.5" text-anchor="middle" font-size="9" font-weight="800" fill="${cream}">NO</text>
      <rect x="149.5" y="40" width="5" height="15" rx="2" fill="#92400E"/>
      <text x="135" y="69" text-anchor="middle" font-size="8.6" font-weight="800" fill="${ink}">CROWD BACKS!</text>
    `,
    qwixx: `
      <!-- 4 colored lock tracks + 2 dice -->
      ${[
        { y: 6, bg: '#DC2626', nums: ['2', '×', '×', '12'] },
        { y: 22, bg: '#D97706', nums: ['2', '×', '6', '12'] },
        { y: 38, bg: '#15803D', nums: ['12', '×', '8', '2'] },
        { y: 54, bg: '#2563EB', nums: ['12', '×', '×', '2'] },
      ]
        .map(
          (row) => `
          <rect x="6" y="${row.y}" width="102" height="13.5" rx="3" fill="${row.bg}"/>
          ${row.nums
            .map(
              (n, i) => `
            <rect x="${9 + i * 24.4}" y="${row.y + 1.5}" width="21.5" height="10.5" rx="2" fill="${cream}"/>
            <text x="${19.75 + i * 24.4}" y="${row.y + 9.8}" text-anchor="middle" font-size="8.5" font-weight="800" fill="${n === '×' ? row.bg : ink}">${n}</text>
          `
            )
            .join('')}
        `
        )
        .join('')}
      <rect x="118" y="10" width="21" height="21" rx="4" fill="${cream}" stroke="${ink}" stroke-width="1.4"/>
      <circle cx="124" cy="16" r="2" fill="${ink}"/><circle cx="133" cy="25" r="2" fill="${ink}"/><circle cx="128.5" cy="20.5" r="2" fill="${ink}"/>
      <rect x="144" y="18" width="21" height="21" rx="4" fill="${p}" stroke="${ink}" stroke-width="1.4"/>
      <circle cx="150" cy="24" r="2" fill="${cream}"/><circle cx="159" cy="33" r="2" fill="${cream}"/>
      <text x="144" y="55" text-anchor="middle" font-size="8.4" font-weight="800" fill="${ink}">LEFT → RT</text>
      <text x="144" y="67" text-anchor="middle" font-size="8.4" font-weight="800" fill="${p}">LOCK 2!</text>
    `,
    'railroad-ink': `
      <!-- Blueprint grid with curving highway & dashed rail routes connecting exits -->
      <rect x="8" y="8" width="76" height="60" rx="6" fill="#EFF6FF" stroke="${p}" stroke-width="1.6"/>
      <line x1="33" y1="8" x2="33" y2="68" stroke="#93C5FD" stroke-width="0.7"/>
      <line x1="59" y1="8" x2="59" y2="68" stroke="#93C5FD" stroke-width="0.7"/>
      <line x1="8" y1="28" x2="84" y2="28" stroke="#93C5FD" stroke-width="0.7"/>
      <line x1="8" y1="48" x2="84" y2="48" stroke="#93C5FD" stroke-width="0.7"/>
      <path d="M8 18 H40 Q48 18 48 28 V68" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
      <path d="M8 18 H40 Q48 18 48 28 V68" fill="none" stroke="${cream}" stroke-width="1.2" stroke-dasharray="3 3"/>
      <path d="M84 38 H30 Q20 38 20 48 V68" fill="none" stroke="${s}" stroke-width="3.2"/>
      <path d="M84 38 H30 Q20 38 20 48 V68" fill="none" stroke="${cream}" stroke-width="1.2" stroke-dasharray="2 3"/>
      <rect x="92" y="8" width="80" height="27" rx="6" fill="${cream}" stroke="${p}" stroke-width="1.3"/>
      <text x="132" y="21" text-anchor="middle" font-size="9.2" font-weight="800" fill="${p}">4 DICE</text>
      <text x="132" y="31.5" text-anchor="middle" font-size="8.4" font-weight="700" fill="${ink}">DRAW ALL</text>
      <rect x="92" y="40" width="80" height="28" rx="6" fill="${soft2}" stroke="${s}" stroke-width="1.3"/>
      <text x="132" y="53" text-anchor="middle" font-size="8.8" font-weight="800" fill="${s}">LINK EXITS</text>
      <text x="132" y="64" text-anchor="middle" font-size="8.4" font-weight="700" fill="${ink}">7 ROUNDS</text>
    `,
    'say-anything': `
      <!-- Prompt card + 3 witty answer boards + Judge's Star & Star Picks -->
      <rect x="8" y="4" width="164" height="17" rx="5" fill="${p}"/>
      <text x="90" y="15.5" text-anchor="middle" font-size="8.8" font-weight="800" fill="${cream}">"BEST SUPERPOWER?"</text>
      <rect x="8" y="26" width="48" height="28" rx="5" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
      <text x="32" y="43.5" text-anchor="middle" font-size="9" font-weight="700" fill="${ink}">Fly</text>
      <rect x="66" y="26" width="48" height="28" rx="5" fill="${soft2}" stroke="${s}" stroke-width="1.8"/>
      <text x="90" y="43.5" text-anchor="middle" font-size="9.2" font-weight="800" fill="${s}">Naps!</text>
      <circle cx="111" cy="28" r="8" fill="#F59E0B" stroke="${ink}" stroke-width="1"/>
      <text x="111" y="31.5" text-anchor="middle" font-size="9" font-weight="800" fill="${cream}">★</text>
      <rect x="124" y="26" width="48" height="28" rx="5" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
      <text x="148" y="43.5" text-anchor="middle" font-size="9" font-weight="700" fill="${ink}">Food</text>
      <text x="90" y="69" text-anchor="middle" font-size="8.8" font-weight="800" fill="${ink}">JUDGE PICKS → STAR PICKS!</text>
    `,
    scattergories: `
      <!-- Faceted 20-sided letter die "S" + numbered list with alliteration bonus -->
      <polygon points="34,10 56,22 56,48 34,60 12,48 12,22" fill="${p}" stroke="${ink}" stroke-width="1.5"/>
      <polygon points="34,16 50,25 50,45 34,54 18,45 18,25" fill="none" stroke="${cream}" stroke-width="0.9" opacity="0.5"/>
      <text x="34" y="42" text-anchor="middle" font-size="20" font-weight="800" fill="${cream}">S</text>
      <rect x="64" y="7" width="108" height="62" rx="6" fill="${cream}" stroke="${p}" stroke-width="1.4"/>
      <text x="72" y="22" font-size="8.8" font-weight="800" fill="${p}">1.</text>
      <text x="86" y="22" font-size="8.8" font-weight="700" fill="${ink}">S'mores</text>
      <text x="72" y="36" font-size="8.8" font-weight="800" fill="${p}">2.</text>
      <text x="86" y="36" font-size="8.8" font-weight="700" fill="${ink}">Seattle</text>
      <text x="72" y="50" font-size="8.8" font-weight="800" fill="${s}">3.</text>
      <text x="86" y="50" font-size="8.6" font-weight="800" fill="${s}">Sea Sloth +2</text>
      <text x="118" y="64" text-anchor="middle" font-size="8.4" font-weight="800" fill="${ink}">UNIQUE SCORES</text>
    `,
    'smug-owls': `
      <!-- What + Blue Left Riddle + Orange Conjunction + Blue Right Riddle + ? -->
      <rect x="4" y="8" width="24" height="28" rx="4" fill="${cream}" stroke="${ink}" stroke-width="1.3"/>
      <text x="16" y="25" text-anchor="middle" font-size="7.6" font-weight="800" fill="${ink}">What</text>
      <rect x="31" y="6" width="38" height="32" rx="4" fill="#2563EB" stroke="${ink}" stroke-width="1.3"/>
      <text x="50" y="25" text-anchor="middle" font-size="8" font-weight="800" fill="${cream}">flies</text>
      <rect x="72" y="6" width="36" height="32" rx="4" fill="${s}" stroke="${ink}" stroke-width="1.3"/>
      <text x="90" y="25" text-anchor="middle" font-size="7.4" font-weight="800" fill="${cream}">yet not</text>
      <rect x="111" y="6" width="42" height="32" rx="4" fill="#2563EB" stroke="${ink}" stroke-width="1.3"/>
      <text x="132" y="25" text-anchor="middle" font-size="7.6" font-weight="800" fill="${cream}">soars</text>
      <rect x="156" y="8" width="20" height="28" rx="4" fill="${cream}" stroke="${ink}" stroke-width="1.3"/>
      <text x="166" y="27" text-anchor="middle" font-size="13" font-weight="800" fill="${s}">?</text>
      <rect x="6" y="44" width="90" height="26" rx="5" fill="${soft}" stroke="${p}" stroke-width="1.2"/>
      <text x="51" y="55" text-anchor="middle" font-size="7.6" font-weight="800" fill="${p}">SLAP TABLE</text>
      <text x="51" y="65" text-anchor="middle" font-size="7.2" font-weight="700" fill="${ink}">Last = Smug Owl</text>
      <rect x="100" y="44" width="74" height="26" rx="5" fill="${soft2}" stroke="${s}" stroke-width="1.2"/>
      <text x="137" y="55" text-anchor="middle" font-size="7.6" font-weight="800" fill="${s}">AWARD 3</text>
      <text x="137" y="65" text-anchor="middle" font-size="7.2" font-weight="700" fill="${ink}">3-0 / 2-1 / 1-1-1</text>
    `,
    taboo: `
      <!-- Target word card + forbidden red-slashed words + red buzzer -->
      <rect x="8" y="7" width="88" height="62" rx="7" fill="${cream}" stroke="${p}" stroke-width="1.6"/>
      <rect x="8" y="7" width="88" height="19" rx="6" fill="${p}"/>
      <text x="52" y="20" text-anchor="middle" font-size="9.5" font-weight="800" fill="${cream}">CAMPFIRE</text>
      ${['WOOD', 'SMOKE', 'TENT']
        .map(
          (w, i) => `
          <text x="52" y="${37.5 + i * 12.5}" text-anchor="middle" font-size="8.8" font-weight="800" fill="#64748B">${w}</text>
          <line x1="24" y1="${34.5 + i * 12.5}" x2="80" y2="${34.5 + i * 12.5}" stroke="${s}" stroke-width="1.4"/>
        `
        )
        .join('')}
      <ellipse cx="138" cy="46" rx="28" ry="12" fill="#334155"/>
      <ellipse cx="138" cy="37" rx="24" ry="12" fill="${s}" stroke="${ink}" stroke-width="1.4"/>
      <text x="138" y="40.5" text-anchor="middle" font-size="9.2" font-weight="800" fill="${cream}">BUZZ!</text>
      <text x="138" y="68" text-anchor="middle" font-size="8.6" font-weight="800" fill="${s}">NO TABOO</text>
    `,
    taskmaster: `
      <!-- Cream envelope with crimson wax seal + 5-4-3-2-1 podium -->
      <rect x="8" y="13" width="76" height="50" rx="5" fill="#FEF9EC" stroke="${ink}" stroke-width="1.5"/>
      <path d="M8 14 L46 41 L84 14" fill="none" stroke="${ink}" stroke-width="1.3"/>
      <circle cx="46" cy="39" r="12" fill="${p}" stroke="#7F1D1D" stroke-width="1.5"/>
      <text x="46" y="42.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="#FDE68A">TM</text>
      <rect x="94" y="42" width="15" height="24" rx="2" fill="${soft2}" stroke="${s}" stroke-width="1.1"/>
      <text x="101.5" y="57.5" text-anchor="middle" font-size="9" font-weight="800" fill="${ink}">3</text>
      <rect x="111" y="33" width="15" height="33" rx="2" fill="${soft}" stroke="${p}" stroke-width="1.1"/>
      <text x="118.5" y="52.5" text-anchor="middle" font-size="9" font-weight="800" fill="${ink}">4</text>
      <rect x="128" y="22" width="17" height="44" rx="2" fill="#F59E0B" stroke="${ink}" stroke-width="1.3"/>
      <text x="136.5" y="48" text-anchor="middle" font-size="10.5" font-weight="800" fill="${ink}">5</text>
      <rect x="147" y="48" width="12" height="18" rx="2" fill="#E2E8F0" stroke="${ink}" stroke-width="0.9"/>
      <text x="153" y="60.5" text-anchor="middle" font-size="8.5" font-weight="800" fill="${ink}">2</text>
      <rect x="161" y="52" width="12" height="14" rx="2" fill="#E2E8F0" stroke="${ink}" stroke-width="0.9"/>
      <text x="167" y="62.5" text-anchor="middle" font-size="8.5" font-weight="800" fill="${ink}">1</text>
      <text x="133" y="16" text-anchor="middle" font-size="8.8" font-weight="800" fill="${p}">★ 5 TO 1 PTS</text>
    `,
    telestrations: `
      <!-- 3-step comic flip-chain: Word -> Draw -> Wild Guess -->
      <rect x="6" y="10" width="48" height="42" rx="5" fill="${cream}" stroke="${p}" stroke-width="1.5"/>
      <text x="30" y="23.5" text-anchor="middle" font-size="8.4" font-weight="800" fill="${p}">WORD</text>
      <text x="30" y="41" text-anchor="middle" font-size="9.5" font-weight="800" fill="${ink}">TACO</text>
      <path d="M56 31 H63" stroke="${s}" stroke-width="2" stroke-linecap="round"/>
      <polygon points="62,27 67,31 62,35" fill="${s}"/>
      <rect x="68" y="10" width="44" height="42" rx="5" fill="${soft}" stroke="${p}" stroke-width="1.5"/>
      <text x="90" y="23.5" text-anchor="middle" font-size="8.4" font-weight="800" fill="${p}">DRAW</text>
      <path d="M76 43 Q90 27 104 43 Z" fill="#FDE68A" stroke="${ink}" stroke-width="1.3"/>
      <path d="M114 31 H121" stroke="${s}" stroke-width="2" stroke-linecap="round"/>
      <polygon points="120,27 125,31 120,35" fill="${s}"/>
      <rect x="126" y="10" width="48" height="42" rx="5" fill="${soft2}" stroke="${s}" stroke-width="1.5"/>
      <text x="150" y="23.5" text-anchor="middle" font-size="8.4" font-weight="800" fill="${s}">GUESS</text>
      <text x="150" y="41" text-anchor="middle" font-size="9.5" font-weight="800" fill="${ink}">HAT?!</text>
      <text x="90" y="68" text-anchor="middle" font-size="8.8" font-weight="800" fill="${ink}">DRAW → PASS → GUESS</text>
    `,
    'top-ten': `
      <!-- Colorful 1-to-10 intensity meter + Cap'ten order check -->
      <defs>
        <linearGradient id="tt-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#0D9488"/>
          <stop offset="50%" stop-color="#F59E0B"/>
          <stop offset="100%" stop-color="#DC2626"/>
        </linearGradient>
      </defs>
      <rect x="12" y="21" width="156" height="20" rx="10" fill="url(#tt-grad)" stroke="${ink}" stroke-width="1.4"/>
      <circle cx="28" cy="31" r="8" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
      <text x="28" y="34.5" text-anchor="middle" font-size="9.2" font-weight="800" fill="#0D9488">1</text>
      <circle cx="71" cy="31" r="8" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
      <text x="71" y="34.5" text-anchor="middle" font-size="9.2" font-weight="800" fill="#B45309">4</text>
      <circle cx="113" cy="31" r="8" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
      <text x="113" y="34.5" text-anchor="middle" font-size="9.2" font-weight="800" fill="#D97706">7</text>
      <circle cx="152" cy="31" r="8.5" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
      <text x="152" y="34.5" text-anchor="middle" font-size="8.6" font-weight="800" fill="#DC2626">10</text>
      <text x="28" y="15" text-anchor="middle" font-size="8.6" font-weight="800" fill="#0D9488">MILD</text>
      <text x="152" y="15" text-anchor="middle" font-size="8.6" font-weight="800" fill="#DC2626">WILD</text>
      <text x="90" y="56" text-anchor="middle" font-size="8.8" font-weight="800" fill="${ink}">CAP'TEN RANKS 1→10</text>
      <text x="90" y="69" text-anchor="middle" font-size="8.4" font-weight="800" fill="${p}">SAVE UNICORNS!</text>
    `,
    wavelength: `
      <!-- Semicircular spectrum dial with 2-3-4-3-2 bullseye & red needle -->
      <defs>
        <clipPath id="wl-dial-clip">
          <path d="M25 58 A65 65 0 0 1 155 58 Z"/>
        </clipPath>
      </defs>
      <path d="M24 59 A66 66 0 0 1 156 59 Z" fill="#E6F4F1"/>
      <g clip-path="url(#wl-dial-clip)">
        <path d="M90 59 L50 2 L130 2 Z" fill="#FDE68A"/>
        <path d="M90 59 L66 2 L114 2 Z" fill="#FB923C"/>
        <path d="M90 59 L80 2 L100 2 Z" fill="${p}"/>
      </g>
      <path d="M24 59 A66 66 0 0 1 156 59 Z" fill="none" stroke="${ink}" stroke-width="1.6"/>
      <text x="90" y="21" text-anchor="middle" font-size="9.5" font-weight="800" fill="${cream}">4</text>
      <text x="71" y="26" text-anchor="middle" font-size="8.8" font-weight="800" fill="${ink}">3</text>
      <text x="109" y="26" text-anchor="middle" font-size="8.8" font-weight="800" fill="${ink}">3</text>
      <line x1="90" y1="59" x2="103" y2="14" stroke="${s}" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="90" cy="59" r="5.5" fill="${s}" stroke="${ink}" stroke-width="1.4"/>
      <text x="18" y="72" font-size="9" font-weight="800" fill="${p}">COLD</text>
      <text x="162" y="72" text-anchor="end" font-size="9" font-weight="800" fill="${s}">HOT</text>
    `,
    'wits-and-ventures': `
      <!-- Ordered guess cards on canonical 4x / 3x / 3x / 4x Market Board -->
      <rect x="6" y="6" width="168" height="64" rx="7" fill="#ECFDF5" stroke="${p}" stroke-width="1.5"/>
      ${[
        { x: 12, g: '12', m: '4×', bg: '#FDE68A' },
        { x: 52, g: '45', m: '3×', bg: '#BBF7D0' },
        { x: 92, g: '80', m: '3×', bg: '#BBF7D0' },
        { x: 132, g: '120', m: '4×', bg: '#FDE68A' },
      ]
        .map(
          (c) => `
          <rect x="${c.x}" y="11" width="36" height="22" rx="4" fill="${cream}" stroke="${ink}" stroke-width="1.2"/>
          <text x="${c.x + 18}" y="25.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="${ink}">${c.g}</text>
          <rect x="${c.x}" y="36" width="36" height="17" rx="3" fill="${c.bg}" stroke="${p}" stroke-width="1"/>
          <text x="${c.x + 18}" y="48" text-anchor="middle" font-size="9.2" font-weight="800" fill="${p}">${c.m}</text>
        `
        )
        .join('')}
      <circle cx="70" cy="53" r="5" fill="${s}" stroke="${cream}" stroke-width="1"/>
      <text x="90" y="66" text-anchor="middle" font-size="8.6" font-weight="800" fill="${ink}">INVEST CLOSEST, NOT OVER!</text>
    `,
    'word-bridges': `
      <!-- Two end-words converging across arches onto a Bridge Word -->
      <rect x="6" y="28" width="42" height="24" rx="5" fill="${p}"/>
      <text x="27" y="43.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="${cream}">SUN</text>
      <rect x="132" y="28" width="42" height="24" rx="5" fill="${p}"/>
      <text x="153" y="43.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="${cream}">MOON</text>
      <path d="M48 39 Q70 16 90 22 Q110 16 132 39" fill="none" stroke="${s}" stroke-width="2.4" stroke-dasharray="3 2"/>
      <polygon points="90,7 112,24 106,49 74,49 68,24" fill="#F59E0B" stroke="${ink}" stroke-width="1.5"/>
      <text x="90" y="30" text-anchor="middle" font-size="9.2" font-weight="800" fill="${cream}">STAR</text>
      <text x="90" y="43" text-anchor="middle" font-size="9" font-weight="800" fill="${ink}">★</text>
      <text x="90" y="68" text-anchor="middle" font-size="8.8" font-weight="800" fill="${ink}">3-2-1! BRIDGE MATCH</text>
    `,
    'party-toolkit': `
      <!-- Smartphone + rainbow marker dots + Live Table & timer -->
      <rect x="14" y="8" width="36" height="60" rx="6" fill="${ink}" stroke="${p}" stroke-width="1.6"/>
      <rect x="18" y="14" width="28" height="44" rx="3" fill="${cream}"/>
      <rect x="21" y="18" width="10" height="10" rx="2" fill="${p}"/>
      <rect x="33" y="18" width="10" height="10" rx="2" fill="${s}"/>
      <rect x="21" y="31" width="10" height="10" rx="2" fill="#2563EB"/>
      <rect x="33" y="31" width="10" height="10" rx="2" fill="#E11D48"/>
      <rect x="21" y="44" width="22" height="10" rx="2" fill="${soft}"/>
      <text x="114" y="23" text-anchor="middle" font-size="9" font-weight="800" fill="${p}">LIVE TABLE · TIMERS</text>
      <text x="114" y="37.5" text-anchor="middle" font-size="9" font-weight="800" fill="${ink}">DICE · SCORES</text>
      ${['#E11D48', '#D97706', '#059669', '#0D9488', '#2563EB', '#7C3AED']
        .map((c, i) => `<circle cx="${74 + i * 16}" cy="55" r="5.5" fill="${c}"/>`)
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
  const difficulty = game.difficulty || 'Easy';
  const isNativeCoop = game.mode === 'Cooperative';
  const showCoopAddon = Boolean(game.hasCoopMode) && !isNativeCoop;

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
            <span class="meta-item">${ICONS.players}<span>${escapeHtml(game.players)}</span></span>
            <span class="meta-item">${ICONS.clock}<span>${escapeHtml(game.playTime)}</span></span>
            <span class="meta-item">${ICONS.difficulty}<span>${escapeHtml(difficulty)}</span></span>
          </div>
          <div class="placard-meta-right">
            <span class="meta-mode-pill">${isNativeCoop ? '★ ' : ''}${escapeHtml(game.mode)}</span>
            ${showCoopAddon ? '<span class="meta-coop-pill">+ Co-op</span>' : ''}
          </div>
        </div>
      </div>
    </div>
  </article>`;
}

function parseLegacyStep(stepStr) {
  const s = String(stepStr || '').trim();
  const match = s.match(/^\*\*([^*]+?):?\*\*:?\s*(.+)$/);
  if (match) {
    return { label: match[1].replace(/:$/, '').trim(), text: match[2].trim(), group: '', detail: '' };
  }
  return { label: '', text: s, group: '', detail: '' };
}

function resolveBackRules(game) {
  const canonical = game.rules && typeof game.rules === 'object' ? game.rules : null;
  const legacy = game.cardRules || {};

  if (canonical) {
    const turnSteps = Array.isArray(canonical.turnSteps)
      ? canonical.turnSteps.map((st) => ({
          label: String(st?.label || '').trim(),
          text: String(st?.text || '').trim(),
          group: String(st?.group || '').trim(),
          detail: String(st?.detail || '').trim(),
        }))
      : [];
    const goldenRules = Array.isArray(canonical.goldenRules)
      ? canonical.goldenRules.map((g) => String(g || '').trim()).filter(Boolean)
      : [];
    const scoringBullets = Array.isArray(canonical.scoringBullets)
      ? canonical.scoringBullets.map((b) => String(b || '').trim()).filter(Boolean)
      : [];
    const coopSummary = canonical.coopMode?.cardSummary
      ? {
          name: String(canonical.coopMode.name || 'Co-op').trim(),
          summary: String(canonical.coopMode.cardSummary).trim(),
          fullRules: Array.isArray(canonical.coopMode.fullRules) ? canonical.coopMode.fullRules : [],
        }
      : null;

    return {
      isCanonical: true,
      oneLiner: String(canonical.oneLiner || legacy.overview || '').trim(),
      setup: Array.isArray(canonical.setup) ? canonical.setup : [],
      turnSteps,
      goldenRules,
      endTrigger: String(canonical.endTrigger || '').trim(),
      winCondition: String(canonical.winCondition || '').trim(),
      scoringBullets,
      coopMode: coopSummary,
      appSummary: String(
        canonical.appHandoff?.cardSummary || legacy.appCompanionTip || 'Use the built-in scorekeeper and party timer.'
      ).trim(),
      boardTemplate: canonical.boardTemplate || null,
      workedExample: canonical.workedExample || null,
      reference: canonical.reference || null,
    };
  }

  // Graceful fallback to legacy cardRules (before catalog merge)
  const setup = Array.isArray(legacy.setup) ? legacy.setup : legacy.setup ? [legacy.setup] : [];
  const rawHow = Array.isArray(legacy.howToPlay) ? legacy.howToPlay : legacy.howToPlay ? [legacy.howToPlay] : [];
  const rawWin = Array.isArray(legacy.scoringAndWin)
    ? legacy.scoringAndWin
    : legacy.scoringAndWin
    ? [legacy.scoringAndWin]
    : [];

  let coopMode = null;
  const scoringBullets = [];
  for (const line of rawWin) {
    const trimmed = String(line || '').trim();
    const coopMatch = trimmed.match(/^\*\*Co-op(?:\s*\(([^)]+)\))?:?\*\*:?\s*(.+)$/i);
    if (coopMatch && !coopMode) {
      coopMode = {
        name: coopMatch[1] ? coopMatch[1].trim() : 'Co-op',
        summary: coopMatch[2].trim(),
        fullRules: [],
      };
    } else if (trimmed) {
      scoringBullets.push(trimmed);
    }
  }

  return {
    isCanonical: false,
    oneLiner: String(legacy.overview || '').trim(),
    setup,
    turnSteps: rawHow.map(parseLegacyStep),
    goldenRules: [],
    endTrigger: '',
    winCondition: '',
    scoringBullets,
    coopMode,
    appSummary: String(legacy.appCompanionTip || 'Use the built-in scorekeeper and party timer.').trim(),
    boardTemplate: null,
    workedExample: null,
    reference: null,
  };
}

function renderFullPageReferenceBand(data) {
  const worked = data.workedExample;
  const ref = data.reference || {};
  const board = data.boardTemplate;

  const leftHtml =
    worked && Array.isArray(worked.lines) && worked.lines.length > 0
      ? `
      <section class="fp-ref-card fp-example-card">
        <div class="fp-ref-head">
          <span class="fp-ref-title">★ Worked Example</span>
          <span class="fp-ref-sub">${formatInline(worked.scenario || '')}</span>
        </div>
        <div class="fp-ex-lines">
          ${worked.lines
            .slice(0, 4)
            .map((line) => {
              const status = ['win', 'cancelled', 'warning', 'callout', 'neutral'].includes(line.status)
                ? line.status
                : 'neutral';
              const badgeHtml = line.badge
                ? `<span class="fp-ex-badge">${escapeHtml(line.badge)}</span>`
                : '';
              return `
              <div class="fp-ex-line status-${status}">
                <div class="fp-ex-copy">
                  <span class="fp-ex-label">${escapeHtml(line.label)}:</span>
                  <span class="fp-ex-text">${formatInline(line.text)}</span>
                </div>
                ${badgeHtml}
              </div>`;
            })
            .join('')}
        </div>
        ${worked.takeaway ? `<div class="fp-ex-takeaway">${formatInline(worked.takeaway)}</div>` : ''}
      </section>`
      : '';

  const rightBlocks = [];

  if (board && Array.isArray(board.steps) && board.steps.length > 0) {
    rightBlocks.push(`
      <div class="fp-ref-block">
        <div class="fp-subhead">Board Blueprint · ${escapeHtml(board.title || 'Whiteboard Layout')}</div>
        <ul class="fp-mini-list">
          ${board.steps.slice(0, 3).map((st) => `<li>${formatInline(st)}</li>`).join('')}
        </ul>
      </div>`);
  }

  if (
    ref.scoringTable &&
    Array.isArray(ref.scoringTable.columns) &&
    Array.isArray(ref.scoringTable.rows) &&
    ref.scoringTable.rows.length > 0
  ) {
    const tbl = ref.scoringTable;
    rightBlocks.push(`
      <div class="fp-ref-block">
        <div class="fp-subhead">${escapeHtml(tbl.title || 'Scoring Table')}</div>
        <table class="fp-score-table">
          <thead>
            <tr>${tbl.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${tbl.rows
              .slice(0, 6)
              .map((row) => `<tr>${row.map((cell) => `<td>${formatInline(cell)}</td>`).join('')}</tr>`)
              .join('')}
          </tbody>
        </table>
      </div>`);
  }

  if (
    rightBlocks.length < 2 &&
    ref.clueOrAnswerRules &&
    ((Array.isArray(ref.clueOrAnswerRules.allowed) && ref.clueOrAnswerRules.allowed.length > 0) ||
      (Array.isArray(ref.clueOrAnswerRules.notAllowed) && ref.clueOrAnswerRules.notAllowed.length > 0))
  ) {
    const cr = ref.clueOrAnswerRules;
    rightBlocks.push(`
      <div class="fp-ref-block">
        <div class="fp-clue-grid">
          <div class="fp-clue-col is-allowed">
            <div class="fp-clue-col-title">Allowed</div>
            <ul>${(cr.allowed || []).slice(0, 3).map((x) => `<li>${formatInline(x)}</li>`).join('')}</ul>
          </div>
          <div class="fp-clue-col is-forbidden">
            <div class="fp-clue-col-title">Not Allowed</div>
            <ul>${(cr.notAllowed || []).slice(0, 3).map((x) => `<li>${formatInline(x)}</li>`).join('')}</ul>
          </div>
        </div>
      </div>`);
  }

  if (rightBlocks.length < 2 && Array.isArray(ref.edgeCases) && ref.edgeCases.length > 0) {
    rightBlocks.push(`
      <div class="fp-ref-block">
        <div class="fp-subhead">Key Edge Cases</div>
        <ul class="fp-mini-list">
          ${ref.edgeCases.slice(0, rightBlocks.length === 0 ? 3 : 2).map((e) => `<li>${formatInline(e)}</li>`).join('')}
        </ul>
      </div>`);
  }

  if (rightBlocks.length < 2 && Array.isArray(ref.playerCountTweaks) && ref.playerCountTweaks.length > 0) {
    rightBlocks.push(`
      <div class="fp-ref-block">
        <div class="fp-subhead">Player-Count Tweaks</div>
        <ul class="fp-mini-list">
          ${ref.playerCountTweaks.slice(0, 2).map((t) => `<li>${formatInline(t)}</li>`).join('')}
        </ul>
      </div>`);
  }

  if (rightBlocks.length === 0 && Array.isArray(ref.variants) && ref.variants.length > 0) {
    rightBlocks.push(`
      <div class="fp-ref-block">
        <div class="fp-subhead">Variants</div>
        <ul class="fp-mini-list">
          ${ref.variants.slice(0, 2).map((v) => `<li><strong>${escapeHtml(v.name)}:</strong> ${formatInline(v.description)}</li>`).join('')}
        </ul>
      </div>`);
  }

  const rightHtml =
    rightBlocks.length > 0
      ? `
      <section class="fp-ref-card fp-table-ref-card">
        <div class="fp-ref-head">
          <span class="fp-ref-title">Table Reference</span>
          <span class="fp-ref-sub">Quick Lookup</span>
        </div>
        ${rightBlocks.slice(0, 2).join('')}
      </section>`
      : '';

  if (!leftHtml && !rightHtml) return '';
  const singleCol = !leftHtml || !rightHtml;
  return `<div class="fp-ref-band${singleCol ? ' single-col' : ''}">${leftHtml}${rightHtml}</div>`;
}

export function renderCardBack(game, density = 'normal', mode = 'half') {
  const theme = getPrintTheme(game);
  const accentStyle = buildAccentVars(theme.primary, theme.secondary, theme.paperTint);
  const densityClass = density === 'normal' ? '' : `density-${density}`;
  const data = resolveBackRules(game);
  const supplies = game.supplies || {};
  const wbShort = supplies.whiteboards || '1 per player';
  const isFullPage = mode === 'fullpage';

  // Build turn steps HTML with consistent bold labels & optional group headers
  let stepNumber = 0;
  let lastGroup = '';
  const stepRowsHtml = data.turnSteps
    .map((step) => {
      stepNumber += 1;
      let groupHtml = '';
      if (step.group && step.group !== lastGroup) {
        lastGroup = step.group;
        groupHtml = `<li class="step-group-row" aria-hidden="true">${escapeHtml(step.group)}</li>`;
      }
      const labelHtml = step.label ? `<strong class="step-label">${escapeHtml(step.label)}:</strong> ` : '';
      const detailHtml =
        isFullPage && step.detail ? `<span class="step-detail"> (${formatInline(step.detail)})</span>` : '';
      return `${groupHtml}<li><span class="step-num">${stepNumber}</span><span class="step-text">${labelHtml}${formatInline(step.text)}${detailHtml}</span></li>`;
    })
    .join('');

  // Golden Rule / Watch Out bar (1st rule on 2-up; up to 2 concise rules on fullpage)
  const goldenText = isFullPage
    ? data.goldenRules.slice(0, 2).map((r) => formatInline(r)).join(' &bull; ')
    : data.goldenRules[0]
    ? formatInline(data.goldenRules[0])
    : '';
  const goldenHtml = goldenText
    ? `<div class="golden-rule-bar"><span class="golden-rule-tag">⚡ Watch Out:</span><span class="golden-rule-body">${goldenText}</span></div>`
    : '';

  // Winning & Scoring items (endTrigger + ★ winCondition + scoringBullets + single coop-highlight)
  const scoringItemsHtml = [
    data.endTrigger ? `<li><strong>Game Ends:</strong> ${formatInline(data.endTrigger)}</li>` : '',
    data.winCondition ? `<li class="win-highlight">${formatInline(data.winCondition)}</li>` : '',
    ...data.scoringBullets.map((item) => `<li>${formatInline(item)}</li>`),
    data.coopMode
      ? `<li class="coop-highlight"><strong>Co-op${data.coopMode.name && data.coopMode.name.toLowerCase() !== 'co-op' ? ` (${escapeHtml(data.coopMode.name)})` : ''}:</strong> ${formatInline(data.coopMode.summary)}</li>`
      : '',
  ]
    .filter(Boolean)
    .join('');

  const fullPageRefHtml = isFullPage && data.isCanonical ? renderFullPageReferenceBand(data) : '';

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
          <div class="back-overview-text">${formatInline(data.oneLiner)}</div>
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
          ${data.setup.map((item) => `<li>${formatInline(item)}</li>`).join('')}
        </ul>
      </section>

      <section class="back-section">
        <div class="sec-heading">
          <span class="sec-icon-pill">${ICONS.play}</span>
          <span>How to Play</span>
        </div>
        <ol class="step-list">
          ${stepRowsHtml}
        </ol>
      </section>

      ${goldenHtml}

      <section class="scoring-box">
        <div class="sec-heading">
          <span class="sec-icon-pill">${ICONS.trophy}</span>
          <span>Winning &amp; Scoring</span>
        </div>
        <ul class="bullet-list">
          ${scoringItemsHtml}
        </ul>
      </section>

      ${fullPageRefHtml}
    </div>

    <div class="back-footer-wrap">
      <div class="app-callout">
        <div class="app-icon-badge">${ICONS.phone}</div>
        <div class="app-callout-body">
          <div class="app-callout-head">
            <span class="app-callout-title">Mightboard Games App</span>
            <span class="app-url-inline">${APP_DISPLAY_URL}</span>
          </div>
          <div class="app-callout-text">${formatInline(data.appSummary)}</div>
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

export function renderBonusToolkitFront(totalGames = 34) {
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
      <span class="bonus-pill">★ Bonus Card #${totalGames + 1}</span>
      <span class="bonus-pill">All ${totalGames} Games</span>
    </div>
    <div class="bonus-front-center">
      <div class="bonus-hero-illo" aria-hidden="true">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 98">
          <!-- Mid-century Risograph tabletop backdrop halo -->
          <ellipse cx="140" cy="54" rx="116" ry="38" fill="#0B2720" opacity="0.45"/>
          <path d="M36 52 A104 42 0 0 1 244 52" fill="none" stroke="#FDE68A" stroke-width="1.2" stroke-dasharray="3 5" opacity="0.55"/>

          <!-- Tilted Dry-Erase Whiteboard -->
          <g transform="translate(36, 12) rotate(-4 66 36)">
            <rect x="4" y="4" width="128" height="72" rx="9" fill="#0A221C" opacity="0.45"/>
            <rect x="0" y="0" width="128" height="72" rx="9" fill="#FCF9F2" stroke="#1B202C" stroke-width="2.2"/>
            <rect x="6" y="6" width="116" height="60" rx="5" fill="#FFFDF9" stroke="#D97706" stroke-width="1.1" stroke-dasharray="3 2"/>
            <!-- Mini board header & score tally -->
            <rect x="12" y="12" width="64" height="12" rx="6" fill="#047857"/>
            <text x="44" y="20.5" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-size="6.6" font-weight="800" fill="#FCF9F2" letter-spacing="0.06em">SCOREBOARD</text>
            <line x1="12" y1="32" x2="72" y2="32" stroke="#2563EB" stroke-width="2.2" stroke-linecap="round"/>
            <line x1="12" y1="41" x2="58" y2="41" stroke="#E11D48" stroke-width="2.2" stroke-linecap="round"/>
            <line x1="12" y1="50" x2="66" y2="50" stroke="#059669" stroke-width="2.2" stroke-linecap="round"/>
            <!-- Tally strokes + star -->
            <g stroke="#1B202C" stroke-width="1.7" stroke-linecap="round">
              <line x1="84" y1="28" x2="84" y2="40"/>
              <line x1="89" y1="28" x2="89" y2="40"/>
              <line x1="94" y1="28" x2="94" y2="40"/>
              <line x1="99" y1="28" x2="99" y2="40"/>
              <line x1="81" y1="38" x2="102" y2="30" stroke="#E11D48" stroke-width="2"/>
            </g>
            <path d="M104 45 L106.2 50.2 L111.8 50.7 L107.5 54.3 L108.8 59.8 L104 56.8 L99.2 59.8 L100.5 54.3 L96.2 50.7 L101.8 50.2 Z" fill="#F59E0B" stroke="#1B202C" stroke-width="0.9"/>
          </g>

          <!-- Dry-Erase Marker (crimson barrel + nib) -->
          <g transform="translate(154, 58) rotate(-24)">
            <rect x="0" y="0" width="48" height="12" rx="4" fill="#FFFDF9" stroke="#1B202C" stroke-width="1.8"/>
            <rect x="8" y="0" width="26" height="12" fill="#E11D48" stroke="#1B202C" stroke-width="1.6"/>
            <polygon points="48,2 56,5 56,7 48,10" fill="#1B202C"/>
            <rect x="-7" y="1" width="9" height="10" rx="2.5" fill="#E11D48" stroke="#1B202C" stroke-width="1.6"/>
          </g>

          <!-- Companion Phone with Live Table badge -->
          <g transform="translate(196, 8) rotate(5 26 40)">
            <rect x="3" y="3" width="50" height="80" rx="9" fill="#0A221C" opacity="0.45"/>
            <rect x="0" y="0" width="50" height="80" rx="9" fill="#1B202C" stroke="#FDE68A" stroke-width="1.8"/>
            <rect x="5" y="7" width="40" height="62" rx="5" fill="#FCF9F2"/>
            <circle cx="25" cy="74" r="2.2" fill="#FDE68A"/>
            <rect x="9" y="12" width="32" height="13" rx="3.5" fill="#047857"/>
            <circle cx="14.5" cy="18.5" r="2.2" fill="#34D399"/>
            <text x="29" y="21" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-size="6.4" font-weight="800" fill="#FCF9F2">LIVE</text>
            <rect x="9" y="29" width="15" height="14" rx="3" fill="#2563EB"/>
            <rect x="26" y="29" width="15" height="14" rx="3" fill="#D97706"/>
            <rect x="9" y="46" width="32" height="17" rx="3.5" fill="#ECFDF5" stroke="#34D399" stroke-width="1"/>
            <text x="25" y="57.5" text-anchor="middle" font-family="ui-monospace, monospace" font-size="7.5" font-weight="800" fill="#065F46">PLAY</text>
          </g>

          <!-- Decorative Risograph Sparkles -->
          <path d="M22 26 L24 31 L29 33 L24 35 L22 40 L20 35 L15 33 L20 31 Z" fill="#FDE68A"/>
          <circle cx="258" cy="34" r="3" fill="#FDE68A" opacity="0.85"/>
          <circle cx="184" cy="16" r="2.2" fill="#34D399"/>
        </svg>
      </div>
      <div class="bonus-qr-hero" data-qr-url="${APP_BASE_URL}">
        ${renderQrSvg(APP_BASE_URL)}
      </div>
      <div class="bonus-url-pill">${APP_DISPLAY_URL}</div>
      <div class="bonus-feature-chips">
        <span>Timers</span>
        <span>Scoreboard</span>
        <span>Live Table</span>
        <span>Dice</span>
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
        <p>Scan to open <strong>Mightboard Games</strong> on any phone.</p>
        <div class="bonus-dots-row">
          <div class="bonus-color-dots">
            ${dots.map((c) => `<span style="background:${c}"></span>`).join('')}
          </div>
          <span class="bonus-dots-caption">12 Markers · Offline Ready</span>
        </div>
      </div>
    </div>
  </article>`;
}

export function renderBonusToolkitBack(totalGames = 34) {
  const bonusGame = {
    id: 'party-toolkit',
    number: totalGames + 1,
    title: 'Phone App & Tools',
    difficulty: 'Quick Guide',
    players: '1–12+',
    playTime: 'Anytime',
    mode: 'Extras',
    categories: ['App', 'Tools'],
    accentColor: '#047857',
    supplies: { whiteboards: '12 boards + markers' },
    rules: {
      oneLiner: 'A quick cheat sheet for the companion app, **Live Table** room sync, and built-in tabletop tools.',
      setup: [
        '**Save offline:** Scan the front code, then tap Share → Add to Home Screen (iPhone) or ⋮ → Install App (Android).',
        '**Match markers:** Pick each player’s marker color in the **Scoreboard**.',
      ],
      turnSteps: [
        {
          label: 'Live Table',
          text: 'Tap **Live Table** (or **Live** in-game) to start a room and share the 4-letter code so every phone syncs prompts and secrets.',
        },
        {
          label: 'Pass-the-Phone',
          text: 'Playing on one device? Hidden-role games include hold-to-peek screens for effortless sharing.',
        },
        {
          label: 'Extra Tools',
          text: 'Open **Toolkit** anytime for dice, a random first-player picker, letter/color spinner, coin flip, and timers.',
        },
      ],
      goldenRules: [
        'Tap ? Quick Rules in any game header to peek at clue rules or scoring without leaving Play!',
      ],
      winCondition: 'Open any game’s **Hall of Fame** tab to save scores and favorite moments.',
      scoringBullets: [],
      coopMode: {
        name: '18 Co-op Games',
        cardSummary: '5 native Co-op games + 13 built-in Co-op variants let everyone play on the same team!',
      },
      appHandoff: {
        cardSummary: `Scan to open all ${totalGames} games, timers, dice, and Live Table scoreboard.`,
      },
    },
  };
  return renderCardBack(bonusGame, 'normal', 'half')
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
            : renderBonusToolkitFront(games.length)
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
            : renderBonusToolkitBack(games.length)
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
        ${renderCardBack(game, densityMap[game.id] || 'normal', 'fullpage')}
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
    <section class="sheet sheet-half">${renderCardBack(game, density, 'half')}</section>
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
  const mode = isFullPage ? 'fullpage' : 'half';
  const body = games
    .map(
      (g) =>
        `<section class="${sheetClass}">${renderCardBack(g, densityMap[g.id] || 'normal', mode)}</section>`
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

  const formatModeHtml = (g) => {
    if (g.mode === 'Cooperative') {
      return `<span class="dir-mode-coop">★ Cooperative</span>`;
    }
    if (g.hasCoopMode) {
      const base = g.mode === 'Competitive' ? 'Comp.' : g.mode;
      return `${escapeHtml(base)}<span class="dir-mode-plus">/Co-Op</span>`;
    }
    return escapeHtml(g.mode);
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
            <td class="col-mode">${formatModeHtml(g)}</td>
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
            <div class="guide-qr-sub">Scan for timers, decks &amp; Live Table</div>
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
        <div class="guide-legend-bar">
          <span class="guide-legend-item"><span class="legend-dot-swatch" aria-hidden="true"></span>Color = Card Theme</span>
          <span class="guide-legend-item"><span class="dir-mode-coop">★ Cooperative</span> (5 native) &amp; <span class="dir-mode-plus">/Co-Op</span> (13 built-in variants) = <strong>18/${totalGames} Co-op</strong></span>
        </div>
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
