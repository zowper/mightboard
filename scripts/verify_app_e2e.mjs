#!/usr/bin/env node
/**
 * Black-box Acceptance & Cross-Check Verification Suite for Mightboard Games.
 *
 * Performs:
 *  1. Repo Cross-Check across docs/GAME_CATALOG.json, docs/GAME_RULES_MASTER.md,
 *     README.md, app/public/artwork/, assets/artwork/, print/, and app/src/games/.
 *  2. PWA & Build Artifact Checks on app/dist/ (sw.js, artwork, <=500 KB chunks).
 *  3. Headless Chromium E2E across BOTH Mobile (375x812) and Desktop (1440x900)
 *     viewports using print_studio's playwright-core + `vite preview`.
 *
 * Usage:
 *   node scripts/verify_app_e2e.mjs
 */

import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const APP_DIR = path.join(ROOT, 'app');
const DIST_DIR = path.join(APP_DIR, 'dist');
const PRINT_DIR = path.join(ROOT, 'print');
const PLAYWRIGHT_ENTRY = path.join(
  ROOT,
  'print_studio',
  'node_modules',
  'playwright-core',
  'index.mjs'
);

const MAX_CHUNK_BYTES = 500 * 1024; // 500 KB
const VIEWPORTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'desktop', width: 1440, height: 900 },
];

const results = [];

function recordPass(section, label, detail = '') {
  results.push({ ok: true, section, label, detail });
  console.log(`  ✓ [${section}] ${label}${detail ? ` — ${detail}` : ''}`);
}

function recordFail(section, label, detail = '') {
  results.push({ ok: false, section, label, detail });
  console.error(`  ✗ [${section}] ${label}${detail ? ` — ${detail}` : ''}`);
}

function assertCheck(section, label, condition, detail = '') {
  if (condition) {
    recordPass(section, label, detail);
  } else {
    recordFail(section, label, detail);
    throw new Error(`[${section}] ${label}${detail ? `: ${detail}` : ''}`);
  }
}

function stripLeadingArticle(title) {
  return String(title || '')
    .replace(/^(?:a|an|the)\s+/i, '')
    .trim();
}

