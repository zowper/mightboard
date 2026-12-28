#!/usr/bin/env node
/**
 * Standalone Black-Box Acceptance Suite for "Smug Owls" (#27).
 *
 * Validates:
 *  1. Catalog & Rules Integrity (docs/GAME_CATALOG.json, #27 placement, 34 games,
 *     wording & coverage, zero placeholders, single-source catalog invariant).
 *  2. Card Set & Grammar Integrity (app/src/games/data/smug-owls.ts: exact 89
 *     Riddle cards + 17 Conjunction cards + "What"/"?" anchors, zero duplicates,
 *     grammatical compatibility across combinations).
 *  3. Artwork & Asset Integrity (864x1152 dimensions on smug-owls.webp & .png).
 *  4. Playwright Rendered Layout, Contrast, & Interactive Checks across
 *     Desktop (1440x900) and Mobile (375x812) against `app/dist` vite preview:
 *     - Zero console.error / pageerror, zero broken imgs, zero horizontal overflow
 *     - Zero dark/black inputs, readable WCAG text contrast
 *     - Bounding-box checks on the 5-card riddle assembly ("What", Left, Conj, Right, "?")
 *       and Smug Owl badge/controls (zero overlaps, zero clipped/overflowing cards)
 *     - Play tab interactive flow (reveal, slap / crown Smug Owl, 3-card 2+1 or 3-0 award,
 *       round progression, Calm Whiteboard mode toggle via Options)
 *     - Rules tab check (SmugOwlsIllustration SVG, callouts, worked example)
 *
 * Usage:
 *   node scripts/verify_smug_owls.mjs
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
const CATALOG_PATH = path.join(ROOT, 'docs', 'GAME_CATALOG.json');
const LEGACY_CATALOG_PATH = path.join(APP_DIR, 'src', 'games', 'catalog.json');
const DATA_TS_PATH = path.join(APP_DIR, 'src', 'games', 'data', 'smug-owls.ts');
const WEBP_PATH = path.join(APP_DIR, 'public', 'artwork', 'smug-owls.webp');
const PNG_PATH = path.join(ROOT, 'assets', 'artwork', 'smug-owls.png');
const DIST_WEBP_PATH = path.join(DIST_DIR, 'artwork', 'smug-owls.webp');
const PLAYWRIGHT_CORE_ENTRY = path.join(
  ROOT,
  'print_studio',
  'node_modules',
  'playwright-core',
  'index.mjs'
);
const PLAYWRIGHT_PKG_ENTRY = path.join(
  ROOT,
  'print_studio',
  'node_modules',
  'playwright',
  'index.mjs'
);

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
];

const PLACEHOLDER_RE = /\b(?:TODO|TBD|lorem|ipsum|placeholder)\b/i;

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

/* ============================================================================
   1. CATALOG & RULES INTEGRITY
   ============================================================================ */

