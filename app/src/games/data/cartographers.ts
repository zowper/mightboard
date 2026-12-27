export type TerrainType = 'forest' | 'village' | 'farm' | 'water' | 'storm';
export type EdictCategory = 'forest' | 'water-farm' | 'village' | 'geometry';
export type EdictSlot = 'A' | 'B' | 'C' | 'D';
export type SeasonId = 'spring' | 'summer' | 'fall' | 'winter';
export type MapPresetId = 'cozy9' | 'royal11';

export interface TerrainVisual {
  id: TerrainType;
  label: string;
  markerTip: string;
  fillHex: string;
  strokeHex: string;
  softBg: string;
  softText: string;
  borderHex: string;
  badgeBg: string;
  symbol: string;
}

export const TERRAIN_VISUALS: Record<TerrainType, TerrainVisual> = {
  forest: {
    id: 'forest',
    label: 'Emerald Forest',
    markerTip: 'Green marker (trees)',
    fillHex: '#10B981',
    strokeHex: '#047857',
    softBg: '#ECFDF5',
    softText: '#065F46',
    borderHex: '#A7F3D0',
    badgeBg: '#047857',
    symbol: '🌲',
  },
  village: {
    id: 'village',
    label: 'Crimson Village',
    markerTip: 'Red marker (houses)',
    fillHex: '#F43F5E',
    strokeHex: '#BE123C',
    softBg: '#FFF1F2',
    softText: '#9F1239',
    borderHex: '#FECDD3',
    badgeBg: '#BE123C',
    symbol: '🏘️',
  },
  farm: {
    id: 'farm',
    label: 'Marigold Farm',
    markerTip: 'Orange/Gold marker (wheat)',
    fillHex: '#F59E0B',
    strokeHex: '#B45309',
    softBg: '#FFFBEB',
    softText: '#92400E',
    borderHex: '#FDE68A',
    badgeBg: '#B45309',
    symbol: '🌾',
  },
  water: {
    id: 'water',
    label: 'Cobalt Water',
    markerTip: 'Blue marker (waves)',
    fillHex: '#3B82F6',
    strokeHex: '#1D4ED8',
    softBg: '#EFF6FF',
    softText: '#1E40AF',
    borderHex: '#BFDBFE',
    badgeBg: '#1D4ED8',
    symbol: '🌊',
  },
  storm: {
    id: 'storm',
    label: 'Mischievous Storm',
    markerTip: 'Purple/Black swirl',
    fillHex: '#8B5CF6',
    strokeHex: '#6D28D9',
    softBg: '#F5F3FF',
    softText: '#5B21B6',
    borderHex: '#DDD6FE',
    badgeBg: '#6D28D9',
    symbol: '🌀',
  },
};

export interface RoyalEdict {
  id: string;
  category: EdictCategory;
  categoryLabel: string;
  title: string;
  scoringRule: string;
  tip: string;
}

/**
 * 16 distinct Royal Scoring Edicts (4 Forest, 4 Water & Farm, 4 Village, 4 Geometry).
 * Each game deals 1 random edict from each category as Edicts A, B, C, and D!
 */
