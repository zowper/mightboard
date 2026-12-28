#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import {
  padNum,
  render2UpDocument,
  renderFullPageDocument,
  renderIndividualCardDocument,
  renderGiftGuideDocument,
  renderBackMeasurementDocument,
} from './templates.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');

/* ============================================================
   CLI ARGUMENT PARSING
   ============================================================ */

function parseArgs(argv) {
  const opts = {
    catalog: path.join(PROJECT_ROOT, 'docs', 'GAME_CATALOG.json'),
    assets: path.join(PROJECT_ROOT, 'app', 'public', 'artwork'),
    out: path.join(PROJECT_ROOT, 'print'),
    mock: false,
    only: 'all',
    previewDir: null,
  };
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--mock') opts.mock = true;
    else if (arg === '--catalog') opts.catalog = path.resolve(argv[++i]);
    else if (arg === '--assets') opts.assets = path.resolve(argv[++i]);
    else if (arg === '--out') opts.out = path.resolve(argv[++i]);
    else if (arg === '--only') opts.only = argv[++i];
    else if (arg === '--preview-dir') opts.previewDir = path.resolve(argv[++i]);
    else if (arg === '--help' || arg === '-h') {
      console.log(`Usage: node build_cards.mjs [options]
  --mock                 Use print_studio/mock_catalog.json for smoke testing
  --catalog <path>       Path to GAME_CATALOG.json (default: ../docs/GAME_CATALOG.json)
  --assets <path>        Path to artwork directory (default: ../app/public/artwork)
  --out <path>           Output directory for PDFs (default: ../print)
  --only <target>        all | 2up | fullpage | guide | individual (default: all)
  --preview-dir <path>   Render 150-DPI PNG previews of generated PDFs into this directory`);
      process.exit(0);
    }
  }
  if (opts.mock) {
    opts.catalog = path.join(__dirname, 'mock_catalog.json');
  }
  return opts;
}

/* ============================================================
   CATALOG LOADING & SCHEMA NORMALIZATION
   ============================================================ */

function loadCatalog(catalogPath) {
  if (!fs.existsSync(catalogPath)) {
    throw new Error(`Catalog JSON not found at: ${catalogPath}`);
  }
  const raw = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const list = Array.isArray(raw) ? raw : Array.isArray(raw.games) ? raw.games : null;
  if (!list || list.length === 0) {
    throw new Error(`Catalog JSON must be a non-empty array (or { games: [...] })`);
  }

  return list
    .map((g, idx) => {
      const id = String(g.id || g.slug || `game-${idx + 1}`).trim();
      const number = Number(g.number ?? idx + 1);
      const cr = g.cardRules || {};
      return {
        id,
        number,
        title: String(g.title || id),
        tagline: String(g.tagline || ''),
        source: g.source || 'pdf',
        players: String(g.players || `${g.minPlayers || 3}–${g.maxPlayers || 8}`),
        minPlayers: Number(g.minPlayers ?? 3),
        maxPlayers: Number(g.maxPlayers ?? 8),
        playTime: String(g.playTime || '15–30 min'),
        difficulty: String(g.difficulty || 'Easy'),
        mode: String(g.mode || 'Party'),
        hasCoopMode: Boolean(g.hasCoopMode),
        categories: Array.isArray(g.categories) ? g.categories : [],
        accentColor: String(g.accentColor || '#2563EB'),
        supplies: {
          whiteboards: g.supplies?.whiteboards || '1 per player',
          markers: g.supplies?.markers || '1 per player',
          extras: Array.isArray(g.supplies?.extras) ? g.supplies.extras : [],
        },
        rules: g.rules && typeof g.rules === 'object' ? g.rules : null,
        cardRules: {
          overview: String(cr.overview || ''),
          setup: Array.isArray(cr.setup) ? cr.setup : cr.setup ? [String(cr.setup)] : [],
          howToPlay: Array.isArray(cr.howToPlay) ? cr.howToPlay : cr.howToPlay ? [String(cr.howToPlay)] : [],
          scoringAndWin: Array.isArray(cr.scoringAndWin)
            ? cr.scoringAndWin
            : cr.scoringAndWin
            ? [String(cr.scoringAndWin)]
            : [],
          appCompanionTip: String(cr.appCompanionTip || ''),
        },
      };
    })
    .sort((a, b) => {
      const strip = (t) => t.replace(/^(?:a|an|the)\s+/i, '').trim();
      return (
        strip(a.title).localeCompare(strip(b.title), 'en', { sensitivity: 'base' }) ||
        a.title.localeCompare(b.title, 'en', { sensitivity: 'base' })
      );
    })
    .map((g, idx) => ({ ...g, number: idx + 1 }));
}