function normalizeText(str) {
  return String(str || '')
    .replace(/\*\*/g, '')
    .replace(/\*[^*]*\*/g, '') // strip parenthetical italic notes e.g. *(Back 2 Back)*
    .replace(/`/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function normalizeDash(str) {
  return String(str || '')
    .replace(/[–—-]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function assertNonEmptyFile(section, filePath, minBytes = 100) {
  if (!fs.existsSync(filePath)) {
    recordFail(section, `Missing file: ${path.relative(ROOT, filePath)}`);
    return false;
  }
  const size = fs.statSync(filePath).size;
  if (size < minBytes) {
    recordFail(section, `Empty/tiny file (${size} B): ${path.relative(ROOT, filePath)}`);
    return false;
  }
  return true;
}

/* ============================================================================
   1. REPO CROSS-CHECK (All 34 Games)
   ============================================================================ */

function runRepoCrossCheck() {
  const sec = 'RepoCrossCheck';
  console.log('\n=== 1. Repo Cross-Check (34 Games Parity) ===');

  const catalogPath = path.join(ROOT, 'docs', 'GAME_CATALOG.json');
  const masterMdPath = path.join(ROOT, 'docs', 'GAME_RULES_MASTER.md');
  const readmePath = path.join(ROOT, 'README.md');

  assertCheck(sec, 'Core docs exist', fs.existsSync(catalogPath) && fs.existsSync(masterMdPath) && fs.existsSync(readmePath));

  const rawCatalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  assertCheck(sec, 'GAME_CATALOG.json has 34 games', Array.isArray(rawCatalog) && rawCatalog.length === 34, `found ${rawCatalog?.length}`);

  const sorted = [...rawCatalog].sort(
    (a, b) =>
      stripLeadingArticle(a.title).localeCompare(stripLeadingArticle(b.title), 'en', { sensitivity: 'base' }) ||
      a.title.localeCompare(b.title, 'en', { sensitivity: 'base' })
  );

  let orderOk = true;
  for (let i = 0; i < sorted.length; i++) {
    const g = sorted[i];
    if (g.number !== i + 1 || rawCatalog[i].id !== g.id) {
      orderOk = false;
      recordFail(sec, `Catalog ordering/number mismatch at index ${i}`, `${rawCatalog[i]?.id} vs expected #${i + 1} ${g.id}`);
    }
    const expectedPlayers = `${g.minPlayers}–${g.maxPlayers}`;
    if (normalizeDash(g.players) !== normalizeDash(expectedPlayers) && !(g.minPlayers === g.maxPlayers && g.players === String(g.minPlayers))) {
      recordFail(sec, `Player range mismatch in catalog for ${g.id}`, `${g.players} vs ${expectedPlayers}`);
    }
  }
  if (orderOk) recordPass(sec, 'Catalog sorted #01–#34 alphabetically (ignoring A/An/The)');

  // Parse GAME_RULES_MASTER.md table
  const masterMd = fs.readFileSync(masterMdPath, 'utf8');
  const masterRows = new Map();
  for (const line of masterMd.split('\n')) {
    const m = line.match(/^\|\s*(\d+)\s*\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|/);
    if (m) {
      masterRows.set(Number(m[1]), {
        titleRaw: m[2].trim(),
        players: m[4].trim(),
        time: m[5].trim(),
        mode: m[6].trim(),
      });
    }
  }
  assertCheck(sec, 'GAME_RULES_MASTER.md roster has 34 rows', masterRows.size === 34, `found ${masterRows.size}`);

  // Parse README.md table
  const readmeMd = fs.readFileSync(readmePath, 'utf8');
  const readmeRows = new Map();
  for (const line of readmeMd.split('\n')) {
    const m = line.match(/^\|\s*(\d+)\s*\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|/);
    if (m) {
      readmeRows.set(Number(m[1]), {
        titleRaw: m[2].trim(),
        players: m[3].trim(),
        time: m[4].trim(),
        mode: m[5].trim(),
      });
    }
  }
  assertCheck(sec, 'README.md roster has 34 rows', readmeRows.size === 34, `found ${readmeRows.size}`);

  // Compare every game across catalog, GAME_RULES_MASTER.md, README.md, artwork, modules, and print PDFs
  let parityIssues = 0;
  let missingFiles = 0;

  for (const g of rawCatalog) {
    const num = g.number;
    const nn = String(num).padStart(2, '0');
    const expectedTitleNorm = normalizeText(g.title);
    const expectedPlayersNorm = normalizeDash(g.players);
    const expectedTimeNorm = normalizeDash(g.playTime);
    const expectedModeNorm = g.hasCoopMode && g.mode !== 'Cooperative'
      ? `${g.mode} + Co-op`.toLowerCase()
      : g.mode.toLowerCase();

    const mRow = masterRows.get(num);
    if (!mRow) {
      parityIssues++;
      recordFail(sec, `GAME_RULES_MASTER.md missing #${nn} ${g.title}`);
    } else {
      if (normalizeText(mRow.titleRaw) !== expectedTitleNorm) {
        parityIssues++;
        recordFail(sec, `GAME_RULES_MASTER.md title mismatch #${nn}`, `${mRow.titleRaw} vs ${g.title}`);
      }
      if (normalizeDash(mRow.players) !== expectedPlayersNorm) {
        parityIssues++;
        recordFail(sec, `GAME_RULES_MASTER.md players mismatch #${nn} ${g.id}`, `${mRow.players} vs ${g.players}`);
      }
      if (normalizeDash(mRow.time) !== expectedTimeNorm) {
        parityIssues++;
        recordFail(sec, `GAME_RULES_MASTER.md playTime mismatch #${nn} ${g.id}`, `${mRow.time} vs ${g.playTime}`);
      }
      if (mRow.mode.toLowerCase() !== expectedModeNorm) {
        parityIssues++;
        recordFail(sec, `GAME_RULES_MASTER.md mode mismatch #${nn} ${g.id}`, `${mRow.mode} vs ${expectedModeNorm}`);
      }
    }

    const rRow = readmeRows.get(num);
    if (!rRow) {
      parityIssues++;
      recordFail(sec, `README.md missing #${nn} ${g.title}`);
    } else {
      if (normalizeText(rRow.titleRaw) !== expectedTitleNorm) {
        parityIssues++;
        recordFail(sec, `README.md title mismatch #${nn}`, `${rRow.titleRaw} vs ${g.title}`);
      }
      if (normalizeDash(rRow.players) !== expectedPlayersNorm) {
        parityIssues++;
        recordFail(sec, `README.md players mismatch #${nn} ${g.id}`, `${rRow.players} vs ${g.players}`);
      }
      if (normalizeDash(rRow.time) !== expectedTimeNorm) {
        parityIssues++;
        recordFail(sec, `README.md playTime mismatch #${nn} ${g.id}`, `${rRow.time} vs ${g.playTime}`);
      }
      if (rRow.mode.toLowerCase() !== expectedModeNorm) {
        parityIssues++;
        recordFail(sec, `README.md mode mismatch #${nn} ${g.id}`, `${rRow.mode} vs ${expectedModeNorm}`);
      }
    }

    // Files per game
    const requiredPerGame = [
      path.join(APP_DIR, 'public', 'artwork', `${g.id}.webp`),
      path.join(ROOT, 'assets', 'artwork', `${g.id}.png`),
      path.join(APP_DIR, 'src', 'games', 'modules', `${g.id}.tsx`),
      path.join(APP_DIR, 'src', 'games', 'data', `${g.id}.ts`),
      path.join(PRINT_DIR, 'individual', `${nn}_${g.id}.pdf`),
    ];
    for (const f of requiredPerGame) {
      if (!assertNonEmptyFile(sec, f)) missingFiles++;
    }
  }

  // Shared cover & deck files
  const sharedFiles = [
    path.join(APP_DIR, 'public', 'artwork', 'gift-cover.webp'),
    path.join(ROOT, 'assets', 'artwork', 'gift-cover.png'),
    path.join(PRINT_DIR, 'Melindas_Game_Cards_2Up_Duplex.pdf'),
    path.join(PRINT_DIR, 'Melindas_Game_Cards_FullPage_8.5x11.pdf'),
    path.join(PRINT_DIR, 'Melindas_Gift_Cover_and_Printing_Guide.pdf'),
  ];
  for (const f of sharedFiles) {
    if (!assertNonEmptyFile(sec, f)) missingFiles++;
  }

  // Ensure legacy app/src/games/catalog.json remains absent
  if (fs.existsSync(path.join(APP_DIR, 'src', 'games', 'catalog.json'))) {
    parityIssues++;
    recordFail(sec, 'Legacy app/src/games/catalog.json should not exist');
  }

  if (parityIssues === 0) {
    recordPass(sec, 'All 34 games match across catalog, GAME_RULES_MASTER.md, and README.md');
  }
  if (missingFiles === 0) {
    recordPass(sec, 'All 34 game artwork (.webp/.png), modules, data, individual PDFs & deck PDFs present and non-empty');
  }
  if (parityIssues > 0 || missingFiles > 0) {
    throw new Error(`Repo cross-check failed (${parityIssues} parity issues, ${missingFiles} missing/empty files)`);
  }
}

/* ============================================================================
   2. PWA & BUILD ARTIFACT CHECKS
   ============================================================================ */