export const CARTOGRAPHERS_EDICTS: readonly RoyalEdict[] = [
  // 4 Forest Edicts
  {
    id: 'forest-sentinel',
    category: 'forest',
    categoryLabel: 'Forest Edict',
    title: 'Sentinel Woods',
    scoringRule: 'Earn 1 ★ for each Forest square drawn along the outer border edge of your map (corners count once).',
    tip: 'Hug the 4 outer edges early before storms or villages block your borders!',
  },
  {
    id: 'forest-greenbough',
    category: 'forest',
    categoryLabel: 'Forest Edict',
    title: 'Greenbough Glade',
    scoringRule: 'Earn 1 ★ for each row AND 1 ★ for each column that contains at least one Forest square.',
    tip: 'Spread Forest shapes diagonally across the grid to tick off both rows and columns at once.',
  },
  {
    id: 'forest-canopy',
    category: 'forest',
    categoryLabel: 'Forest Edict',
    title: 'Deepwood Canopy',
    scoringRule: 'Earn 1 ★ for each Forest square completely surrounded on all 4 sides (up, down, left, right) by filled squares or map edges.',
    tip: 'Tuck Forests into corners or pack other terrains snugly around them — Mountains and Storms count as filled!',
  },
  {
    id: 'forest-treetop',
    category: 'forest',
    categoryLabel: 'Forest Edict',
    title: 'Whispering Trail',
    scoringRule: 'Earn 3 ★ for each Mountain peak connected to at least one OTHER Mountain peak via a continuous orthogonally linked Forest cluster (e.g., 2 linked peaks = 6 ★, 3 = 9 ★).',
    tip: 'Bridge two or more Mountain peaks with a single winding ribbon of emerald trees!',
  },

  // 4 Water & Farm Edicts
  {
    id: 'wf-canal',
    category: 'water-farm',
    categoryLabel: 'Water & Farm Edict',
    title: 'Canal Lake',
    scoringRule: 'Earn 1 ★ for each Water square sharing a side with a Farm, AND 1 ★ for each Farm square sharing a side with Water (each square scores at most 1 ★).',
    tip: 'Alternate long strips of Water and Farm side-by-side for double-counted stars!',
  },
  {
    id: 'wf-valley',
    category: 'water-farm',
    categoryLabel: 'Water & Farm Edict',
    title: 'Mages’ Valley',
    scoringRule: 'Earn 2 ★ for each Water square sharing a side with a Mountain, and 1 ★ for each Farm square sharing a side with a Mountain.',
    tip: 'Claim the 4 spaces touching each Mountain peak with Water first — and collect the Mountain Coin too!',
  },
  {
    id: 'wf-irrigation',
    category: 'water-farm',
    categoryLabel: 'Water & Farm Edict',
    title: 'Sunlit Irrigation',
    scoringRule: 'Earn 2 ★ for each horizontal row that contains BOTH at least one Farm square and at least one Water square.',
    tip: 'Vertical shapes shine here — a tall 3-square strip can irrigate 3 rows in one turn!',
  },
  {
    id: 'wf-shoreside',
    category: 'water-farm',
    categoryLabel: 'Water & Farm Edict',
    title: 'Shoreside Expanse',
    scoringRule: 'Earn 3 ★ for each separate Farm cluster NOT touching Water or a map edge, AND 3 ★ for each Water cluster NOT touching Farm or a map edge (1-square clusters count!).',
    tip: 'Keep small tidy inland ponds and orchards tucked inside the middle of your kingdom.',
  },

  // 4 Village Edicts
  {
    id: 'village-wildholds',
    category: 'village',
    categoryLabel: 'Village Edict',
    title: 'Wildholds',
    scoringRule: 'Earn 8 ★ for each separate Village cluster containing 6 or more orthogonally connected Village squares (diagonal corners do not connect).',
    tip: 'Stop expanding a Village right at 6 squares, then start a second 6-square town elsewhere!',
  },
  {
    id: 'village-greengold',
    category: 'village',
    categoryLabel: 'Village Edict',
    title: 'Greengold Plains',
    scoringRule: 'Earn 3 ★ for each separate Village cluster sharing a side with 3 or more different terrain types (Forest, Farm, Water, Mountain, or Storm).',
    tip: 'Even tiny 1- or 2-square hamlets score a full 3 ★ if wedged at a crossroads of terrains!',
  },
  {
    id: 'village-greatcity',
    category: 'village',
    categoryLabel: 'Village Edict',
    title: 'Great City',
    scoringRule: 'Earn 1 ★ for each square in your single LARGEST Village cluster that does NOT share a side with any Mountain.',
    tip: 'Leave a 1-square buffer around Mountain peaks while growing one sprawling metropolis.',
  },
  {
    id: 'village-shieldgate',
    category: 'village',
    categoryLabel: 'Village Edict',
    title: 'Shieldgate',
    scoringRule: 'Earn 2 ★ for each square in your SECOND-largest Village cluster (requires 2+ separate clusters; if two tie for largest, one counts as second!).',
    tip: 'Build two twin cities of equal size so every square pays out double!',
  },

  // 4 Geometry Edicts
  {
    id: 'geo-borderlands',
    category: 'geometry',
    categoryLabel: 'Geometry Edict',
    title: 'Borderlands',
    scoringRule: 'Earn 6 ★ for each completely filled row AND 6 ★ for each completely filled column (no empty squares left; Mountains & Storms count as filled).',
    tip: 'Aim to finish rows and columns that already have Mountains or Storms inside them!',
  },
  {
    id: 'geo-barony',
    category: 'geometry',
    categoryLabel: 'Geometry Edict',
    title: 'Lost Barony',
    scoringRule: 'Find the largest solid filled square block (e.g., 3×3 or 4×4; Mountains & Storms count as filled): earn 3 ★ per square along ONE side.',
    tip: 'A solid 4×4 block scores 12 ★, and a 5×5 block scores 15 ★ — patch interior gaps early!',
  },
  {
    id: 'geo-road',
    category: 'geometry',
    categoryLabel: 'Geometry Edict',
    title: 'The Broken Road',
    scoringRule: 'Earn 3 ★ for each complete unbroken diagonal of filled squares sloping down-right (↘) from the left edge to the bottom edge (the bottom-left corner alone counts!).',
    tip: 'Start with the short 1-, 2-, and 3-square corner diagonals in the bottom-left for quick stars!',
  },
  {
    id: 'geo-cauldrons',
    category: 'geometry',
    categoryLabel: 'Geometry Edict',
    title: 'Hidden Courtyards',
    scoringRule: 'Earn 1 ★ for each EMPTY square completely enclosed on all 4 sides (up, down, left, right) by filled squares or map edges.',
    tip: 'Checkerboard single-square pockets carefully — just never leave empty gaps next to a Storm (−1 ★)!',
  },
] as const;

