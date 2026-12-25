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
  --paper: #FCFBF8;
  --paper-warm: #F5F1E8;
  --paper-card: #FFFFFF;
  --ink: #1B202C;
  --ink-secondary: #434B5E;
  --ink-muted: #6E7689;
  --hairline: #E2DDD2;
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

/* Center vertical cut ticks at top & bottom of 2-up front */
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

/* Subtle hairline center guide on back sheets (ivory background) */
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

/* Subtle outer corner registration hairlines on back sheets */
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

/* Subtle architectural inner frame line inside safe area */
.card-front-frame {
  position: absolute;
  inset: 0.22in;
  border: 0.75pt solid rgba(255, 255, 255, 0.45);
  border-radius: 10px;
  pointer-events: none;
  z-index: 5;
}

.card-front-top {
  position: absolute;
  top: 0.34in;
  left: 0.34in;
  right: 0.34in;
  display: flex;
  justify-content: space-between;
  align-items: center;
  z-index: 10;
}

.front-num-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(252, 251, 248, 0.95);
  border: 1px solid rgba(27, 32, 44, 0.12);
  border-radius: 999px;
  padding: 5px 11px 5px 8px;
  box-shadow: 0 3px 10px rgba(15, 23, 42, 0.14);
}

.front-num-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--accent);
  flex-shrink: 0;
}

.front-num-text {
  font-size: 9.5pt;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

.front-cat-chip {
  background: rgba(252, 251, 248, 0.94);
  border: 1px solid rgba(27, 32, 44, 0.12);
  border-radius: 999px;
  padding: 5px 11px;
  font-size: 7.4pt;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--accent-ink);
  box-shadow: 0 3px 10px rgba(15, 23, 42, 0.14);
}

/* Bottom Editorial Nameplate Placard */
.card-front-placard {
  position: absolute;
  left: 0.34in;
  right: 0.34in;
  bottom: 0.34in;
  background: rgba(252, 251, 248, 0.965);
  border-radius: 12px;
  border: 1px solid rgba(27, 32, 44, 0.11);
  box-shadow: 0 10px 26px rgba(15, 23, 42, 0.20), 0 2px 6px rgba(15, 23, 42, 0.08);
  overflow: hidden;
  z-index: 10;
}

.placard-stripe {
  height: 4.5px;
  width: 100%;
  background: var(--accent);
}

.placard-body {
  padding: 13px 16px 12px 16px;
}

.placard-title {
  font-family: var(--font-display);
  font-size: 22.5pt;
  font-weight: 700;
  line-height: 1.08;
  letter-spacing: -0.015em;
  font-variant-numeric: lining-nums;
  color: var(--ink);
  margin-bottom: 4px;
  text-wrap: balance;
}

.placard-title.title-long {
  font-size: 18.5pt;
}

.placard-tagline {
  font-size: 9.2pt;
  font-weight: 500;
  color: var(--ink-secondary);
  line-height: 1.32;
  margin-bottom: 10px;
  text-wrap: balance;
}

.placard-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--hairline);
}

.placard-meta-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4.5px;
  font-size: 8.2pt;
  font-weight: 600;
  color: var(--ink);
}

.meta-item svg {
  width: 12px;
  height: 12px;
  color: var(--accent-ink);
  flex-shrink: 0;
}

.meta-mode-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  color: var(--accent-ink);
  font-size: 7.4pt;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
}