function runBuildArtifactChecks() {
  const sec = 'BuildArtifacts';
  console.log('\n=== 2. PWA & Build Artifact Checks ===');

  const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'GAME_CATALOG.json'), 'utf8'));

  assertCheck(sec, 'app/dist exists', fs.existsSync(DIST_DIR));
  assertCheck(sec, 'app/dist/index.html non-empty', assertNonEmptyFile(sec, path.join(DIST_DIR, 'index.html'), 200));

  const swPath = path.join(DIST_DIR, 'sw.js');
  assertCheck(sec, 'app/dist/sw.js exists & non-empty', assertNonEmptyFile(sec, swPath, 200));
  const swText = fs.readFileSync(swPath, 'utf8');
  assertCheck(
    sec,
    'sw.js includes artwork runtime caching pattern',
    swText.includes('mightboard-artwork') || swText.includes('artwork'),
    'verified artwork cache pattern in sw.js'
  );

  // Verify gift-cover.webp and all 34 game .webp files in app/dist/artwork/
  let missingDistArt = 0;
  if (!assertNonEmptyFile(sec, path.join(DIST_DIR, 'artwork', 'gift-cover.webp'), 500)) {
    missingDistArt++;
  }
  for (const g of catalog) {
    if (!assertNonEmptyFile(sec, path.join(DIST_DIR, 'artwork', `${g.id}.webp`), 500)) {
      missingDistArt++;
    }
  }
  assertCheck(sec, 'All 35 .webp artworks copied into app/dist/artwork/', missingDistArt === 0);

  // Verify no JS chunk in app/dist/assets/*.js exceeds 500 KB
  const assetsDir = path.join(DIST_DIR, 'assets');
  assertCheck(sec, 'app/dist/assets exists', fs.existsSync(assetsDir));
  const jsFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
  assertCheck(sec, 'JS chunks exist in app/dist/assets', jsFiles.length > 0, `${jsFiles.length} chunks`);

  let oversized = 0;
  let largestKb = 0;
  let largestName = '';
  for (const f of jsFiles) {
    const size = fs.statSync(path.join(assetsDir, f)).size;
    const kb = Math.round((size / 1024) * 10) / 10;
    if (kb > largestKb) {
      largestKb = kb;
      largestName = f;
    }
    if (size > MAX_CHUNK_BYTES) {
      oversized++;
      recordFail(sec, `JS chunk exceeds 500 KB: ${f}`, `${kb} KB`);
    }
  }
  assertCheck(
    sec,
    'All JS bundle chunks <= 500 KB',
    oversized === 0,
    `largest: ${largestName} (${largestKb} KB)`
  );
}

/* ============================================================================
   3. VITE PREVIEW SERVER & PLAYWRIGHT HELPERS
   ============================================================================ */

