import { lazy, type ComponentType } from 'react';
import type {
  GameCompanionProps,
  GameDefinition,
  GameRegistryEntry,
} from '../types/game';
import { GAME_CATALOG } from './catalog';
import { canonicalizeGameSlug } from './slugs';

/**
 * Modular Game Registry for Mightboard Games.
 *
 * Game definitions are seeded from GAME_CATALOG (backed by docs/GAME_CATALOG.json
 * via virtual:game-catalog). Interactive Play Companion modules under
 * `src/games/modules/<slug>.tsx` (or `<slug>/index.tsx`) are code-split via
 * lazy `import.meta.glob` and cached once per canonical slug with `React.lazy`.
 */

const definitionMap = new Map<string, GameDefinition>();
const lazyModuleMap = new Map<string, ComponentType<GameCompanionProps>>();

export function registerGameDefinition(def: GameDefinition): void {
  definitionMap.set(def.id, def);
}

export function registerCatalog(definitions: GameDefinition[], clearExisting = true): void {
  if (clearExisting) {
    definitionMap.clear();
  }
  definitions.forEach((def) => definitionMap.set(def.id, def));
}

export function registerGameModule(
  slug: string,
  Component: ComponentType<GameCompanionProps>
): void {
  lazyModuleMap.set(canonicalizeGameSlug(slug), Component);
}

export function registerGame(
  def: GameDefinition,
  Component?: ComponentType<GameCompanionProps>
): void {
  definitionMap.set(def.id, def);
  if (Component) {
    lazyModuleMap.set(canonicalizeGameSlug(def.id), Component);
  }
}

// Seed catalog definitions directly from the single-source GAME_CATALOG.
GAME_CATALOG.forEach((def) => definitionMap.set(def.id, def));

const moduleLoaders = import.meta.glob<{ default?: ComponentType<GameCompanionProps> }>([
  './modules/*.tsx',
  './modules/*/index.tsx',
]);

function createLazyGameComponent(
  canonicalSlug: string,
  loader: () => Promise<{ default?: ComponentType<GameCompanionProps> }>
): ComponentType<GameCompanionProps> {
  return lazy(async () => {
    const mod = await loader();
    if (!mod.default) {
      throw new Error(`Game module "${canonicalSlug}" does not export a default component.`);
    }
    return { default: mod.default };
  });
}

// Two-pass registration: legacy filenames act only as fallback so canonical filenames always win.
Object.entries(moduleLoaders).forEach(([path, loader]) => {
  const match = path.match(/\.\/modules\/([^/]+?)(?:\/index)?\.tsx$/);
  if (!match?.[1]) return;
  const rawSlug = match[1];
  const canonicalSlug = canonicalizeGameSlug(rawSlug);
  if (canonicalSlug !== rawSlug && !lazyModuleMap.has(canonicalSlug)) {
    lazyModuleMap.set(canonicalSlug, createLazyGameComponent(canonicalSlug, loader));
  }
});

Object.entries(moduleLoaders).forEach(([path, loader]) => {
  const match = path.match(/\.\/modules\/([^/]+?)(?:\/index)?\.tsx$/);
  if (!match?.[1]) return;
  const rawSlug = match[1];
  const canonicalSlug = canonicalizeGameSlug(rawSlug);
  if (canonicalSlug === rawSlug) {
    lazyModuleMap.set(canonicalSlug, createLazyGameComponent(canonicalSlug, loader));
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
      Component: lazyModuleMap.get(definition.id),
    }));
}

export function getGameBySlug(slug: string): GameRegistryEntry | undefined {
  const canonicalSlug = canonicalizeGameSlug(slug);
  const definition = definitionMap.get(canonicalSlug);
  if (!definition) return undefined;
  return {
    definition,
    Component: lazyModuleMap.get(canonicalSlug),
  };
}
