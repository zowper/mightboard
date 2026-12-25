import rawCatalog from './catalog.json';
import type { GameDefinition } from '../types/game';

/**
 * Sensible per-game default timer durations (in seconds) when launching
 * the global Party Timer from a game's workspace.
 */
const DEFAULT_TIMER_SECONDS: Record<string, number> = {
  'back-to-back': 60,
  balderdash: 90,
  'blank-slate': 30,
  boggle: 180,
  cartographers: 60,
  'catch-phrase': 60,
  codenames: 90,
  cranium: 60,
  'cross-clues': 300,
  decrypto: 60,
  drawful: 60,
  'fake-artist-goes-to-new-york': 30,
  fishbowl: 60,
  'herd-mentality': 45,
  'invisible-ink': 60,
  'just-one': 45,
  'master-word': 90,
  'minute-to-win-it': 60,
  monsdrawsity: 120,
  pictionary: 60,
  'prove-it': 60,
  qwixx: 30,
  'railroad-ink': 60,
  'say-anything': 60,
  scattergories: 180,
  taboo: 60,
  taskmaster: 120,
  telestrations: 60,
  'the-chameleon': 120,
  'top-ten': 60,
  wavelength: 60,
  'wits-and-ventures': 45,
  'word-bridges': 30,
};

export const GAME_CATALOG: GameDefinition[] = (rawCatalog as unknown as GameDefinition[]).map(
  (game) => ({
    ...game,
    artworkUrl: `./artwork/${game.id}.png`,
    defaultTimerSeconds: DEFAULT_TIMER_SECONDS[game.id] ?? 60,
  })
);

export default GAME_CATALOG;
