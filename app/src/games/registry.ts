import type { ComponentType } from 'react';
import type {
  GameCompanionProps,
  GameDefinition,
  GameRegistryEntry,
} from '../types/game';
import { DEMO_GAME_DEFINITIONS } from './demo/demoCatalog';
import { DemoBlankSlate } from './demo/DemoBlankSlate';
import { DemoWavelength } from './demo/DemoWavelength';
import { DemoJustOne } from './demo/DemoJustOne';

/**
 * Modular Game Registry for Melinda's Whiteboard Game Night.
 *
 * Phase 2 Workers:
 * 1. Drop game definitions (e.g. from docs/GAME_CATALOG.json) via `registerCatalog(...)` or
 *    `registerGameDefinition(...)`.
 * 2. Drop each bespoke interactive Play Companion module into `src/games/modules/<slug>.tsx`
 *    (or `src/games/modules/<slug>/index.tsx`) exporting `default` as `ComponentType<GameCompanionProps>`
 *    — OR call `registerGameModule(slug, Component)` directly!
 *    Any matching module in `src/games/modules/` is auto-discovered via Vite `import.meta.glob`
 *    with zero merge conflicts between workers.
 */

const definitionMap = new Map<string, GameDefinition>();
const moduleMap = new Map<string, ComponentType<GameCompanionProps>>();

export function registerGameDefinition(def: GameDefinition): void {
  definitionMap.set(def.id, def);
}

export function registerCatalog(definitions: GameDefinition[], clearDemo = true): void {
  if (clearDemo) {
    definitionMap.clear();
  }
  definitions.forEach((def) => definitionMap.set(def.id, def));
}

export function registerGameModule(
  slug: string,
  Component: ComponentType<GameCompanionProps>
): void {
  moduleMap.set(slug, Component);
}

export function registerGame(
  def: GameDefinition,
  Component?: ComponentType<GameCompanionProps>
): void {
  definitionMap.set(def.id, def);
  if (Component) {
    moduleMap.set(def.id, Component);
  }
}

// Seed Phase 1 demo catalog & companions so the app builds and runs immediately.
DEMO_GAME_DEFINITIONS.forEach((def) => definitionMap.set(def.id, def));
moduleMap.set('blank-slate', DemoBlankSlate);
moduleMap.set('wavelength', DemoWavelength);
moduleMap.set('just-one', DemoJustOne);

// Auto-discover any Phase 2 catalog override placed at src/games/catalog.ts
const catalogGlob = import.meta.glob<{ GAME_CATALOG?: GameDefinition[]; default?: GameDefinition[] }>(
  './catalog.ts',
  { eager: true }
);
Object.values(catalogGlob).forEach((mod) => {
  const list = mod.GAME_CATALOG ?? mod.default;
  if (Array.isArray(list) && list.length > 0) {
    registerCatalog(list, true);
  }
});

// Map legacy module filenames & slugs to their current family-friendly catalog slugs
const MODULE_FILENAME_TO_SLUG: Record<string, string> = {
  medium: 'word-bridges',
  'phantom-ink': 'invisible-ink',
  'wanna-bet': 'prove-it',
  'wits-and-wagers': 'wits-and-ventures',
};

// Auto-discover Phase 2 bespoke game modules in src/games/modules/<slug>.tsx or src/games/modules/<slug>/index.tsx
const moduleGlob = import.meta.glob<{ default?: ComponentType<GameCompanionProps> }>(
  ['./modules/*.tsx', './modules/*/index.tsx'],
  { eager: true }
);

// Two-pass registration: legacy filenames act only as fallback so canonical filenames always win
Object.entries(moduleGlob).forEach(([path, mod]) => {
  if (!mod.default) return;
  const match = path.match(/\.\/modules\/([^/]+?)(?:\/index)?\.tsx$/);
  if (match && match[1] && MODULE_FILENAME_TO_SLUG[match[1]]) {
    const canonicalSlug = MODULE_FILENAME_TO_SLUG[match[1]];
    if (!moduleMap.has(canonicalSlug)) {
      moduleMap.set(canonicalSlug, mod.default);
    }
  }
});

Object.entries(moduleGlob).forEach(([path, mod]) => {
  if (!mod.default) return;
  const match = path.match(/\.\/modules\/([^/]+?)(?:\/index)?\.tsx$/);
  if (match && match[1] && !MODULE_FILENAME_TO_SLUG[match[1]]) {
    moduleMap.set(match[1], mod.default);
  }
});

const LEADING_ARTICLE_RE = /^(?:a|an|the)\s+/i;

export function compareGameTitles(a: string, b: string): number {
  const keyA = a.replace(LEADING_ARTICLE_RE, '').trim();
  const keyB = b.replace(LEADING_ARTICLE_RE, '').trim();
  return (
    keyA.localeCompare(keyB, 'en', { sensitivity: 'base' }) ||
    a.localeCompare(b, 'en', { sensitivity: 'base' })
  );
}

export function getAllGames(): GameRegistryEntry[] {
  return Array.from(definitionMap.values())
    .sort((a, b) => compareGameTitles(a.title, b.title))
    .map((definition) => ({
      definition,
      Component: moduleMap.get(definition.id),
    }));
}

export function getGameBySlug(slug: string): GameRegistryEntry | undefined {
  const canonicalSlug = MODULE_FILENAME_TO_SLUG[slug] ?? slug;
  const definition = definitionMap.get(canonicalSlug);
  if (!definition) return undefined;
  return {
    definition,
    Component: moduleMap.get(canonicalSlug),
  };
}