/* Full-Page 8.5in x 11in Card Front scaling (0.50" matted print border) */
.mode-fullpage .sheet-fullpage { background: #FFFFFF; }
.mode-fullpage .card-front { background: #FFFFFF; }
.mode-fullpage .card-front-art {
  inset: 0.50in;
  width: auto;
  height: auto;
  border-radius: 18px;
  overflow: hidden;
  border: 1px solid rgba(27, 32, 44, 0.14);
}
.mode-fullpage .card-front-art img,
.mode-fullpage .card-front-art svg {
  object-position: center center;
}
.mode-fullpage .card-front-frame {
  inset: 0.64in;
  border: 1pt solid rgba(255, 255, 255, 0.50);
  border-radius: 12px;
}
.mode-fullpage .card-front-top { top: 0.78in; left: 0.78in; right: 0.78in; }
.mode-fullpage .front-num-badge { padding: 7px 15px 7px 11px; gap: 8px; }
.mode-fullpage .front-num-dot { width: 12px; height: 12px; }
.mode-fullpage .front-num-text { font-size: 13pt; }
.mode-fullpage .front-cat-chip { padding: 7px 15px; font-size: 10pt; }
.mode-fullpage .card-front-placard { left: 0.78in; right: 0.78in; bottom: 0.78in; border-radius: 14px; }
.mode-fullpage .placard-stripe { height: 6px; }
.mode-fullpage .placard-body { padding: 18px 22px 16px 22px; }
.mode-fullpage .placard-title { font-size: 30pt; margin-bottom: 5px; }
.mode-fullpage .placard-title.title-long { font-size: 24.5pt; }
.mode-fullpage .placard-tagline { font-size: 12.2pt; margin-bottom: 12px; }
.mode-fullpage .placard-meta { padding-top: 11px; }
.mode-fullpage .placard-meta-left { gap: 16px; }
.mode-fullpage .meta-item { font-size: 11.2pt; gap: 6px; }
.mode-fullpage .meta-item svg { width: 16px; height: 16px; }
.mode-fullpage .meta-mode-pill { font-size: 9.8pt; padding: 4px 13px; }

/* ============================================================
   CARD BACK (5.5in x 8.5in default + auto-fit density tiers)
   ============================================================ */

.card-back {
  position: relative;
  width: 100%;
  height: 100%;
  background: var(--paper);
  padding: 0.30in 0.34in 0.28in 0.34in;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--ink);
  /* Density variables (normal tier default) */
  --cb-title-size: 17pt;
  --cb-body-size: 8.65pt;
  --cb-line-height: 1.38;
  --cb-sec-gap: 10.5px;
  --cb-item-gap: 5px;
  --cb-label-size: 6.9pt;
  --cb-overview-pad: 7px 10px;
  --cb-box-pad: 8px 10px;
  --cb-header-mb: 8px;
  --cb-glance-mb: 10px;
  --cb-glance-pad: 6.5px 8px;
}

.card-back.density-compact {
  padding: 0.27in 0.32in 0.25in 0.32in;
  --cb-title-size: 15.2pt;
  --cb-body-size: 7.85pt;
  --cb-line-height: 1.30;
  --cb-sec-gap: 7px;
  --cb-item-gap: 3.2px;
  --cb-label-size: 6.5pt;
  --cb-overview-pad: 5.5px 8.5px;
  --cb-box-pad: 6px 8.5px;
  --cb-header-mb: 6px;
  --cb-glance-mb: 7px;
  --cb-glance-pad: 5px 7px;
}

.card-back.density-tight {
  padding: 0.24in 0.30in 0.22in 0.30in;
  --cb-title-size: 14pt;
  --cb-body-size: 7.2pt;
  --cb-line-height: 1.23;
  --cb-sec-gap: 5px;
  --cb-item-gap: 2.2px;
  --cb-label-size: 6.1pt;
  --cb-overview-pad: 4px 7px;
  --cb-box-pad: 4.5px 7.5px;
  --cb-header-mb: 4.5px;
  --cb-glance-mb: 5px;
  --cb-glance-pad: 4px 6px;
}

/* Full-Page 8.5in x 11in Card Back scaling (pure white outer canvas for clean non-borderless printing) */
.mode-fullpage .card-back {
  background: #FFFFFF;
  padding: 0.50in 0.56in 0.46in 0.56in;
  --cb-title-size: 24.5pt;
  --cb-body-size: 11.4pt;
  --cb-line-height: 1.40;
  --cb-sec-gap: 13px;
  --cb-item-gap: 6.5px;
  --cb-label-size: 8.8pt;
  --cb-overview-pad: 9px 14px;
  --cb-box-pad: 9.5px 14px;
  --cb-header-mb: 11px;
  --cb-glance-mb: 12px;
  --cb-glance-pad: 9px 12px;
}

.mode-fullpage .card-back.density-compact {
  padding: 0.48in 0.54in 0.44in 0.54in;
  --cb-title-size: 22pt;
  --cb-body-size: 10.2pt;
  --cb-line-height: 1.34;
  --cb-sec-gap: 10px;
  --cb-item-gap: 5px;
  --cb-label-size: 8.2pt;
  --cb-overview-pad: 7px 11px;
  --cb-box-pad: 8px 12px;
  --cb-header-mb: 9px;
  --cb-glance-mb: 10px;
  --cb-glance-pad: 7px 10px;
}

.mode-fullpage .card-back.density-tight {
  padding: 0.44in 0.50in 0.40in 0.50in;
  --cb-title-size: 20pt;
  --cb-body-size: 9.5pt;
  --cb-line-height: 1.28;
  --cb-sec-gap: 8px;
  --cb-item-gap: 3.5px;
  --cb-label-size: 7.8pt;
}

.back-accent-bar {
  height: 4.5px;
  width: 100%;
  border-radius: 999px;
  background: var(--accent);
  margin-bottom: var(--cb-header-mb);
  flex-shrink: 0;
}

.mode-fullpage .back-accent-bar {
  height: 6px;
}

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
  gap: 8px;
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
}

