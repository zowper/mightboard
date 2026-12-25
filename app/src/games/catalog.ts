import rawCatalog from './catalog.json';
import type { GameDefinition } from '../types/game';

/**
 * Sensible per-game default timer durations (in seconds) when launching
 * the global Party Timer from a game's workspace.
 */
const DEFAULT_TIMER_SECONDS: Record<string, number> = {
  'blank-slate': 30,
  'cross-clues': 300,
  'herd-mentality': 45,
  'just-one': 45,
  'master-word': 90,
  'word-bridges': 30,
  'invisible-ink': 60,
  pictionary: 60,
  scattergories: 180,
  'top-ten': 60,
  wavelength: 60,
  'back-to-back': 60,
  'fake-artist-goes-to-new-york': 30,
  telestrations: 60,
  'wits-and-wagers': 45,
  monsdrawsity: 120,
  balderdash: 90,
  'the-chameleon': 120,
  'say-anything': 60,
  decrypto: 60,
  codenames: 90,
  'catch-phrase': 60,
  taboo: 60,
  fishbowl: 60,
  boggle: 180,
  cartographers: 60,
  'railroad-ink': 60,
  qwixx: 30,
  drawful: 60,
  'wanna-bet': 60,
  'minute-to-win-it': 60,
  taskmaster: 120,
  cranium: 60,
};

export const GAME_CATALOG: GameDefinition[] = (rawCatalog as unknown as GameDefinition[]).map(
  (game) => ({
    ...game,
    artworkUrl: `./artwork/${game.id}.png`,
    defaultTimerSeconds: DEFAULT_TIMER_SECONDS[game.id] ?? 60,
  })
);

export default GAME_CATALOG;
