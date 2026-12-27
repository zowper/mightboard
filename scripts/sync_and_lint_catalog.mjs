#!/usr/bin/env node
/**
 * Single-Source-of-Truth Catalog Merger & Linter for Mightboard Games.
 *
 * Modes:
 *   node scripts/sync_and_lint_catalog.mjs --check
 *     Verifies docs/GAME_CATALOG.json === app/src/games/catalog.json byte-for-byte,
 *     validates all 33 games against CanonicalGameRules, checks card word budgets,
 *     enforces the Canonical Glossary ban-list, checks Co-op parity, and scans
 *     visual rule helpers + print templates for legacy drift strings.
 *
 *   node scripts/sync_and_lint_catalog.mjs --merge <patch1.json> [patch2.json ...]
 *     Merges per-game patch files into docs/GAME_CATALOG.json, auto-derives clean
 *     backward-compatible cardRules and fullRulesMarkdown directly from rules,
 *     writes docs/GAME_CATALOG.json, copies it byte-for-byte to
 *     app/src/games/catalog.json, and runs all --check validations.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DOCS_CATALOG = path.join(ROOT, 'docs', 'GAME_CATALOG.json');
const APP_CATALOG = path.join(ROOT, 'app', 'src', 'games', 'catalog.json');
const RULES_COMPONENTS_DIR = path.join(ROOT, 'app', 'src', 'components', 'rules');
const PRINT_TEMPLATES = path.join(ROOT, 'print_studio', 'templates.mjs');

const VALID_EXAMPLE_STATUSES = new Set([
  'neutral',
  'win',
  'cancelled',
  'warning',
  'callout',
]);

const VALID_SCORING_DISPLAY = new Set(['inline', 'appendix']);

const WORD_WARN_THRESHOLD = 205;
const WORD_FAIL_THRESHOLD = 230;

/* ============================================================================
   HELPERS
   ============================================================================ */