export interface SeasonConfig {
  id: SeasonId;
  name: string;
  emoji: string;
  timeThreshold: number;
  activeEdicts: [EdictSlot, EdictSlot];
  badgeBg: string;
  softBg: string;
  borderHex: string;
  textHex: string;
}

export const CARTOGRAPHERS_SEASONS: readonly SeasonConfig[] = [
  {
    id: 'spring',
    name: 'Spring',
    emoji: '🌱',
    timeThreshold: 8,
    activeEdicts: ['A', 'B'],
    badgeBg: '#047857',
    softBg: '#ECFDF5',
    borderHex: '#A7F3D0',
    textHex: '#065F46',
  },
  {
    id: 'summer',
    name: 'Summer',
    emoji: '☀️',
    timeThreshold: 8,
    activeEdicts: ['B', 'C'],
    badgeBg: '#B45309',
    softBg: '#FFFBEB',
    borderHex: '#FDE68A',
    textHex: '#92400E',
  },
  {
    id: 'fall',
    name: 'Fall',
    emoji: '🍂',
    timeThreshold: 7,
    activeEdicts: ['C', 'D'],
    badgeBg: '#C2410C',
    softBg: '#FFF7ED',
    borderHex: '#FED7AA',
    textHex: '#9A3412',
  },
  {
    id: 'winter',
    name: 'Winter',
    emoji: '❄️',
    timeThreshold: 6,
    activeEdicts: ['D', 'A'],
    badgeBg: '#1D4ED8',
    softBg: '#EFF6FF',
    borderHex: '#BFDBFE',
    textHex: '#1E40AF',
  },
] as const;

export interface PolyominoOption {
  label: string;
  /** [row, col] 0-indexed coordinates */
  cells: [number, number][];
  coinBonus?: boolean;
}

