import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let cachedFontCss = null;

export function getEmbeddedFontCss() {
  if (cachedFontCss !== null) return cachedFontCss;
  const fontsDir = path.join(__dirname, 'fonts');
  const cssPath = path.join(fontsDir, 'fonts.css');
  let css = fs.readFileSync(cssPath, 'utf8');
  css = css.replace(/url\(\.\/fonts\/([^)]+\.woff2)\)/g, (_, filename) => {
    const buf = fs.readFileSync(path.join(fontsDir, filename));
    return `url(data:font/woff2;base64,${buf.toString('base64')})`;
  });
  cachedFontCss = css;
  return cachedFontCss;
}

export function getBasePrintCss() {
  return `
${getEmbeddedFontCss()}

*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}

:root {
  --paper: #FCF9F2;
  --paper-warm: #F5EFE3;
  --paper-card: #FFFFFF;
  --ink: #1B202C;
  --ink-secondary: #3E475B;
  --ink-muted: #666F82;
  --hairline: #E0D8C9;
  --cut-line: #CFC9BC;
  --font-display: 'Playfair Display', Georgia, 'Times New Roman', serif;
  --font-sans: 'Plus Jakarta Sans', 'Noto Sans', -apple-system, BlinkMacSystemFont, sans-serif;
}

html, body {
  margin: 0;
  padding: 0;
  background: #FFFFFF;
  color: var(--ink);
  font-family: var(--font-sans);
  font-kerning: normal;
  text-rendering: geometricPrecision;
  -webkit-font-smoothing: antialiased;
}

/* ============================================================
   SHEET & PAGE GEOMETRY
   ============================================================ */

.sheet {
  position: relative;
  overflow: hidden;
  page-break-after: always;
  break-after: page;
  background: var(--paper);
}

.sheet:last-child {
  page-break-after: auto;
  break-after: auto;
}

/* 2-Up US Letter Landscape: 11in x 8.5in -> two 5.5in x 8.5in portrait cards */
.sheet-2up {
  width: 11in;
  height: 8.5in;
  display: flex;
  flex-direction: row;
}

.sheet-2up .card-slot {
  width: 5.5in;
  height: 8.5in;
  position: relative;
  overflow: hidden;
  flex: 0 0 5.5in;
}

/* Native Half-Letter Individual Card: 5.5in x 8.5in */
.sheet-half {
  width: 5.5in;
  height: 8.5in;
}

/* Full-Page US Letter Portrait: 8.5in x 11in */
.sheet-fullpage {
  width: 8.5in;
  height: 11in;
}

/* ============================================================
   CUT & TRIM REGISTRATION MARKS (2-UP ONLY)
   ============================================================ */

.trim-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 40;
}

.trim-tick-top,
.trim-tick-bottom {
  position: absolute;
  left: 5.5in;
  width: 1px;
  height: 0.17in;
  transform: translateX(-0.5px);
}

.trim-tick-top {
  top: 0;
  background: rgba(27, 32, 44, 0.55);
  box-shadow: -1px 0 0 rgba(255, 255, 255, 0.78), 1px 0 0 rgba(255, 255, 255, 0.78);
}

.trim-tick-bottom {
  bottom: 0;
  background: rgba(27, 32, 44, 0.55);
  box-shadow: -1px 0 0 rgba(255, 255, 255, 0.78), 1px 0 0 rgba(255, 255, 255, 0.78);
}

.sheet-2up-back .trim-center-dashed {
  position: absolute;
  left: 5.5in;
  top: 0.16in;
  bottom: 0.16in;
  width: 0;
  border-left: 0.75pt dashed #CFC9BC;
  transform: translateX(-0.375pt);
}

.sheet-2up-back .trim-scissor-badge {
  position: absolute;
  left: 5.5in;
  top: 0.08in;
  transform: translateX(-50%);
  background: var(--paper);
  padding: 0 3px;
  color: #9A9386;
  display: flex;
  align-items: center;
  justify-content: center;
}

.corner-mark {
  position: absolute;
  width: 0.12in;
  height: 0.12in;
  border-color: #D9D3C7;
  border-style: solid;
  border-width: 0;
}
.corner-tl { top: 0.10in; left: 0.10in; border-top-width: 0.6pt; border-left-width: 0.6pt; }
.corner-tr { top: 0.10in; right: 0.10in; border-top-width: 0.6pt; border-right-width: 0.6pt; }
.corner-bl { bottom: 0.10in; left: 0.10in; border-bottom-width: 0.6pt; border-left-width: 0.6pt; }
.corner-br { bottom: 0.10in; right: 0.10in; border-bottom-width: 0.6pt; border-right-width: 0.6pt; }

/* ============================================================
   CARD FRONT (5.5in x 8.5in default, scales cleanly to 8.5x11)
   ============================================================ */

.card-front {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--paper-warm);
  font-family: var(--font-sans);
}

.card-front-art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.card-front-art img,
.card-front-art svg {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
  display: block;
}

/* Tactile double-rule archival poster frame inside safe area */
.card-front-frame {
  position: absolute;
  inset: 0.20in;
  border: 1pt solid rgba(255, 255, 255, 0.56);
  border-radius: 12px;
  pointer-events: none;
  z-index: 5;
}

.card-front-frame::after {
  content: '';
  position: absolute;
  inset: 3.5px;
  border: 0.5pt dashed rgba(255, 255, 255, 0.34);
  border-radius: 9px;
}

.card-front-top {
  position: absolute;
  top: 0.32in;
  left: 0.32in;
  right: 0.32in;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  z-index: 10;
}

.front-num-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(253, 250, 244, 0.97);
  border: 1.5px solid var(--ink);
  border-radius: 999px;
  padding: 4.5px 11px 4.5px 7px;
  box-shadow: 2.5px 2.5px 0 rgba(27, 32, 44, 0.26);
}

.front-num-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.45);
  flex-shrink: 0;
}

.front-num-text {
  font-size: 9.5pt;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

/* Playful Vibe Stamp Chip on Card Front */
.front-vibe-stamp {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: rgba(253, 250, 244, 0.96);
  border: 1.5px solid var(--accent-ink);
  border-radius: 8px;
  padding: 4.5px 10px;
  font-size: 7.3pt;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--accent-ink);
  box-shadow: 2.5px 2.5px 0 rgba(27, 32, 44, 0.22);
  transform: rotate(-1.2deg);
}

.front-vibe-star {
  color: var(--secondary);
  font-size: 8pt;
  line-height: 1;
}

/* Bottom Editorial Nameplate Placard — Tactile Risograph Game Label */
.card-front-placard {
  position: absolute;
  left: 0.32in;
  right: 0.32in;
  bottom: 0.32in;
  background: var(--paper-tint, rgba(253, 250, 244, 0.98));
  border-radius: 13px;
  border: 1.5px solid rgba(27, 32, 44, 0.82);
  box-shadow: 4px 4px 0 rgba(27, 32, 44, 0.24), 0 12px 26px rgba(15, 23, 42, 0.22);
  overflow: hidden;
  z-index: 10;
}

/* Dual-tone tabletop ribbon stripe */
.placard-stripe {
  height: 6.5px;
  width: 100%;
  background: linear-gradient(90deg, var(--accent) 0%, var(--accent) 68%, var(--secondary) 68%, var(--secondary) 100%);
}

.card-front.style-stamp .placard-stripe {
  background: repeating-linear-gradient(
    -45deg,
    var(--accent),
    var(--accent) 10px,
    var(--secondary) 10px,
    var(--secondary) 15px
  );
}

.card-front.style-notebook .placard-stripe {
  height: 6px;
  background: linear-gradient(90deg, var(--accent) 0%, var(--secondary) 100%);
}

.placard-body {
  position: relative;
  padding: 12px 15px 11px 15px;
}

.placard-kicker-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 3px;
}

.placard-cat-text {
  font-size: 6.8pt;
  font-weight: 800;
  letter-spacing: 0.11em;
  text-transform: uppercase;
  color: var(--accent-ink);
}

.placard-dots {
  display: inline-flex;
  align-items: center;
  gap: 3.5px;
}

.placard-dots span {
  width: 5.5px;
  height: 5.5px;
  border-radius: 50%;
}

.placard-title {
  font-family: var(--font-display);
  font-size: 22pt;
  font-weight: 800;
  line-height: 1.06;
  letter-spacing: -0.015em;
  font-variant-numeric: lining-nums;
  color: var(--ink);
  margin-bottom: 4px;
  text-wrap: balance;
}

.placard-title.title-long {
  font-size: 18pt;
}

.placard-tagline {
  font-size: 9pt;
  font-weight: 500;
  color: var(--ink-secondary);
  line-height: 1.32;
  margin-bottom: 9px;
  text-wrap: balance;
}

.placard-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px dashed var(--accent-border);
}

.placard-meta-left {
  display: flex;
  align-items: center;
  gap: 7.5px;
  flex-wrap: wrap;
}

.placard-meta-right {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 3.5px;
  font-size: 7.9pt;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
}

.meta-item svg {
  width: 11.5px;
  height: 11.5px;
  color: var(--accent-ink);
  flex-shrink: 0;
}

.meta-mode-pill {
  display: inline-flex;
  align-items: center;
  gap: 3.5px;
  padding: 3.5px 8.5px;
  border-radius: 999px;
  background: var(--accent);
  color: #FFFFFF;
  font-size: 7pt;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  white-space: nowrap;
}

.meta-coop-pill {
  display: inline-flex;
  align-items: center;
  gap: 2.5px;
  padding: 3px 7px;
  border-radius: 999px;
  background: #ECFDF5;
  border: 1px solid #34D399;
  color: #065F46;
  font-size: 6.6pt;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
}

/* Full-Page 8.5in x 11in Card Front scaling (0.50" matted print border) */
.mode-fullpage .sheet-fullpage { background: #FFFFFF; }
.mode-fullpage .card-front { background: #FFFFFF; }
.mode-fullpage .card-front-art {
  inset: 0.48in;
  width: auto;
  height: auto;
  border-radius: 18px;
  overflow: hidden;
  border: 1.5px solid rgba(27, 32, 44, 0.22);
}
.mode-fullpage .card-front-art img,
.mode-fullpage .card-front-art svg {
  object-position: center center;
}
.mode-fullpage .card-front-frame {
  inset: 0.62in;
  border: 1.25pt solid rgba(255, 255, 255, 0.56);
  border-radius: 13px;
}
.mode-fullpage .card-front-top { top: 0.76in; left: 0.76in; right: 0.76in; }
.mode-fullpage .front-num-badge { padding: 7px 15px 7px 10px; gap: 8px; }
.mode-fullpage .front-num-dot { width: 13px; height: 13px; }
.mode-fullpage .front-num-text { font-size: 13pt; }
.mode-fullpage .front-vibe-stamp { padding: 6.5px 14px; font-size: 9.8pt; border-radius: 10px; }
.mode-fullpage .front-vibe-star { font-size: 11pt; }
.mode-fullpage .card-front-placard { left: 0.76in; right: 0.76in; bottom: 0.76in; border-radius: 16px; box-shadow: 6px 6px 0 rgba(27, 32, 44, 0.22), 0 14px 32px rgba(15, 23, 42, 0.22); }
.mode-fullpage .placard-stripe { height: 8.5px; }
.mode-fullpage .placard-body { padding: 17px 22px 15px 22px; }
.mode-fullpage .placard-cat-text { font-size: 9pt; }
.mode-fullpage .placard-dots span { width: 7.5px; height: 7.5px; }
.mode-fullpage .placard-title { font-size: 29.5pt; margin-bottom: 5px; }
.mode-fullpage .placard-title.title-long { font-size: 24pt; }
.mode-fullpage .placard-tagline { font-size: 12pt; margin-bottom: 12px; }
.mode-fullpage .placard-meta { padding-top: 11px; }
.mode-fullpage .placard-meta-left { gap: 14px; }
.mode-fullpage .placard-meta-right { gap: 6px; }
.mode-fullpage .meta-item { font-size: 10.6pt; gap: 5.5px; }
.mode-fullpage .meta-item svg { width: 15.5px; height: 15.5px; }
.mode-fullpage .meta-mode-pill { font-size: 9.4pt; padding: 5px 13px; }
.mode-fullpage .meta-coop-pill { font-size: 8.8pt; padding: 4.5px 10px; }

/* ============================================================
   CARD BACK (5.5in x 8.5in default + auto-fit density tiers)
   ============================================================ */

.card-back {
  position: relative;
  width: 100%;
  height: 100%;
  background: var(--paper-tint, var(--paper));
  padding: 0.23in 0.29in 0.21in 0.29in;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--ink);
  /* Density variables (normal tier default — legible >= 9.2pt body) */
  --cb-title-size: 16pt;
  --cb-body-size: 9.25pt;
  --cb-line-height: 1.32;
  --cb-sec-gap: 7px;
  --cb-item-gap: 3.5px;
  --cb-label-size: 7.5pt;
  --cb-hero-pad: 6.5px 9px;
  --cb-box-pad: 6px 9px;
  --cb-header-mb: 5.5px;
  --cb-glance-mb: 6.5px;
  --cb-glance-pad: 4.5px 7px;
  --cb-illo-w: 1.72in;
  --cb-illo-h: 0.74in;
  --cb-ref-size: 8.5pt;
}

.card-back.density-compact {
  padding: 0.21in 0.27in 0.19in 0.27in;
  --cb-title-size: 15pt;
  --cb-body-size: 8.65pt;
  --cb-line-height: 1.27;
  --cb-sec-gap: 5.2px;
  --cb-item-gap: 2.5px;
  --cb-label-size: 7.1pt;
  --cb-hero-pad: 5.5px 8px;
  --cb-box-pad: 5px 8px;
  --cb-header-mb: 4.5px;
  --cb-glance-mb: 5px;
  --cb-glance-pad: 4px 6px;
  --cb-illo-w: 1.56in;
  --cb-illo-h: 0.67in;
}

.card-back.density-tight {
  padding: 0.19in 0.25in 0.18in 0.25in;
  --cb-title-size: 14pt;
  --cb-body-size: 8.2pt;
  --cb-line-height: 1.22;
  --cb-sec-gap: 3.8px;
  --cb-item-gap: 1.8px;
  --cb-label-size: 6.8pt;
  --cb-hero-pad: 4.5px 7px;
  --cb-box-pad: 4px 7px;
  --cb-header-mb: 3.5px;
  --cb-glance-mb: 4px;
  --cb-glance-pad: 3.2px 5.5px;
  --cb-illo-w: 1.44in;
  --cb-illo-h: 0.62in;
}

/* Full-Page 8.5in x 11in Card Back scaling (True Tabletop Reference Sheet) */
.mode-fullpage .card-back {
  background: var(--paper-tint, var(--paper));
  padding: 0.35in 0.44in 0.33in 0.44in;
  --cb-title-size: 20.5pt;
  --cb-body-size: 9.85pt;
  --cb-line-height: 1.30;
  --cb-sec-gap: 7px;
  --cb-item-gap: 3.4px;
  --cb-label-size: 8.1pt;
  --cb-hero-pad: 7px 11px;
  --cb-box-pad: 6.5px 10.5px;
  --cb-header-mb: 6.5px;
  --cb-glance-mb: 7px;
  --cb-glance-pad: 5.5px 9.5px;
  --cb-illo-w: 2.25in;
  --cb-illo-h: 0.94in;
  --cb-ref-size: 8.4pt;
}

.mode-fullpage .card-back.density-compact {
  padding: 0.35in 0.44in 0.33in 0.44in;
  --cb-title-size: 19.5pt;
  --cb-body-size: 9.4pt;
  --cb-line-height: 1.27;
  --cb-sec-gap: 6.5px;
  --cb-item-gap: 3px;
  --cb-label-size: 7.8pt;
  --cb-hero-pad: 6.5px 10px;
  --cb-box-pad: 6px 10px;
  --cb-header-mb: 6px;
  --cb-glance-mb: 6.5px;
  --cb-glance-pad: 5.5px 8.5px;
  --cb-illo-w: 2.10in;
  --cb-illo-h: 0.90in;
  --cb-ref-size: 8.0pt;
}

.mode-fullpage .card-back.density-tight {
  padding: 0.32in 0.42in 0.30in 0.42in;
  --cb-title-size: 18pt;
  --cb-body-size: 8.8pt;
  --cb-line-height: 1.22;
  --cb-sec-gap: 5px;
  --cb-item-gap: 2.2px;
  --cb-label-size: 7.4pt;
  --cb-hero-pad: 5.5px 9px;
  --cb-box-pad: 5px 8.5px;
  --cb-header-mb: 4.5px;
  --cb-glance-mb: 5px;
  --cb-glance-pad: 4.5px 7.5px;
  --cb-illo-w: 1.88in;
  --cb-illo-h: 0.80in;
  --cb-ref-size: 7.5pt;
}

.mode-fullpage .card-back.density-tight .step-detail {
  display: none;
}

/* Subtle print-safe per-game vector motif background layer */
.card-back-pattern {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
}

.card-back-pattern svg {
  width: 100%;
  height: 100%;
  display: block;
}

/* Delicate inner tabletop border frame */
.card-back-border-frame {
  position: absolute;
  inset: 0.14in;
  border: 0.75pt solid var(--accent-border);
  border-radius: 10px;
  pointer-events: none;
  z-index: 1;
  opacity: 0.78;
}

.mode-fullpage .card-back-border-frame {
  inset: 0.28in;
  border-width: 1pt;
  border-radius: 14px;
}

/* All foreground content sits cleanly above pattern */
.card-back > :not(.card-back-pattern):not(.card-back-border-frame) {
  position: relative;
  z-index: 2;
}

/* ============================================================
   UNIFIED CARD BACK LANDMARKS (Per-game palette, motif & vibe preserved)
   ============================================================ */

/* Top decorative bar (unified presence across all styles) */
.back-accent-bar {
  height: 5px;
  width: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--accent) 0%, var(--accent) 72%, var(--secondary) 72%, var(--secondary) 100%);
  margin-bottom: var(--cb-header-mb);
  flex-shrink: 0;
}

.card-back.style-stamp .back-accent-bar {
  background: repeating-linear-gradient(
    -45deg,
    var(--accent),
    var(--accent) 8px,
    var(--secondary) 8px,
    var(--secondary) 13px
  );
}

.card-back.style-notebook .back-accent-bar {
  background: linear-gradient(90deg, var(--accent) 0%, var(--secondary) 60%, var(--accent-border) 100%);
}

.mode-fullpage .back-accent-bar {
  height: 6.5px;
}

/* Unified Header Geometry */
.back-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: var(--cb-header-mb);
  flex-shrink: 0;
}

.back-header-left {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.back-num-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--accent);
  color: #FFFFFF;
  font-size: 7.6pt;
  font-weight: 800;
  letter-spacing: 0.03em;
  padding: 2.5px 7px;
  border-radius: 6px;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
  box-shadow: 1.5px 1.5px 0 rgba(27, 32, 44, 0.2);
}

.mode-fullpage .back-num-pill {
  font-size: 10pt;
  padding: 3.5px 9.5px;
  border-radius: 8px;
}

.back-title {
  font-family: var(--font-display);
  font-size: var(--cb-title-size);
  font-weight: 800;
  line-height: 1.08;
  letter-spacing: -0.015em;
  font-variant-numeric: lining-nums;
  color: var(--ink);
}

.back-header-badges {
  display: flex;
  align-items: center;
  gap: 4.5px;
  flex-shrink: 0;
}

.back-vibe-pill {
  font-size: 6.6pt;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  padding: 2.5px 6.5px;
  border-radius: 6px;
  background: var(--secondary-soft);
  border: 1px solid var(--secondary-border);
  color: var(--secondary-ink);
  white-space: nowrap;
}

.card-back.style-stamp .back-vibe-pill {
  transform: rotate(-1.2deg);
  border-style: dashed;
}

.back-diff-pill {
  font-size: 6.6pt;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  padding: 2.5px 6.5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.88);
  border: 1px solid var(--hairline);
  color: var(--ink-secondary);
  flex-shrink: 0;
}

.mode-fullpage .back-vibe-pill,
.mode-fullpage .back-diff-pill {
  font-size: 8.2pt;
  padding: 3px 9.5px;
}

/* Tactile At-a-Glance Strip */
.back-glance {
  display: grid;
  grid-template-columns: 0.88fr 0.96fr 1.04fr 1.24fr;
  gap: 5px;
  background: rgba(255, 255, 255, 0.90);
  border: 1px solid var(--accent-border);
  border-radius: 8px;
  padding: var(--cb-glance-pad);
  margin-bottom: var(--cb-glance-mb);
  flex-shrink: 0;
  box-shadow: 0 1px 0 rgba(27, 32, 44, 0.04);
}

.glance-cell {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.glance-cell + .glance-cell {
  border-left: 1px dashed var(--hairline);
  padding-left: 6px;
}

.glance-k {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 6.5pt;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--accent-ink);
}

.glance-k svg {
  width: 9.5px;
  height: 9.5px;
  color: var(--accent);
  flex-shrink: 0;
}

.glance-v {
  font-size: 8.2pt;
  font-weight: 700;
  color: var(--ink);
  line-height: 1.18;
}

.mode-fullpage .glance-k { font-size: 7.5pt; gap: 4.5px; }
.mode-fullpage .glance-k svg { width: 11.5px; height: 11.5px; }
.mode-fullpage .glance-v { font-size: 9.4pt; }

/* Card Back Main Flow */
.back-flow {
  display: flex;
  flex-direction: column;
  gap: var(--cb-sec-gap);
  flex: 1 1 auto;
  min-height: 0;
}

/* ============================================================
   ILLUSTRATED "HOW IT PLAYS" HERO BOX (Overview + Bespoke SVG Diagram)
   ============================================================ */

.back-hero-box {
  display: flex;
  align-items: center;
  gap: 9px;
  background: rgba(255, 255, 255, 0.94);
  border: 1.2px solid var(--accent-border);
  border-left: 3.5px solid var(--accent);
  border-radius: 9px;
  padding: var(--cb-hero-pad);
  box-shadow: 2px 2px 0 var(--accent-soft);
}

.mode-fullpage .back-hero-box {
  gap: 14px;
  border-radius: 12px;
  border-left-width: 5px;
}

.back-hero-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2.5px;
}

.back-hero-label {
  font-size: 6.4pt;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--secondary-ink);
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.mode-fullpage .back-hero-label {
  font-size: 7.6pt;
}

.back-overview-text {
  font-size: var(--cb-body-size);
  line-height: var(--cb-line-height);
  color: var(--ink);
  font-weight: 500;
}

.back-mini-diagram {
  width: var(--cb-illo-w);
  height: var(--cb-illo-h);
  flex: 0 0 var(--cb-illo-w);
  background: var(--paper-tint, #FCF9F2);
  border: 1px solid var(--accent-border);
  border-radius: 7px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2px;
}

.back-mini-diagram svg {
  width: 100%;
  height: 100%;
  display: block;
}

/* ============================================================
   DISTINCT RULE SECTIONS (Setup Checklist, Play Steps, Scorepad)
   ============================================================ */

/* Setup Checklist Box */
.setup-card {
  background: rgba(255, 255, 255, 0.84);
  border: 1px dashed var(--accent-border);
  border-radius: 8px;
  padding: var(--cb-box-pad);
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.back-section {
  display: flex;
  flex-direction: column;
  gap: 3.5px;
}

.sec-heading {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: var(--cb-label-size);
  font-weight: 800;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--accent-ink);
}

.sec-icon-pill {
  width: 14px;
  height: 14px;
  border-radius: 4px;
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  color: var(--accent-ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.sec-icon-pill svg {
  width: 8.5px;
  height: 8.5px;
}

.mode-fullpage .sec-icon-pill {
  width: 19px;
  height: 19px;
  border-radius: 5px;
}

.mode-fullpage .sec-icon-pill svg {
  width: 11.5px;
  height: 11.5px;
}

.sec-heading::after {
  content: '';
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, var(--accent-border) 0%, rgba(224, 216, 201, 0.25) 100%);
}

/* Setup check-bullets */
.bullet-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--cb-item-gap);
}

.bullet-list li {
  position: relative;
  padding-left: 13px;
  font-size: var(--cb-body-size);
  line-height: var(--cb-line-height);
  color: var(--ink);
}

.bullet-list li::before {
  content: '';
  position: absolute;
  left: 2px;
  top: 0.44em;
  width: 5px;
  height: 5px;
  border-radius: 1.5px;
  transform: rotate(45deg);
  background: var(--accent);
}

.setup-card .bullet-list li::before {
  border-radius: 50%;
  transform: none;
  background: var(--secondary);
}

.mode-fullpage .bullet-list li { padding-left: 17px; }
.mode-fullpage .bullet-list li::before { width: 6.5px; height: 6.5px; left: 3px; }

/* Unified Solid Circular Numbered Step Markers */
.step-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--cb-item-gap);
}

.step-list li {
  display: flex;
  align-items: flex-start;
  gap: 6.5px;
  font-size: var(--cb-body-size);
  line-height: var(--cb-line-height);
  color: var(--ink);
}

.step-list li.step-group-row {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 1.5px;
  margin-bottom: -1px;
  font-size: calc(var(--cb-label-size) - 0.8pt);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--secondary-ink);
}

.step-list li.step-group-row::after {
  content: '';
  flex: 1;
  height: 1px;
  border-top: 1px dashed var(--secondary-border);
}

.step-num {
  width: 15.5px;
  height: 15.5px;
  border-radius: 50%;
  background: var(--accent);
  color: #FFFFFF;
  font-size: 7.2pt;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 1px;
  font-variant-numeric: tabular-nums;
  box-shadow: 1px 1px 0 var(--accent-border);
}

.mode-fullpage .step-num {
  width: 18px;
  height: 18px;
  font-size: 8.4pt;
  margin-top: 1px;
}

.step-text {
  flex: 1;
  min-width: 0;
}

.step-label {
  font-weight: 800;
  color: var(--accent-ink);
}

.step-detail {
  color: var(--ink-secondary);
  font-size: calc(var(--cb-body-size) - 0.8pt);
}

/* Compact High-Contrast Golden Rule / Watch Out Bar */
.golden-rule-bar {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  background: #FEF9E7;
  border: 1.1px solid #E5B94C;
  border-left: 3.5px solid #B45309;
  border-radius: 7px;
  padding: 4.5px 8px;
  font-size: calc(var(--cb-body-size) - 0.35pt);
  line-height: 1.25;
  color: var(--ink);
  box-shadow: 1.5px 1.5px 0 rgba(180, 83, 9, 0.10);
}

.golden-rule-tag {
  font-weight: 800;
  color: #92400E;
  white-space: nowrap;
  letter-spacing: 0.02em;
}

.golden-rule-body {
  flex: 1;
  min-width: 0;
}

.mode-fullpage .golden-rule-bar {
  padding: 5.5px 10px;
  border-left-width: 4.5px;
  border-radius: 8px;
}

/* Tactile Tabletop Scorepad / Sticky-Note Winning Box */
.scoring-box {
  position: relative;
  background: var(--secondary-soft, #FFF9EB);
  border: 1.2px solid var(--secondary-border, #E6D2A2);
  border-top: 3px solid var(--secondary, #D97706);
  border-radius: 8px;
  padding: var(--cb-box-pad);
  display: flex;
  flex-direction: column;
  gap: 3px;
  box-shadow: 2px 2px 0 rgba(27, 32, 44, 0.06);
}

.scoring-box .sec-heading {
  color: var(--secondary-ink, var(--accent-ink));
}

.scoring-box .sec-icon-pill {
  background: rgba(255, 255, 255, 0.85);
  border-color: var(--secondary-border);
  color: var(--secondary-ink);
}

.scoring-box .sec-heading::after {
  background: var(--secondary-border);
}

.scoring-box .bullet-list li::before {
  background: var(--secondary);
}

.scoring-box .bullet-list li.win-highlight {
  padding-left: 15px;
  font-weight: 600;
}

.scoring-box .bullet-list li.win-highlight::before {
  content: '★';
  width: auto;
  height: auto;
  background: none;
  transform: none;
  left: 0;
  top: 0;
  font-size: var(--cb-body-size);
  line-height: var(--cb-line-height);
  color: #B45309;
  font-weight: 800;
}

.scoring-box .bullet-list li.coop-highlight {
  background: rgba(255, 255, 255, 0.80);
  border: 1px solid #6EE7B7;
  border-left: 3px solid #059669;
  border-radius: 5px;
  padding: 2.5px 6.5px 2.5px 15px;
  margin-top: 1px;
}

.scoring-box .bullet-list li.coop-highlight::before {
  left: 5px;
  top: 0.62em;
  background: #059669;
}

/* ============================================================
   FULL-PAGE 8.5"x11" 2-COLUMN TABLETOP REFERENCE BAND
   ============================================================ */

.fp-ref-band {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 9px;
  margin-top: 1px;
}

.fp-ref-band.single-col {
  grid-template-columns: 1fr;
}

.fp-ref-card {
  background: rgba(255, 255, 255, 0.94);
  border: 1.1px solid var(--accent-border);
  border-radius: 9px;
  padding: 7px 10px;
  display: flex;
  flex-direction: column;
  gap: 4.5px;
  min-width: 0;
}

.fp-ref-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
  border-bottom: 1px dashed var(--hairline);
  padding-bottom: 3.5px;
}

.fp-ref-title {
  font-size: calc(var(--cb-label-size) - 0.4pt);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--accent-ink);
}

.fp-ref-sub {
  font-size: calc(var(--cb-ref-size) - 0.6pt);
  font-weight: 700;
  color: var(--ink-secondary);
  text-align: right;
  min-width: 0;
}

/* Worked Example lines with semantic status badges */
.fp-ex-lines {
  display: flex;
  flex-direction: column;
  gap: 3.5px;
}

.fp-ex-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 3px 6.5px;
  border-radius: 5.5px;
  border: 1px solid #E5DFD2;
  background: #FAF8F4;
  font-size: var(--cb-ref-size);
  line-height: 1.24;
  color: var(--ink);
}

.fp-ex-line.status-win {
  background: #ECFDF5;
  border-color: #6EE7B7;
}

.fp-ex-line.status-cancelled {
  background: #FEF2F2;
  border-color: #FCA5A5;
}

.fp-ex-line.status-cancelled .fp-ex-text {
  text-decoration: line-through;
  color: #7F1D1D;
  opacity: 0.85;
}

.fp-ex-line.status-warning {
  background: #FFFBEB;
  border-color: #FCD34D;
}

.fp-ex-line.status-callout {
  background: var(--accent-soft);
  border-color: var(--accent-border);
}

.fp-ex-copy {
  flex: 1;
  min-width: 0;
}

.fp-ex-label {
  font-weight: 800;
  color: var(--ink);
  margin-right: 4px;
}

.fp-ex-badge {
  font-size: calc(var(--cb-ref-size) - 1.2pt);
  font-weight: 800;
  padding: 1.5px 5.5px;
  border-radius: 999px;
  white-space: nowrap;
  flex-shrink: 0;
  background: #E2E8F0;
  color: #334155;
}

.fp-ex-line.status-win .fp-ex-badge {
  background: #059669;
  color: #FFFFFF;
}

.fp-ex-line.status-cancelled .fp-ex-badge {
  background: #DC2626;
  color: #FFFFFF;
}

.fp-ex-line.status-warning .fp-ex-badge {
  background: #D97706;
  color: #FFFFFF;
}

.fp-ex-line.status-callout .fp-ex-badge {
  background: var(--accent);
  color: #FFFFFF;
}

.fp-ex-takeaway {
  font-size: calc(var(--cb-ref-size) - 0.3pt);
  line-height: 1.26;
  color: var(--ink-secondary);
  border-top: 1px dotted var(--hairline);
  padding-top: 3.5px;
  font-style: italic;
}

/* Right Column Reference Blocks */
.fp-ref-block {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.fp-ref-block + .fp-ref-block {
  border-top: 1px dashed var(--hairline);
  padding-top: 4.5px;
}

.fp-subhead {
  font-size: calc(var(--cb-ref-size) - 0.8pt);
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--secondary-ink);
}

.fp-mini-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 2.2px;
}

.fp-mini-list li {
  position: relative;
  padding-left: 11px;
  font-size: var(--cb-ref-size);
  line-height: 1.24;
  color: var(--ink);
}

.fp-mini-list li::before {
  content: '•';
  position: absolute;
  left: 2px;
  color: var(--accent);
  font-weight: 800;
}

.fp-score-table {
  width: 100%;
  border-collapse: collapse;
  font-size: calc(var(--cb-ref-size) - 0.4pt);
}

.fp-score-table th {
  text-align: left;
  font-weight: 800;
  background: var(--accent-soft);
  color: var(--accent-ink);
  padding: 2.5px 5px;
  border-bottom: 1.2px solid var(--accent-border);
}

.fp-score-table td {
  padding: 2px 5px;
  border-bottom: 1px solid #EFEADF;
  color: var(--ink);
  line-height: 1.2;
}

.fp-score-table tbody tr:nth-child(even) td {
  background: rgba(245, 239, 227, 0.42);
}

.fp-score-table tbody tr:last-child td {
  border-bottom: none;
}

.fp-clue-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.fp-clue-col {
  border-radius: 5.5px;
  padding: 4px 6px;
  font-size: calc(var(--cb-ref-size) - 0.5pt);
  line-height: 1.22;
}

.fp-clue-col.is-allowed {
  background: #ECFDF5;
  border: 1px solid #A7F3D0;
}

.fp-clue-col.is-forbidden {
  background: #FEF2F2;
  border: 1px solid #FECACA;
}

.fp-clue-col-title {
  font-weight: 800;
  font-size: calc(var(--cb-ref-size) - 1pt);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-bottom: 2px;
}

.fp-clue-col.is-allowed .fp-clue-col-title { color: #065F46; }
.fp-clue-col.is-forbidden .fp-clue-col-title { color: #991B1B; }

.fp-clue-col ul {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 1.5px;
}

.fp-clue-col li {
  position: relative;
  padding-left: 9px;
}

.fp-clue-col.is-allowed li::before {
  content: '✓';
  position: absolute;
  left: 0;
  color: #059669;
  font-weight: 800;
}

.fp-clue-col.is-forbidden li::before {
  content: '✗';
  position: absolute;
  left: 0;
  color: #DC2626;
  font-weight: 800;
}

/* Companion App Footer Box — QR Geometry Preserved 100% */
.back-footer-wrap {
  margin-top: auto;
  padding-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex-shrink: 0;
}

.app-callout {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.94);
  border: 1.2px solid var(--accent-border);
  border-left: 3.5px solid var(--accent);
  border-radius: 9px;
  padding: 5.5px 7px 5.5px 8.5px;
}

.app-icon-badge {
  width: 21px;
  height: 21px;
  border-radius: 6px;
  background: var(--accent);
  color: #FFFFFF;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  align-self: flex-start;
  margin-top: 1px;
}

.app-icon-badge svg {
  width: 12.5px;
  height: 12.5px;
}

.mode-fullpage .app-callout {
  gap: 12px;
  padding: 9px 11px 9px 13px;
  border-radius: 11px;
  border-left-width: 5px;
}

.mode-fullpage .app-icon-badge {
  width: 30px;
  height: 30px;
  border-radius: 8px;
}
.mode-fullpage .app-icon-badge svg {
  width: 18px;
  height: 18px;
}

.app-callout-body {
  flex: 1;
  min-width: 0;
}

.app-callout-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 1.5px;
}

.app-callout-title {
  font-size: var(--cb-label-size);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--accent-ink);
}

.app-url-inline {
  font-family: ui-monospace, 'DejaVu Sans Mono', monospace;
  font-size: 6.4pt;
  font-weight: 700;
  color: var(--ink-secondary);
}

.mode-fullpage .app-url-inline {
  font-size: 8pt;
}

.app-callout-text {
  font-size: calc(var(--cb-body-size) - 0.5pt);
  line-height: 1.25;
  color: var(--ink);
  font-weight: 500;
}

/* Razor-sharp QR box with guaranteed pure #FFFFFF quiet zone */
.app-qr-box {
  width: 0.60in;
  height: 0.60in;
  flex: 0 0 0.60in;
  background: #FFFFFF;
  border: 1px solid rgba(31, 36, 48, 0.18);
  border-radius: 6px;
  padding: 2.5px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.app-qr-box svg {
  width: 100%;
  height: 100%;
  display: block;
}

.mode-fullpage .app-qr-box {
  width: 0.86in;
  height: 0.86in;
  flex: 0 0 0.86in;
  border-radius: 8px;
  padding: 3.5px;
}

.card-back.density-compact .app-qr-box,
.card-back.density-tight .app-qr-box {
  width: 0.56in;
  height: 0.56in;
  flex: 0 0 0.56in;
}

.back-micro-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 6pt;
  font-weight: 700;
  color: var(--ink-muted);
  letter-spacing: 0.04em;
  padding: 0 2px;
}

.back-micro-dots {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-right: 4px;
  vertical-align: middle;
}

.back-micro-dots span {
  width: 4.5px;
  height: 4.5px;
  border-radius: 50%;
  display: inline-block;
}

.mode-fullpage .back-micro-footer {
  font-size: 8.2pt;
}

/* Blank spacer slot for odd card counts in 2-up */
.card-blank {
  width: 100%;
  height: 100%;
  background: var(--paper);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #D4CEC2;
  font-size: 8pt;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

/* ============================================================
   GIFT COVER & GAME DIRECTORY (2-Page 8.5in x 11in Front/Back)
   ============================================================ */

.guide-page {
  width: 8.5in;
  height: 11in;
  position: relative;
  overflow: hidden;
  background: #FFFFFF;
  page-break-after: always;
  break-after: page;
  display: flex;
  flex-direction: column;
}

.guide-page:last-child {
  page-break-after: auto;
  break-after: auto;
}

/* Page 1: Festive Gift Cover (0.50" matted print border) */
.cover-page {
  padding: 0;
  background: #FCF9F2;
}

.cover-art-bg {
  position: absolute;
  inset: 0.46in;
  width: auto;
  height: auto;
  border-radius: 18px;
  overflow: hidden;
  border: 1.5px solid rgba(27, 32, 44, 0.22);
}

.cover-art-bg img,
.cover-art-bg svg {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center center;
  display: block;
}

.cover-inner-frame {
  position: absolute;
  inset: 0.60in;
  border: 1.5pt solid rgba(255, 255, 255, 0.62);
  border-radius: 13px;
  pointer-events: none;
  z-index: 4;
}

.cover-inner-frame::after {
  content: '';
  position: absolute;
  inset: 4px;
  border: 0.6pt dashed rgba(253, 230, 138, 0.52);
  border-radius: 10px;
}

.cover-ribbon-top {
  position: relative;
  z-index: 10;
  margin: 0.78in auto 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: rgba(253, 250, 244, 0.97);
  border: 1.5px solid #991B1B;
  border-radius: 999px;
  padding: 7.5px 20px;
  font-size: 9.2pt;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #991B1B;
  box-shadow: 3px 3px 0 rgba(27, 32, 44, 0.22), 0 8px 20px rgba(15, 23, 42, 0.16);
}

.cover-hero-card {
  position: relative;
  z-index: 10;
  margin: auto 0.78in 0.78in 0.78in;
  background: rgba(253, 250, 244, 0.98);
  border: 1.5px solid rgba(27, 32, 44, 0.85);
  border-radius: 16px;
  box-shadow: 6px 6px 0 rgba(27, 32, 44, 0.22), 0 18px 44px rgba(15, 23, 42, 0.22);
  overflow: hidden;
  text-align: center;
}

.cover-color-strip {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  height: 8px;
}

.cover-hero-body {
  padding: 20px 30px 18px 30px;
}

.cover-kicker {
  font-size: 8pt;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #047857;
  margin-bottom: 5px;
}

.cover-title {
  font-family: var(--font-display);
  font-size: 34pt;
  font-weight: 800;
  line-height: 1.06;
  letter-spacing: -0.015em;
  font-variant-numeric: lining-nums;
  color: var(--ink);
  margin-bottom: 6px;
}

.cover-subtitle {
  font-size: 12pt;
  line-height: 1.44;
  color: var(--ink-secondary);
  max-width: 5.2in;
  margin: 0 auto 10px auto;
  text-wrap: balance;
}

.cover-pill-row {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}

.cover-pill {
  font-size: 8pt;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 3.5px 10px;
  border-radius: 999px;
  background: #F5EFE3;
  border: 1px solid #DFD5C3;
  color: var(--ink);
}

/* Page 2 (Back): Warm Festive Gift Note, Companion QR & Color-Coded 33-Game Directory */
.guide-back-page {
  padding: 0.50in 0.54in 0.46in 0.54in;
  display: flex;
  flex-direction: column;
  gap: 14px;
  background: #FCF9F2;
}

.guide-back-pattern {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
}

.guide-back-pattern svg {
  width: 100%;
  height: 100%;
  display: block;
}

.guide-back-frame {
  position: absolute;
  inset: 0.28in;
  border: 1pt solid #E2D9C7;
  border-radius: 14px;
  pointer-events: none;
  z-index: 1;
}

.guide-back-page > :not(.guide-back-pattern):not(.guide-back-frame) {
  position: relative;
  z-index: 2;
}

.guide-top-bar {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding-bottom: 10px;
  border-bottom: 2px solid var(--ink);
}

.guide-page-kicker {
  font-size: 7.4pt;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #B91C1C;
  margin-bottom: 3px;
}

.guide-page-title {
  font-family: var(--font-display);
  font-size: 22.5pt;
  font-weight: 800;
  letter-spacing: -0.015em;
  font-variant-numeric: lining-nums;
  color: var(--ink);
  line-height: 1.06;
}

.guide-top-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  background: #FEF2F2;
  border: 1px solid #FECACA;
  color: #991B1B;
  font-size: 7.5pt;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.guide-intro-band {
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 16px;
}

.guide-note-col {
  flex: 1;
  min-width: 0;
  background: #FFFFFF;
  border: 1.2px solid #E2D8C5;
  border-left: 4px solid #B91C1C;
  border-radius: 10px;
  padding: 12px 15px;
  box-shadow: 2.5px 2.5px 0 rgba(185, 28, 28, 0.08);
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.guide-note-text {
  font-size: 9.8pt;
  line-height: 1.52;
  color: var(--ink);
  font-weight: 500;
}

.guide-note-sign {
  font-family: var(--font-display);
  font-style: italic;
  font-weight: 700;
  font-size: 11.5pt;
  color: #B91C1C;
  margin-top: 6px;
}

.guide-qr-lockup {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px 10px 12px;
  background: #FFFFFF;
  border: 1.2px solid #D1DFD8;
  border-top: 3.5px solid #047857;
  border-radius: 10px;
  box-shadow: 2.5px 2.5px 0 rgba(4, 120, 87, 0.08);
  flex-shrink: 0;
}

.guide-qr-box {
  width: 0.94in;
  height: 0.94in;
  flex: 0 0 0.94in;
  background: #FFFFFF;
  padding: 2px;
}

.guide-qr-box svg {
  width: 100%;
  height: 100%;
  display: block;
}

.guide-qr-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.guide-qr-label {
  font-size: 7.8pt;
  font-weight: 800;
  letter-spacing: 0.11em;
  text-transform: uppercase;
  color: #047857;
}

.guide-qr-sub {
  font-size: 7.4pt;
  color: var(--ink-secondary);
  line-height: 1.3;
  max-width: 1.4in;
}

.guide-qr-url {
  font-family: ui-monospace, 'DejaVu Sans Mono', monospace;
  font-size: 7.2pt;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
  margin-top: 2px;
}

.guide-directory-section {
  display: flex;
  flex-direction: column;
  gap: 9px;
  flex: 1 1 auto;
  min-height: 0;
  background: rgba(255, 255, 255, 0.88);
  border: 1.2px solid #E2D9C7;
  border-radius: 12px;
  padding: 13px 16px;
}

.guide-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.guide-section-label {
  font-size: 7.6pt;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ink);
}

.guide-rainbow-dots {
  display: inline-flex;
  gap: 4px;
}

.guide-rainbow-dots span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.dir-minimal-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  column-gap: 22px;
  align-items: start;
}

.dir-minimal-table {
  width: 100%;
  border-collapse: collapse;
}

.dir-minimal-table th {
  font-size: 6.4pt;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.10em;
  color: var(--ink-muted);
  padding: 0 3px 6px 3px;
  border-bottom: 1.5px solid var(--ink);
  text-align: left;
}

.dir-minimal-table td {
  padding: 8.6px 4px;
  border-bottom: 1px solid #EFEADF;
  vertical-align: middle;
  line-height: 1.22;
}

.dir-minimal-table tbody tr:nth-child(even) td {
  background: rgba(245, 239, 227, 0.36);
}

.dir-minimal-table tbody tr:last-child td {
  border-bottom: none;
}

.dir-minimal-table .col-num {
  width: 28px;
  font-size: 7.3pt;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--ink-muted);
  white-space: nowrap;
}

.dir-swatch {
  display: inline-block;
  width: 6.5px;
  height: 6.5px;
  border-radius: 50%;
  margin-right: 4px;
  vertical-align: middle;
}

.dir-minimal-table .col-game {
  font-size: 8.4pt;
  font-weight: 700;
  color: var(--ink);
  padding-right: 6px;
  white-space: nowrap;
}

.dir-minimal-table .col-players {
  width: 36px;
  text-align: right;
  font-size: 7.6pt;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ink-secondary);
  white-space: nowrap;
  padding-right: 8px;
}

.dir-minimal-table .col-mode {
  width: 74px;
  text-align: right;
  font-size: 7pt;
  font-weight: 700;
  color: var(--ink-muted);
  white-space: nowrap;
}

.dir-mode-coop {
  color: #047857;
  font-weight: 800;
}

.dir-mode-plus {
  color: #047857;
  font-weight: 800;
}

.dir-minimal-table th.col-players,
.dir-minimal-table th.col-mode {
  text-align: right;
}

.guide-legend-bar {
  margin-top: auto;
  padding: 5.5px 10px;
  background: #F6FBF8;
  border: 1px solid #CDE7DA;
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 7.2pt;
  font-weight: 600;
  color: var(--ink-secondary);
}

.guide-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}

.legend-dot-swatch {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: linear-gradient(135deg, #2563EB 0%, #E11D48 50%, #D97706 100%);
  display: inline-block;
}

.guide-directory-footer {
  padding-top: 7px;
  border-top: 1px dashed #DFD5C3;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 7.4pt;
  font-weight: 600;
  color: var(--ink-secondary);
}

/* Bonus Card #34 (Party Toolkit & Live Table Sync Quick-Start for odd 2-up decks) */
.bonus-front-card {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 0.36in;
  background: linear-gradient(150deg, #134034 0%, #1B5443 52%, #0E2F26 100%);
  color: #FCFBF8;
}

.bonus-front-pattern {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
}

.bonus-front-pattern svg {
  width: 100%;
  height: 100%;
  display: block;
}

.bonus-front-frame {
  position: absolute;
  inset: 0.20in;
  border: 1.5px solid rgba(253, 230, 138, 0.50);
  border-radius: 12px;
  pointer-events: none;
  z-index: 1;
}

.bonus-front-frame::after {
  content: '';
  position: absolute;
  inset: 4px;
  border: 0.6pt dashed rgba(253, 230, 138, 0.30);
  border-radius: 9px;
}

.bonus-front-top {
  position: relative;
  z-index: 2;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.bonus-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: rgba(252, 251, 248, 0.14);
  border: 1px solid rgba(253, 230, 138, 0.60);
  color: #FDE68A;
  padding: 3.5px 10px;
  border-radius: 999px;
  font-size: 7.2pt;
  font-weight: 800;
  letter-spacing: 0.09em;
  text-transform: uppercase;
}

.bonus-front-center {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 10px;
  margin: auto 0;
}

.bonus-hero-illo {
  width: 3.15in;
  height: 1.10in;
  display: flex;
  align-items: center;
  justify-content: center;
}

.bonus-hero-illo svg {
  width: 100%;
  height: 100%;
  display: block;
}

.bonus-qr-hero {
  width: 1.62in;
  height: 1.62in;
  background: #FFFFFF;
  border: 2px solid #FDE68A;
  border-radius: 14px;
  padding: 8px;
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.30);
}

.bonus-qr-hero svg {
  width: 100%;
  height: 100%;
  display: block;
}

.bonus-url-pill {
  font-family: ui-monospace, 'DejaVu Sans Mono', monospace;
  font-size: 8.8pt;
  font-weight: 700;
  color: #FDE68A;
  background: rgba(11, 39, 32, 0.55);
  border: 1px solid rgba(253, 230, 138, 0.38);
  border-radius: 999px;
  padding: 3px 12px;
  letter-spacing: 0.03em;
}

.bonus-feature-chips {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex-wrap: wrap;
}

.bonus-feature-chips span {
  font-size: 6.8pt;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #ECFDF5;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.24);
  border-radius: 6px;
  padding: 2.5px 7px;
}

.bonus-front-placard {
  position: relative;
  z-index: 2;
  background: #FCF9F2;
  color: var(--ink);
  border-radius: 12px;
  overflow: hidden;
  border: 1.5px solid rgba(27, 32, 44, 0.78);
  box-shadow: 4px 4px 0 rgba(0, 0, 0, 0.24);
}

.bonus-front-placard-body {
  padding: 12px 15px 12px;
}

.bonus-front-placard h1 {
  font-family: var(--font-display);
  font-size: 18.5pt;
  font-weight: 800;
  font-variant-numeric: lining-nums;
  color: var(--ink);
  line-height: 1.08;
  margin-bottom: 3px;
}

.bonus-front-placard p {
  font-size: 8.4pt;
  line-height: 1.35;
  color: var(--ink-secondary);
}

.bonus-dots-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
  padding-top: 7px;
  border-top: 1px dashed #DFD5C3;
}

.bonus-color-dots {
  display: flex;
  gap: 4.5px;
}

.bonus-color-dots span {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1px solid rgba(27, 32, 44, 0.18);
}

.bonus-dots-caption {
  font-size: 6.7pt;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #047857;
  white-space: nowrap;
}
`;
}
