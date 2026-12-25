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

export function buildAccentVars(hexColor) {
  const base = hexToRgb(hexColor);
  const white = { r: 255, g: 255, b: 255 };
  const dark = { r: 20, g: 24, b: 34 };
  const accent = rgbToHex(base);
  const accentSoft = rgbToHex(mixRgb(base, white, 0.90));
  const accentBorder = rgbToHex(mixRgb(base, white, 0.72));
  // Ensure readable dark accent ink for text on cream/soft backgrounds
  const accentInk = rgbToHex(mixRgb(base, dark, 0.28));
  return `--accent:${accent};--accent-soft:${accentSoft};--accent-border:${accentBorder};--accent-ink:${accentInk};`;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Supports safe inline **bold** and *italic* formatting in rule bullets
export function formatInline(str) {
  let out = escapeHtml(str);
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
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
   DESIGNER FALLBACK ARTWORK SVGs (USED UNTIL REAL ART LANDS)
   ============================================================ */

export function renderFallbackArtworkSvg(game) {
  const base = hexToRgb(game.accentColor || '#2563EB');
  const white = { r: 255, g: 255, b: 255 };
  const cream = { r: 250, g: 245, b: 235 };
  const deep = { r: 22, g: 28, b: 42 };

  const cBg1 = rgbToHex(mixRgb(base, cream, 0.78));
  const cBg2 = rgbToHex(mixRgb(base, cream, 0.56));
  const cMid = rgbToHex(mixRgb(base, white, 0.25));
  const cPrimary = rgbToHex(base);
  const cDeep = rgbToHex(mixRgb(base, deep, 0.55));
  const cGold = '#E6A835';

  // Deterministic geometric variation per game number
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
        <path d="M120 460 Q275 390 430 460" fill="none" stroke="${cDeep}" stroke-width="5" stroke-linecap="round" opacity="0.5"/>
        <path d="M150 155 Q275 110 400 155" fill="none" stroke="${cPrimary}" stroke-width="4" stroke-dasharray="8 10" stroke-linecap="round"/>
      `
      : variant === 1
      ? `
        <path d="M-20 470 L275 130 L570 470 Z" fill="${cMid}" opacity="0.32"/>
        <circle cx="275" cy="295" r="136" fill="${cDeep}"/>
        <circle cx="275" cy="295" r="98" fill="${cPrimary}"/>
        <path d="M275 182 L310 262 L392 270 L328 324 L348 405 L275 360 L202 405 L222 324 L158 270 L240 262 Z" fill="${cBg1}" opacity="0.94"/>
        <circle cx="275" cy="295" r="26" fill="${cGold}"/>
        <circle cx="130" cy="180" r="18" fill="${cPrimary}" opacity="0.65"/>
        <circle cx="425" cy="195" r="12" fill="${cGold}" opacity="0.85"/>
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
    <!-- Geometric holiday wreath + playful dry-erase marker sunburst -->
    <g transform="translate(425, 395)">
      <circle r="215" fill="none" stroke="#D97706" stroke-width="2" stroke-dasharray="6 10" opacity="0.65"/>
      <circle r="182" fill="none" stroke="#FAF6EE" stroke-width="1.5" opacity="0.35"/>
      <!-- 12 whiteboards arranged radially like a modern holiday starburst -->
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
      <!-- Center North Star -->
      <circle r="76" fill="#FCFBF8" opacity="0.96"/>
      <circle r="66" fill="#B91C1C"/>
      <path d="M0 -44 L11 -11 L44 0 L11 11 L0 44 L-11 11 L-44 0 L-11 -11 Z" fill="#FDE68A"/>
      <circle r="9" fill="#FCFBF8"/>
    </g>
    <!-- Festive holly-gold accent arcs -->
    <path d="M-40 160 Q210 70 425 140 T890 120" fill="none" stroke="#FDE68A" stroke-width="2" opacity="0.28"/>
    <path d="M-40 940 Q210 860 425 930 T890 890" fill="none" stroke="#FDE68A" stroke-width="2" opacity="0.22"/>
  </svg>`;
}

/* ============================================================
   CARD FRONT & CARD BACK TEMPLATES
   ============================================================ */

export function renderCardFront(game, artDataUri) {
  const accentStyle = buildAccentVars(game.accentColor);
  const categoriesLabel = (game.categories || []).slice(0, 2).join(' · ') || game.mode || 'Party';
  const titleClass = (game.title || '').length > 22 ? 'placard-title title-long' : 'placard-title';

  const artMarkup = artDataUri
    ? `<img src="${artDataUri}" alt="${escapeHtml(game.title)} artwork" />`
    : renderFallbackArtworkSvg(game);

  return `
  <article class="card-front" style="${accentStyle}" data-game-id="${escapeHtml(game.id)}">
    <div class="card-front-art">${artMarkup}</div>
    <div class="card-front-frame"></div>

    <div class="card-front-top">
      <div class="front-num-badge">
        <span class="front-num-dot"></span>
        <span class="front-num-text">#${padNum(game.number)}</span>
      </div>
      <div class="front-cat-chip">${escapeHtml(categoriesLabel)}</div>
    </div>

    <div class="card-front-placard">
      <div class="placard-stripe"></div>
      <div class="placard-body">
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
  const accentStyle = buildAccentVars(game.accentColor);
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
  <article class="card-back ${densityClass}" style="${accentStyle}" data-game-id="${escapeHtml(game.id)}" data-density="${density}">
    <div class="back-accent-bar"></div>

    <header class="back-header">
      <div class="back-header-left">
        <span class="back-num-pill">#${padNum(game.number)}</span>
        <h2 class="back-title">${escapeHtml(game.title)}</h2>
      </div>
      <span class="back-diff-pill">${escapeHtml(game.difficulty || 'Easy')}</span>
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
      <div class="back-overview">${formatInline(rules.overview || '')}</div>

      <section class="back-section">
        <div class="sec-heading">${ICONS.board} Whiteboard Setup</div>
        <ul class="bullet-list">
          ${setupItems.map((item) => `<li>${formatInline(item)}</li>`).join('')}
        </ul>
      </section>

      <section class="back-section">
        <div class="sec-heading">${ICONS.play} How to Play</div>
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
        <div class="sec-heading">${ICONS.trophy} Winning &amp; Scoring</div>
        <ul class="bullet-list">
          ${winItems.map((item) => `<li>${formatInline(item)}</li>`).join('')}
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
        <span>Mightboard Games · ${APP_DISPLAY_URL}</span>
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
    <div class="bonus-front-frame"></div>
    <div class="bonus-front-top">
      <span class="bonus-pill">★ Bonus Reference Card</span>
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
        <h1>Party Toolkit &amp; Live Sync</h1>
        <p>Scan to open <strong>Mightboard Games</strong>, install 100% offline on any phone, or connect up to 12 phones to one Live Table!</p>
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
    title: 'Party Toolkit & Live Sync',
    difficulty: 'Quick-Start',
    players: '1–12+',
    playTime: 'Anytime',
    mode: 'Reference',
    categories: ['Toolkit', 'Sync'],
    accentColor: '#047857',
    supplies: { whiteboards: '12 boards + 12 marker colors' },
    cardRules: {
      overview:
        'Keep this handy card on top of your deck for instant Live Multi-Phone Table Sync, offline installation, and universal whiteboard game-night tools!',
      setup: [
        'Install Offline (10 Seconds): Scan the QR code on the front, open in Safari (iPhone) → Share → Add to Home Screen, or Chrome (Android) → ⋮ → Install App.',
        'Match Your Marker Color: Assign each player their physical dry-erase marker color in the Scorekeeper so scores, timers, and private prompts stay color-coded!',
      ],
      howToPlay: [
        'Live Multi-Phone Table Sync: Tap "Live Table" in the top nav → Start Room to get a 4-letter Room Code + QR code.',
        'Up to 12 friends scan or enter the code on their own phones! Everyone shares live boards, timers, and scores while receiving private words, Spymaster keys, and prompts secretly.',
        'Solo Single-Phone Play: No extra phones needed! Every hidden-role game includes a built-in Hold-to-Peek Privacy Curtain for smooth pass-the-phone play.',
        'Built-In Party Toolkit: Open the top-nav Toolkit anytime for a 1–3 Dice Roller, Random First-Player Picker, Dry-Erase Color & Letter Spinner, Coin Flip, and Web Audio Timer!',
      ],
      scoringAndWin: [
        'Hall of Fame & Smart Leaderboards: Open any game’s Leaderboard tab to save wins, averages, and funny game-night memories offline!',
        'Co-op Mode Toggle: 18 of your 33 games are playable cooperatively—check the Co-op badge on the Game Shelf!',
      ],
      appCompanionTip:
        'Scan this QR code anytime to open the full 33-game Mightboard Games shelf and Party Toolkit.',
    },
  };
  return renderCardBack(bonusGame, 'compact').replace(
    `data-qr-url="${escapeHtml(getGameDeepLink('party-toolkit'))}"`,
    `data-qr-url="${APP_BASE_URL}"`
  ).replace(
    renderQrSvg(getGameDeepLink('party-toolkit')),
    renderQrSvg(APP_BASE_URL)
  );
}

/**
 * 2-Up US Letter Landscape (11in x 8.5in)
 * Mathematically exact Short-Edge Landscape Duplex Imposition:
 *   Odd Page (Front): [LEFT: Card A Front] | [RIGHT: Card B Front]
 *   Even Page (Back): [LEFT: Card B Back]  | [RIGHT: Card A Back]
 * Flipping along the 8.5" vertical short edge (like turning a landscape book page)
 * maps Left <-> Right while keeping both sides upright!
 */
export function render2UpDocument(games, artMap, densityMap = {}) {
  const sheets = [];
  for (let i = 0; i < games.length; i += 2) {
    const cardA = games[i];
    const cardB = games[i + 1] || null;

    // Front Sheet: A on Left, B on Right (Bonus Toolkit card fills odd slot cleanly!)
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

    // Back Sheet (Short-Edge Mirrored): B on Left, A on Right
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
 * Ready for Portrait Flip-on-Long-Edge duplex printing!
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
   4-PAGE FESTIVE GIFT COVER & PRINTING GUIDE (8.5in x 11in)
   ============================================================ */

function renderDuplexDiagramSvg() {
  return `
  <svg viewBox="0 0 680 185" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;">
    <!-- Sheet 1: Front -->
    <g transform="translate(8, 12)">
      <text x="95" y="12" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="10.5" font-weight="800" fill="#1B202C">1. FRONT (ODD PAGE)</text>
      <rect x="0" y="20" width="190" height="132" rx="5" fill="#FCFBF8" stroke="#1B202C" stroke-width="1.6"/>
      <!-- Card A Left -->
      <rect x="6" y="26" width="85" height="120" rx="4" fill="#DBEAFE" stroke="#2563EB" stroke-width="1.4"/>
      <text x="48.5" y="76" text-anchor="middle" font-family="Fraunces, serif" font-size="14" font-weight="700" fill="#1E3A8A">#01 Front</text>
      <text x="48.5" y="94" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="9" font-weight="600" fill="#2563EB">Card A (Left)</text>
      <!-- Card B Right -->
      <rect x="99" y="26" width="85" height="120" rx="4" fill="#FCE7F3" stroke="#E11D48" stroke-width="1.4"/>
      <text x="141.5" y="76" text-anchor="middle" font-family="Fraunces, serif" font-size="14" font-weight="700" fill="#881337">#02 Front</text>
      <text x="141.5" y="94" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="9" font-weight="600" fill="#E11D48">Card B (Right)</text>
      <!-- Center cut line -->
      <line x1="95" y1="16" x2="95" y2="156" stroke="#6E7689" stroke-width="1.2" stroke-dasharray="4 3"/>
      <text x="95" y="168" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="8.5" font-weight="700" fill="#6E7689">11" × 8.5" Landscape</text>
    </g>

    <!-- Arrow 1 -->
    <g transform="translate(206, 86)">
      <line x1="2" y1="0" x2="36" y2="0" stroke="#B91C1C" stroke-width="2"/>
      <polyline points="30,-6 37,0 30,6" fill="none" stroke="#B91C1C" stroke-width="2"/>
      <text x="19" y="-12" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="8" font-weight="800" fill="#B91C1C">FLIP</text>
      <text x="19" y="14" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="7.5" font-weight="700" fill="#434B5E">Short Edge</text>
    </g>

    <!-- Sheet 2: Back (Mirrored) -->
    <g transform="translate(250, 12)">
      <text x="95" y="12" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="10.5" font-weight="800" fill="#1B202C">2. BACK (EVEN PAGE)</text>
      <rect x="0" y="20" width="190" height="132" rx="5" fill="#FCFBF8" stroke="#1B202C" stroke-width="1.6"/>
      <!-- Card B Left -->
      <rect x="6" y="26" width="85" height="120" rx="4" fill="#FFF1F2" stroke="#E11D48" stroke-width="1.4" stroke-dasharray="3 2"/>
      <text x="48.5" y="76" text-anchor="middle" font-family="Fraunces, serif" font-size="14" font-weight="700" fill="#881337">#02 Rules</text>
      <text x="48.5" y="94" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="9" font-weight="600" fill="#E11D48">Card B (Left)</text>
      <!-- Card A Right -->
      <rect x="99" y="26" width="85" height="120" rx="4" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.4" stroke-dasharray="3 2"/>
      <text x="141.5" y="76" text-anchor="middle" font-family="Fraunces, serif" font-size="14" font-weight="700" fill="#1E3A8A">#01 Rules</text>
      <text x="141.5" y="94" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="9" font-weight="600" fill="#2563EB">Card A (Right)</text>
      <!-- Center cut line -->
      <line x1="95" y1="16" x2="95" y2="156" stroke="#B91C1C" stroke-width="1.5" stroke-dasharray="4 3"/>
      <text x="95" y="168" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="8.5" font-weight="700" fill="#B91C1C">Left / Right Auto-Mirrored!</text>
    </g>

    <!-- Arrow 2 -->
    <g transform="translate(448, 86)">
      <line x1="2" y1="0" x2="36" y2="0" stroke="#059669" stroke-width="2"/>
      <polyline points="30,-6 37,0 30,6" fill="none" stroke="#059669" stroke-width="2"/>
      <text x="19" y="-12" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="8" font-weight="800" fill="#059669">1 CUT</text>
      <text x="19" y="14" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="7.5" font-weight="700" fill="#434B5E">At 5.5"</text>
    </g>

    <!-- Result: Two Cards -->
    <g transform="translate(494, 12)">
      <text x="88" y="12" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="10.5" font-weight="800" fill="#1B202C">3. TWO FINISHED CARDS</text>
      <rect x="4" y="24" width="76" height="124" rx="5" fill="#DBEAFE" stroke="#2563EB" stroke-width="1.6"/>
      <text x="42" y="76" text-anchor="middle" font-family="Fraunces, serif" font-size="13" font-weight="700" fill="#1E3A8A">Card #01</text>
      <text x="42" y="94" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="8.2" font-weight="600" fill="#2563EB">Art + Rules</text>
      <text x="42" y="109" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="8" fill="#434B5E">5.5" × 8.5"</text>

      <rect x="96" y="24" width="76" height="124" rx="5" fill="#FCE7F3" stroke="#E11D48" stroke-width="1.6"/>
      <text x="134" y="76" text-anchor="middle" font-family="Fraunces, serif" font-size="13" font-weight="700" fill="#881337">Card #02</text>
      <text x="134" y="94" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="8.2" font-weight="600" fill="#E11D48">Art + Rules</text>
      <text x="134" y="109" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="8" fill="#434B5E">5.5" × 8.5"</text>
      <text x="88" y="168" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="8.5" font-weight="700" fill="#059669">Upright Front &amp; Back</text>
    </g>
  </svg>`;
}

export function renderGiftGuideDocument(games, coverArtDataUri) {
  const totalGames = games.length;
  const coverMarkup = coverArtDataUri
    ? `<img src="${coverArtDataUri}" alt="Merry Christmas Melinda cover artwork" />`
    : renderGiftCoverFallbackSvg();

  // Compute curated, representative Quick-Pick buckets across the full 20-game catalog
  const smallGroup = games.filter((g) => (g.minPlayers ?? 3) <= 2).slice(0, 7);
  const bigParty = games
    .filter((g) => (g.maxPlayers ?? 8) >= 12)
    .slice(0, 8);
  const drawingStrict = games.filter((g) =>
    (g.categories || []).some((c) => /draw|sketch/i.test(c))
  );
  const bluffAndLaughs = games.filter(
    (g) =>
      !drawingStrict.includes(g) &&
      (g.categories || []).some((c) => /bluff|betting|trivia/i.test(c))
  );
  const drawingOrCreative = [...drawingStrict, ...bluffAndLaughs].slice(0, 7);
  const hiddenRoles = games.filter((g) => /hidden/i.test(g.mode || ''));
  const coopAndTeams = games.filter(
    (g) =>
      !hiddenRoles.includes(g) &&
      /coop|co-op|team/i.test(g.mode || '')
  );
  // Mix Hidden Role + Co-op + Teams across early & late catalog numbers
  const coopOrTeams = [
    ...hiddenRoles,
    ...coopAndTeams.filter((g) => g.number >= 10),
    ...coopAndTeams.filter((g) => g.number < 10),
  ]
    .slice(0, 7)
    .sort((a, b) => a.number - b.number);

  const shortBoards = (str) => {
    const s = String(str || '1 per player').trim();
    const cleaned = s
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/!$/, '')
      .replace(/1 central whiteboard for the grid \+ optional scratch boards/i, '1 central grid + scratch boards')
      .replace(/1 per Seeker \+ 1 central Master Log board for the 7 rows/i, '1/Seeker + 1 Master Log board')
      .replace(/1 central Case Pad whiteboard \+ optional Detective note boards/i, '1 central Case Pad + notes')
      .replace(/1 whiteboard to write the spectrum & clue/i, '1 spectrum board (or app dial)')
      .replace(/5 whiteboards as the Clue-Giver's erasable clue slates/i, '5 Clue-Giver clue slates')
      .replace(/1 central shared canvas whiteboard/i, '1 central shared canvas')
      .replace(/2 Clue-History whiteboards \+ 2 Encryptor clue boards/i, '2 Clue-History + 2 Encryptor')
      .trim();
    return cleaned || s;
  };

  const fmtList = (arr) =>
    arr.length
      ? arr.map((g) => `<strong>#${padNum(g.number)}</strong> ${escapeHtml(g.title)}`).join(' · ')
      : 'All games in your collection!';

  // Dynamic compact row sizing if catalog has 12+ games so Page 3 fits 20 games cleanly
  const tableClass = totalGames > 12 ? 'directory-table dense' : 'directory-table';

  const pages = `
    <!-- PAGE 1: FESTIVE GIFT COVER -->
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
          <div class="cover-eyebrow">Melinda’s Complete Whiteboard Party Game Box</div>
          <h1 class="cover-title">Mightboard Games</h1>
          <p class="cover-subtitle">
            Turn <strong>12 dry-erase whiteboards</strong> and a bundle of colored markers into
            <strong>${totalGames} unforgettable party games</strong> — complete with illustrated cardstock
            rule cards and your offline companion app at <strong>${APP_DISPLAY_URL}</strong>.
          </p>
          <div class="cover-stats-row">
            <div class="cover-stat">
              <div class="cover-stat-num">${totalGames}</div>
              <div class="cover-stat-lbl">Curated Games</div>
            </div>
            <div class="cover-stat">
              <div class="cover-stat-num">12</div>
              <div class="cover-stat-lbl">Whiteboards</div>
            </div>
            <div class="cover-stat">
              <div class="cover-stat-num">2–12+</div>
              <div class="cover-stat-lbl">Players</div>
            </div>
            <div class="cover-stat">
              <div class="cover-stat-num">QR App</div>
              <div class="cover-stat-lbl">Decks &amp; Timers</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- PAGE 2: PERSONAL GIFT NOTE, APP QR CODE & QUICK-PICK GUIDE -->
    <section class="guide-page guide-interior">
      <header class="guide-top-bar">
        <div>
          <div class="guide-page-kicker">Mightboard Games · Welcome to Game Night</div>
          <h2 class="guide-page-title">Merry Christmas, Melinda!</h2>
        </div>
        <div class="guide-page-num">Page 2 of 4</div>
      </header>

      <div class="letter-card">
        <p>
          <strong>Merry Christmas!</strong> Welcome to <strong>Mightboard Games</strong> — your custom
          tabletop library built around 12 dry-erase whiteboards, colored markers, and ${totalGames}
          illustrated rule cards ready for cozy family nights and loud living-room parties.
        </p>
        <p>
          Every game has been adapted so you never hunt for lost score pads or bulky boxes — just grab
          a whiteboard, pick your marker color, flip over any card, and scan its QR code to launch that
          game’s prompts, secret roles, timers, or scoreboard straight on your phone!
        </p>
        <div class="letter-sign">Here’s to countless laughs, wild guesses, and unforgettable game nights!</div>
      </div>

      <div class="guide-app-card">
        <div class="guide-app-qr" data-qr-url="${APP_BASE_URL}">
          ${renderQrSvg(APP_BASE_URL)}
        </div>
        <div class="guide-app-info">
          <div class="guide-app-kicker">Companion Web App · Works On Any Phone</div>
          <div class="guide-app-title">Open &amp; Install the App</div>
          <div class="guide-app-url-pill">${APP_DISPLAY_URL}</div>
          <p class="guide-app-tip">
            Scan with any iPhone or Android camera, then tap <strong>Add to Home Screen / Install App</strong>
            to play <strong>100% offline</strong> — no computer needed! You can also scan the QR code on any
            individual game card back to jump straight into that game.
          </p>
        </div>
      </div>

      <div>
        <div class="guide-page-kicker" style="margin-bottom:6px;">What’s In Your Game Box</div>
        <div class="box-grid">
          <div class="box-item">
            <div class="box-item-title"><span class="box-dot" style="background:#2563EB"></span>12 Dry-Erase Whiteboards</div>
            <div class="box-item-desc">Enough boards for 2-player duels all the way up to full 12-person holiday crowds — wipe clean and replay in seconds.</div>
          </div>
          <div class="box-item">
            <div class="box-item-title"><span class="box-dot" style="background:#E11D48"></span>Colored Whiteboard Markers</div>
            <div class="box-item-desc">Double as team badges, drawing colors (essential for Fake Artist!), and match your player colors in the app.</div>
          </div>
          <div class="box-item">
            <div class="box-item-title"><span class="box-dot" style="background:#059669"></span>${totalGames} Cardstock Rule Cards</div>
            <div class="box-item-desc">Poster art on the front to pass around when picking a game; crisp rules &amp; a direct-launch QR code on the back.</div>
          </div>
          <div class="box-item">
            <div class="box-item-title"><span class="box-dot" style="background:#D97706"></span>Mightboard Companion App</div>
            <div class="box-item-desc">Instant word &amp; prompt decks, Pass-the-Phone secret roles, Wavelength dial, sound timers, and a 12-player scorekeeper.</div>
          </div>
        </div>
      </div>

      <div>
        <div class="guide-page-kicker" style="margin-bottom:6px;">Quick-Pick Game Night Selector</div>
        <div class="quickpick-grid">
          <div class="quickpick-card">
            <div class="quickpick-title" style="color:#2563EB;">Great with 2 Players</div>
            <div class="quickpick-games">${fmtList(smallGroup.length ? smallGroup : games.filter((g) => (g.minPlayers ?? 3) <= 3).slice(0, 6))}</div>
          </div>
          <div class="quickpick-card">
            <div class="quickpick-title" style="color:#E11D48;">Full 12-Whiteboard Crowds</div>
            <div class="quickpick-games">${fmtList(bigParty.length ? bigParty : games.filter((g) => (g.maxPlayers ?? 8) >= 8).slice(0, 6))}</div>
          </div>
          <div class="quickpick-card">
            <div class="quickpick-title" style="color:#D97706;">Drawing, Bluffing &amp; Big Laughs</div>
            <div class="quickpick-games">${fmtList(drawingOrCreative)}</div>
          </div>
          <div class="quickpick-card">
            <div class="quickpick-title" style="color:#059669;">Hidden Roles, Co-op &amp; Teams</div>
            <div class="quickpick-games">${fmtList(coopOrTeams)}</div>
          </div>
        </div>
      </div>

      <footer class="guide-footer">
        <span>Mightboard Games · ${APP_DISPLAY_URL}</span>
        <span>Christmas Edition</span>
      </footer>
    </section>

    <!-- PAGE 3: COMPLETE GAME DIRECTORY -->
    <section class="guide-page guide-interior">
      <header class="guide-top-bar">
        <div>
          <div class="guide-page-kicker">Mightboard Games · At-a-Glance Index</div>
          <h2 class="guide-page-title">Complete ${totalGames}-Game Directory</h2>
        </div>
        <div class="guide-page-num">Page 3 of 4</div>
      </header>

      ${
        totalGames > 22
          ? (() => {
              const splitIdx = Math.ceil(games.length / 2);
              const leftGames = games.slice(0, splitIdx);
              const rightGames = games.slice(splitIdx);
              const renderColTable = (list, includeBonusRow = false) => `
                <table class="directory-col-table">
                  <thead>
                    <tr>
                      <th style="width:26px;">#</th>
                      <th>Game &amp; Hook</th>
                      <th style="width:52px;text-align:right;">Size</th>
                      <th style="width:62px;text-align:right;">Mode</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${list
                      .map(
                        (g) => `
                      <tr>
                        <td><span class="dir-num" style="background:${escapeHtml(g.accentColor || '#2563EB')}">${padNum(g.number)}</span></td>
                        <td>
                          <span class="dir-title">${escapeHtml(g.title)}</span>
                          <span class="dir-tag">${escapeHtml(g.tagline)}</span>
                        </td>
                        <td class="dir-meta-stack"><strong>${escapeHtml(g.players)}</strong>${escapeHtml(g.playTime.replace(' min', 'm'))}</td>
                        <td style="text-align:right;"><span class="dir-mode-mini">${escapeHtml(g.hasCoopMode && g.mode !== 'Cooperative' ? `${g.mode}+` : g.mode)}</span></td>
                      </tr>`
                      )
                      .join('')}
                    ${
                      includeBonusRow
                        ? `
                      <tr>
                        <td><span class="dir-num" style="background:#047857">★</span></td>
                        <td>
                          <span class="dir-title">Party Toolkit &amp; Live Sync</span>
                          <span class="dir-tag">Bonus card #34 — QR install, timers &amp; house tips</span>
                        </td>
                        <td class="dir-meta-stack"><strong>1–12+</strong>Any</td>
                        <td style="text-align:right;"><span class="dir-mode-mini">Bonus</span></td>
                      </tr>`
                        : ''
                    }
                  </tbody>
                </table>`;
              return `<div class="directory-2col">${renderColTable(leftGames, false)}${renderColTable(rightGames, games.length % 2 === 1)}</div>`;
            })()
          : `
      <table class="${tableClass}">
        <thead>
          <tr>
            <th style="width:34px;">#</th>
            <th>Game &amp; Hook</th>
            <th style="width:58px;">Players</th>
            <th style="width:68px;">Time</th>
            <th style="width:84px;">Mode</th>
            <th style="width:162px;">Whiteboards</th>
          </tr>
        </thead>
        <tbody>
          ${games
            .map(
              (g) => `
            <tr>
              <td><span class="dir-num" style="background:${escapeHtml(g.accentColor || '#2563EB')}">${padNum(g.number)}</span></td>
              <td>
                <span class="dir-title">${escapeHtml(g.title)}</span>
                <span class="dir-tag">${escapeHtml(g.tagline)}</span>
              </td>
              <td><strong>${escapeHtml(g.players)}</strong></td>
              <td>${escapeHtml(g.playTime)}</td>
              <td><span class="dir-mode-chip">${escapeHtml(g.mode)}</span></td>
              <td><span class="dir-wb">${escapeHtml(shortBoards(g.supplies?.whiteboards))}</span></td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>`
      }

      <footer class="guide-footer">
        <span>Mightboard Games · ${APP_DISPLAY_URL} · Flip any card and scan its QR code to play!</span>
        <span>${totalGames} Games Total</span>
      </footer>
    </section>

    <!-- PAGE 4: CARDSTOCK PRINTING & CUTTING GUIDE -->
    <section class="guide-page guide-interior">
      <header class="guide-top-bar">
        <div>
          <div class="guide-page-kicker">Mightboard Games · Print Production Guide</div>
          <h2 class="guide-page-title">Cardstock Printing &amp; Cutting Guide</h2>
        </div>
        <div class="guide-page-num">Page 4 of 4</div>
      </header>

      <div class="spec-grid">
        <div class="spec-card" style="--spec-accent:#B91C1C;">
          <h4>1. Recommended Cardstock</h4>
          <ul>
            <li><strong>Size:</strong> US Letter (8.5" × 11")</li>
            <li><strong>Weight:</strong> 80–110 lb Cover (216–300 gsm)</li>
            <li><strong>Finish:</strong> Smooth Matte or Satin Warm/Bright White (avoids glare under dining-room lights)</li>
          </ul>
        </div>
        <div class="spec-card" style="--spec-accent:#2563EB;">
          <h4>2. Printer Settings (2-Up Deck)</h4>
          <ul>
            <li><strong>Scale:</strong> <strong>Actual Size / 100%</strong> (never "Fit to Page")</li>
            <li><strong>Orientation:</strong> Landscape (11" × 8.5")</li>
            <li><strong>Two-Sided:</strong> <strong>Flip on Short Edge</strong></li>
            <li><strong>Quality:</strong> High / Best + Cardstock paper type</li>
          </ul>
        </div>
        <div class="spec-card" style="--spec-accent:#059669;">
          <h4>3. Single-Cut Trimming</h4>
          <ul>
            <li>Print 1 test sheet first to verify duplex alignment.</li>
            <li>Place printed sheet face-down (rules up) on a paper trimmer.</li>
            <li>Make <strong>one straight cut at 5.5"</strong> along the dashed center line to yield two 5.5" × 8.5" cards!</li>
          </ul>
        </div>
      </div>

      <div class="diagram-panel">
        <div class="diagram-panel-title">Duplex Alignment &amp; Single-Cut Geometry (2-Up Half-Letter Deck)</div>
        ${renderDuplexDiagramSvg()}
      </div>

      <div>
        <div class="guide-page-kicker" style="margin-bottom:6px;">Included Print-Ready Files (in <code>print/</code>)</div>
        <div class="files-list">
          <div class="file-item">
            <div class="file-name">Melindas_Game_Cards_2Up_Duplex.pdf</div>
            <div class="file-desc"><strong>Primary Deck (Recommended):</strong> 8.5"×11" Landscape, 2 cards per sheet, Left/Right mirrored for <strong>Flip on Short Edge</strong>. Cut once at 5.5" for crisp 5.5"×8.5" cards.</div>
          </div>
          <div class="file-item">
            <div class="file-name">Melindas_Game_Cards_FullPage_8.5x11.pdf</div>
            <div class="file-desc"><strong>Large-Print Binder Edition:</strong> 8.5"×11" Portrait, 1 full card per sheet (zero cutting!). Print with <strong>Flip on Long Edge</strong> for sleeves or a coffee-table binder.</div>
          </div>
          <div class="file-item">
            <div class="file-name">Melindas_Gift_Cover_and_Printing_Guide.pdf</div>
            <div class="file-desc"><strong>This 4-Page Booklet:</strong> US Letter Portrait (2 double-sided sheets). Print with <strong>Flip on Long Edge</strong> and place on top of the gift box.</div>
          </div>
          <div class="file-item">
            <div class="file-name">individual/&lt;num&gt;_&lt;slug&gt;.pdf</div>
            <div class="file-desc"><strong>Single-Game Cards:</strong> Individual 2-page (5.5"×8.5" Front + Back) PDFs for reprinting a single favorite or sending to a local print shop.</div>
          </div>
        </div>
      </div>

      <div class="guide-p4-bottom">
        <div class="guide-p4-tip-body">
          <div class="box-item-title"><span class="box-dot" style="background:#D97706"></span>Pro Print-Shop &amp; Home-Printer Tip</div>
          <div class="box-item-desc">
            All card artwork extends edge-to-edge for true borderless printing at print shops, while every title, badge, QR code, and rule block sits safely inside a <strong>0.34" safe margin</strong> so home printers never clip a letter. Optional: round corners with a 5mm punch or sleeve in 5.5"×8.5" protectors.
          </div>
        </div>
        <div class="guide-p4-qr-side">
          <div class="guide-p4-qr" data-qr-url="${APP_BASE_URL}">
            ${renderQrSvg(APP_BASE_URL)}
          </div>
          <div class="guide-p4-qr-meta">
            <div class="guide-p4-qr-lbl">Quick-Start App</div>
            <div class="guide-p4-qr-url">${APP_DISPLAY_URL}</div>
            <div class="guide-p4-qr-sub">Scan to launch &amp; install offline on any phone.</div>
          </div>
        </div>
      </div>

      <footer class="guide-footer">
        <span>Mightboard Games · ${APP_DISPLAY_URL} · 300-DPI vector PDF</span>
        <span>Page 4 of 4</span>
      </footer>
    </section>
  `;

  return wrapHtml(
    'Mightboard Games — Gift Cover & Printing Guide',
    `@page { size: 8.5in 11in; margin: 0; }`,
    pages
  );
}