/* ============================================================
   ARTWORK DISCOVERY (EMBED AS DATA URIS FOR 100% RELIABILITY)
   ============================================================ */

const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

function findImageFileUrl(assetsDir, candidates) {
  if (!fs.existsSync(assetsDir)) return null;
  for (const base of candidates) {
    for (const ext of Object.keys(MIME_BY_EXT)) {
      const p = path.join(assetsDir, `${base}${ext}`);
      if (fs.existsSync(p)) {
        return { dataUri: pathToFileURL(p).href, filePath: p };
      }
    }
  }
  return null;
}

function loadArtworkMap(games, assetsDir) {
  const artMap = {};
  let realCount = 0;
  for (const g of games) {
    const found = findImageFileUrl(assetsDir, [
      g.id,
      `${padNum(g.number)}_${g.id}`,
      `${padNum(g.number)}-${g.id}`,
    ]);
    if (found) {
      artMap[g.id] = found.dataUri;
      realCount++;
    } else {
      artMap[g.id] = null;
    }
  }
  const coverCandidates = [
    'gift-cover',
    'gift_cover',
    'cover',
    'melinda-cover',
    '00_gift-cover',
  ];
  const coverFound =
    findImageFileUrl(path.join(__dirname, 'assets'), coverCandidates) ??
    findImageFileUrl(assetsDir, coverCandidates);
  return {
    artMap,
    realCount,
    coverDataUri: coverFound ? coverFound.dataUri : null,
    coverPath: coverFound ? coverFound.filePath : null,
  };
}

/* ============================================================
   AUTOMATED CHROMIUM DOM OVERFLOW GUARD
   ============================================================ */

async function fitAndVerifyCardBacks(browser, games, isFullPage = false) {
  const label = isFullPage ? 'Full-Page (8.5×11)' : 'Half-Letter (5.5×8.5)';
  const viewport = isFullPage
    ? { width: 816, height: 1056 } // 8.5in x 11in at 96 CSS px/in
    : { width: 528, height: 816 }; // 5.5in x 8.5in at 96 CSS px/in

  const tiers = ['normal', 'compact', 'tight'];
  const densityMap = Object.fromEntries(games.map((g) => [g.id, 'normal']));
  const report = {};

  const page = await browser.newPage({ viewport });
  await page.emulateMedia({ media: 'print' });

  for (let pass = 0; pass < tiers.length; pass++) {
    const html = renderBackMeasurementDocument(games, densityMap, isFullPage);
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);

    const measurements = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.card-back'));
      return cards.map((card) => {
        const id = card.getAttribute('data-game-id');
        const density = card.getAttribute('data-density');
        const rect = card.getBoundingClientRect();
        const style = getComputedStyle(card);
        const padBottom = parseFloat(style.paddingBottom) || 0;
        const innerBottom = rect.bottom - padBottom;

        const footer = card.querySelector('.back-footer-wrap');
        const flow = card.querySelector('.back-flow');
        const footerRect = footer ? footer.getBoundingClientRect() : rect;

        // Check true content overflow inside card and flex children
        const scrollOverflow = card.scrollHeight - card.clientHeight;
        const flowOverflow = flow ? flow.scrollHeight - flow.clientHeight : 0;
        const bottomGap = innerBottom - footerRect.bottom;

        // Also verify flow doesn't collide with footer
        const flowLastChild = flow ? flow.lastElementChild : null;
        const flowFooterGap =
          flowLastChild && footer
            ? footer.getBoundingClientRect().top - flowLastChild.getBoundingClientRect().bottom
            : 10;

        const overflowPx = Math.max(
          scrollOverflow,
          flowOverflow,
          bottomGap < -0.5 ? Math.ceil(-bottomGap) : 0,
          flowFooterGap < 2 ? Math.ceil(2 - flowFooterGap) : 0
        );

        return {
          id,
          density,
          overflowPx,
          headroomPx: Math.round(flowFooterGap),
          scrollHeight: card.scrollHeight,
          clientHeight: card.clientHeight,
        };
      });
    });

    let needsNextPass = false;
    for (const m of measurements) {
      report[m.id] = m;
      if (m.overflowPx > 0 && pass < tiers.length - 1) {
        densityMap[m.id] = tiers[pass + 1];
        needsNextPass = true;
      }
    }
    if (!needsNextPass) break;
  }

  await page.close();

  const failed = Object.values(report).filter((r) => r.overflowPx > 0);
  console.log(`\n[Overflow Guard — ${label}]`);
  for (const g of games) {
    const r = report[g.id];
    const status = r.overflowPx > 0 ? `OVERFLOW (+${r.overflowPx}px)` : `OK (headroom ${r.headroomPx}px)`;
    console.log(`  #${padNum(g.number)} ${g.title.padEnd(26)} tier=${r.density.padEnd(8)} ${status}`);
  }

  if (failed.length > 0) {
    const names = failed.map((f) => `${f.id} (+${f.overflowPx}px)`).join(', ');
    throw new Error(`Card back overflow detected even at 'tight' density (${label}): ${names}`);
  }

  return densityMap;
}