.mode-fullpage .back-num-pill {
  font-size: 10.5pt;
  padding: 4px 10px;
  border-radius: 8px;
}

.back-title {
  font-family: var(--font-display);
  font-size: var(--cb-title-size);
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.015em;
  font-variant-numeric: lining-nums;
  color: var(--ink);
}

.back-diff-pill {
  font-size: 6.7pt;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  padding: 2.5px 7px;
  border-radius: 999px;
  background: var(--paper-warm);
  border: 1px solid var(--hairline);
  color: var(--ink-secondary);
  flex-shrink: 0;
}

.mode-fullpage .back-diff-pill {
  font-size: 9pt;
  padding: 4px 11px;
}

/* At-a-Glance Strip */
.back-glance {
  display: grid;
  grid-template-columns: 0.9fr 0.95fr 1fr 1.25fr;
  gap: 6px;
  background: var(--paper-warm);
  border: 1px solid var(--hairline);
  border-radius: 8px;
  padding: var(--cb-glance-pad);
  margin-bottom: var(--cb-glance-mb);
  flex-shrink: 0;
}

.glance-cell {
  display: flex;
  flex-direction: column;
  gap: 1.5px;
  min-width: 0;
}

.glance-cell + .glance-cell {
  border-left: 1px solid var(--hairline);
  padding-left: 6px;
}

.glance-k {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 5.9pt;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--ink-muted);
}

.glance-k svg {
  width: 9px;
  height: 9px;
  color: var(--accent-ink);
  flex-shrink: 0;
}

.glance-v {
  font-size: 7.4pt;
  font-weight: 700;
  color: var(--ink);
  line-height: 1.2;
}

.mode-fullpage .glance-k { font-size: 7.8pt; gap: 5px; }
.mode-fullpage .glance-k svg { width: 12px; height: 12px; }
.mode-fullpage .glance-v { font-size: 9.8pt; }

/* Card Back Main Flow */
.back-flow {
  display: flex;
  flex-direction: column;
  gap: var(--cb-sec-gap);
  flex: 1 1 auto;
  min-height: 0;
}

.back-overview {
  background: var(--paper-card);
  border: 1px solid var(--hairline);
  border-left: 3px solid var(--accent);
  border-radius: 6px;
  padding: var(--cb-overview-pad);
  font-size: var(--cb-body-size);
  line-height: var(--cb-line-height);
  color: var(--ink);
  font-weight: 500;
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

.sec-heading svg {
  width: 10.5px;
  height: 10.5px;
  flex-shrink: 0;
}

.mode-fullpage .sec-heading svg {
  width: 14px;
  height: 14px;
}

.sec-heading::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--hairline);
}

.bullet-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--cb-item-gap);
}

.bullet-list li {
  position: relative;
  padding-left: 12px;
  font-size: var(--cb-body-size);
  line-height: var(--cb-line-height);
  color: var(--ink);
}

.bullet-list li::before {
  content: '';
  position: absolute;
  left: 2px;
  top: 0.52em;
  width: 4.5px;
  height: 4.5px;
  border-radius: 50%;
  background: var(--accent);
}

.mode-fullpage .bullet-list li { padding-left: 16px; }
.mode-fullpage .bullet-list li::before { width: 6px; height: 6px; left: 3px; }