function verifyCatalogAndRules() {
  const sec = 'CatalogAndRules';
  console.log('\n=== 1. Catalog & Rules Integrity ===');

  assertCheck(
    sec,
    'Single-source catalog invariant (legacy app/src/games/catalog.json absent)',
    !fs.existsSync(LEGACY_CATALOG_PATH)
  );
  assertCheck(sec, 'docs/GAME_CATALOG.json exists', fs.existsSync(CATALOG_PATH));

  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  assertCheck(
    sec,
    'Catalog contains 34 games',
    Array.isArray(catalog) && catalog.length === 34,
    `found ${catalog?.length}`
  );

  // Verify alphabetical sort ignoring A/An/The and sequential #1..#34
  const expectedSorted = [...catalog].sort(
    (a, b) =>
      stripLeadingArticle(a.title).localeCompare(stripLeadingArticle(b.title), 'en', {
        sensitivity: 'base',
      }) || a.title.localeCompare(b.title, 'en', { sensitivity: 'base' })
  );

  let orderOk = true;
  for (let i = 0; i < catalog.length; i++) {
    if (catalog[i].id !== expectedSorted[i].id || catalog[i].number !== i + 1) {
      orderOk = false;
      recordFail(
        sec,
        `Order/number mismatch at index ${i}`,
        `got #${catalog[i].number} ${catalog[i].id}, expected #${i + 1} ${expectedSorted[i].id}`
      );
    }
  }
  assertCheck(sec, 'Catalog sorted alphabetically #1..#34 (with #28..#34 sequential)', orderOk);

  const smug = catalog.find((g) => g.id === 'smug-owls');
  assertCheck(sec, 'Smug Owls exists in catalog', Boolean(smug));
  assertCheck(sec, 'Smug Owls is #27', smug.number === 27, `number=${smug.number}`);
  assertCheck(
    sec,
    'Smug Owls positioned between #26 scattergories and #28',
    catalog[25]?.id === 'scattergories' && catalog[26]?.id === 'smug-owls' && catalog[27]?.number === 28,
    `neighbors: #26=${catalog[25]?.id}, #27=${catalog[26]?.id}, #28=${catalog[27]?.id}`
  );

  assertCheck(sec, 'players is "3–12"', smug.players === '3–12', `players=${smug.players}`);
  assertCheck(sec, 'minPlayers is 3', smug.minPlayers === 3, `minPlayers=${smug.minPlayers}`);
  assertCheck(sec, 'maxPlayers is 12', smug.maxPlayers === 12, `maxPlayers=${smug.maxPlayers}`);
  assertCheck(sec, 'mode is "Competitive"', smug.mode === 'Competitive', `mode=${smug.mode}`);
  assertCheck(sec, 'hasCoopMode is false', smug.hasCoopMode === false, `hasCoopMode=${smug.hasCoopMode}`);
  assertCheck(sec, 'id is "smug-owls"', smug.id === 'smug-owls', `id=${smug.id}`);
  assertCheck(
    sec,
    'artwork matches explicit field or derived app/public/artwork/smug-owls.webp',
    smug.artwork !== undefined
      ? smug.artwork === '/artwork/smug-owls.webp'
      : fs.existsSync(path.join(APP_DIR, 'public', 'artwork', `${smug.id}.webp`)),
    smug.artwork !== undefined
      ? `artwork=${smug.artwork}`
      : `derived app/public/artwork/${smug.id}.webp exists`
  );
  assertCheck(
    sec,
    'categories excludes "Co-op"',
    Array.isArray(smug.categories) && !smug.categories.includes('Co-op'),
    JSON.stringify(smug.categories)
  );

  // cardRules & fullRulesMarkdown
  const cr = smug.cardRules;
  assertCheck(
    sec,
    'cardRules exists with required non-empty fields',
    Boolean(
      cr &&
        typeof cr.overview === 'string' &&
        cr.overview.trim().length > 10 &&
        Array.isArray(cr.setup) &&
        cr.setup.length >= 2 &&
        Array.isArray(cr.howToPlay) &&
        cr.howToPlay.length >= 3 &&
        Array.isArray(cr.scoringAndWin) &&
        cr.scoringAndWin.length >= 2
    )
  );

  const md = smug.fullRulesMarkdown;
  assertCheck(
    sec,
    'fullRulesMarkdown exists and is substantive',
    typeof md === 'string' && md.trim().length > 200,
    `length=${md?.length || 0}`
  );

  // Zero placeholders across cardRules, fullRulesMarkdown, and rules
  const serialized = JSON.stringify({ cardRules: cr, fullRulesMarkdown: md, rules: smug.rules });
  const placeholderMatch = serialized.match(PLACEHOLDER_RE);
  assertCheck(
    sec,
    'Zero placeholder tokens (TODO/TBD/lorem/placeholder)',
    !placeholderMatch,
    placeholderMatch ? `found "${placeholderMatch[0]}"` : 'clean'
  );

  // Rules coverage check across cardRules + fullRulesMarkdown
  const combinedRulesText = `${JSON.stringify(cr)}\n${md}`;
  const coverageChecks = [
    { label: 'Covers setup ("What" & "?" anchors / decks)', re: /what.*["?']|conjunction|left.*right/is },
    { label: 'Covers 8 rounds', re: /\b(?:8|eight)\s+rounds?\b|\b8\s+conjunction/i },
    { label: 'Covers slap mechanic', re: /\bslap\b/i },
    { label: 'Covers Smug Owl judge', re: /smug owl/i },
    { label: 'Covers 3-card award (1 pt each / split)', re: /\b3\s+cards?\b|\bthree\s+cards?\b/i },
    {
      label: 'Covers edge cases (simultaneous slap / grammar / ties / calm variant)',
      re: /(?:simultaneous|same time|deadlock|tie|no wrong grammar|whiteboard|calm|13–15|13-15)/i,
    },
  ];
  for (const chk of coverageChecks) {
    assertCheck(sec, chk.label, chk.re.test(combinedRulesText));
  }
}

/* ============================================================================
   2. CARD SET & GRAMMAR INTEGRITY (app/src/games/data/smug-owls.ts)
   ============================================================================ */

async function loadSmugOwlsDataModule() {
  const tsEntry = path.join(APP_DIR, 'node_modules', 'typescript', 'lib', 'typescript.js');
  if (!fs.existsSync(tsEntry)) {
    throw new Error(`TypeScript compiler not found at ${tsEntry}`);
  }
  const tsMod = await import(pathToFileURL(tsEntry).href);
  const ts = tsMod.default || tsMod;
  const source = fs.readFileSync(DATA_TS_PATH, 'utf8');
  const { outputText, diagnostics } = ts.transpileModule(source, {
    fileName: DATA_TS_PATH,
    reportDiagnostics: true,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      isolatedModules: true,
    },
  });
  if (diagnostics && diagnostics.length > 0) {
    const errs = diagnostics
      .filter((d) => d.category === ts.DiagnosticCategory.Error)
      .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'));
    if (errs.length > 0) {
      throw new Error(`TS transpile errors in smug-owls.ts: ${errs.join('; ')}`);
    }
  }
  const dataUrl = `data:text/javascript;base64,${Buffer.from(outputText, 'utf8').toString('base64')}`;
  return import(dataUrl);
}

async function verifyCardSetAndGrammar() {
  const sec = 'CardSetAndGrammar';
  console.log('\n=== 2. Card Set & Grammar Integrity ===');

  assertCheck(sec, 'smug-owls.ts exists', fs.existsSync(DATA_TS_PATH));
  const mod = await loadSmugOwlsDataModule();

  const riddles = mod.SMUG_OWLS_RIDDLE_CARDS;
  const conjunctions = mod.SMUG_OWLS_CONJUNCTION_CARDS;
  const anchors = mod.SMUG_OWLS_ANCHORS;

  assertCheck(
    sec,
    'SMUG_OWLS_RIDDLE_CARDS has exact count 89',
    Array.isArray(riddles) && riddles.length === 89,
    `count=${riddles?.length}`
  );
  assertCheck(
    sec,
    'SMUG_OWLS_CONJUNCTION_CARDS has exact count 17',
    Array.isArray(conjunctions) && conjunctions.length === 17,
    `count=${conjunctions?.length}`
  );
  assertCheck(
    sec,
    'SMUG_OWLS_ANCHORS has "What" and "?"',
    Boolean(anchors && anchors.left === 'What' && anchors.right === '?'),
    JSON.stringify(anchors)
  );

  // Check uniqueness, non-empty, trimming, no placeholders, lowercase start
  const seenRiddleIds = new Set();
  const seenRiddleTexts = new Set();
  const badRiddles = [];

  for (let i = 0; i < riddles.length; i++) {
    const card = riddles[i];
    const id = card?.id;
    const text = card?.text;
    if (typeof id !== 'string' || !id.trim()) {
      badRiddles.push(`index ${i}: missing id`);
      continue;
    }
    if (seenRiddleIds.has(id)) badRiddles.push(`duplicate id "${id}"`);
    seenRiddleIds.add(id);

    if (typeof text !== 'string' || !text.trim()) {
      badRiddles.push(`${id}: empty text`);
      continue;
    }
    if (text !== text.trim()) {
      badRiddles.push(`${id}: untrimmed whitespace "${text}"`);
    }
    if (/\s{2,}/.test(text)) {
      badRiddles.push(`${id}: consecutive spaces "${text}"`);
    }
    const norm = text.toLowerCase();
    if (seenRiddleTexts.has(norm)) {
      badRiddles.push(`${id}: duplicate text "${text}"`);
    }
    seenRiddleTexts.add(norm);

    if (PLACEHOLDER_RE.test(text)) {
      badRiddles.push(`${id}: placeholder text "${text}"`);
    }
    if (!/^[a-z]/.test(text)) {
      badRiddles.push(`${id}: expected lowercase start for mid-sentence assembly, got "${text}"`);
    }
    if (/[.?!]$/.test(text)) {
      badRiddles.push(`${id}: unexpected trailing punctuation "${text}"`);
    }
  }
  assertCheck(
    sec,
    'All 89 Riddle cards unique, trimmed, non-empty, zero placeholders',
    badRiddles.length === 0,
    badRiddles.slice(0, 5).join(' | ')
  );

  const seenConjIds = new Set();
  const seenConjTexts = new Set();
  const badConjs = [];

  for (let i = 0; i < conjunctions.length; i++) {
    const card = conjunctions[i];
    const id = card?.id;
    const text = card?.text;
    if (typeof id !== 'string' || !id.trim()) {
      badConjs.push(`index ${i}: missing id`);
      continue;
    }
    if (seenConjIds.has(id)) badConjs.push(`duplicate id "${id}"`);
    seenConjIds.add(id);

    if (typeof text !== 'string' || !text.trim()) {
      badConjs.push(`${id}: empty text`);
      continue;
    }
    if (text !== text.trim()) {
      badConjs.push(`${id}: untrimmed whitespace "${text}"`);
    }
    if (/\s{2,}/.test(text)) {
      badConjs.push(`${id}: consecutive spaces "${text}"`);
    }
    const norm = text.toLowerCase();
    if (seenConjTexts.has(norm)) {
      badConjs.push(`${id}: duplicate text "${text}"`);
    }
    seenConjTexts.add(norm);

    if (PLACEHOLDER_RE.test(text)) {
      badConjs.push(`${id}: placeholder text "${text}"`);
    }
    if (!/^[a-z]/.test(text)) {
      badConjs.push(`${id}: expected lowercase start, got "${text}"`);
    }
    if (/[.?!]$/.test(text)) {
      badConjs.push(`${id}: unexpected trailing punctuation "${text}"`);
    }
  }
  assertCheck(
    sec,
    'All 17 Conjunction cards unique, trimmed, non-empty, zero placeholders',
    badConjs.length === 0,
    badConjs.slice(0, 5).join(' | ')
  );

  // Structural 3rd-person singular predicate & conjunction compatibility checks
  const PREDICATE_OPENER_RE =
    /^(?:is|isn't|was|wasn't|has|hasn't|can|can't|cannot|does|doesn't|will|won't|would|wouldn't|could|couldn't|should|shouldn't|may|might|must|gets|makes|takes|always|never|often|sometimes|usually|rarely|still|only|just|actually|secretly|literally|almost|nearly|[a-z]+s)\b/i;

  const nonPredicateRiddles = riddles
    .filter((r) => !PREDICATE_OPENER_RE.test(r.text))
    .map((r) => `${r.id}: "${r.text}"`);
  assertCheck(
    sec,
    'All 89 Riddle cards use 3rd-person singular predicate form',
    nonPredicateRiddles.length === 0,
    nonPredicateRiddles.slice(0, 5).join(' | ')
  );

  // Conjunction ending check: should not end with dangling articles/prepositions that clash with "is ..." or "<verb>s"
  const DANGLING_END_RE = /\b(?:a|an|the|to|of|in|on|at|for|with|from|into|onto|by)$/i;
  const badConjEndings = conjunctions
    .filter((c) => DANGLING_END_RE.test(c.text))
    .map((c) => `${c.id}: "${c.text}"`);
  assertCheck(
    sec,
    'All 17 Conjunction cards end cleanly before 3rd-person predicates',
    badConjEndings.length === 0,
    badConjEndings.slice(0, 5).join(' | ')
  );

  // Full boundary compatibility check across all L + C and C + R combinations (89*17*2 = 3026 joins)
  // plus sampled full "What [L] [C] [R]?" riddles
  const DOUBLE_WORD_RE = /\b([a-z]+)\s+\1\b/i;
  const boundaryErrors = [];
  for (const conj of conjunctions) {
    for (const r of riddles) {
      const leftJoin = `${r.text} ${conj.text}`;
      const rightJoin = `${conj.text} ${r.text}`;
      if (/\s{2,}/.test(leftJoin) || /\s{2,}/.test(rightJoin)) {
        boundaryErrors.push(`double space around "${conj.text}" & "${r.text}"`);
      }
      // Check boundary duplicate word (e.g. "... it" + "it ...")
      const rWords = r.text.split(' ');
      const cWords = conj.text.split(' ');
      if (rWords[rWords.length - 1].toLowerCase() === cWords[0].toLowerCase()) {
        boundaryErrors.push(`boundary repeat "${r.text}" + "${conj.text}"`);
      }
      if (cWords[cWords.length - 1].toLowerCase() === rWords[0].toLowerCase()) {
        boundaryErrors.push(`boundary repeat "${conj.text}" + "${r.text}"`);
      }
    }
  }
  assertCheck(
    sec,
    `Boundary join check across all ${riddles.length * conjunctions.length * 2} Riddle×Conjunction pairs`,
    boundaryErrors.length === 0,
    boundaryErrors.slice(0, 5).join(' | ')
  );

  // Sample 34 full assembled riddles covering every conjunction and a spread of riddles
  const sampleBroken = [];
  for (let i = 0; i < conjunctions.length * 2; i++) {
    const left = riddles[(i * 7) % riddles.length];
    const conj = conjunctions[i % conjunctions.length];
    const right = riddles[(i * 13 + 3) % riddles.length];
    if (left.id === right.id) continue;
    const sentence = `${anchors.left} ${left.text} ${conj.text} ${right.text}${anchors.right}`;
    if (
      !sentence.startsWith('What ') ||
      !sentence.endsWith('?') ||
      /\s{2,}/.test(sentence) ||
      DOUBLE_WORD_RE.test(sentence)
    ) {
      sampleBroken.push(sentence);
    }
  }
  assertCheck(
    sec,
    'Sampled "What [Left] [Conjunction] [Right]?" sentences assemble cleanly',
    sampleBroken.length === 0,
    sampleBroken.slice(0, 3).join(' | ')
  );
}

/* ============================================================================
   3. ARTWORK & ASSET INTEGRITY (864x1152 WebP & PNG)
   ============================================================================ */

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 24) throw new Error('File too small to be PNG');
  const sig = buf.subarray(0, 8);
  const expectedSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!sig.equals(expectedSig)) throw new Error('Invalid PNG signature');
  const chunkType = buf.subarray(12, 16).toString('ascii');
  if (chunkType !== 'IHDR') throw new Error(`Expected IHDR chunk, got ${chunkType}`);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

function readWebpDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 30) throw new Error('File too small to be WebP');
  if (buf.subarray(0, 4).toString('ascii') !== 'RIFF' || buf.subarray(8, 12).toString('ascii') !== 'WEBP') {
    throw new Error('Invalid RIFF/WEBP header');
  }
  const chunk = buf.subarray(12, 16).toString('ascii');
  if (chunk === 'VP8X') {
    // VP8X: flags(4) + reserved(3)? No: bytes 24..26 = width-1 (24-bit LE), 27..29 = height-1 (24-bit LE)
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width, height, codec: 'VP8X' };
  }
  if (chunk === 'VP8 ') {
    // Lossy VP8 bitstream starts at byte 20; frame header keyframe start code 9d 01 2a at offset 23..25
    if (buf[23] !== 0x9d || buf[24] !== 0x01 || buf[25] !== 0x2a) {
      throw new Error('Missing VP8 keyframe start code');
    }
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return { width, height, codec: 'VP8' };
  }
  if (chunk === 'VP8L') {
    if (buf[20] !== 0x2f) throw new Error('Missing VP8L signature byte');
    const bits = buf.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return { width, height, codec: 'VP8L' };
  }
  throw new Error(`Unsupported WebP chunk type: ${chunk}`);
}

function verifyArtworkAssets() {
  const sec = 'ArtworkAssets';
  console.log('\n=== 3. Artwork & Asset Integrity ===');

  assertCheck(
    sec,
    'app/public/artwork/smug-owls.webp exists & non-empty',
    fs.existsSync(WEBP_PATH) && fs.statSync(WEBP_PATH).size > 1000
  );
  const webpDims = readWebpDimensions(WEBP_PATH);
  assertCheck(
    sec,
    'smug-owls.webp dimensions are 864x1152',
    webpDims.width === 864 && webpDims.height === 1152,
    `${webpDims.width}x${webpDims.height} (${webpDims.codec})`
  );

  assertCheck(
    sec,
    'assets/artwork/smug-owls.png exists & non-empty',
    fs.existsSync(PNG_PATH) && fs.statSync(PNG_PATH).size > 1000
  );
  const pngDims = readPngDimensions(PNG_PATH);
  assertCheck(
    sec,
    'smug-owls.png dimensions are 864x1152',
    pngDims.width === 864 && pngDims.height === 1152,
    `${pngDims.width}x${pngDims.height}`
  );

  assertCheck(
    sec,
    'app/dist/artwork/smug-owls.webp exists & non-empty',
    fs.existsSync(DIST_WEBP_PATH) && fs.statSync(DIST_WEBP_PATH).size > 1000
  );
}