async function verifyGuidePages(browser, html) {
  const page = await browser.newPage({ viewport: { width: 816, height: 1056 } });
  await page.emulateMedia({ media: 'print' });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);

  const checks = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('.guide-page')).map((el, i) => ({
      page: i + 1,
      overflowPx: Math.max(0, el.scrollHeight - el.clientHeight),
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    }));
  });
  await page.close();

  const failed = checks.filter((c) => c.overflowPx > 1);
  if (failed.length > 0) {
    throw new Error(
      `Gift Cover & Printing Guide overflow on page(s): ${failed
        .map((f) => `Page ${f.page} (+${f.overflowPx}px)`)
        .join(', ')}`
    );
  }
}

/* ============================================================
   PDF RENDERING & PDFINFO VERIFICATION
   ============================================================ */

async function renderHtmlToPdf(browser, html, outPath, pdfOptions) {
  const tmpHtml = path.join(
    os.tmpdir(),
    `melinda-print-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.html`
  );
  fs.writeFileSync(tmpHtml, html, 'utf8');
  const page = await browser.newPage();
  try {
    await page.emulateMedia({ media: 'print' });
    await page.goto(pathToFileURL(tmpHtml).href, { waitUntil: 'networkidle', timeout: 120000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      const imgs = Array.from(document.querySelectorAll('img'));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? img.decode().catch(() => {})
            : new Promise((res) => {
                img.onload = res;
                img.onerror = res;
              })
        )
      );
      const broken = imgs.filter((img) => !img.complete || img.naturalWidth === 0);
      if (broken.length > 0) {
        throw new Error(`Failed to load ${broken.length} artwork image(s): ${broken.map((b) => b.src).join(', ')}`);
      }
    });

    await page.pdf({
      path: outPath,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      timeout: 120000,
      ...pdfOptions,
    });
  } finally {
    await page.close();
    try {
      fs.unlinkSync(tmpHtml);
    } catch {}
  }
}

function verifyPdfInfo(pdfPath, expectedPages, expectedWpt, expectedHpt) {
  const info = execFileSync('pdfinfo', [pdfPath], { encoding: 'utf8' });
  const pagesMatch = info.match(/Pages:\s+(\d+)/);
  const sizeMatch = info.match(/Page size:\s+([\d.]+)\s+x\s+([\d.]+)\s+pts/);
  const pages = pagesMatch ? Number(pagesMatch[1]) : -1;
  const w = sizeMatch ? Number(sizeMatch[1]) : -1;
  const h = sizeMatch ? Number(sizeMatch[2]) : -1;

  const pageOk = pages === expectedPages;
  const dimOk = Math.abs(w - expectedWpt) <= 1.5 && Math.abs(h - expectedHpt) <= 1.5;
  const sizeKb = Math.round(fs.statSync(pdfPath).size / 1024);

  if (!pageOk || !dimOk) {
    throw new Error(
      `PDF verification FAILED for ${path.basename(pdfPath)}: got ${pages} pages (${w}x${h} pts), expected ${expectedPages} pages (${expectedWpt}x${expectedHpt} pts)`
    );
  }
  console.log(
    `  ✓ ${path.basename(pdfPath)} — ${pages} pages, ${(w / 72).toFixed(2)}"×${(h / 72).toFixed(2)}" (${sizeKb} KB)`
  );
}

function renderPdfPreviews(pdfPath, previewDir, prefix) {
  fs.mkdirSync(previewDir, { recursive: true });
  const outPrefix = path.join(previewDir, prefix);
  execFileSync('pdftoppm', ['-png', '-r', '150', pdfPath, outPrefix]);
}