.step-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--cb-item-gap);
}

.step-list li {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  font-size: var(--cb-body-size);
  line-height: var(--cb-line-height);
  color: var(--ink);
}

.step-num {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  color: var(--accent-ink);
  font-size: 6.8pt;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 1px;
  font-variant-numeric: tabular-nums;
}

.mode-fullpage .step-num {
  width: 19px;
  height: 19px;
  font-size: 9pt;
  margin-top: 1.5px;
}

.step-text {
  flex: 1;
  min-width: 0;
}

.scoring-box {
  background: var(--paper-warm);
  border: 1px solid var(--hairline);
  border-radius: 7px;
  padding: var(--cb-box-pad);
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.scoring-box .sec-heading::after {
  background: #DDD6C8;
}

/* Companion App Footer Box */
.back-footer-wrap {
  margin-top: auto;
  padding-top: 7px;
  display: flex;
  flex-direction: column;
  gap: 4.5px;
  flex-shrink: 0;
}

.app-callout {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  border-radius: 8px;
  padding: 6px 8px 6px 9px;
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
  border-radius: 10px;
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
  font-size: 5.9pt;
  font-weight: 700;
  color: var(--ink-secondary);
}

.mode-fullpage .app-url-inline {
  font-size: 8.2pt;
}

.app-callout-text {
  font-size: calc(var(--cb-body-size) - 0.5pt);
  line-height: 1.28;
  color: var(--ink);
  font-weight: 500;
}

.app-qr-box {
  width: 0.60in;
  height: 0.60in;
  flex: 0 0 0.60in;
  background: #FFFFFF;
  border: 1px solid rgba(31, 36, 48, 0.16);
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
  font-size: 6.1pt;
  font-weight: 600;
  color: var(--ink-muted);
  letter-spacing: 0.04em;
  padding: 0 2px;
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
   GIFT COVER & PRINTING GUIDE (4-Page 8.5in x 11in Booklet)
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
  background: #FFFFFF;
}

.cover-art-bg {
  position: absolute;
  inset: 0.50in;
  width: auto;
  height: auto;
  border-radius: 18px;
  overflow: hidden;
  border: 1px solid rgba(27, 32, 44, 0.14);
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
  inset: 0.64in;
  border: 1.25pt solid rgba(255, 255, 255, 0.58);
  border-radius: 12px;
  pointer-events: none;
  z-index: 4;
}

.cover-ribbon-top {
  position: relative;
  z-index: 10;
  margin: 0.80in auto 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: rgba(252, 251, 248, 0.96);
  border: 1px solid rgba(27, 32, 44, 0.12);
  border-radius: 999px;
  padding: 7px 18px;
  font-size: 9pt;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #B91C1C;
  box-shadow: 0 6px 20px rgba(15, 23, 42, 0.15);
}

.cover-hero-card {
  position: relative;
  z-index: 10;
  margin: auto 0.82in 0.82in 0.82in;
  background: rgba(252, 251, 248, 0.97);
  border: 1px solid rgba(27, 32, 44, 0.10);
  border-radius: 16px;
  box-shadow: 0 18px 44px rgba(15, 23, 42, 0.22);
  overflow: hidden;
  text-align: center;
}

.cover-color-strip {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  height: 6px;
}

.cover-hero-body {
  padding: 20px 30px 20px 30px;
}

.cover-title {
  font-family: var(--font-display);
  font-size: 33pt;
  font-weight: 700;
  line-height: 1.08;
  letter-spacing: -0.015em;
  font-variant-numeric: lining-nums;
  color: var(--ink);
  margin-bottom: 6px;
}

.cover-subtitle {
  font-size: 12pt;
  line-height: 1.45;
  color: var(--ink-secondary);
  max-width: 5.2in;
  margin: 0 auto;
  text-wrap: balance;
}

.cover-stats-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  padding-top: 16px;
  border-top: 1px solid var(--hairline);
}

.cover-stat {
  background: var(--paper-warm);
  border: 1px solid var(--hairline);
  border-radius: 10px;
  padding: 9px 8px;
}

.cover-stat-num {
  font-family: var(--font-display);
  font-size: 17pt;
  font-weight: 700;
  font-variant-numeric: lining-nums tabular-nums;
  color: var(--ink);
  line-height: 1.1;
}