export interface ExploreCard {
  id: string;
  name: string;
  kind: 'explore' | 'temple' | 'storm';
  timeCost: number;
  /** Terrains players may pick from (1 for standard, 2 for dual-terrain, 4 for Rift Lands wild) */
  terrains: TerrainType[];
  /** Shape options (1 or 2; if 2, smaller shape grants +1 Gold Coin) */
  shapes: PolyominoOption[];
  /** Only for Mischievous Storm cards */
  passDirection?: 'left' | 'right';
  flavor: string;
}

/**
 * 17 Explore, Temple/Ruins, & Mischievous Storm cards:
 * - 11 Explore cards (with crisp polyomino shapes, dual-shape coin choices & dual-terrain choices)
 * - 2 Temple Ruins cards (Time 0 wild blessing triggering on next Explore card)
 * - 4 Cozy "Mischievous Storm" swirl cards (pass whiteboard Left/Right!)
 */
export const CARTOGRAPHERS_CARDS: readonly ExploreCard[] = [
  // 11 Explore Cards
  {
    id: 'exp-great-river',
    name: 'Great River',
    kind: 'explore',
    timeCost: 1,
    terrains: ['water'],
    shapes: [
      { label: 'Stream (+1 Coin)', cells: [[0, 0], [1, 0], [2, 0]], coinBonus: true },
      { label: 'Winding Bend', cells: [[0, 2], [1, 1], [1, 2], [2, 0], [2, 1]] },
    ],
    flavor: 'Carve a gentle brook for a shiny Gold Coin, or trace a sweeping river bend.',
  },
  {
    id: 'exp-farmland',
    name: 'Sunlit Farmland',
    kind: 'explore',
    timeCost: 1,
    terrains: ['farm'],
    shapes: [
      { label: 'Garden Plot (+1 Coin)', cells: [[0, 0], [1, 0]], coinBonus: true },
      { label: 'Crossroads Field', cells: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]] },
    ],
    flavor: 'Plant a tidy two-square plot with a Coin, or claim a grand plus-shaped harvest.',
  },
  {
    id: 'exp-hamlet',
    name: 'Hillside Hamlet',
    kind: 'explore',
    timeCost: 1,
    terrains: ['village'],
    shapes: [
      { label: 'Corner Cottage (+1 Coin)', cells: [[0, 0], [1, 0], [1, 1]], coinBonus: true },
      { label: 'Market Square', cells: [[0, 0], [0, 1], [1, 0], [1, 1], [1, 2]] },
    ],
    flavor: 'Raise a cozy three-tile corner cottage or build a bustling five-tile market.',
  },
  {
    id: 'exp-forgotten-forest',
    name: 'Forgotten Forest',
    kind: 'explore',
    timeCost: 1,
    terrains: ['forest'],
    shapes: [
      { label: 'Twin Saplings (+1 Coin)', cells: [[0, 0], [1, 1]], coinBonus: true },
      { label: 'Zigzag Woods', cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
    ],
    flavor: 'Place two diagonal trees for a Coin, or weave an S-shaped woodland path.',
  },
  {
    id: 'exp-hinterland-stream',
    name: 'Hinterland Stream',
    kind: 'explore',
    timeCost: 2,
    terrains: ['farm', 'water'],
    shapes: [
      { label: 'L-Shaped Terrace', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]] },
    ],
    flavor: 'Choose either Marigold Farm OR Cobalt Water for this grand corner terrace.',
  },
  {
    id: 'exp-homestead',
    name: 'Meadow Homestead',
    kind: 'explore',
    timeCost: 2,
    terrains: ['village', 'farm'],
    shapes: [
      { label: 'T-Shaped Lane', cells: [[0, 0], [1, 0], [1, 1], [2, 0]] },
    ],
    flavor: 'Draw as Crimson Village OR Marigold Farm anywhere it fits.',
  },
  {
    id: 'exp-orchard',
    name: 'Bountiful Orchard',
    kind: 'explore',
    timeCost: 2,
    terrains: ['forest', 'farm'],
    shapes: [
      { label: 'Hooked Grove', cells: [[0, 0], [0, 1], [0, 2], [1, 2]] },
    ],
    flavor: 'Fill this four-tile hook with Emerald Forest OR Marigold Farm.',
  },
  {
    id: 'exp-treetop-village',
    name: 'Treetop Village',
    kind: 'explore',
    timeCost: 2,
    terrains: ['forest', 'village'],
    shapes: [
      { label: 'Long Step', cells: [[0, 2], [0, 3], [1, 0], [1, 1], [1, 2]] },
    ],
    flavor: 'A sweeping five-square ridge — chart it as Forest OR Village.',
  },
  {
    id: 'exp-marshlands',
    name: 'Misty Marshlands',
    kind: 'explore',
    timeCost: 2,
    terrains: ['forest', 'water'],
    shapes: [
      { label: 'Forked Basin', cells: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 0]] },
    ],
    flavor: 'Chart this sturdy five-square fork as Emerald Forest OR Cobalt Water.',
  },
  {
    id: 'exp-fishing-village',
    name: 'Fishing Village',
    kind: 'explore',
    timeCost: 2,
    terrains: ['village', 'water'],
    shapes: [
      { label: 'Pier Line', cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
    ],
    flavor: 'A crisp four-square straight line — draw as Crimson Village OR Cobalt Water!',
  },
  {
    id: 'exp-rift-lands',
    name: 'Crystal Crossroads (Wild!)',
    kind: 'explore',
    timeCost: 0,
    terrains: ['forest', 'village', 'farm', 'water'],
    shapes: [
      { label: 'Wild 1×1 Tile', cells: [[0, 0]] },
    ],
    flavor: 'Bonus 0-Time turn! Draw ANY single 1×1 terrain square anywhere on your map.',
  },

  // 2 Temple / Ruins Cards (Time 0 — grants Ruins Wild badge on next Explore card)
  {
    id: 'temple-sunstone',
    name: 'Sunstone Temple Ruins',
    kind: 'temple',
    timeCost: 0,
    terrains: ['forest', 'village', 'farm', 'water'],
    shapes: [
      { label: 'Temple Wild Mark', cells: [[0, 0]] },
    ],
    flavor: 'Time 0 — Flip the next card immediately! Draw the next Explore shape so it overlaps an empty Temple star (✦). If no shape fits on a Temple, draw any single 1×1 wild terrain square anywhere!',
  },
  {
    id: 'temple-starlight',
    name: 'Starlight Shrine Ruins',
    kind: 'temple',
    timeCost: 0,
    terrains: ['forest', 'village', 'farm', 'water'],
    shapes: [
      { label: 'Shrine Wild Mark', cells: [[0, 0]] },
    ],
    flavor: 'Time 0 — Flip the next card immediately! The next Explore shape must cover an empty Temple star (✦) — or if blocked, claim any 1×1 wild terrain square!',
  },

  // 4 Cozy Family-Friendly Mischievous Storm Cards (Pass Whiteboards Left/Right!)
  {
    id: 'storm-whirlwind',
    name: 'Mischievous Storm: Gust Swirl',
    kind: 'storm',
    timeCost: 0,
    terrains: ['storm'],
    shapes: [
      { label: 'Diagonal Squall', cells: [[0, 0], [1, 1], [2, 2]] },
    ],
    passDirection: 'left',
    flavor: 'Pass whiteboards LEFT! Draw this 3-tile diagonal storm on your neighbor’s empty squares (rotate/flip freely). At season end, each empty space sharing a side with any storm costs −1 ★ (counted once per empty space)!',
  },
  {
    id: 'storm-cloudburst',
    name: 'Mischievous Storm: Cloudburst',
    kind: 'storm',
    timeCost: 0,
    terrains: ['storm'],
    shapes: [
      { label: '2×2 Tempest', cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
    ],
    passDirection: 'right',
    flavor: 'Pass whiteboards RIGHT! Draw this 2×2 storm cloud anywhere empty on your neighbor’s map (if it cannot fit, they draw a 1×1 storm anywhere). Empty spaces touching a storm cost −1 ★ once each at season end.',
  },
  {
    id: 'storm-zephyr',
    name: 'Mischievous Storm: Split Breeze',
    kind: 'storm',
    timeCost: 0,
    terrains: ['storm'],
    shapes: [
      { label: 'U-Shaped Gust', cells: [[0, 0], [0, 2], [1, 0], [1, 1], [1, 2]] },
    ],
    passDirection: 'left',
    flavor: 'Pass whiteboards LEFT! Sketch this breezy U-shaped swirl onto your neighbor’s empty squares — they can still fill around it later to cancel the −1 ★ empty-space penalties!',
  },
  {
    id: 'storm-cyclone',
    name: 'Mischievous Storm: Topsy-Turvy',
    kind: 'storm',
    timeCost: 0,
    terrains: ['storm'],
    shapes: [
      { label: 'T-Swirl', cells: [[0, 0], [0, 1], [0, 2], [1, 1]] },
    ],
    passDirection: 'right',
    flavor: 'Pass whiteboards RIGHT! Drop this mischievous T-shaped swirl onto your neighbor’s empty squares (−1 ★ per empty adjacent square at season end, counted once each).',
  },
] as const;

export interface MapPreset {
  id: MapPresetId;
  label: string;
  size: number;
  subtitle: string;
  /** [row, col] 0-indexed coordinates */
  mountains: [number, number][];
  /** [row, col] 0-indexed coordinates */
  temples: [number, number][];
}

export const CARTOGRAPHERS_MAP_PRESETS: Record<MapPresetId, MapPreset> = {
  cozy9: {
    id: 'cozy9',
    label: '9×9 Cozy Grid',
    size: 9,
    subtitle: 'Fast 20-second whiteboard draw — 4 Mountains (▲) + 4 Temples (✦)',
    mountains: [
      [1, 3],
      [2, 7],
      [6, 1],
      [7, 5],
    ],
    temples: [
      [1, 5],
      [4, 2],
      [4, 6],
      [7, 3],
    ],
  },
  royal11: {
    id: 'royal11',
    label: '11×11 Royal Grid',
    size: 11,
    subtitle: 'Full tabletop edition — 5 Mountains (▲) + 6 Temples (✦)',
    mountains: [
      [1, 3],
      [2, 8],
      [5, 5],
      [8, 2],
      [9, 7],
    ],
    temples: [
      [1, 5],
      [2, 1],
      [2, 9],
      [8, 1],
      [8, 9],
      [9, 5],
    ],
  },
};

export function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Deals 1 random Edict from each of the 4 categories and assigns them to public slots A, B, C, D.
 */
export function dealRoyalEdicts(): Record<EdictSlot, RoyalEdict> {
  const pick = (cat: EdictCategory) => {
    const pool = CARTOGRAPHERS_EDICTS.filter((e) => e.category === cat);
    return pool[Math.floor(Math.random() * pool.length)];
  };
  const four = shuffleArray<RoyalEdict>([
    pick('forest'),
    pick('water-farm'),
    pick('village'),
    pick('geometry'),
  ]);
  return {
    A: four[0],
    B: four[1],
    C: four[2],
    D: four[3],
  };
}

/**
 * Builds the shuffled Season Explore Deck: all 13 Explore/Temple cards + `seasonIndex + 1` Storm cards
 * (carrying over any undrawn storms, plus adding 1 fresh storm each season).
 */
export function buildSeasonDeck(availableStormIds: string[]): ExploreCard[] {
  const baseCards = CARTOGRAPHERS_CARDS.filter((c) => c.kind !== 'storm');
  const storms = CARTOGRAPHERS_CARDS.filter(
    (c) => c.kind === 'storm' && availableStormIds.includes(c.id)
  );
  return shuffleArray([...baseCards, ...storms]);
}
