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
      overview: 'A quick cheat sheet for the phone app.',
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
        'Co-op mode: Many games have a Co-op toggle if you’d rather play on the same team.',
      ],
      appCompanionTip: 'Scan to open all 33 games.',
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
   3-PAGE GIFT COVER & GAME DIRECTORY (8.5in x 11in)
   ============================================================ */

export function renderGiftGuideDocument(games, coverArtDataUri) {
  const totalGames = games.length;
  const coverMarkup = coverArtDataUri
    ? `<img src="${coverArtDataUri}" alt="Merry Christmas Melinda cover artwork" />`
    : renderGiftCoverFallbackSvg();

  // Compute representative Quick-Pick buckets across the catalog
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
      : 'All games in your stack!';

  // Dynamic compact row sizing if catalog has 12+ games so Page 3 fits cleanly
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
          <h1 class="cover-title">Mightboard Games</h1>
          <p class="cover-subtitle">
            Whiteboards, markers, and ${totalGames} games to play together.
          </p>
        </div>
      </div>
    </section>

    <!-- PAGE 2: NOTE, APP QR CODE & WHERE TO START -->
    <section class="guide-page guide-interior guide-welcome-page">
      <header class="guide-top-bar">
        <div>
          <div class="guide-page-kicker">Mightboard Games</div>
          <h2 class="guide-page-title">Merry Christmas, Melinda!</h2>
        </div>
        <div class="guide-page-num">Page 2 of 3</div>
      </header>

      <div class="letter-card">
        <p>
          Made a stack of whiteboard games for you! Pick a card, hand out the markers, and scan the
          back if a game uses prompts, timers, or secret words on your phone.
        </p>
        <div class="letter-sign">Can’t wait to play these with you!</div>
      </div>

      <div class="guide-app-card">
        <div class="guide-app-qr" data-qr-url="${APP_BASE_URL}">
          ${renderQrSvg(APP_BASE_URL)}
        </div>
        <div class="guide-app-info">
          <div class="guide-app-title">The Phone App</div>
          <div class="guide-app-url-pill">${APP_DISPLAY_URL}</div>
          <p class="guide-app-tip">
            Scan to open all ${totalGames} games on your phone, or scan the back of any card to jump right in.
            (Add it to your home screen to use it offline.)
          </p>
        </div>
      </div>

      <div>
        <div class="guide-page-kicker" style="margin-bottom:8px;">Where to Start</div>
        <div class="quickpick-grid">
          <div class="quickpick-card">
            <div class="quickpick-title" style="color:#2563EB;">Just 2 Players</div>
            <div class="quickpick-games">${fmtList(smallGroup.length ? smallGroup : games.filter((g) => (g.minPlayers ?? 3) <= 3).slice(0, 6))}</div>
          </div>
          <div class="quickpick-card">
            <div class="quickpick-title" style="color:#E11D48;">Big Crowd</div>
            <div class="quickpick-games">${fmtList(bigParty.length ? bigParty : games.filter((g) => (g.maxPlayers ?? 8) >= 8).slice(0, 6))}</div>
          </div>
          <div class="quickpick-card">
            <div class="quickpick-title" style="color:#D97706;">Drawing &amp; Laughs</div>
            <div class="quickpick-games">${fmtList(drawingOrCreative)}</div>
          </div>
          <div class="quickpick-card">
            <div class="quickpick-title" style="color:#059669;">Co-op &amp; Teams</div>
            <div class="quickpick-games">${fmtList(coopOrTeams)}</div>
          </div>
        </div>
      </div>

      <footer class="guide-footer">
        <span>Mightboard Games · ${APP_DISPLAY_URL}</span>
        <span>Page 2 of 3</span>
      </footer>
    </section>

    <!-- PAGE 3: COMPLETE GAME DIRECTORY -->
    <section class="guide-page guide-interior">
      <header class="guide-top-bar">
        <div>
          <div class="guide-page-kicker">Mightboard Games</div>
          <h2 class="guide-page-title">All ${totalGames} Games</h2>
        </div>
        <div class="guide-page-num">Page 3 of 3</div>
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
                      <th>Game</th>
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
                          <span class="dir-title">Phone App &amp; Tools</span>
                          <span class="dir-tag">Bonus card — QR link, dice, timer &amp; live table</span>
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
            <th>Game</th>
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
        <span>Mightboard Games · ${APP_DISPLAY_URL}</span>
        <span>${totalGames} Games</span>
      </footer>
    </section>
  `;

  return wrapHtml(
    'Mightboard Games — Cover & Game Directory',
    `@page { size: 8.5in 11in; margin: 0; }`,
    pages
  );
}