.cover-stat-lbl {
  font-size: 7.4pt;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ink-muted);
  margin-top: 2px;
}

/* Interior Guide Pages (Pages 2, 3) */
.guide-interior {
  padding: 0.52in 0.58in 0.46in 0.58in;
  gap: 13px;
}

.guide-welcome-page {
  padding: 0.62in 0.64in 0.54in 0.64in;
  gap: 24px;
}

.guide-welcome-page .letter-card {
  padding: 20px 24px;
  font-size: 11pt;
  line-height: 1.58;
}

.guide-welcome-page .letter-sign {
  font-size: 13.5pt;
  margin-top: 12px;
}

.guide-welcome-page .guide-app-card {
  padding: 18px 20px;
  gap: 20px;
}

.guide-welcome-page .guide-app-qr {
  width: 1.18in;
  height: 1.18in;
  flex: 0 0 1.18in;
}

.guide-welcome-page .guide-app-tip {
  font-size: 9.5pt;
  line-height: 1.46;
}

.guide-welcome-page .quickpick-grid {
  gap: 14px;
}

.guide-welcome-page .quickpick-card {
  padding: 14px 16px;
}

.guide-welcome-page .quickpick-games {
  font-size: 9.2pt;
  line-height: 1.52;
}

.guide-top-bar {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding-bottom: 9px;
  border-bottom: 2px solid var(--ink);
}

.guide-page-kicker {
  font-size: 7.8pt;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #B91C1C;
  margin-bottom: 3px;
}

.guide-page-title {
  font-family: var(--font-display);
  font-size: 21.5pt;
  font-weight: 700;
  letter-spacing: -0.015em;
  font-variant-numeric: lining-nums;
  color: var(--ink);
  line-height: 1.1;
}

.guide-page-num {
  font-size: 8.5pt;
  font-weight: 700;
  color: var(--ink-muted);
}

.letter-card {
  background: #FFFFFF;
  border: 1px solid var(--hairline);
  border-left: 4px solid #B91C1C;
  border-radius: 10px;
  padding: 14px 18px;
  font-size: 9.8pt;
  line-height: 1.50;
  color: var(--ink);
}

.letter-card p + p {
  margin-top: 8px;
}

.letter-sign {
  font-family: var(--font-display);
  font-style: italic;
  font-size: 12.2pt;
  color: #B91C1C;
  margin-top: 9px;
}

/* Page 2 Prominent "Open & Install the App" QR Card */
.guide-app-card {
  display: flex;
  align-items: center;
  gap: 16px;
  background: #FFFFFF;
  border: 1.5px solid #BFDBFE;
  border-left: 5px solid #2563EB;
  border-radius: 12px;
  padding: 12px 16px;
}

.guide-app-qr {
  width: 1.02in;
  height: 1.02in;
  flex: 0 0 1.02in;
  background: #FFFFFF;
  border: 1px solid var(--hairline);
  border-radius: 8px;
  padding: 4px;
}

.guide-app-qr svg {
  width: 100%;
  height: 100%;
  display: block;
}

.guide-app-info {
  flex: 1;
  min-width: 0;
}

.guide-app-kicker {
  font-size: 7.4pt;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #1D4ED8;
  margin-bottom: 2px;
}

.guide-app-title {
  font-family: var(--font-display);
  font-size: 14.5pt;
  font-weight: 700;
  font-variant-numeric: lining-nums;
  color: var(--ink);
  line-height: 1.15;
  margin-bottom: 4px;
}

.guide-app-url-pill {
  display: inline-block;
  font-family: ui-monospace, 'DejaVu Sans Mono', monospace;
  font-size: 9pt;
  font-weight: 700;
  color: #1D4ED8;
  background: #EFF6FF;
  border: 1px solid #BFDBFE;
  border-radius: 6px;
  padding: 2.5px 9px;
  margin-bottom: 5px;
}

.guide-app-tip {
  font-size: 8.6pt;
  line-height: 1.38;
  color: var(--ink-secondary);
}

/* Page 4 Bottom Tip + Compact QR Strip */
.guide-p4-bottom {
  display: flex;
  align-items: center;
  gap: 14px;
  background: #FFFFFF;
  border: 1px solid var(--hairline);
  border-left: 4px solid #D97706;
  border-radius: 10px;
  padding: 11px 14px;
}