function countWords(str) {
  if (!str || typeof str !== 'string') return 0;
  const cleaned = str.replace(/\*\*/g, '').replace(/`/g, '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function computeCardWordCount(rules) {
  if (!rules) return 0;
  let total = 0;
  total += countWords(rules.oneLiner);
  for (const s of rules.setup || []) total += countWords(s);
  for (const step of rules.turnSteps || []) {
    total += countWords(step.label);
    total += countWords(step.text);
  }
  if (Array.isArray(rules.goldenRules) && rules.goldenRules.length > 0) {
    total += countWords(rules.goldenRules[0]);
  }
  if (rules.endTrigger) total += countWords(rules.endTrigger);
  total += countWords(rules.winCondition);
  for (const b of rules.scoringBullets || []) total += countWords(b);
  if (rules.coopMode?.cardSummary) total += countWords(rules.coopMode.cardSummary);
  if (rules.appHandoff?.cardSummary) total += countWords(rules.appHandoff.cardSummary);
  return total;
}

function collectRuleStrings(rules, prefix = 'rules') {
  const out = [];
  function walk(val, p) {
    if (typeof val === 'string') {
      out.push({ path: p, text: val });
    } else if (Array.isArray(val)) {
      val.forEach((item, idx) => walk(item, `${p}[${idx}]`));
    } else if (val && typeof val === 'object') {
      for (const [k, v] of Object.entries(val)) {
        if (k === 'canonicalTerms') continue;
        walk(v, `${p}.${k}`);
      }
    }
  }
  walk(rules, prefix);
  return out;
}

/* ============================================================================
   AUTO-DERIVATION: CanonicalGameRules -> backward-compatible cardRules & MD
   ============================================================================ */

function deriveCardRules(rules) {
  const howToPlay = (rules.turnSteps || []).map((step) => {
    const label = String(step.label || '').replace(/^\*\*|\*\*$/g, '').trim();
    const text = String(step.text || '').trim();
    return `**${label}:** ${text}`;
  });

  const scoringAndWin = [];
  if (rules.endTrigger) {
    scoringAndWin.push(`**Game Ends:** ${rules.endTrigger.trim()}`);
  }
  for (const b of rules.scoringBullets || []) {
    scoringAndWin.push(String(b).trim());
  }
  if (rules.winCondition) {
    scoringAndWin.push(`**Win:** ${rules.winCondition.trim()}`);
  }
  if (rules.coopMode?.name && rules.coopMode?.cardSummary) {
    scoringAndWin.push(`**Co-op (${rules.coopMode.name}):** ${rules.coopMode.cardSummary.trim()}`);
  }

  return {
    overview: String(rules.oneLiner || '').trim(),
    setup: (rules.setup || []).map((s) => String(s).trim()),
    howToPlay,
    scoringAndWin,
    appCompanionTip: String(rules.appHandoff?.cardSummary || '').trim(),
  };
}

function renderMarkdownTable(table) {
  if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) return '';
  const header = `| ${table.columns.join(' | ')} |`;
  const sep = `| ${table.columns.map(() => '---').join(' | ')} |`;
  const body = table.rows.map((row) => `| ${row.join(' | ')} |`).join('\n');
  return `${header}\n${sep}\n${body}`;
}

function deriveFullRulesMarkdown(rules) {
  const sections = [];

  // 1. Goal
  sections.push(`### The Goal\n${rules.oneLiner}`);

  // 2. Setup & Board Template
  const setupLines = (rules.setup || []).map((s) => `- ${s}`);
  if (rules.boardTemplate) {
    setupLines.push('');
    setupLines.push(`#### ${rules.boardTemplate.title}`);
    for (const step of rules.boardTemplate.steps || []) {
      setupLines.push(`- ${step}`);
    }
  }
  sections.push(`### Setup\n${setupLines.join('\n')}`);

  // 3. How a Round Plays
  const stepLines = [];
  let lastGroup = null;
  (rules.turnSteps || []).forEach((step, idx) => {
    if (step.group && step.group !== lastGroup) {
      if (stepLines.length > 0) stepLines.push('');
      stepLines.push(`#### ${step.group}`);
      lastGroup = step.group;
    }
    const detailSuffix = step.detail ? ` *(${step.detail})*` : '';
    stepLines.push(`${idx + 1}. **${step.label}:** ${step.text}${detailSuffix}`);
  });
  sections.push(`### How a Round Plays\n${stepLines.join('\n')}`);

  // 4. Golden Rules
  if (Array.isArray(rules.goldenRules) && rules.goldenRules.length > 0) {
    sections.push(
      `### Golden Rules\n${rules.goldenRules.map((g) => `- ${g}`).join('\n')}`
    );
  }

  // 5. Scoring & Winning
  const scoreLines = [];
  if (rules.endTrigger) scoreLines.push(`- **Game Ends:** ${rules.endTrigger}`);
  scoreLines.push(`- **How to Win:** ${rules.winCondition}`);
  for (const b of rules.scoringBullets || []) {
    scoreLines.push(`- ${b}`);
  }
  if (rules.reference?.scoringTable) {
    scoreLines.push('');
    scoreLines.push(`#### ${rules.reference.scoringTable.title}`);
    scoreLines.push(renderMarkdownTable(rules.reference.scoringTable));
  }
  sections.push(`### Scoring & Winning\n${scoreLines.join('\n')}`);

  // 6. Worked Example
  if (rules.workedExample) {
    const exLines = (rules.workedExample.lines || []).map((line) => {
      const badge = line.badge ? ` *(${line.badge})*` : '';
      return `- **${line.label}:** ${line.text}${badge}`;
    });
    if (rules.workedExample.takeaway) {
      exLines.push(`- **Takeaway:** ${rules.workedExample.takeaway}`);
    }
    sections.push(
      `### Worked Example — ${rules.workedExample.scenario}\n${exLines.join('\n')}`
    );
  }

  // 7. Co-op Mode (only on 13 hasCoopMode games)
  if (rules.coopMode) {
    const coopLines = [rules.coopMode.cardSummary];
    if (Array.isArray(rules.coopMode.fullRules) && rules.coopMode.fullRules.length > 0) {
      coopLines.push('');
      for (const r of rules.coopMode.fullRules) {
        coopLines.push(`- ${r}`);
      }
    }
    sections.push(`### Co-op Mode: ${rules.coopMode.name}\n${coopLines.join('\n')}`);
  }

  // 8. Reference: Clue/Answer Rules, Player-Count Tweaks, Variants, Edge Cases
  const ref = rules.reference;
  if (ref) {
    const refLines = [];
    if (ref.clueOrAnswerRules) {
      if (ref.clueOrAnswerRules.allowed?.length) {
        refLines.push(`- **Allowed:** ${ref.clueOrAnswerRules.allowed.join(' · ')}`);
      }
      if (ref.clueOrAnswerRules.notAllowed?.length) {
        refLines.push(`- **Not Allowed:** ${ref.clueOrAnswerRules.notAllowed.join(' · ')}`);
      }
    }
    if (ref.playerCountTweaks?.length) {
      for (const t of ref.playerCountTweaks) refLines.push(`- **Group Size:** ${t}`);
    }
    if (ref.edgeCases?.length) {
      for (const e of ref.edgeCases) refLines.push(`- ${e}`);
    }
    if (ref.variants?.length) {
      for (const v of ref.variants) {
        refLines.push(`- **Variant — ${v.name}:** ${v.description}`);
      }
    }
    if (refLines.length > 0) {
      sections.push(`### Rules, Edge Cases & Variants\n${refLines.join('\n')}`);
    }
  }

  // 9. App Handoff
  const handoffLines = [`- **Overview:** ${rules.appHandoff.cardSummary}`];
  if (rules.appHandoff.soloNote) {
    handoffLines.push(`- **Pass-the-Phone:** ${rules.appHandoff.soloNote}`);
  }
  if (rules.appHandoff.liveTableNote) {
    handoffLines.push(`- **Live Table:** ${rules.appHandoff.liveTableNote}`);
  }
  sections.push(`### App Handoff\n${handoffLines.join('\n')}`);

  return sections.join('\n\n');
}

/* ============================================================================
   MERGE MODE
   ============================================================================ */

function loadPatchMap(patchPaths) {
  const merged = new Map();
  for (const rawPath of patchPaths) {
    const resolved = path.resolve(rawPath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Patch file not found: ${resolved}`);
    }
    const parsed = JSON.parse(fs.readFileSync(resolved, 'utf8'));
    const entries = Array.isArray(parsed)
      ? parsed.map((item) => [item.id, item])
      : Object.entries(parsed);

    for (const [id, patch] of entries) {
      if (!id || !patch || typeof patch !== 'object') {
        throw new Error(`Invalid patch entry in ${resolved}: ${id}`);
      }
      if (merged.has(id)) {
        throw new Error(`Duplicate game id "${id}" across patch files`);
      }
      merged.set(id, patch);
    }
  }
  return merged;
}

function runMerge(patchPaths) {
  if (patchPaths.length === 0) {
    throw new Error('--merge requires at least one patch JSON file path');
  }

  const catalog = JSON.parse(fs.readFileSync(DOCS_CATALOG, 'utf8'));
  const patchMap = loadPatchMap(patchPaths);
  const catalogIds = new Set(catalog.map((g) => g.id));

  for (const id of patchMap.keys()) {
    if (!catalogIds.has(id)) {
      throw new Error(`Patch references unknown game id: "${id}"`);
    }
  }

  let updatedCount = 0;
  const updatedCatalog = catalog.map((game) => {
    const patch = patchMap.get(game.id);
    if (!patch) return game;

    updatedCount++;
    const next = { ...game };

    // Apply optional top-level scalar/array overrides
    for (const key of ['players', 'minPlayers', 'maxPlayers', 'playTime', 'difficulty', 'tagline', 'categories']) {
      if (patch[key] !== undefined) {
        next[key] = patch[key];
      }
    }

    // Shallow-merge supplies and appModuleSpec so partial patches preserve sibling fields
    if (patch.supplies && typeof patch.supplies === 'object') {
      next.supplies = { ...game.supplies, ...patch.supplies };
    }
    if (patch.appModuleSpec && typeof patch.appModuleSpec === 'object') {
      next.appModuleSpec = { ...(game.appModuleSpec || {}), ...patch.appModuleSpec };
    }

    // Clean stale "Melinda's" note in wavelength.appModuleSpec if present
    if (
      next.id === 'wavelength' &&
      next.appModuleSpec &&
      typeof next.appModuleSpec.notes === 'string'
    ) {
      next.appModuleSpec.notes = next.appModuleSpec.notes.replace(
        /of Melinda's companion web app/g,
        'of the companion web app'
      );
    }

    // Attach canonical rules and auto-derive backward-compatible cardRules & fullRulesMarkdown
    if (!patch.rules || typeof patch.rules !== 'object') {
      throw new Error(`Patch for "${game.id}" is missing required "rules" object`);
    }
    next.rules = patch.rules;
    next.cardRules = deriveCardRules(patch.rules);
    next.fullRulesMarkdown = deriveFullRulesMarkdown(patch.rules);

    return next;
  });

  const serialized = JSON.stringify(updatedCatalog, null, 2) + '\n';
  fs.writeFileSync(DOCS_CATALOG, serialized, 'utf8');
  fs.writeFileSync(APP_CATALOG, serialized, 'utf8');

  console.log(
    `Merged ${updatedCount} game patch(es) into docs/GAME_CATALOG.json and synced byte-for-byte to app/src/games/catalog.json.\n`
  );
}

/* ============================================================================
   LINT / CHECK MODE
   ============================================================================ */

const GLOBAL_BANNED_RULES_PATTERNS = [
  { label: 'Live Sync', re: /\bLive Sync\b/i },
  { label: 'Live Table Sync', re: /\bLive Table Sync\b/i },
  { label: 'Pass-and-Play', re: /\bPass-and-Play\b/i },
  { label: 'Pass-and-Peek', re: /\bPass-and-Peek\b/i },
  { label: 'Psychic', re: /\bPsychic\b/i },
  { label: 'Clue Writer', re: /\bClue Writer\b/i },
  { label: 'Case Pad', re: /\bCase Pad\b/i },
  { label: 'Stop!', re: /\bStop!/ },
  { label: 'Starred space', re: /\bStarred space\b/i },
  { label: 'ears/eyes', re: /ears\/eyes/i },
  { label: 'GARLIC BREAD', re: /GARLIC BREAD/i },
  { label: 'Melinda', re: /\bMelinda(?:'s)?\b/i },
  { label: 'Assassin', re: /\bAssassin\b/i },
];

const PER_GAME_BANNED_PATTERNS = {
  'wits-and-ventures': [
    { label: 'wager', re: /\bwager\w*\b/i },
    { label: 'bet/betting/bettor', re: /\b(?:bets?|betting|bettor\w*)\b/i },
    { label: 'chips', re: /\bchips?\b/i },
    { label: '2:1 / 3:1 / 6:1 odds', re: /\b[236]:1\b/ },
    { label: 'Smart Bets', re: /\bSmart Bets\b/i },
  ],
  'say-anything': [
    { label: 'bet/betting', re: /\b(?:bets?|betting)\b/i },
    { label: 'wager', re: /\bwager\w*\b/i },
    { label: 'TABLE BETS', re: /TABLE BETS/i },
  ],
  'prove-it': [
    { label: 'Auction', re: /\bAuction\b/i },
    { label: 'Escalate the Bid', re: /Escalate the Bid/i },
    { label: 'CROWD BETS', re: /CROWD BETS/i },
  ],
  'master-word': [
    { label: 'Starter tier (use Easy/Medium/Hard)', re: /\bStarter\b/ },
  ],
};

const VISUAL_DRIFT_PATTERNS = [
  { label: 'GARLIC BREAD', re: /GARLIC BREAD/i },
  { label: 'ears/eyes', re: /ears\/eyes/i },
  { label: 'Psychic Clue', re: /Psychic Clue/i },
  { label: 'Psychic Dial', re: /Psychic Dial/i },
  { label: 'Smart Bets', re: /Smart Bets/i },
  { label: 'wager your chips', re: /wager your chips/i },
  { label: 'Sunny Santorini', re: /Sunny Santorini/i },
  { label: '★ KEYSTONE ★', re: /★\s*KEYSTONE\s*★/i },
  { label: 'TABOO CLUES', re: /TABOO CLUES/ },
  { label: 'TABLE BETS!', re: /TABLE BETS!/ },
  { label: 'CROWD BETS!', re: /CROWD BETS!/ },
  { label: 'Starred space', re: /Starred space/i },
];

function checkVisualDrift(errors) {
  const filesToScan = [];
  if (fs.existsSync(RULES_COMPONENTS_DIR)) {
    for (const f of fs.readdirSync(RULES_COMPONENTS_DIR)) {
      if (f.endsWith('.tsx') || f.endsWith('.ts')) {
        filesToScan.push(path.join(RULES_COMPONENTS_DIR, f));
      }
    }
  }
  if (fs.existsSync(PRINT_TEMPLATES)) {
    filesToScan.push(PRINT_TEMPLATES);
  }

  for (const filePath of filesToScan) {
    const rel = path.relative(ROOT, filePath);
    const lines = fs.readFileSync(filePath, 'utf8').split('\n');
    lines.forEach((line, idx) => {
      for (const pat of VISUAL_DRIFT_PATTERNS) {
        if (pat.re.test(line)) {
          errors.push(
            `[VISUAL DRIFT] ${rel}:${idx + 1} contains banned legacy string "${pat.label}": ${line.trim().slice(0, 100)}`
          );
        }
      }
    });
  }
}

function validateGameRules(game, errors, warnings) {
  const id = game.id;
  const r = game.rules;
  if (!r || typeof r !== 'object') {
    errors.push(`[SCHEMA] ${id}: missing canonical "rules" object`);
    return { words: 0 };
  }

  // Required strings
  if (!r.oneLiner || typeof r.oneLiner !== 'string') {
    errors.push(`[SCHEMA] ${id}: missing rules.oneLiner`);
  }
  if (!r.winCondition || typeof r.winCondition !== 'string') {
    errors.push(`[SCHEMA] ${id}: missing rules.winCondition`);
  }
  if (!r.appHandoff || typeof r.appHandoff.cardSummary !== 'string' || !r.appHandoff.cardSummary.trim()) {
    errors.push(`[SCHEMA] ${id}: missing rules.appHandoff.cardSummary`);
  }

  // Setup
  if (!Array.isArray(r.setup) || r.setup.length < 1) {
    errors.push(`[SCHEMA] ${id}: rules.setup must be a non-empty array`);
  }

  // Board template
  if (r.boardTemplate) {
    if (!r.boardTemplate.title || !Array.isArray(r.boardTemplate.steps) || r.boardTemplate.steps.length < 1) {
      errors.push(`[SCHEMA] ${id}: rules.boardTemplate requires title and non-empty steps`);
    }
  }

  // Turn steps
  if (!Array.isArray(r.turnSteps) || r.turnSteps.length < 3 || r.turnSteps.length > 6) {
    errors.push(`[SCHEMA] ${id}: rules.turnSteps must have 3–6 steps (got ${r.turnSteps?.length ?? 0})`);
  } else {
    r.turnSteps.forEach((step, idx) => {
      if (!step.label || typeof step.label !== 'string') {
        errors.push(`[SCHEMA] ${id}: turnSteps[${idx}] missing label`);
      } else if (step.label.includes('**')) {
        errors.push(`[SCHEMA] ${id}: turnSteps[${idx}].label must not contain markdown "**"`);
      }
      if (!step.text || typeof step.text !== 'string') {
        errors.push(`[SCHEMA] ${id}: turnSteps[${idx}] missing text`);
      }
    });
  }

  // Golden rules
  if (!Array.isArray(r.goldenRules) || r.goldenRules.length < 1) {
    errors.push(`[SCHEMA] ${id}: rules.goldenRules must have at least 1 item`);
  }

  // Scoring bullets
  if (!Array.isArray(r.scoringBullets) || r.scoringBullets.length < 1) {
    errors.push(`[SCHEMA] ${id}: rules.scoringBullets must have at least 1 item`);
  } else {
    for (const b of r.scoringBullets) {
      if (/\bco-op\b/i.test(b)) {
        errors.push(`[CO-OP] ${id}: scoringBullets must NOT contain Co-op text (move to rules.coopMode): "${b.slice(0, 60)}"`);
      }
    }
  }

  // Worked example
  if (!r.workedExample || typeof r.workedExample !== 'object') {
    errors.push(`[SCHEMA] ${id}: missing rules.workedExample`);
  } else {
    if (!r.workedExample.scenario) errors.push(`[SCHEMA] ${id}: workedExample missing scenario`);
    if (!r.workedExample.takeaway) errors.push(`[SCHEMA] ${id}: workedExample missing takeaway`);
    if (!Array.isArray(r.workedExample.lines) || r.workedExample.lines.length < 2) {
      errors.push(`[SCHEMA] ${id}: workedExample.lines must have at least 2 lines`);
    } else {
      r.workedExample.lines.forEach((line, idx) => {
        if (!line.label || !line.text) {
          errors.push(`[SCHEMA] ${id}: workedExample.lines[${idx}] requires label and text`);
        }
        if (line.status !== undefined && !VALID_EXAMPLE_STATUSES.has(line.status)) {
          errors.push(
            `[SCHEMA] ${id}: workedExample.lines[${idx}].status "${line.status}" not in ${[...VALID_EXAMPLE_STATUSES].join('|')}`
          );
        }
      });
    }
  }

  // Reference validation
  if (r.reference?.scoringTable) {
    const t = r.reference.scoringTable;
    if (!t.title || !VALID_SCORING_DISPLAY.has(t.display) || !Array.isArray(t.columns) || !Array.isArray(t.rows)) {
      errors.push(`[SCHEMA] ${id}: invalid reference.scoringTable (display must be "inline"|"appendix")`);
    }
  }

  // Co-op parity
  const isNativeCoop = game.mode === 'Cooperative';
  const hasCoopToggle = Boolean(game.hasCoopMode);
  const cats = Array.isArray(game.categories) ? game.categories : [];
  const hasCoopCategory = cats.includes('Co-op');

  if (isNativeCoop || hasCoopToggle) {
    if (!hasCoopCategory) {
      errors.push(`[CO-OP] ${id}: Co-op-capable game must include "Co-op" in categories`);
    }
  } else if (hasCoopCategory) {
    errors.push(`[CO-OP] ${id}: non-Co-op game must NOT include "Co-op" in categories`);
  }

  if (hasCoopToggle) {
    if (!r.coopMode || !r.coopMode.name || !r.coopMode.cardSummary) {
      errors.push(`[CO-OP] ${id}: hasCoopMode=true requires rules.coopMode.{name, cardSummary}`);
    }
  } else if (r.coopMode) {
    errors.push(`[CO-OP] ${id}: rules.coopMode must ONLY be set on the 13 hasCoopMode=true games (not native Co-op or non-Co-op)`);
  }

  // Word budget
  const words = computeCardWordCount(r);
  if (words > WORD_FAIL_THRESHOLD) {
    errors.push(`[BUDGET] ${id}: 2-up card text is ${words} words (hard max ${WORD_FAIL_THRESHOLD})`);
  } else if (words > WORD_WARN_THRESHOLD) {
    warnings.push(`[BUDGET] ${id}: 2-up card text is ${words} words (target <= ${WORD_WARN_THRESHOLD})`);
  }

  // Glossary ban-list checks across all strings inside rules
  const strings = collectRuleStrings(r);
  const gameBans = PER_GAME_BANNED_PATTERNS[id] || [];
  for (const { path: fieldPath, text } of strings) {
    for (const pat of [...GLOBAL_BANNED_RULES_PATTERNS, ...gameBans]) {
      if (pat.re.test(text)) {
        errors.push(`[GLOSSARY] ${id} (${fieldPath}): banned term "${pat.label}" in "${text.slice(0, 90)}"`);
      }
    }
    // Check "slate(s)" outside "Blank Slate" game title
    const withoutBlankSlate = text.replace(/\bBlank Slate\b/gi, '');
    if (/\bslates?\b/i.test(withoutBlankSlate)) {
      errors.push(`[GLOSSARY] ${id} (${fieldPath}): banned surface term "slate" in "${text.slice(0, 90)}"`);
    }
    // Warn if "points" is used as a scoring unit instead of "pts"
    if (/\b(?:\d+|bonus|extra|most|fewest|more|zero|total|highest|lowest|win|winning|score|scoring|award|each)\s+points?\b/i.test(text)) {
      warnings.push(`[STYLE] ${id} (${fieldPath}): use "pt"/"pts" instead of "point(s)" in "${text.slice(0, 90)}"`);
    }
  }

  return { words };
}

function runCheck({ skipVisuals = false } = {}) {
  const errors = [];
  const warnings = [];

  if (!fs.existsSync(DOCS_CATALOG)) {
    errors.push(`[PARITY] Missing ${DOCS_CATALOG}`);
  }
  if (!fs.existsSync(APP_CATALOG)) {
    errors.push(`[PARITY] Missing ${APP_CATALOG}`);
  }

  if (errors.length === 0) {
    const docsBuf = fs.readFileSync(DOCS_CATALOG);
    const appBuf = fs.readFileSync(APP_CATALOG);
    if (!docsBuf.equals(appBuf)) {
      errors.push(
        `[PARITY] docs/GAME_CATALOG.json (${docsBuf.length}B) and app/src/games/catalog.json (${appBuf.length}B) are NOT byte-for-byte identical!`
      );
    }

    const catalog = JSON.parse(docsBuf.toString('utf8'));
    if (!Array.isArray(catalog) || catalog.length !== 33) {
      errors.push(`[SCHEMA] Expected 33 games in catalog, found ${catalog?.length}`);
    } else {
      const seenIds = new Set();
      let nativeCoopCount = 0;
      let toggleCoopCount = 0;
      const wordCounts = [];

      catalog.forEach((game, idx) => {
        if (seenIds.has(game.id)) errors.push(`[SCHEMA] Duplicate id: ${game.id}`);
        seenIds.add(game.id);
        if (game.number !== idx + 1) {
          errors.push(`[SCHEMA] ${game.id}: expected number ${idx + 1}, got ${game.number}`);
        }
        if (game.mode === 'Cooperative') nativeCoopCount++;
        if (game.hasCoopMode) toggleCoopCount++;

        const { words } = validateGameRules(game, errors, warnings);
        wordCounts.push({ id: game.id, words });
      });

      if (nativeCoopCount !== 5 || toggleCoopCount !== 13) {
        errors.push(
          `[CO-OP] Expected 5 native Cooperative + 13 hasCoopMode=true games, found ${nativeCoopCount} + ${toggleCoopCount}`
        );
      }

      const populated = wordCounts.filter((x) => x.words > 0);
      if (populated.length > 0) {
        const sorted = [...populated].sort((a, b) => b.words - a.words);
        const avg = Math.round(sorted.reduce((s, x) => s + x.words, 0) / sorted.length);
        console.log(
          `Card word counts (${populated.length}/33 games with rules): avg=${avg}, max=${sorted[0].words} (${sorted[0].id}), min=${sorted[sorted.length - 1].words} (${sorted[sorted.length - 1].id})`
        );
        const top5 = sorted.slice(0, 5).map((x) => `${x.id}:${x.words}`).join(', ');
        console.log(`  Top 5 densest: ${top5}`);
      }
    }
  }

  if (!skipVisuals) {
    checkVisualDrift(errors);
  }

  if (warnings.length > 0) {
    console.log(`\nWARNINGS (${warnings.length}):`);
    for (const w of warnings) console.log(`  ⚠ ${w}`);
  }

  if (errors.length > 0) {
    console.error(`\nERRORS (${errors.length}):`);
    for (const e of errors) console.error(`  ✖ ${e}`);
    process.exit(1);
  }

  console.log(`\n✓ All catalog parity, schema, word-budget, glossary, Co-op, and visual-drift checks PASSED!`);
}

/* ============================================================================
   CLI ENTRYPOINT
   ============================================================================ */

const args = process.argv.slice(2);
const skipVisuals = args.includes('--skip-visuals');
const filteredArgs = args.filter((a) => a !== '--skip-visuals');

if (filteredArgs[0] === '--merge') {
  runMerge(filteredArgs.slice(1));
  runCheck({ skipVisuals });
} else if (filteredArgs.length === 0 || filteredArgs[0] === '--check') {
  runCheck({ skipVisuals });
} else {
  console.error(`Usage:
  node scripts/sync_and_lint_catalog.mjs --check [--skip-visuals]
  node scripts/sync_and_lint_catalog.mjs --merge <patch1.json> [patch2.json ...] [--skip-visuals]`);
  process.exit(2);
}