function getFreePort(preferred = 4173) {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.once('error', () => {
      const fallback = net.createServer();
      fallback.unref();
      fallback.on('error', reject);
      fallback.listen(0, '127.0.0.1', () => {
        const addr = fallback.address();
        const port = typeof addr === 'object' && addr ? addr.port : 4173;
        fallback.close(() => resolve(port));
      });
    });
    srv.listen(preferred, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : preferred;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for preview server at ${url}`);
}

function startVitePreview(port) {
  const viteBin = path.join(APP_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  const child = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    {
      cwd: APP_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: true,
      env: { ...process.env, BROWSER: 'none' },
    }
  );
  let logs = '';
  child.stdout?.on('data', (d) => { logs += d.toString(); });
  child.stderr?.on('data', (d) => { logs += d.toString(); });
  return { child, getLogs: () => logs };
}

async function stopProcess(child) {
  if (!child || child.exitCode !== null) return;
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    try {
      child.kill('SIGTERM');
    } catch {
      // ignore
    }
  }
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (child.exitCode === null) {
        try {
          process.kill(-child.pid, 'SIGKILL');
        } catch {
          try {
            child.kill('SIGKILL');
          } catch {
            // ignore
          }
        }
      }
      resolve();
    }, 3000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
  });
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
  return undefined;
}

/**
 * Verifies universal page health invariants on any active view:
 *  - Zero horizontal overflow (scrollWidth <= innerWidth)
 *  - All visible <img> elements loaded cleanly (complete && naturalWidth > 0)
 *  - Zero dark/black <input> or <select> backgrounds
 */
async function assertPageHealth(page, section, viewLabel, { checkAllImages = false } = {}) {
  const report = await page.evaluate((allImgs) => {
    const overflow = document.documentElement.scrollWidth > window.innerWidth;
    const scrollW = document.documentElement.scrollWidth;
    const innerW = window.innerWidth;

    const brokenImages = [];
    const imgs = Array.from(document.querySelectorAll('img'));
    for (const img of imgs) {
      const style = window.getComputedStyle(img);
      const rect = img.getBoundingClientRect();
      const visible = style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
      const inViewport =
        rect.bottom >= 0 &&
        rect.right >= 0 &&
        rect.top <= window.innerHeight &&
        rect.left <= window.innerWidth;
      const shouldCheck = allImgs || (visible && (img.loading !== 'lazy' || inViewport));
      if (shouldCheck) {
        if (!img.complete || img.naturalWidth === 0) {
          brokenImages.push(img.getAttribute('src') || img.alt || '(unknown img)');
        }
      }
    }

    const darkInputs = [];
    const controls = Array.from(document.querySelectorAll('input, select, textarea'));
    for (const el of controls) {
      const style = window.getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        rect.width === 0 ||
        rect.height === 0 ||
        el.type === 'hidden' ||
        el.type === 'file'
      ) {
        continue;
      }
      // Walk up ancestors if background is transparent
      let node = el;
      let bg = 'rgba(0, 0, 0, 0)';
      while (node) {
        const s = window.getComputedStyle(node).backgroundColor;
        const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (m && (m[4] === undefined || parseFloat(m[4]) > 0.1)) {
          bg = s;
          break;
        }
        node = node.parentElement;
      }
      const rgb = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (rgb) {
        const lum = (0.299 * Number(rgb[1]) + 0.587 * Number(rgb[2]) + 0.114 * Number(rgb[3])) / 255;
        if (lum < 0.5) {
          darkInputs.push({ tag: el.tagName, ariaLabel: el.getAttribute('aria-label') || el.placeholder || '', bg, lum });
        }
      }
    }

    return { overflow, scrollW, innerW, brokenImages, darkInputs, imgCount: imgs.length };
  }, checkAllImages);

  assertCheck(
    section,
    `${viewLabel}: zero horizontal overflow`,
    !report.overflow,
    `scrollWidth=${report.scrollW} <= innerWidth=${report.innerW}`
  );
  assertCheck(
    section,
    `${viewLabel}: all images loaded cleanly`,
    report.brokenImages.length === 0,
    report.brokenImages.length ? `broken: ${report.brokenImages.join(', ')}` : `${report.imgCount} checked`
  );
  assertCheck(
    section,
    `${viewLabel}: no dark/black input or select backgrounds`,
    report.darkInputs.length === 0,
    report.darkInputs.length ? JSON.stringify(report.darkInputs) : 'all light'
  );
}

/* ============================================================================
   4. BROWSER E2E FLOWS PER VIEWPORT
   ============================================================================ */

async function runViewportE2E(browser, baseUrl, viewport) {
  const sec = `E2E:${viewport.name}`;
  console.log(`\n=== 3. Browser E2E (${viewport.name} ${viewport.width}x${viewport.height}) ===`);

  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
  });
  const page = await context.newPage();

  const pageErrors = [];
  const consoleErrors = [];

  page.on('pageerror', (err) => {
    pageErrors.push(err.message || String(err));
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      // Allow expected external WSS error if test runner has no internet access during Live Table test
      if (txt.includes('WebSocket connection to') && txt.includes('broker.')) {
        console.log(`  [info] External MQTT broker unreachable in sandbox: ${txt.slice(0, 100)}`);
        return;
      }
      consoleErrors.push(txt);
    }
  });

  try {
    // ------------------------------------------------------------------
    // A. Home / GameLibrary & HolidayBanner Gift Cover Modal
    // ------------------------------------------------------------------
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.locator('article[role="button"]').first().waitFor({ state: 'visible', timeout: 10000 });

    const cardCount = await page.locator('article[role="button"]').count();
    assertCheck(sec, 'Home renders 34 game cards', cardCount === 34, `count=${cardCount}`);

    // Scroll down to trigger all lazy-loaded artwork images, then back up
    await page.evaluate(async () => {
      const step = 600;
      for (let y = 0; y <= document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 40));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(500);
    await assertPageHealth(page, sec, 'Home (all 34 covers)', { checkAllImages: true });

    // HolidayBanner & Gift Cover Preview Modal
    const banner = page.locator('text=Merry Christmas, Melinda!').first();
    assertCheck(sec, 'HolidayBanner visible', await banner.isVisible());

    const giftArtImg = page.locator('img[src*="gift-cover"]').first();
    await giftArtImg.waitFor({ state: 'visible', timeout: 5000 });
    const giftImgOk = await giftArtImg.evaluate((el) => el.complete && el.naturalWidth > 0);
    assertCheck(sec, 'HolidayBanner gift-cover.webp loaded', giftImgOk);

    // Click Gift Cover thumbnail / Unwrap trigger button (exclude Dismiss button)
    const giftTrigger = page.locator(
      'button[aria-label*="gift" i], button[aria-label*="cover" i], button[aria-label*="unwrap" i], button:has(img[src*="gift-cover"]), button:has-text("Unwrap")'
    ).first();
    await giftTrigger.click();
    const giftModal = page.locator('[role="dialog"]').last();
    await giftModal.waitFor({ state: 'visible', timeout: 5000 });
    await assertPageHealth(page, sec, 'Gift Cover Preview Modal');

    // Close via Escape
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    assertCheck(sec, 'Gift Cover Modal closes on Escape', !(await giftModal.isVisible().catch(() => false)));

    // Reopen and close via Close button
    await giftTrigger.click();
    await giftModal.waitFor({ state: 'visible', timeout: 5000 });
    const closeGiftBtn = giftModal.locator('button[aria-label*="Close" i], button:has-text("Close"), button:has-text("Done")').first();
    await closeGiftBtn.click();
    await page.waitForTimeout(150);
    assertCheck(sec, 'Gift Cover Modal closes on button click', !(await giftModal.isVisible().catch(() => false)));

    // Search filter
    const searchInput = page.locator('input[type="search"]').first();
    await searchInput.fill('boggle');
    await page.waitForTimeout(100);
    assertCheck(sec, 'Search filter narrows to Boggle', (await page.locator('article[role="button"]').count()) === 1);

    // Empty search state with bespoke SVG illustration
    await searchInput.fill('zzzznonexistentgame');
    await page.waitForTimeout(100);
    assertCheck(sec, 'Empty search shows 0 cards', (await page.locator('article[role="button"]').count()) === 0);
    const emptyMsg = page.locator('text=No matching games on the shelf');
    await emptyMsg.waitFor({ state: 'visible', timeout: 3000 });
    const emptyStateHasSvg = await page.locator('div:has-text("No matching games on the shelf") svg').first().isVisible();
    assertCheck(sec, 'Empty search state renders custom SVG illustration', emptyStateHasSvg);
    await page.locator('button:has-text("Show All 34 Games")').click();
    await page.waitForTimeout(100);
    assertCheck(sec, 'Show All 34 Games restores full shelf', (await page.locator('article[role="button"]').count()) === 34);

    // Player filter
    await page.locator('button[aria-label="2 players"]').click();
    const twoPlayerCount = await page.locator('article[role="button"]').count();
    assertCheck(sec, 'Player filter (2 players) narrows shelf', twoPlayerCount > 0 && twoPlayerCount < 34, `${twoPlayerCount} games`);
    await page.locator('button[aria-label="Any player count"]').click();

    // Collection filter pills
    const quickPick = page.locator('section[aria-label="Quick Pick controls"]');
    await quickPick.locator('button:has-text("Co-op")').first().click();
    const coopCount = await page.locator('article[role="button"]').count();
    assertCheck(sec, 'Collection filter (Co-op) shows 18 games', coopCount === 18, `${coopCount} games`);
    await quickPick.locator('button:has-text("All Games")').first().click();
    assertCheck(sec, 'Collection filter (All Games) restores 34 games', (await page.locator('article[role="button"]').count()) === 34);

    // Surprise Me spotlight
    await page.locator('button:has-text("Surprise Me!")').click();
    const spotlight = page.locator('section[aria-label="Tonight\'s Pick recommendation"]');
    await spotlight.waitFor({ state: 'visible', timeout: 3000 });
    await assertPageHealth(page, sec, 'Surprise Me Spotlight');
    await spotlight.locator('button:has-text("Spin Again")').click();
    await page.waitForTimeout(350);
    await spotlight.locator('button:has-text("Dismiss")').click();
    assertCheck(sec, 'Surprise Me spotlight dismisses cleanly', !(await spotlight.isVisible().catch(() => false)));

    // ------------------------------------------------------------------
    // B. Hall of Fame Empty State (before logging entries)
    // ------------------------------------------------------------------
    await page.locator('button[aria-label="Open Hall of Fame"]').click();
    const hofModal = page.locator('[role="dialog"][aria-label="Mightboard Hall of Fame"]');
    await hofModal.waitFor({ state: 'visible', timeout: 5000 });
    await assertPageHealth(page, sec, 'Hall of Fame Modal (empty state)');
    assertCheck(
      sec,
      'Hall of Fame empty state renders trophy SVG illustration',
      await hofModal.locator('text=Your Trophy Shelf Awaits!').isVisible() &&
        (await hofModal.locator('svg').count()) > 0
    );
    await hofModal.locator('button[aria-label="Close Hall of Fame"]').click();

    // ------------------------------------------------------------------
    // C. Scorekeeper Drawer
    // ------------------------------------------------------------------
    await page.locator('button[aria-label*="Open Scoreboard"]').click();
    const skDrawer = page.locator('[role="dialog"][aria-label="Universal Scoreboard"]');
    await skDrawer.waitFor({ state: 'visible', timeout: 5000 });
    await assertPageHealth(page, sec, 'Scorekeeper Drawer');

    await skDrawer.locator('input[aria-label="Add player name"]').fill('Tester');
    await skDrawer.locator('button[aria-label="Add player"]').click();
    await skDrawer.locator('button[aria-label="Add 1 to Tester"]').click();
    await skDrawer.locator('button[aria-label="Add 2 to Tester"]').click();
    await skDrawer.locator('button[aria-label="Subtract 1 from Tester"]').click();
    assertCheck(sec, 'Scorekeeper +1/+2/-1 yields 2 pts', await skDrawer.locator('span:text-is("2")').first().isVisible());

    await skDrawer.locator('button:has-text("Undo")').click();
    assertCheck(sec, 'Scorekeeper Undo reverts to 3 pts', await skDrawer.locator('span:text-is("3")').first().isVisible());

    await skDrawer.locator('button:has-text("Teams")').click();
    const teamCardCount = await skDrawer.locator('input[aria-label="Team name"]').count();
    assertCheck(sec, 'Scorekeeper Teams toggle shows team cards', teamCardCount >= 2, `${teamCardCount} teams`);

    await skDrawer.locator('button:has-text("Zero All")').click();
    await skDrawer.locator('button:text-is("Confirm")').click();
    assertCheck(sec, 'Scorekeeper Zero All resets scores', await skDrawer.locator('span:text-is("0")').first().isVisible());

    await skDrawer.locator('button[aria-label="Close scoreboard"]').click();

    // ------------------------------------------------------------------
    // D. Party Timer Drawer
    // ------------------------------------------------------------------
    await page.locator('button[aria-label*="Open Party Timer"]').click();
    const timerDrawer = page.locator('[role="dialog"][aria-label="Party Timer"]');
    await timerDrawer.waitFor({ state: 'visible', timeout: 5000 });
    await assertPageHealth(page, sec, 'Party Timer Drawer');

    await timerDrawer.locator('button:text-is("30s")').click();
    assertCheck(sec, 'Timer 30s preset updates display', await timerDrawer.locator('text=0:30').first().isVisible());

    await timerDrawer.locator('input[aria-label="Custom minutes"]').fill('0');
    await timerDrawer.locator('input[aria-label="Custom seconds"]').fill('3');
    await timerDrawer.locator('button:text-is("Set")').click();
    assertCheck(sec, 'Timer <5s custom validation error shown', await timerDrawer.locator('text=Minimum duration is 5 seconds.').isVisible());

    await timerDrawer.locator('button:text-is("45s")').click();
    await timerDrawer.locator('button:has-text("Start Timer")').click();
    await page.waitForTimeout(1150);
    assertCheck(sec, 'Timer starts running', await timerDrawer.locator('button:has-text("Pause")').isVisible());
    await timerDrawer.locator('button:has-text("Pause")').click();
    assertCheck(sec, 'Timer pauses', await timerDrawer.locator('button:has-text("Resume")').isVisible());
    await timerDrawer.locator('button:has-text("Reset")').click();
    assertCheck(sec, 'Timer resets to Ready', await timerDrawer.locator('text=0:45').first().isVisible());
    await timerDrawer.locator('button[aria-label="Close timer"]').click();

    // ------------------------------------------------------------------
    // E. Party Toolkit Modal (All 4 Tabs)
    // ------------------------------------------------------------------
    await page.locator('button[aria-label="Open Party Toolkit"]').click();
    const toolkitModal = page.locator('[role="dialog"][aria-label="Party Toolkit"]');
    await toolkitModal.waitFor({ state: 'visible', timeout: 5000 });
    await assertPageHealth(page, sec, 'Party Toolkit (Dice)');

    // Tab 1: Dice
    await toolkitModal.locator('button:text-is("3")').click();
    await toolkitModal.locator('button:has-text("Roll Dice")').click();
    await page.waitForTimeout(700);
    assertCheck(sec, 'Party Toolkit Dice rolled', await toolkitModal.locator('text=Total').isVisible());

    // Tab 2: First Player
    await toolkitModal.locator('button[title="First Player Picker"]').click();
    await toolkitModal.locator('button:has-text("Pick Random First Player")').click();
    await toolkitModal.locator('text=Up First!').waitFor({ state: 'visible', timeout: 5000 });
    assertCheck(sec, 'Party Toolkit First Player picked', true);

    // Tab 3: Color & Letter Spinner
    await toolkitModal.locator('button[title="Color & Letter Spinner"]').click();
    await toolkitModal.locator('button:has-text("Spin Marker Color")').click();
    await page.waitForTimeout(1050);
    await toolkitModal.locator('button:has-text("Party Letter")').click();
    await toolkitModal.locator('button:has-text("Spin Random Letter")').click();
    await page.waitForTimeout(1050);
    assertCheck(sec, 'Party Toolkit Color & Letter Spinner exercised', true);

    // Tab 4: Coin Flip
    await toolkitModal.locator('button[title="Coin Flip"]').click();
    await toolkitModal.locator('button:has-text("Flip Coin")').click();
    await page.waitForTimeout(750);
    assertCheck(sec, 'Party Toolkit Coin Flip exercised', await toolkitModal.locator('text=Flip #1').isVisible());
    await toolkitModal.locator('button[aria-label="Close Party Toolkit"]').click();

    // ------------------------------------------------------------------
    // F. Live Table Modal (Host QR + Join Code Validation + Clean Close)
    // ------------------------------------------------------------------
    await page.locator('button[aria-label="Live Multi-Phone Table"]').click();
    const roomModal = page.locator('[role="dialog"][aria-label="Live Multi-Phone Table"]');
    await roomModal.waitFor({ state: 'visible', timeout: 5000 });
    await assertPageHealth(page, sec, 'Live Table Modal (Setup)');

    // Join tab validation
    await roomModal.locator('button:has-text("Join Table")').first().click();
    const codeInput = roomModal.locator('#room-code-input');
    const joinSubmitBtn = roomModal.locator('button[type="submit"]:has-text("Join Table")');
    await codeInput.fill('AB');
    assertCheck(sec, 'Live Table Join rejects <4-letter code', await joinSubmitBtn.isDisabled());
    await codeInput.fill('MINT');
    assertCheck(sec, 'Live Table Join enables on 4-letter code', !(await joinSubmitBtn.isDisabled()));

    // Host tab -> QR SVG + 4-letter code
    await roomModal.locator('button:has-text("Host Table")').click();
    await roomModal.locator('#room-name-input').fill('Melinda');
    await roomModal.locator('button[type="submit"]:has-text("Start Live Table")').click();

    const qrContainer = roomModal.locator('.whiteboard-frame svg').first();
    await qrContainer.waitFor({ state: 'visible', timeout: 6000 });
    await page.waitForFunction(() => {
      const svg = document.querySelector('[role="dialog"][aria-label="Live Multi-Phone Table"] .whiteboard-frame svg');
      if (!svg) return false;
      const r = svg.getBoundingClientRect();
      return r.width > 40 && r.height > 40;
    }, { timeout: 4000 });
    const qrBox = await qrContainer.boundingBox();
    assertCheck(
      sec,
      'Live Table Host renders QR <svg>',
      Boolean(qrBox && qrBox.width > 40 && qrBox.height > 40),
      qrBox ? `${Math.round(qrBox.width)}x${Math.round(qrBox.height)}` : 'null'
    );

    const codeText = (await roomModal.locator('.whiteboard-frame').innerText()).match(/\b[A-Z0-9]{4}\b/);
    assertCheck(sec, 'Live Table Host displays 4-letter Table Code', Boolean(codeText), codeText?.[0] || '');
    await assertPageHealth(page, sec, 'Live Table Modal (Connected Host)');

    // End table cleanly so subsequent solo tests stay in solo mode
    await roomModal.locator('button:has-text("My Profile")').click();
    await roomModal.locator('button:has-text("End Table")').click();
    await roomModal.locator('button[aria-label="Close Live Table modal"]').click();

    // ------------------------------------------------------------------
    // G. Game Detail, Tabs, Quick Rules, Privacy Curtains & Co-op Mode
    // ------------------------------------------------------------------

    // 1) Back to Back: Play/Rules/Hall of Fame tabs, Quick Rules preserves Play state, Tap PassPhoneCard
    await page.goto(`${baseUrl}#/game/back-to-back`, { waitUntil: 'networkidle' });
    await page.locator('h1:has-text("Back to Back")').waitFor({ state: 'visible', timeout: 8000 });
    await assertPageHealth(page, sec, 'Game: back-to-back (Play)');

    // Tap curtain mode on Back to Back
    await page.locator('button:has-text("Reveal Secret Word")').click();
    await page.locator('button:has-text("Hide & Flip Clue #1")').waitFor({ state: 'visible', timeout: 3000 });
    await page.locator('button:has-text("Hide & Flip Clue #1")').click();
    await page.locator('text=Clue 1 of 5 Revealed').waitFor({ state: 'visible', timeout: 3000 });
    assertCheck(sec, 'Back to Back tap PassPhoneCard reveals & advances cleanly', true);

    // Quick Rules drawer preserves Play state ("Clue 1 of 5 Revealed")
    await page.locator('button:has-text("Quick Rules")').click();
    const quickRulesDialog = page.locator('[role="dialog"][aria-label*="Quick Rules"]');
    await quickRulesDialog.waitFor({ state: 'visible', timeout: 3000 });
    await assertPageHealth(page, sec, 'Quick Rules Drawer');
    await quickRulesDialog.locator('button[aria-label="Close Quick Rules"]').click();
    assertCheck(sec, 'Quick Rules preserves Play state', await page.locator('text=Clue 1 of 5 Revealed').isVisible());

    // Switch Play / Rules / Hall of Fame tabs
    await page.locator('button[role="tab"]:has-text("Rules")').click();
    await page.locator('text=How a Round Plays').first().waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    await assertPageHealth(page, sec, 'Game: back-to-back (Rules)');

    await page.locator('button[role="tab"]').filter({ hasText: /Hall of Fame|Scores/i }).click();
    await page.waitForTimeout(250);
    await assertPageHealth(page, sec, 'Game: back-to-back (Hall of Fame)');
    await page.locator('button[role="tab"]:has-text("Play")').click();

    // 2) The Chameleon: Tap PassPhoneCard multi-seat deal
    await page.goto(`${baseUrl}#/game/the-chameleon`, { waitUntil: 'networkidle' });
    await page.locator('h1:has-text("The Chameleon")').waitFor({ state: 'visible', timeout: 8000 });
    await assertPageHealth(page, sec, 'Game: the-chameleon');
    await page.locator('button:has-text("Deal Secret Roles")').click();
    const chamRevealBtn = page.locator('button:has-text("Reveal")').first();
    await chamRevealBtn.waitFor({ state: 'visible', timeout: 3000 });
    await chamRevealBtn.click();
    const chamHideBtn = page.locator('button:has-text("Hide & Pass")').first();
    await chamHideBtn.waitFor({ state: 'visible', timeout: 3000 });
    await chamHideBtn.click();
    assertCheck(sec, 'The Chameleon tap PassPhoneCard re-locks for next player', await page.locator('text=Player 2 of').isVisible());

    // 3) Just One: Hold-to-Peek PassPhoneCard
    await page.goto(`${baseUrl}#/game/just-one`, { waitUntil: 'networkidle' });
    await page.locator('h1:has-text("Just One")').waitFor({ state: 'visible', timeout: 8000 });
    await assertPageHealth(page, sec, 'Game: just-one');
    await page.locator('button:has-text("Options")').click();
    await page.locator('button:has-text("Hold to Peek")').click();
    await page.locator('button:has-text("Options")').click();
    await page.locator('button:text-is("3")').click();
    const holdBtn = page.locator('button:has-text("Reveal Mystery Word #3")').first();
    await holdBtn.waitFor({ state: 'visible', timeout: 3000 });
    await holdBtn.scrollIntoViewIfNeeded();
    const holdBox = await holdBtn.boundingBox();
    if (!holdBox) throw new Error('Hold to Peek button has no bounding box');
    await page.mouse.move(holdBox.x + holdBox.width / 2, holdBox.y + holdBox.height / 2);
    await page.mouse.down();
    await page.locator('text=Release anywhere to lock').waitFor({ state: 'visible', timeout: 3000 });
    assertCheck(sec, 'Just One hold PassPhoneCard reveals on press', true);
    await page.mouse.up();
    await holdBtn.waitFor({ state: 'visible', timeout: 3000 });
    assertCheck(sec, 'Just One hold PassPhoneCard re-locks on release', true);

    // 4) Blank Slate: Co-op Mode toggle
    await page.goto(`${baseUrl}#/game/blank-slate`, { waitUntil: 'networkidle' });
    await page.locator('h1:has-text("Blank Slate")').waitFor({ state: 'visible', timeout: 8000 });
    await assertPageHealth(page, sec, 'Game: blank-slate');
    await page.locator('button:has-text("Options")').click();
    await page.locator('button:has-text("Co-op: Perfect Pairs")').click();
    assertCheck(sec, 'Blank Slate Co-op toggle activates Co-op mode', await page.locator('text=Spotless').isVisible());

    // 5) Cranium & Scattergories responsiveness & layout check
    await page.goto(`${baseUrl}#/game/cranium`, { waitUntil: 'networkidle' });
    await page.locator('h1:has-text("Cranium")').waitFor({ state: 'visible', timeout: 8000 });
    await assertPageHealth(page, sec, 'Game: cranium');

    await page.goto(`${baseUrl}#/game/scattergories`, { waitUntil: 'networkidle' });
    await page.locator('h1:has-text("Scattergories")').waitFor({ state: 'visible', timeout: 8000 });
    await assertPageHealth(page, sec, 'Game: scattergories');

    // 6) Smug Owls: 5-card riddle geometry, Smug Owl standee, Round 1 slap -> 3-card score -> Round 2, Rules illustration (isolated localStorage)
    const storageSnapshot = await page.evaluate(() => JSON.stringify(localStorage));
    try {
      await page.goto(`${baseUrl}#/game/smug-owls`, { waitUntil: 'networkidle' });
      await page.locator('h1:has-text("Smug Owls")').waitFor({ state: 'visible', timeout: 8000 });
      await assertPageHealth(page, sec, 'Game: smug-owls (Face-down)');

      // Verify all 5 cards + Smug Owl standee render without clipping or overlap
      const cardIds = [
        'smug-owls-card-what',
        'smug-owls-card-left',
        'smug-owls-card-conjunction',
        'smug-owls-card-right',
        'smug-owls-card-question',
      ];
      for (const id of cardIds) {
        await page.locator(`[data-testid="${id}"]`).waitFor({ state: 'visible', timeout: 5000 });
      }
      await page.locator('[data-testid="smug-owls-standee"]').waitFor({ state: 'visible', timeout: 5000 });

      const layoutReport = await page.evaluate((ids) => {
        const rects = ids.map((id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          const r = el.getBoundingClientRect();
          return { id, left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
        });
        const clipped = rects.filter((r) => r.width <= 0 || r.height <= 0 || r.left < 0 || r.right > window.innerWidth + 1);
        const overlaps = [];
        for (let i = 0; i < rects.length; i++) {
          for (let j = i + 1; j < rects.length; j++) {
            const a = rects[i];
            const b = rects[j];
            const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
            const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
            if (ix > 1 && iy > 1) {
              overlaps.push(`${a.id} vs ${b.id}`);
            }
          }
        }
        return { clipped, overlaps };
      }, cardIds);
      assertCheck(
        sec,
        'Smug Owls 5-card riddle has zero clipping or overlap',
        layoutReport.clipped.length === 0 && layoutReport.overlaps.length === 0,
        JSON.stringify(layoutReport)
      );

      // Reveal Round 1 Riddle
      await page.locator('[data-testid="smug-owls-reveal-btn"]').click();
      await page.locator('[data-testid^="smug-owls-crown-"]').first().waitFor({ state: 'visible', timeout: 4000 });
      await assertPageHealth(page, sec, 'Game: smug-owls (Revealed)');

      // Crown first player as Smug Owl, proceed to 3-card scoring, award All 3, commit to Round 2
      await page.locator('[data-testid^="smug-owls-crown-"]').first().click();
      await page.locator('[data-testid="smug-owls-go-score-btn"]').waitFor({ state: 'visible', timeout: 4000 });
      await page.locator('[data-testid="smug-owls-go-score-btn"]').click();
      await page.locator('button:text-is("All 3")').first().click();
      // Synchronous double-click regression guard: must award +3 once and advance to Rd 2/8 (not +6 or Rd 3/8)
      await page.evaluate(() => {
        const btn = document.querySelector('[data-testid="smug-owls-commit-btn"]');
        if (!(btn instanceof HTMLButtonElement)) throw new Error('Missing commit button');
        btn.click();
        btn.click();
      });
      await page.locator('text=Rd 2/8').first().waitFor({ state: 'visible', timeout: 4000 });
      const rd3Visible = await page.locator('text=Rd 3/8').first().isVisible().catch(() => false);
      const sixVisible = await page.locator('text=(6 total)').first().isVisible().catch(() => false);
      assertCheck(
        sec,
        'Smug Owls synchronous double-click awards +3 once & advances to Round 2/8',
        !rd3Visible && !sixVisible,
        `rd3=${rd3Visible}, six=${sixVisible}`
      );

      // Rules tab illustration check
      await page.locator('button[role="tab"]:has-text("Rules")').click();
      await page.locator('text=How a Round Plays').first().waitFor({ state: 'visible', timeout: 5000 });
      await page.locator('text=5-Card Riddle').first().waitFor({ state: 'visible', timeout: 5000 });
      await assertPageHealth(page, sec, 'Game: smug-owls (Rules)');
    } finally {
      await page.evaluate((snap) => {
        localStorage.clear();
        const parsed = JSON.parse(snap || '{}');
        for (const [k, v] of Object.entries(parsed)) {
          localStorage.setItem(k, v);
        }
      }, storageSnapshot);
      await page.goto('about:blank');
      await page.goto(baseUrl, { waitUntil: 'networkidle' });
    }

    // ------------------------------------------------------------------
    // H. RoundEndCard & Hall of Fame Logging on balderdash, boggle, railroad-ink
    // ------------------------------------------------------------------
    async function testHallOfFameQuickLog(slug, winnerName) {
      const logBtn = page.locator('button:has-text("Log to Hall of Fame")').first();
      await logBtn.waitFor({ state: 'visible', timeout: 5000 });
      await logBtn.click();
      await page.locator('input[placeholder*="Alex" i]').first().fill(winnerName);
      await page.locator('button[type="submit"]:has-text("Save to Hall of Fame")').first().click();
      await page.locator('text=Saved to Hall of Fame').first().waitFor({ state: 'visible', timeout: 3000 });
      assertCheck(sec, `${slug}: RoundEndCard logs to Hall of Fame`, true);
    }

    // 1) Balderdash
    await page.goto(`${baseUrl}#/game/balderdash`, { waitUntil: 'networkidle' });
    await page.locator('h1:has-text("Balderdash")').waitFor({ state: 'visible', timeout: 8000 });
    await assertPageHealth(page, sec, 'Game: balderdash');
    await page.locator('button:has-text("Reveal Real Answer")').first().click();
    const finishBalderdash = page.locator('button:has-text("Finish Match")').first();
    await finishBalderdash.waitFor({ state: 'visible', timeout: 4000 });
    await finishBalderdash.click();
    await testHallOfFameQuickLog('balderdash', `${viewport.name}-Dasher`);

    // 2) Boggle
    await page.goto(`${baseUrl}#/game/boggle`, { waitUntil: 'networkidle' });
    await page.locator('h1:has-text("Boggle")').waitFor({ state: 'visible', timeout: 8000 });
    await assertPageHealth(page, sec, 'Game: boggle');
    const scoreRoundBtn = page.locator('button:has-text("Score Round")').first();
    await scoreRoundBtn.waitFor({ state: 'visible', timeout: 4000 });
    await scoreRoundBtn.click();
    const finishBoggle = page.locator('button:has-text("Finish Match")').first();
    await finishBoggle.waitFor({ state: 'visible', timeout: 4000 });
    await finishBoggle.click();
    await testHallOfFameQuickLog('boggle', `${viewport.name}-Wordsmith`);

    // 3) Railroad Ink
    await page.goto(`${baseUrl}#/game/railroad-ink`, { waitUntil: 'networkidle' });
    await page.locator('h1:has-text("Railroad Ink")').waitFor({ state: 'visible', timeout: 8000 });
    await assertPageHealth(page, sec, 'Game: railroad-ink');
    for (let r = 2; r <= 7; r++) {
      const rollBtn = page.locator(`button:has-text("Roll Round ${r} Dice")`).first();
      await rollBtn.waitFor({ state: 'visible', timeout: 4000 });
      await rollBtn.click();
      await page.waitForTimeout(650);
    }
    const finishRail = page.locator('button:has-text("Finish Game"), button:has-text("Finish & Log")').first();
    await finishRail.waitFor({ state: 'visible', timeout: 4000 });
    await finishRail.click();
    await testHallOfFameQuickLog('railroad-ink', `${viewport.name}-Engineer`);

    // Verify HallOfFameModal now renders the logged entries cleanly
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.locator('button[aria-label="Open Hall of Fame"]').click();
    await hofModal.waitFor({ state: 'visible', timeout: 5000 });
    await assertPageHealth(page, sec, 'Hall of Fame Modal (populated)');
    assertCheck(
      sec,
      'Hall of Fame shows logged entries',
      await hofModal.locator(`text=${viewport.name}-Engineer`).first().isVisible()
    );
    await hofModal.locator('button[aria-label="Close Hall of Fame"]').click();

    assertCheck(sec, 'Zero uncaught pageerror events', pageErrors.length === 0, pageErrors.join(' | '));
    assertCheck(sec, 'Zero console.error events', consoleErrors.length === 0, consoleErrors.join(' | '));
  } finally {
    await context.close();
  }
}

/* ============================================================================
   MAIN
   ============================================================================ */

async function main() {
  console.log('=== Mightboard Games Black-Box Acceptance Suite ===');

  runRepoCrossCheck();
  runBuildArtifactChecks();

  if (!fs.existsSync(PLAYWRIGHT_ENTRY)) {
    throw new Error(`playwright-core not found at ${PLAYWRIGHT_ENTRY}. Run npm install in print_studio/.`);
  }

  const { chromium } = await import(pathToFileURL(PLAYWRIGHT_ENTRY).href);
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}/`;
  const preview = startVitePreview(port);
  let browser = null;

  try {
    await waitForServer(baseUrl, 20000);
    console.log(`\nPreview server ready at ${baseUrl}`);

    browser = await chromium.launch({
      executablePath: resolveBrowserExecutable(),
      headless: true,
      args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none'],
    });

    for (const vp of VIEWPORTS) {
      await runViewportE2E(browser, baseUrl, vp);
    }
  } catch (err) {
    console.error('\n[PREVIEW / E2E ERROR]', err?.message || err);
    const logs = preview.getLogs();
    if (logs.trim()) {
      console.error('--- Vite preview logs ---\n' + logs.trim());
    }
    throw err;
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    await stopProcess(preview.child);
  }

  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(`\n[VERIFY FAILED] ${err?.message || err}`);
  process.exit(1);
});