.guide-p4-tip-body {
  flex: 1;
  min-width: 0;
}

.guide-p4-qr-side {
  display: flex;
  align-items: center;
  gap: 9px;
  padding-left: 12px;
  border-left: 1px solid var(--hairline);
  flex-shrink: 0;
}

.guide-p4-qr {
  width: 0.72in;
  height: 0.72in;
  flex: 0 0 0.72in;
  background: #FFFFFF;
  border: 1px solid rgba(31, 36, 48, 0.15);
  border-radius: 7px;
  padding: 3px;
}

.guide-p4-qr svg {
  width: 100%;
  height: 100%;
  display: block;
}

.guide-p4-qr-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-width: 1.95in;
}

.guide-p4-qr-lbl {
  font-size: 7pt;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #1D4ED8;
}

.guide-p4-qr-url {
  font-family: ui-monospace, 'DejaVu Sans Mono', monospace;
  font-size: 6.9pt;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
}

.guide-p4-qr-sub {
  font-size: 6.8pt;
  line-height: 1.26;
  color: var(--ink-muted);
}

.box-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.box-item {
  background: var(--paper-warm);
  border: 1px solid var(--hairline);
  border-radius: 10px;
  padding: 12px 14px;
}

.box-item-title {
  font-size: 9.8pt;
  font-weight: 800;
  color: var(--ink);
  margin-bottom: 4px;
  display: flex;
  align-items: center;
  gap: 7px;
}

.box-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex-shrink: 0;
}

.box-item-desc {
  font-size: 8.8pt;
  line-height: 1.42;
  color: var(--ink-secondary);
}

.quickpick-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.quickpick-card {
  background: #FFFFFF;
  border: 1px solid var(--hairline);
  border-radius: 9px;
  padding: 10px 13px;
}

.quickpick-title {
  font-size: 8.2pt;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink);
  margin-bottom: 5px;
}

.quickpick-games {
  font-size: 8.6pt;
  line-height: 1.44;
  color: var(--ink-secondary);
}

/* Directory Table (Page 3) */
.directory-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 8.2pt;
}

.directory-table th {
  text-align: left;
  font-size: 7pt;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink-muted);
  padding: 6px 7px;
  border-bottom: 1.5px solid var(--ink);
  background: var(--paper-warm);
}

.directory-table td {
  padding: 6.2px 7px;
  border-bottom: 1px solid var(--hairline);
  vertical-align: middle;
  color: var(--ink);
}

.directory-table tr:nth-child(even) td {
  background: rgba(245, 241, 232, 0.45);
}

.dir-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 18px;
  border-radius: 4px;
  color: #FFFFFF;
  font-size: 7pt;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.dir-title {
  font-weight: 700;
  color: var(--ink);
}

.dir-tag {
  font-size: 7.1pt;
  color: var(--ink-muted);
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 3.15in;
}

.directory-table.dense {
  font-size: 7.5pt;
}

.directory-table.dense th {
  padding: 4.5px 6px;
}

.directory-table.dense td {
  padding: 3.8px 6px;
  line-height: 1.22;
}

.directory-table.dense .dir-tag {
  font-size: 6.7pt;
  max-width: 2.85in;
}

.directory-table.dense .dir-wb {
  font-size: 6.9pt;
  line-height: 1.2;
  white-space: normal;
  display: block;
}

.dir-mode-chip {
  display: inline-block;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 6.8pt;
  font-weight: 700;
  background: var(--paper-warm);
  border: 1px solid var(--hairline);
  color: var(--ink-secondary);
  white-space: nowrap;
}

/* 2-Column Directory Grid for 23+ Games (fits 33 games + bonus cleanly on Page 3!) */
.directory-2col {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  align-items: start;
}

.directory-col-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 7.1pt;
}

.directory-col-table th {
  text-align: left;
  font-size: 6.3pt;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--ink-muted);
  padding: 3.5px 4.5px;
  border-bottom: 1.5px solid var(--ink);
  background: var(--paper-warm);
}

.directory-col-table td {
  padding: 3.3px 4.5px;
  border-bottom: 1px solid var(--hairline);
  vertical-align: middle;
  color: var(--ink);
  line-height: 1.15;
}