function resolveBrowserExecutable() {
  const candidates = [
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined; // Let playwright-core fall back if available
}

/* ============================================================
   MAIN BUILD PIPELINE
   ============================================================ */

async function main() {
  const opts = parseArgs(process.argv);
  const games = loadCatalog(opts.catalog);
  const { artMap, realCount, coverDataUri, coverPath } = loadArtworkMap(games, opts.assets);

  fs.mkdirSync(opts.out, { recursive: true });
  const indivDir = path.join(opts.out, 'individual');
  fs.mkdirSync(indivDir, { recursive: true });

  console.log(`=== Mightboard Games Print Studio ===`);
  console.log(`Catalog:  ${opts.catalog} (${games.length} games)`);
  console.log(`Artwork:  ${realCount}/${games.length} real game artworks found in ${opts.assets}`);
  console.log(`Cover:    ${coverPath ? path.basename(coverPath) : 'styled festive SVG fallback'}`);
  console.log(`Output:   ${opts.out}`);

  const executablePath = resolveBrowserExecutable();
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none'],
  });

  try {
    const needHalf = ['all', '2up', 'individual'].includes(opts.only);
    const needFull = ['all', 'fullpage'].includes(opts.only);
    const needGuide = ['all', 'guide'].includes(opts.only);

    const halfDensity = needHalf ? await fitAndVerifyCardBacks(browser, games, false) : {};
    const fullDensity = needFull ? await fitAndVerifyCardBacks(browser, games, true) : {};

    console.log(`\n[Generating & Verifying Print PDFs]`);

    // 1. 2-Up Half-Letter Landscape Duplex (11in x 8.5in = 792 x 612 pts)
    if (opts.only === 'all' || opts.only === '2up') {
      const out2Up = path.join(opts.out, 'Melindas_Game_Cards_2Up_Duplex.pdf');
      const html = render2UpDocument(games, artMap, halfDensity);
      await renderHtmlToPdf(browser, html, out2Up, { width: '11in', height: '8.5in' });
      const expectedPages = Math.ceil(games.length / 2) * 2;
      verifyPdfInfo(out2Up, expectedPages, 792, 612);
      if (opts.previewDir) renderPdfPreviews(out2Up, opts.previewDir, '2up');
    }

    // 2. Full-Page 8.5x11 Portrait Edition (612 x 792 pts)
    if (opts.only === 'all' || opts.only === 'fullpage') {
      const outFull = path.join(opts.out, 'Melindas_Game_Cards_FullPage_8.5x11.pdf');
      const html = renderFullPageDocument(games, artMap, fullDensity);
      await renderHtmlToPdf(browser, html, outFull, { width: '8.5in', height: '11in' });
      verifyPdfInfo(outFull, games.length * 2, 612, 792);
      if (opts.previewDir) renderPdfPreviews(outFull, opts.previewDir, 'fullpage');
    }

    // 3. Festive Cover & Game Directory (2 pages front/back, 8.5x11 Portrait = 612 x 792 pts)
    if (needGuide) {
      const outGuide = path.join(opts.out, 'Melindas_Gift_Cover_and_Printing_Guide.pdf');
      const html = renderGiftGuideDocument(games, coverDataUri);
      await verifyGuidePages(browser, html);
      await renderHtmlToPdf(browser, html, outGuide, { width: '8.5in', height: '11in' });
      verifyPdfInfo(outGuide, 2, 612, 792);
      if (opts.previewDir) renderPdfPreviews(outGuide, opts.previewDir, 'guide');
    }

    // 4. Individual 2-Page Half-Letter PDFs (5.5in x 8.5in = 396 x 612 pts)
    if (opts.only === 'all' || opts.only === 'individual') {
      for (const existing of fs.readdirSync(indivDir)) {
        if (existing.endsWith('.pdf')) {
          fs.unlinkSync(path.join(indivDir, existing));
        }
      }
      for (const game of games) {
        const fname = `${padNum(game.number)}_${game.id}.pdf`;
        const outIndiv = path.join(indivDir, fname);
        const html = renderIndividualCardDocument(game, artMap[game.id], halfDensity[game.id] || 'normal');
        await renderHtmlToPdf(browser, html, outIndiv, { width: '5.5in', height: '8.5in' });
        verifyPdfInfo(outIndiv, 2, 396, 612);
      }
    }

    console.log(`\nAll print artifacts built and verified successfully!`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('\n[BUILD FAILED]', err.message);
  process.exit(1);
});