/* ============================================================================
   4. PLAYWRIGHT PREVIEW SERVER & BROWSER VERIFICATION
   ============================================================================ */

async function importPlaywright() {
  if (fs.existsSync(PLAYWRIGHT_CORE_ENTRY)) {
    return import(pathToFileURL(PLAYWRIGHT_CORE_ENTRY).href);
  }
  if (fs.existsSync(PLAYWRIGHT_PKG_ENTRY)) {
    return import(pathToFileURL(PLAYWRIGHT_PKG_ENTRY).href);
  }
  try {
    return await import('playwright');
  } catch {
    return await import('playwright-core');
  }
}

function getFreePort(preferred = 4183) {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.once('error', () => {
      const fallback = net.createServer();
      fallback.unref();
      fallback.on('error', reject);
      fallback.listen(0, '127.0.0.1', () => {
        const addr = fallback.address();
        const port = typeof addr === 'object' && addr ? addr.port : 4183;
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
  child.stdout?.on('data', (d) => {
    logs += d.toString();
  });
  child.stderr?.on('data', (d) => {
    logs += d.toString();
  });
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
  const candidates = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

/**
 * Checks overflow, broken images, dark inputs, and WCAG text contrast on active page.
 */
async function assertViewHealthAndContrast(page, section, label) {
  const report = await page.evaluate(() => {
    const scrollW = document.documentElement.scrollWidth;
    const innerW = window.innerWidth;
    const overflow = scrollW > innerW;

    const brokenImages = [];
    const imgs = Array.from(document.querySelectorAll('img'));
    for (const img of imgs) {
      const style = window.getComputedStyle(img);
      const rect = img.getBoundingClientRect();
      const visible =
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        rect.width > 0 &&
        rect.height > 0;
      if (visible && (!img.complete || img.naturalWidth === 0)) {
        brokenImages.push(img.getAttribute('src') || img.alt || '(unknown img)');
      }
    }

    function parseRgb(str) {
      const m = String(str || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!m) return null;
      const alpha = m[4] === undefined ? 1 : parseFloat(m[4]);
      return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: alpha };
    }

    function getEffectiveBg(el) {
      let node = el;
      while (node) {
        const parsed = parseRgb(window.getComputedStyle(node).backgroundColor);
        if (parsed && parsed.a > 0.2) return parsed;
        node = node.parentElement;
      }
      return { r: 255, g: 253, b: 249, a: 1 };
    }

    function relLuminance({ r, g, b }) {
      const toLin = (c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
    }

    function contrastRatio(fg, bg) {
      const l1 = relLuminance(fg);
      const l2 = relLuminance(bg);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    }

    const darkInputs = [];
    for (const el of document.querySelectorAll('input, select, textarea')) {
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
      const bg = getEffectiveBg(el);
      const lum = (0.299 * bg.r + 0.587 * bg.g + 0.114 * bg.b) / 255;
      if (lum < 0.5) {
        darkInputs.push({ tag: el.tagName, lum: Number(lum.toFixed(2)), bg });
      }
    }

    // Check readable contrast on visible main headings, buttons, and paragraphs
    const lowContrast = [];
    const main = document.querySelector('main') || document.body;
    const textEls = main.querySelectorAll('h1, h2, h3, h4, p, button, span, li');
    for (const el of textEls) {
      // Skip elements inside SVG or hidden/disabled elements or elements without direct text
      if (el.closest('svg')) continue;
      const directText = Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent.trim())
        .join('');
      if (!directText) continue;

      const style = window.getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        parseFloat(style.opacity) < 0.5 ||
        rect.width < 4 ||
        rect.height < 4
      ) {
        continue;
      }
      if (el.hasAttribute('disabled')) continue;

      const fg = parseRgb(style.color);
      const bg = getEffectiveBg(el);
      if (!fg || fg.a < 0.5) continue;

      // Skip elements whose effective background is a gradient (backgroundImage != none without solid bg on self)
      let hasGradientAncestor = false;
      let n = el;
      while (n) {
        const st = window.getComputedStyle(n);
        if (st.backgroundImage && st.backgroundImage.includes('gradient')) {
          hasGradientAncestor = true;
          break;
        }
        const ownBg = parseRgb(st.backgroundColor);
        if (ownBg && ownBg.a > 0.85) break;
        n = n.parentElement;
      }
      if (hasGradientAncestor) continue;

      const ratio = contrastRatio(fg, bg);
      const fontSize = parseFloat(style.fontSize) || 14;
      const fontWeight = parseInt(style.fontWeight, 10) || 400;
      const isLarge = fontSize >= 18 || (fontSize >= 14 && fontWeight >= 700);
      const minRatio = isLarge ? 3.0 : 4.2;
      if (ratio < minRatio) {
        lowContrast.push({
          text: directText.slice(0, 40),
          ratio: Number(ratio.toFixed(2)),
          minRatio,
          fg: style.color,
          bg: `rgb(${bg.r},${bg.g},${bg.b})`,
        });
      }
    }

    return { overflow, scrollW, innerW, brokenImages, imgCount: imgs.length, darkInputs, lowContrast };
  });

  assertCheck(
    section,
    `${label}: zero horizontal overflow`,
    !report.overflow,
    `scrollWidth=${report.scrollW} <= innerWidth=${report.innerW}`
  );
  assertCheck(
    section,
    `${label}: all visible images loaded`,
    report.brokenImages.length === 0,
    report.brokenImages.length ? report.brokenImages.join(', ') : `${report.imgCount} imgs`
  );
  assertCheck(
    section,
    `${label}: zero dark/black inputs`,
    report.darkInputs.length === 0,
    report.darkInputs.length ? JSON.stringify(report.darkInputs) : 'all light'
  );
  assertCheck(
    section,
    `${label}: readable text contrast`,
    report.lowContrast.length === 0,
    report.lowContrast.length ? JSON.stringify(report.lowContrast.slice(0, 3)) : 'WCAG pass'
  );
}

/**
 * Inspects the 5-card riddle assembly ("What", Left, Conjunction, Right, "?")
 * and Smug Owl badge/controls via black-box DOM geometry.
 */
async function assertRiddleAssemblyGeometry(page, section, label) {
  const geom = await page.evaluate(() => {
    const vw = window.innerWidth;
    const main = document.querySelector('main') || document.body;

    // Find leaf-ish elements with exact text "What" and "?"
    const allEls = Array.from(main.querySelectorAll('*'));
    const whatNodes = allEls.filter(
      (el) => !el.closest('svg') && el.textContent.trim() === 'What' && el.getBoundingClientRect().width > 0
    );
    const qNodes = allEls.filter(
      (el) => !el.closest('svg') && el.textContent.trim() === '?' && el.getBoundingClientRect().width > 0
    );

    if (whatNodes.length === 0 || qNodes.length === 0) {
      return { found: false, reason: `whatNodes=${whatNodes.length}, qNodes=${qNodes.length}` };
    }

    // Find the lowest common ancestor container whose direct or card children hold the 5 slots
    let bestContainer = null;
    let bestCards = [];
    for (const w of whatNodes) {
      for (const q of qNodes) {
        let anc = w.parentElement;
        while (anc && anc !== main) {
          if (anc.contains(q)) {
            const kids = Array.from(anc.children).filter((c) => {
              const r = c.getBoundingClientRect();
              return r.width >= 20 && r.height >= 20;
            });
            if (kids.length === 5 && kids[0].contains(w) && kids[4].contains(q)) {
              bestContainer = anc;
              bestCards = kids;
              break;
            }
          }
          anc = anc.parentElement;
        }
        if (bestContainer) break;
      }
      if (bestContainer) break;
    }

    if (!bestContainer || bestCards.length !== 5) {
      return {
        found: false,
        reason: `Could not locate 5-card container between "What" and "?" (found ${bestCards.length} cards)`,
      };
    }

    const cardRects = bestCards.map((c, idx) => {
      const r = c.getBoundingClientRect();
      return {
        idx,
        text: c.textContent.replace(/\s+/g, ' ').trim(),
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
        clipped: c.scrollWidth > c.clientWidth + 3,
      };
    });

    // Check pairwise overlaps among the 5 cards (1px tolerance for borders)
    const overlaps = [];
    for (let i = 0; i < cardRects.length; i++) {
      for (let j = i + 1; j < cardRects.length; j++) {
        const a = cardRects[i];
        const b = cardRects[j];
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 1 && oy > 1) {
          overlaps.push(`card[${i}]("${a.text}") overlaps card[${j}]("${b.text}") by ${Math.round(ox)}x${Math.round(oy)}`);
        }
      }
    }

    const outOfBounds = cardRects
      .filter((c) => c.left < -1 || c.right > vw + 1)
      .map((c) => `card[${c.idx}] left=${Math.round(c.left)} right=${Math.round(c.right)} vw=${vw}`);

    const clippedCards = cardRects
      .filter((c) => c.clipped)
      .map((c) => `card[${c.idx}]("${c.text}")`);

    // Check Smug Owl badge/control elements don't overlap the 5-card container and stay within vw
    const owlEls = allEls.filter((el) => {
      if (el.closest('svg') || bestContainer.contains(el)) return false;
      const txt = el.textContent.trim();
      const tag = el.tagName;
      if (!/smug owl/i.test(txt)) return false;
      if (!['BUTTON', 'SPAN', 'DIV'].includes(tag)) return false;
      // Pick compact badges or buttons, not whole page wrappers
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.height < 90 && el.children.length <= 3;
    });

    const containerRect = bestContainer.getBoundingClientRect();
    const owlOverlaps = [];
    const owlOutOfBounds = [];
    for (const el of owlEls) {
      const r = el.getBoundingClientRect();
      if (r.left < -1 || r.right > vw + 1) {
        owlOutOfBounds.push(`"${el.textContent.trim().slice(0, 30)}" right=${Math.round(r.right)} vw=${vw}`);
      }
      const ox = Math.min(r.right, containerRect.right) - Math.max(r.left, containerRect.left);
      const oy = Math.min(r.bottom, containerRect.bottom) - Math.max(r.top, containerRect.top);
      if (ox > 2 && oy > 2) {
        owlOverlaps.push(`"${el.textContent.trim().slice(0, 30)}" overlaps riddle strip`);
      }
    }

    return {
      found: true,
      vw,
      cardRects,
      overlaps,
      outOfBounds,
      clippedCards,
      owlCount: owlEls.length,
      owlOverlaps,
      owlOutOfBounds,
    };
  });

  assertCheck(section, `${label}: 5-card riddle assembly found`, geom.found, geom.reason || '');
  assertCheck(
    section,
    `${label}: anchor cards are "What" and "?" with 3 non-empty inner cards`,
    geom.cardRects[0].text.includes('What') &&
      geom.cardRects[4].text.includes('?') &&
      geom.cardRects[1].text.length > 0 &&
      geom.cardRects[2].text.length > 0 &&
      geom.cardRects[3].text.length > 0,
    geom.cardRects.map((c) => c.text).join(' | ')
  );
  assertCheck(
    section,
    `${label}: zero overlapping cards in 5-card assembly`,
    geom.overlaps.length === 0,
    geom.overlaps.join('; ')
  );
  assertCheck(
    section,
    `${label}: zero cards overflowing viewport`,
    geom.outOfBounds.length === 0,
    geom.outOfBounds.join('; ')
  );
  assertCheck(
    section,
    `${label}: zero clipped text inside cards`,
    geom.clippedCards.length === 0,
    geom.clippedCards.join('; ')
  );
  assertCheck(
    section,
    `${label}: Smug Owl badge/controls visible without overlapping cards`,
    geom.owlCount > 0 && geom.owlOverlaps.length === 0 && geom.owlOutOfBounds.length === 0,
    `owlEls=${geom.owlCount}, overlaps=${geom.owlOverlaps.join('; ')}, oob=${geom.owlOutOfBounds.join('; ')}`
  );
}

async function runViewportVerification(browser, baseUrl, viewport) {
  const sec = `Browser:${viewport.name}`;
  console.log(`\n=== 4. Playwright Checks (${viewport.name} ${viewport.width}x${viewport.height}) ===`);

  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
  });
  const page = await context.newPage();

  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message || String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (txt.includes('WebSocket connection to') && txt.includes('broker.')) return;
      consoleErrors.push(txt);
    }
  });

  try {
    // Ensure clean localStorage with 3 seeded Scorekeeper players before testing
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem(
        'slate_marker_v1:players',
        JSON.stringify([
          { id: 'p-1', name: 'Alex', colorId: 'coral', score: 0, teamId: 'team-a' },
          { id: 'p-2', name: 'Bailey', colorId: 'cobalt', score: 0, teamId: 'team-b' },
          { id: 'p-3', name: 'Casey', colorId: 'emerald', score: 0, teamId: 'team-a' },
        ])
      );
    });

    // Navigate directly to #/game/smug-owls and reload so PartyContext mounts with seeded storage
    await page.goto(`${baseUrl}#/game/smug-owls`, { waitUntil: 'networkidle' });
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('h1:has-text("Smug Owls")').waitFor({ state: 'visible', timeout: 8000 });
    await assertViewHealthAndContrast(page, sec, 'Play tab initial');

    // ------------------------------------------------------------------
    // A. Play Tab: Reveal Riddle, Check 5-Card Bounding Boxes, Slap / Judge / Award 3 Cards
    // ------------------------------------------------------------------
    const revealBtn = page
      .locator('[data-testid="smug-owls-reveal-btn"], main button:has-text("Reveal"), main button:has-text("Deal")')
      .first();
    await revealBtn.waitFor({ state: 'visible', timeout: 8000 });
    await revealBtn.click();
    await page.waitForTimeout(200);

    await assertRiddleAssemblyGeometry(page, sec, 'Round 1 riddle');

    // Trigger slap / crown Smug Owl judge
    const crownBtn = page
      .locator(
        '[data-testid^="smug-owls-crown-"], main button:has-text("Crown Smug Owl"), main button:has-text("End Slapping"), main button:has-text("Crown")'
      )
      .first();
    if (!(await crownBtn.isVisible().catch(() => false))) {
      const slapBtn = page.locator('main button:has-text("Slap")').first();
      if (await slapBtn.isVisible().catch(() => false)) {
        await slapBtn.click();
        await page.waitForTimeout(200);
      }
    }
    await crownBtn.waitFor({ state: 'visible', timeout: 5000 });
    await crownBtn.click();
    await page.waitForTimeout(200);

    // Advance from sharing -> scoring ("Judge & Award 3 Cards")
    const toScoreBtn = page
      .locator(
        '[data-testid="smug-owls-go-score-btn"], main button:has-text("Judge"), main button:has-text("Award Cards"), main button:has-text("Score Round")'
      )
      .first();
    await toScoreBtn.waitFor({ state: 'visible', timeout: 5000 });
    await toScoreBtn.click();
    await page.waitForTimeout(200);

    // Award 3 cards (exercise partial-award guard at 0/3 & 2/3, then complete 2+1 or 3-0)
    const commitBtn = page
      .locator(
        '[data-testid="smug-owls-commit-btn"], main button:has-text("Confirm"), main button:has-text("Award"), main button:has-text("Next Round"), main button:has-text("Commit")'
      )
      .first();
    await commitBtn.waitFor({ state: 'visible', timeout: 5000 });
    assertCheck(sec, 'Round 1 award/commit control visible', await commitBtn.isVisible());
    assertCheck(
      sec,
      'Partial award guard: commit button disabled when 0/3 cards assigned',
      await commitBtn.isDisabled()
    );

    const split21Btn = page.locator('main button:has-text("2 + 1"), main button:has-text("2–1 Split"), main button:has-text("2+1")').first();
    const all3Btn = page
      .locator('main button:has-text("All 3"), main button:has-text("3 pts"), main button:has-text("3–0"), main button:has-text("3-0")')
      .first();
    const plusOneBtns = page.locator('main button:has-text("+1"), [data-testid^="smug-owls-add-"]');

    if ((await plusOneBtns.count()) >= 2) {
      await plusOneBtns.nth(0).click();
      await plusOneBtns.nth(0).click();
      assertCheck(
        sec,
        'Partial award guard: commit button disabled when 2/3 cards assigned',
        await commitBtn.isDisabled()
      );
      await plusOneBtns.nth(1).click();
    } else if (await split21Btn.isVisible().catch(() => false)) {
      await split21Btn.click();
    } else if (await all3Btn.isVisible().catch(() => false)) {
      await all3Btn.click();
    } else if ((await plusOneBtns.count()) === 1) {
      for (let k = 0; k < 3; k++) await plusOneBtns.first().click();
    }
    await page.waitForTimeout(150);

    assertCheck(
      sec,
      'Commit button enabled once 3/3 cards assigned',
      !(await commitBtn.isDisabled())
    );

    // Regression test: synchronous double-submit on commitBtn must NOT double-award points or skip Round 2
    await commitBtn.evaluate((btn) => {
      btn.click();
      btn.click();
    });
    await page.waitForTimeout(250);

    const nextRoundBtn = page
      .locator('main button:has-text("Next Round"), main button:has-text("Round 2")')
      .first();
    if (await nextRoundBtn.isVisible().catch(() => false)) {
      await nextRoundBtn.click();
      await page.waitForTimeout(200);
    }

    const postCommitState = await page.evaluate(() => {
      const text = document.querySelector('main')?.innerText || '';
      const playersRaw = localStorage.getItem('slate_marker_v1:players');
      const players = playersRaw ? JSON.parse(playersRaw) : [];
      const totalPts = players.reduce((sum, p) => sum + (Number(p.score) || 0), 0);
      const historyRaw = localStorage.getItem('slate_marker_v1:scoreHistory');
      const history = historyRaw ? JSON.parse(historyRaw) : [];
      const historyPts = history.reduce((sum, h) => sum + (Number(h.delta) || 0), 0);
      const roundMatch = text.match(/Round\s+(\d+)\s+of\s+8/i);
      const scoredMatch = text.match(/(\d+)\/8\s+scored/i);
      return {
        roundNum: roundMatch ? Number(roundMatch[1]) : null,
        scoredCount: scoredMatch ? Number(scoredMatch[1]) : null,
        totalPts,
        historyPts,
      };
    });
    assertCheck(
      sec,
      'Double-submit regression guard: awards exactly 3 pts and advances once to Round 2 (1/8 scored)',
      postCommitState.totalPts === 3 &&
        postCommitState.historyPts === 3 &&
        postCommitState.roundNum === 2 &&
        postCommitState.scoredCount === 1,
      JSON.stringify(postCommitState)
    );

    // Verify match progress updated (Round 2 / 2 of 8 / 2/8)
    const round2Visible = await page
      .locator('main')
      .locator('text=/Round\\s*2|2\\s*\\/\\s*8|2\\s+of\\s+8/i')
      .first()
      .isVisible()
      .catch(() => false);
    assertCheck(sec, 'Match progressed to Round 2 after awarding 3 cards', round2Visible);

    // Re-check health after advancing
    await assertViewHealthAndContrast(page, sec, 'Play tab Round 2');

    // Toggle Calm Whiteboard mode via Options
    const optionsBtn = page.locator('main button:has-text("Options")').first();
    assertCheck(sec, 'Options disclosure button visible', await optionsBtn.isVisible());
    await optionsBtn.click();
    await page.waitForTimeout(150);

    const calmBtn = page
      .locator('main button:has-text("Calm"), main button:has-text("Whiteboard")')
      .first();
    assertCheck(sec, 'Calm Whiteboard mode option visible', await calmBtn.isVisible());
    await calmBtn.click();
    await page.waitForTimeout(200);
    await assertViewHealthAndContrast(page, sec, 'Play tab Calm Whiteboard mode');

    // ------------------------------------------------------------------
    // B. Rules Tab: SmugOwlsIllustration SVG, Callouts, Worked Example
    // ------------------------------------------------------------------
    await page.locator('button[role="tab"]:has-text("Rules")').click();
    await page.locator('text=Learn in 15 Seconds').waitFor({ state: 'visible', timeout: 5000 });
    await page.waitForTimeout(200);

    await assertViewHealthAndContrast(page, sec, 'Rules tab');

    const rulesCheck = await page.evaluate(() => {
      const vw = window.innerWidth;
      const main = document.querySelector('main') || document.body;
      const svgs = Array.from(main.querySelectorAll('svg')).filter((s) => {
        const r = s.getBoundingClientRect();
        return r.width >= 200 && r.height >= 90;
      });
      const svgBoxes = svgs.map((s) => {
        const r = s.getBoundingClientRect();
        return {
          w: Math.round(r.width),
          h: Math.round(r.height),
          right: Math.round(r.right),
          fits: r.left >= 0 && r.right <= vw + 1,
          ariaLabel: s.getAttribute('aria-label') || '',
        };
      });

      const workedEl = main.querySelector('[aria-label*="worked whiteboard example" i]');
      const workedText = workedEl ? workedEl.textContent.trim() : '';

      return { svgBoxes, hasWorked: Boolean(workedEl && workedText.length > 30), workedLen: workedText.length };
    });

    assertCheck(
      sec,
      'Rules tab renders SmugOwlsIllustration SVG cleanly within viewport',
      rulesCheck.svgBoxes.length >= 1 && rulesCheck.svgBoxes.every((b) => b.fits),
      JSON.stringify(rulesCheck.svgBoxes)
    );
    assertCheck(
      sec,
      'Rules tab renders Smug Owls worked example',
      rulesCheck.hasWorked,
      `length=${rulesCheck.workedLen}`
    );

    assertCheck(sec, 'Zero uncaught pageerror events', pageErrors.length === 0, pageErrors.join(' | '));
    assertCheck(sec, 'Zero console.error events', consoleErrors.length === 0, consoleErrors.join(' | '));
  } finally {
    await page.evaluate(() => localStorage.clear()).catch(() => {});
    await context.close();
  }
}

/* ============================================================================
   MAIN
   ============================================================================ */

async function main() {
  console.log('=== Smug Owls Black-Box Acceptance Suite ===');

  verifyCatalogAndRules();
  await verifyCardSetAndGrammar();
  verifyArtworkAssets();

  assertCheck('Build', 'app/dist exists for preview server checks', fs.existsSync(DIST_DIR));

  const pw = await importPlaywright();
  const chromium = pw.chromium || pw.default?.chromium;
  if (!chromium) {
    throw new Error('Could not resolve Playwright chromium launcher');
  }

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
      await runViewportVerification(browser, baseUrl, vp);
    }
  } catch (err) {
    console.error('\n[PREVIEW / PLAYWRIGHT ERROR]', err?.message || err);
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
  console.log(`\n=== Smug Owls Suite Summary: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(`\n[SMUG OWLS VERIFY FAILED] ${err?.message || err}`);
  process.exit(1);
});