.directory-col-table tr:nth-child(even) td {
  background: rgba(245, 241, 232, 0.48);
}

.directory-col-table .dir-num {
  width: 20px;
  height: 16px;
  font-size: 6.4pt;
}

.directory-col-table .dir-title {
  font-size: 7.4pt;
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 1.85in;
}

.directory-col-table .dir-tag {
  font-size: 6.0pt;
  max-width: 1.85in;
  color: var(--ink-muted);
}

.directory-col-table .dir-meta-stack {
  font-size: 6.4pt;
  line-height: 1.2;
  white-space: nowrap;
  text-align: right;
  color: var(--ink-secondary);
}

.directory-col-table .dir-meta-stack strong {
  color: var(--ink);
  display: block;
}

.directory-col-table .dir-mode-mini {
  display: inline-block;
  padding: 1.5px 5px;
  border-radius: 999px;
  font-size: 6.0pt;
  font-weight: 700;
  background: var(--paper-warm);
  border: 1px solid var(--hairline);
  color: var(--ink-secondary);
  white-space: nowrap;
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
  background: linear-gradient(150deg, #143D33 0%, #1A4D3E 55%, #0F2D25 100%);
  color: #FCFBF8;
}

.bonus-front-frame {
  position: absolute;
  inset: 0.22in;
  border: 1.5px solid rgba(253, 230, 138, 0.42);
  border-radius: 10px;
  pointer-events: none;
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
  border: 1px solid rgba(253, 230, 138, 0.55);
  color: #FDE68A;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 7pt;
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

.bonus-qr-hero {
  width: 1.55in;
  height: 1.55in;
  background: #FFFFFF;
  border-radius: 12px;
  padding: 7px;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.28);
}

.bonus-qr-hero svg {
  width: 100%;
  height: 100%;
  display: block;
}

.bonus-front-placard {
  position: relative;
  z-index: 2;
  background: #FCFBF8;
  color: var(--ink);
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--hairline);
}

.bonus-front-placard-body {
  padding: 11px 14px 12px;
}

.bonus-front-placard h1 {
  font-family: var(--font-display);
  font-size: 18pt;
  font-weight: 700;
  font-variant-numeric: lining-nums;
  color: var(--ink);
  line-height: 1.1;
  margin-bottom: 3px;
}

.bonus-front-placard p {
  font-size: 8.2pt;
  line-height: 1.35;
  color: var(--ink-secondary);
}

.bonus-color-dots {
  display: flex;
  gap: 5px;
  margin-top: 8px;
}

.bonus-color-dots span {
  width: 11px;
  height: 11px;
  border-radius: 50%;
}

/* Printing & Cutting Guide (Page 4) */
.spec-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.spec-card {
  background: #FFFFFF;
  border: 1px solid var(--hairline);
  border-top: 3.5px solid var(--spec-accent, #2563EB);
  border-radius: 8px;
  padding: 10px 12px;
}

.spec-card h4 {
  font-size: 8.6pt;
  font-weight: 800;
  color: var(--ink);
  margin-bottom: 4px;
}

.spec-card p, .spec-card li {
  font-size: 8pt;
  line-height: 1.4;
  color: var(--ink-secondary);
}

.spec-card ul {
  padding-left: 14px;
}

.diagram-panel {
  background: #FFFFFF;
  border: 1px solid var(--hairline);
  border-radius: 10px;
  padding: 14px 16px;
}

.diagram-panel-title {
  font-size: 8.5pt;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink);
  margin-bottom: 8px;
}

.files-list {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.file-item {
  background: var(--paper-warm);
  border: 1px solid var(--hairline);
  border-radius: 8px;
  padding: 8px 10px;
}

.file-name {
  font-family: ui-monospace, 'DejaVu Sans Mono', monospace;
  font-size: 7.4pt;
  font-weight: 700;
  color: #1D4ED8;
  margin-bottom: 2px;
  word-break: break-all;
}

.file-desc {
  font-size: 7.7pt;
  line-height: 1.34;
  color: var(--ink-secondary);
}

.guide-footer {
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--hairline);
  display: flex;
  justify-content: space-between;
  font-size: 7.5pt;
  color: var(--ink-muted);
}
`;
}
