import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  ArrowUpRight,
  Clock,
  Dices,
  Flame,
  Palette,
  Play,
  Puzzle,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Users,
  HeartHandshake,
  X,
  Compass,
} from 'lucide-react';
import type {
  GameCategory,
  GameDefinition,
  GameMode,
  GameRegistryEntry,
  PlayerCountFilter,
} from '../types/game';
import { GameCard } from './GameCard';
import { HolidayBanner } from './HolidayBanner';
import { LiveTableBanner } from './LiveTableBanner';
import { EmptyShelfIllustration, TabletopMarkerDivider } from './assets/TabletopIllustrations';
import { compareGameTitles } from '../games/registry';
import { readStorage } from '../utils/storage';
import {
  getGameTheme,
  getGameThemeCssVars,
  getMotifClass,
} from '../utils/gameThemes';

interface GameLibraryProps {
  entries: GameRegistryEntry[];
  onSelectGame: (slug: string) => void;
}

type CuratedCollection =
  | 'all'
  | 'pdf-classics'
  | 'new-picks'
  | 'big-groups'
  | 'drawing'
  | 'puzzles'
  | 'stunts'
  | 'coop';

type SortOption = 'title' | 'players' | 'quickest';

const CURATED_COLLECTIONS: {
  id: CuratedCollection;
  label: string;
  activeBg: string;
  activeBorder: string;
  dotColor: string;
  icon: typeof Sparkles;
}[] = [
  {
    id: 'all',
    label: 'All Games',
    activeBg: '#B45309',
    activeBorder: '#92400E',
    dotColor: '#D97706',
    icon: Compass,
  },
  {
    id: 'big-groups',
    label: 'Big Groups 10–12',
    activeBg: '#BE123C',
    activeBorder: '#9F1239',
    dotColor: '#E11D48',
    icon: Users,
  },
  {
    id: 'stunts',
    label: 'Stunts & Laughs',
    activeBg: '#C2410C',
    activeBorder: '#9A3412',
    dotColor: '#EA580C',
    icon: Flame,
  },
  {
    id: 'puzzles',
    label: 'Puzzles & Dice',
    activeBg: '#1D4ED8',
    activeBorder: '#1E3A8A',
    dotColor: '#2563EB',
    icon: Puzzle,
  },
  {
    id: 'drawing',
    label: 'Drawing',
    activeBg: '#6D28D9',
    activeBorder: '#5B21B6',
    dotColor: '#7C3AED',
    icon: Palette,
  },
  {
    id: 'coop',
    label: 'Co-op',
    activeBg: '#047857',
    activeBorder: '#065F46',
    dotColor: '#059669',
    icon: HeartHandshake,
  },
  {
    id: 'new-picks',
    label: 'Expansion Picks',
    activeBg: '#0F766E',
    activeBorder: '#115E59',
    dotColor: '#0D9488',
    icon: Sparkles,
  },
  {
    id: 'pdf-classics',
    label: 'Original Classics',
    activeBg: '#92400E',
    activeBorder: '#78350F',
    dotColor: '#B45309',
    icon: Star,
  },
];

const PLAYER_FILTERS: { id: PlayerCountFilter; label: string; ariaLabel: string }[] = [
  { id: 'all', label: 'Any', ariaLabel: 'Any player count' },
  { id: '2', label: '2', ariaLabel: '2 players' },
  { id: '3-4', label: '3–4', ariaLabel: '3 to 4 players' },
  { id: '5-6', label: '5–6', ariaLabel: '5 to 6 players' },
  { id: '7-12', label: '7+', ariaLabel: '7 or more players' },
];

const MODE_FILTERS: { id: 'all' | GameMode; label: string }[] = [
  { id: 'all', label: 'All Modes' },
  { id: 'Cooperative', label: 'Co-op' },
  { id: 'Competitive', label: 'Competitive' },
  { id: 'Teams', label: 'Teams' },
  { id: 'Hidden Role', label: 'Hidden Role' },
];

const CATEGORY_FILTERS: ('all' | GameCategory)[] = [
  'all',
  'Word',
  'Drawing',
  'Puzzle',
  'Stunts',
  'Deduction',
  'Bluffing',
  'Trivia',
  'Party',
  'Investing',
];

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'title', label: 'A–Z' },
  { id: 'players', label: 'Most Players' },
  { id: 'quickest', label: 'Quickest' },
];

function parseMinMinutes(playTime: string): number {
  const match = playTime.match(/\d+/);
  return match ? parseInt(match[0], 10) : 30;
}

function matchesPlayerCount(min: number, max: number, filter: PlayerCountFilter): boolean {
  if (filter === 'all') return true;
  if (filter === '2') return min <= 2 && max >= 2;
  if (filter === '3-4') return min <= 4 && max >= 3;
  if (filter === '5-6') return min <= 6 && max >= 5;
  if (filter === '7-12') return max >= 7;
  return true;
}

function matchesCollection(entry: GameRegistryEntry, collection: CuratedCollection): boolean {
  const g = entry.definition;
  if (collection === 'all') return true;
  if (collection === 'pdf-classics') return g.source === 'pdf';
  if (collection === 'new-picks') return g.source === 'requested' || g.source === 'recommended';
  if (collection === 'big-groups') return g.maxPlayers >= 10;
  if (collection === 'drawing') {
    return g.categories.some((c) => c.toLowerCase() === 'drawing');
  }
  if (collection === 'puzzles') {
    return g.categories.some((c) => c.toLowerCase() === 'puzzle');
  }
  if (collection === 'stunts') {
    return g.categories.some((c) => c.toLowerCase() === 'stunts');
  }
  if (collection === 'coop') return g.mode === 'Cooperative' || Boolean(g.hasCoopMode);
  return true;
}

function GameThumb({
  game,
  sizeClass,
}: {
  game: GameDefinition;
  sizeClass: string;
}) {
  const artworkSrc = game.artworkUrl || `./artwork/${game.id}.webp`;
  const [imgStatus, setImgStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const imgRef = useRef<HTMLImageElement | null>(null);
  const numberLabel = String(game.number).padStart(2, '0');
  const theme = getGameTheme(game.id);
  const showArtwork = imgStatus === 'loaded';

  useEffect(() => {
    setImgStatus('loading');
    const el = imgRef.current;
    if (el && el.complete) {
      setImgStatus(el.naturalWidth > 0 ? 'loaded' : 'error');
    }
  }, [artworkSrc]);

  return (
    <div
      className={`relative ${sizeClass} rounded-xl overflow-hidden border-2 shrink-0 flex items-center justify-center shadow-2xs`}
      style={{
        borderColor: theme.border,
        backgroundColor: theme.pageBg,
      }}
    >
      <div
        className="absolute top-0 left-0 right-0 h-1.5 z-10"
        style={{ background: theme.gradient }}
      />
      <span
        className={`font-display text-sm font-extrabold select-none transition-opacity duration-200 ${
          showArtwork ? 'opacity-0' : 'opacity-45'
        }`}
        style={{ color: theme.primary }}
        aria-hidden="true"
      >
        #{numberLabel}
      </span>
      {imgStatus !== 'error' && (
        <img
          ref={imgRef}
          src={artworkSrc}
          alt=""
          onLoad={() => setImgStatus('loaded')}
          onError={() => setImgStatus('error')}
          className={`absolute inset-0 w-full h-full object-cover object-top transition-opacity duration-200 ${
            showArtwork ? 'opacity-100' : 'opacity-0'
          }`}
          loading="lazy"
        />
      )}
    </div>
  );
}

export function GameLibrary({ entries, onSelectGame }: GameLibraryProps) {
  const [search, setSearch] = useState('');
  const [collection, setCollection] = useState<CuratedCollection>('all');
  const [playerFilter, setPlayerFilter] = useState<PlayerCountFilter>('all');
  const [modeFilter, setModeFilter] = useState<'all' | GameMode>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | GameCategory>('all');
  const [sortBy, setSortBy] = useState<SortOption>('title');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [spotlightId, setSpotlightId] = useState<string | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const spinTimeoutRef = useRef<number | null>(null);
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    const stored = readStorage<string[]>('recentGames', []);
    return Array.isArray(stored) ? stored : [];
  });

  useEffect(() => {
    return () => {
      if (spinTimeoutRef.current !== null) {
        window.clearTimeout(spinTimeoutRef.current);
      }
    };
  }, []);

  // Refresh recently played if another tab updates localStorage
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key.endsWith('recentGames')) {
        const stored = readStorage<string[]>('recentGames', []);
        setRecentIds(Array.isArray(stored) ? stored : []);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const entryById = useMemo(() => {
    const map = new Map<string, GameRegistryEntry>();
    for (const entry of entries) {
      map.set(entry.definition.id, entry);
    }
    return map;
  }, [entries]);

  const recentEntries = useMemo(() => {
    const seen = new Set<string>();
    const list: GameRegistryEntry[] = [];
    for (const id of recentIds) {
      if (typeof id !== 'string' || seen.has(id)) continue;
      const match = entryById.get(id);
      if (match) {
        seen.add(id);
        list.push(match);
        if (list.length >= 6) break;
      }
    }
    return list;
  }, [recentIds, entryById]);

  const collectionCounts = useMemo(() => {
    const counts: Record<CuratedCollection, number> = {
      all: entries.length,
      'pdf-classics': 0,
      'new-picks': 0,
      'big-groups': 0,
      drawing: 0,
      puzzles: 0,
      stunts: 0,
      coop: 0,
    };
    for (const entry of entries) {
      if (matchesCollection(entry, 'pdf-classics')) counts['pdf-classics'] += 1;
      if (matchesCollection(entry, 'new-picks')) counts['new-picks'] += 1;
      if (matchesCollection(entry, 'big-groups')) counts['big-groups'] += 1;
      if (matchesCollection(entry, 'drawing')) counts.drawing += 1;
      if (matchesCollection(entry, 'puzzles')) counts.puzzles += 1;
      if (matchesCollection(entry, 'stunts')) counts.stunts += 1;
      if (matchesCollection(entry, 'coop')) counts.coop += 1;
    }
    return counts;
  }, [entries]);

  const activeAdvancedFilterCount =
    (modeFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (sortBy !== 'title' ? 1 : 0);

  const hasAnyActiveFilterPill =
    collection !== 'all' || activeAdvancedFilterCount > 0;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = entries.filter((entry) => {
      const g = entry.definition;
      const theme = getGameTheme(g.id);
      if (!matchesCollection(entry, collection)) return false;
      if (q) {
        const haystack =
          `${g.title} ${g.tagline} ${theme.vibeLabel} ${g.mode} ${g.categories.join(' ')} ${g.cardRules.overview}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (!matchesPlayerCount(g.minPlayers, g.maxPlayers, playerFilter)) return false;
      if (modeFilter !== 'all') {
        if (modeFilter === 'Cooperative') {
          if (g.mode !== 'Cooperative' && !g.hasCoopMode) return false;
        } else if (g.mode !== modeFilter) {
          return false;
        }
      }
      if (
        categoryFilter !== 'all' &&
        !g.categories.some((c) => {
          const lc = c.toLowerCase();
          const target = categoryFilter.toLowerCase();
          return lc === target || (target === 'deduction' && lc === 'social deduction');
        })
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === 'players') {
      return [...list].sort(
        (a, b) =>
          b.definition.maxPlayers - a.definition.maxPlayers ||
          compareGameTitles(a.definition.title, b.definition.title)
      );
    }
    if (sortBy === 'quickest') {
      return [...list].sort(
        (a, b) =>
          parseMinMinutes(a.definition.playTime) - parseMinMinutes(b.definition.playTime) ||
          compareGameTitles(a.definition.title, b.definition.title)
      );
    }
    return [...list].sort((a, b) => compareGameTitles(a.definition.title, b.definition.title));
  }, [entries, collection, search, playerFilter, modeFilter, categoryFilter, sortBy]);

  const spotlightEntry = spotlightId ? entryById.get(spotlightId) ?? null : null;
  const spotlightTheme = spotlightEntry ? getGameTheme(spotlightEntry.definition.id) : null;

  const clearPanelFilters = () => {
    setCollection('all');
    setModeFilter('all');
    setCategoryFilter('all');
    setSortBy('title');
  };

  const clearAll = () => {
    setSearch('');
    setPlayerFilter('all');
    clearPanelFilters();
  };

  const rollSurpriseGame = () => {
    const basePool = filtered.length > 0 ? filtered : entries;
    if (basePool.length === 0) return;

    const pool =
      basePool.length > 1 && spotlightId
        ? basePool.filter((entry) => entry.definition.id !== spotlightId)
        : basePool;
    const chosen = pool[Math.floor(Math.random() * pool.length)];

    setIsSpinning(true);
    setSpotlightId(chosen.definition.id);
    if (spinTimeoutRef.current !== null) {
      window.clearTimeout(spinTimeoutRef.current);
    }
    spinTimeoutRef.current = window.setTimeout(() => {
      setIsSpinning(false);
      spinTimeoutRef.current = null;
    }, 320);
  };

  const activeCollectionLabel =
    CURATED_COLLECTIONS.find((c) => c.id === collection)?.label ?? '';
  const activeModeLabel =
    MODE_FILTERS.find((m) => m.id === modeFilter)?.label ?? '';
  const activeSortLabel =
    SORT_OPTIONS.find((s) => s.id === sortBy)?.label ?? '';

  return (
    <div className="tabletop-canvas min-h-full">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
        <LiveTableBanner />
        <HolidayBanner />

        {/* Recently Played Horizontal Strip (hidden cleanly when empty) */}
        {recentEntries.length > 0 && (
          <section aria-label="Recently played games" className="mb-6">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h2 className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#78350F]">
                <Clock className="w-3.5 h-3.5 text-[#B45309]" />
                Back to the Table
              </h2>
              <span className="font-hand text-sm font-bold text-[#5C5249]">
                1-tap resume
              </span>
            </div>

            <div className="flex items-stretch gap-3 overflow-x-auto pb-2 snap-x">
              {recentEntries.map((entry) => {
                const g = entry.definition;
                const theme = getGameTheme(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onSelectGame(g.id)}
                    className="group shrink-0 snap-start w-[224px] sm:w-[244px] text-left rounded-2xl border-2 p-2.5 flex items-center gap-3 shadow-[0_3px_0_rgba(34,29,26,0.08)] hover:-translate-y-0.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B45309]"
                    style={{
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                    }}
                  >
                    <GameThumb game={g} sizeClass="w-12 h-12" />
                    <div className="min-w-0 flex-1">
                      <div
                        className="font-display font-extrabold text-sm truncate"
                        style={{ color: theme.ink }}
                      >
                        {g.title}
                      </div>
                      <div
                        className="text-[10px] font-extrabold uppercase tracking-wider truncate mt-0.5"
                        style={{ color: theme.badgeText }}
                      >
                        {theme.vibeLabel}
                      </div>
                      <div className="text-[11px] font-semibold text-[#5C5249] truncate">
                        {g.players}p · {g.playTime}
                      </div>
                    </div>
                    <span
                      className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5"
                      style={{
                        backgroundColor: theme.primary,
                        color: theme.primaryText,
                      }}
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Expressive Shelf Header */}
        <section className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#221D1A] tracking-tight leading-none">
              <span className="marker-highlight">Game Shelf</span>
            </h1>
            <p className="font-hand text-base sm:text-lg font-bold text-[#6E5C49] mt-1.5">
              Pick a box, grab a dry-erase marker, and let the laughs begin!
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFFDF9] border-2 border-[#DFD2BC] shadow-[0_2px_0_#DFD2BC] shrink-0">
            <span
              className="w-2.5 h-2.5 rounded-full bg-[#059669]"
              aria-hidden="true"
            />
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#221D1A] tabular-nums">
              {filtered.length} of {entries.length}{' '}
              {entries.length === 1 ? 'game' : 'games'}
            </p>
          </div>
        </section>

        {/* Warm Tabletop Quick Pick Control Deck */}
        <section
          aria-label="Quick Pick controls"
          className="rounded-3xl bg-[#FFFDF9] border-2 border-[#DFD2BC] shadow-[0_4px_0_#DFD2BC,0_14px_28px_-14px_rgba(34,29,26,0.14)] p-3.5 sm:p-5 mb-5 relative overflow-hidden"
        >
          {/* Decorative tabletop corner marker dots */}
          <div
            className="pointer-events-none absolute top-0 left-0 right-0 h-1"
            style={{
              background:
                'linear-gradient(90deg, #F59E0B 0%, #E11D48 34%, #0D9488 68%, #2563EB 100%)',
            }}
            aria-hidden="true"
          />

          {/* Row 1: Warm Cream Search + Exciting Surprise Me CTA + Filters Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#786C61] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${entries.length} games by name, vibe, or mechanic...`}
                aria-label={`Search ${entries.length} games`}
                className="w-full pl-10 pr-9 py-2.5 rounded-2xl bg-[#FFFDF9] border-2 border-[#CEBFA7] text-sm font-semibold text-[#221D1A] placeholder:text-[#786C61] shadow-[inset_0_2px_4px_rgba(34,29,26,0.04)] focus:outline-none focus:ring-2 focus:ring-[#B45309] focus:border-[#B45309]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center min-w-[36px] min-h-[36px] p-1.5 rounded-lg text-[#5C5249] hover:text-[#221D1A] hover:bg-[#F5ECDC]"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={rollSurpriseGame}
                className="btn-tactile flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl font-extrabold text-xs sm:text-sm text-white border-2 border-[#881337]"
                style={{
                  background:
                    'linear-gradient(135deg, #C2410C 0%, #BE123C 100%)',
                }}
              >
                <Dices className={`w-4 h-4 shrink-0 ${isSpinning ? 'animate-wobble' : ''}`} />
                <span>Surprise Me!</span>
              </button>

              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                aria-expanded={filtersOpen}
                aria-controls="game-library-filters-panel"
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold border-2 transition shrink-0 ${
                  filtersOpen || activeAdvancedFilterCount > 0
                    ? 'bg-[#6D28D9] text-white border-[#5B21B6] hover:bg-[#5B21B6] shadow-[0_2px_0_rgba(91,33,182,0.3)]'
                    : 'bg-[#FBF6EC] text-[#221D1A] border-[#CEBFA7] hover:bg-[#F5ECDC]'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span>
                  More Filters
                  {activeAdvancedFilterCount > 0 ? ` (${activeAdvancedFilterCount})` : ''}
                </span>
              </button>
            </div>
          </div>

          {/* Row 2: Player Count Chips (Warm High-Contrast Pills — NO Black Chips!) */}
          <div className="mt-3 pt-3 border-t border-[#EDE2CF] flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#78350F] shrink-0">
              <Users className="w-3.5 h-3.5 text-[#B45309]" />
              <span>Players</span>
            </span>

            <div
              role="group"
              aria-label="Filter by player count"
              className="flex items-center gap-1.5 overflow-x-auto min-w-0 py-0.5"
            >
              {PLAYER_FILTERS.map((opt) => {
                const active = playerFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    aria-label={opt.ariaLabel}
                    onClick={() => setPlayerFilter(opt.id)}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2 transition shrink-0 whitespace-nowrap ${
                      active
                        ? 'bg-[#B45309] text-white border-[#92400E] shadow-[0_2px_0_#78350F]'
                        : 'bg-[#FBF6EC] text-[#221D1A] border-[#DFD2BC] hover:bg-[#F5ECDC] hover:border-[#CEBFA7]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 3: Joyful Curated Mood / Collection Pills (Always Accessible for Discovery) */}
          <div className="mt-3 pt-3 border-t border-[#EDE2CF]">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
              {CURATED_COLLECTIONS.map((pill) => {
                const active = collection === pill.id;
                const count = collectionCounts[pill.id];
                const Icon = pill.icon;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCollection(pill.id)}
                    className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full text-xs font-extrabold border-2 transition shrink-0 whitespace-nowrap ${
                      active
                        ? 'text-white shadow-[0_2px_0_rgba(34,29,26,0.22)]'
                        : 'bg-[#FFFDF9] text-[#221D1A] border-[#E5D9C5] hover:bg-[#F5ECDC] hover:border-[#CEBFA7]'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: pill.activeBg,
                            borderColor: pill.activeBorder,
                          }
                        : undefined
                    }
                  >
                    <Icon
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: active ? '#FFFFFF' : pill.dotColor }}
                    />
                    <span>{pill.label}</span>
                    <span
                      className={`text-[10px] font-extrabold tabular-nums px-1.5 py-0.5 leading-none rounded-full ${
                        active
                          ? 'bg-white/25 text-white'
                          : 'bg-[#F5ECDC] text-[#5C5249]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Collapsible Advanced Filter Panel (Mode, Category, Sort) */}
          {filtersOpen && (
            <div
              id="game-library-filters-panel"
              className="mt-3.5 pt-4 border-t-2 border-dashed border-[#E5D9C5] space-y-4 animate-pop-in"
            >
              {/* Mode + Sort */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C5249] mb-2">
                    Play Mode
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MODE_FILTERS.map((mode) => {
                      const active = modeFilter === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setModeFilter(mode.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition ${
                            active
                              ? 'bg-[#1D4ED8] text-white border-[#1E3A8A] shadow-[0_2px_0_#1E3A8A]'
                              : 'bg-[#FBF6EC] text-[#221D1A] border-[#E5D9C5] hover:bg-[#F5ECDC]'
                          }`}
                        >
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-[#5C5249] mb-2">
                    <ArrowUpDown className="w-3 h-3" />
                    Sort Shelf By
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SORT_OPTIONS.map((opt) => {
                      const active = sortBy === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSortBy(opt.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition ${
                            active
                              ? 'bg-[#B45309] text-white border-[#92400E] shadow-[0_2px_0_#78350F]'
                              : 'bg-[#FBF6EC] text-[#221D1A] border-[#E5D9C5] hover:bg-[#F5ECDC]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Category */}
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C5249] mb-2">
                  Game Category
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_FILTERS.map((cat) => {
                    const active = categoryFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition ${
                          active
                            ? 'bg-[#047857] text-white border-[#065F46] shadow-[0_2px_0_#065F46]'
                            : 'bg-[#FBF6EC] text-[#221D1A] border-[#E5D9C5] hover:bg-[#F5ECDC]'
                        }`}
                      >
                        {cat === 'all' ? 'All Categories' : cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Panel Footer Actions */}
              <div className="pt-3 border-t border-[#EDE2CF] flex items-center justify-between gap-2">
                {hasAnyActiveFilterPill ? (
                  <button
                    type="button"
                    onClick={clearPanelFilters}
                    className="text-xs font-extrabold text-[#BE123C] hover:underline px-1.5 py-1"
                  >
                    Reset all filters
                  </button>
                ) : (
                  <span className="font-hand text-sm font-bold text-[#6E5C49]">
                    Dial in the exact vibe for tonight&apos;s crew
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setFiltersOpen(false)}
                  className="px-4 py-1.5 rounded-xl text-xs font-extrabold bg-[#047857] text-white hover:bg-[#065F46] shadow-[0_2px_0_#065F46] transition"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Active Filter Pills (quick dismiss even when panel is collapsed) */}
        {hasAnyActiveFilterPill && (
          <div
            aria-label="Active filters"
            className="flex flex-wrap items-center gap-1.5 mb-5"
          >
            {collection !== 'all' && (
              <button
                type="button"
                onClick={() => setCollection('all')}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-[#9A3412] text-white hover:bg-[#7C2D12] transition shadow-2xs"
                aria-label={`Remove ${activeCollectionLabel} filter`}
              >
                <span>{activeCollectionLabel}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {modeFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setModeFilter('all')}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition shadow-2xs"
                aria-label={`Remove ${activeModeLabel} filter`}
              >
                <span>{activeModeLabel}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {categoryFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-[#047857] text-white hover:bg-[#065F46] transition shadow-2xs"
                aria-label={`Remove ${categoryFilter} filter`}
              >
                <span>{categoryFilter}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {sortBy !== 'title' && (
              <button
                type="button"
                onClick={() => setSortBy('title')}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-[#B45309] text-white hover:bg-[#92400E] transition shadow-2xs"
                aria-label={`Reset sort ${activeSortLabel}`}
              >
                <span>Sort: {activeSortLabel}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={clearPanelFilters}
              className="text-xs font-extrabold text-[#BE123C] hover:underline px-2 py-1"
            >
              Clear all
            </button>
          </div>
        )}

        {/* Tonight's Pick Spotlight Card (opened by "Surprise Me!") */}
        {spotlightEntry && spotlightTheme && (
          <section
            aria-label="Tonight's Pick recommendation"
            style={getGameThemeCssVars(spotlightEntry.definition.id)}
            className="mb-6 rounded-3xl border-2 shadow-[0_6px_0_rgba(34,29,26,0.14),0_20px_36px_-16px_rgba(34,29,26,0.22)] overflow-hidden relative animate-pop-in"
          >
            {/* Rich themed header banner */}
            <div
              className="relative px-4 sm:px-6 py-3 flex items-center justify-between gap-2 text-white overflow-hidden"
              style={{ background: spotlightTheme.gradient }}
            >
              <div
                className={`pointer-events-none absolute inset-0 ${getMotifClass(spotlightTheme.motif)} motif-on-dark opacity-35`}
                aria-hidden="true"
              />
              <div className="relative flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase tracking-wider bg-white/20 backdrop-blur-xs text-white border border-white/30">
                  <Dices className={`w-3.5 h-3.5 ${isSpinning ? 'animate-wobble' : ''}`} />
                  Tonight&apos;s Pick
                </span>
                <span className="text-xs font-extrabold uppercase tracking-wider text-white/95">
                  No. {String(spotlightEntry.definition.number).padStart(2, '0')} ·{' '}
                  {spotlightTheme.vibeLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSpotlightId(null)}
                className="relative p-1.5 rounded-xl text-white/90 hover:text-white hover:bg-white/20 transition"
                aria-label="Dismiss Tonight's Pick"
                title="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div
              className={`relative p-4 sm:p-6 ${getMotifClass(spotlightTheme.motif)}`}
              style={{
                backgroundColor: spotlightTheme.surface,
                borderColor: spotlightTheme.border,
              }}
            >
              <div className="flex items-start gap-4">
                <GameThumb
                  game={spotlightEntry.definition}
                  sizeClass="w-20 h-20 sm:w-28 sm:h-28"
                />

                <div className="min-w-0 flex-1">
                  <h2
                    className="font-display text-2xl sm:text-3xl font-extrabold leading-tight"
                    style={{ color: spotlightTheme.ink }}
                  >
                    {spotlightEntry.definition.title}
                  </h2>
                  <p className="text-xs sm:text-sm font-medium text-[#52483F] mt-1 line-clamp-2 leading-relaxed">
                    {spotlightEntry.definition.tagline}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 mt-3 text-xs font-bold">
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFFDF9] border"
                      style={{
                        color: spotlightTheme.ink,
                        borderColor: spotlightTheme.border,
                      }}
                    >
                      <Users
                        className="w-3.5 h-3.5"
                        style={{ color: spotlightTheme.primary }}
                      />
                      {spotlightEntry.definition.players} players
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFFDF9] border"
                      style={{
                        color: spotlightTheme.ink,
                        borderColor: spotlightTheme.border,
                      }}
                    >
                      <Clock
                        className="w-3.5 h-3.5"
                        style={{ color: spotlightTheme.secondary }}
                      />
                      {spotlightEntry.definition.playTime}
                    </span>
                    <span
                      className="px-2.5 py-1 rounded-full text-[11px] font-extrabold border"
                      style={{
                        backgroundColor: spotlightTheme.badgeBg,
                        color: spotlightTheme.badgeText,
                        borderColor: spotlightTheme.border,
                      }}
                    >
                      {spotlightEntry.definition.mode}
                    </span>
                  </div>
                </div>
              </div>

              <div
                className="mt-4 pt-3.5 border-t flex flex-wrap items-center gap-2.5"
                style={{ borderTopColor: spotlightTheme.border }}
              >
                <button
                  type="button"
                  onClick={() => onSelectGame(spotlightEntry.definition.id)}
                  className="btn-tactile inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold"
                  style={{
                    backgroundColor: spotlightTheme.primary,
                    color: spotlightTheme.primaryText,
                  }}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Play This Game
                </button>

                <button
                  type="button"
                  onClick={rollSurpriseGame}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold text-[#221D1A] bg-[#FFFDF9] hover:bg-[#F5ECDC] border-2 border-[#CEBFA7] transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSpinning ? 'animate-spin' : ''}`} />
                  Spin Again
                </button>

                <button
                  type="button"
                  onClick={() => setSpotlightId(null)}
                  className="inline-flex items-center justify-center px-3 py-2 rounded-xl text-xs sm:text-sm font-bold text-[#5C5249] hover:text-[#221D1A] hover:bg-[#F5ECDC] transition ml-auto"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Bespoke Indie Game Box Shelf Grid */}
        {filtered.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
            {filtered.map((entry) => (
              <GameCard
                key={entry.definition.id}
                game={entry.definition}
                hasInteractiveModule={Boolean(entry.Component)}
                onSelect={onSelectGame}
              />
            ))}
          </div>
        ) : (
          <div className="cardstock-card rounded-3xl p-8 sm:p-10 text-center max-w-lg mx-auto">
            <EmptyShelfIllustration
              className="w-48 h-36 mx-auto mb-3"
              title="Empty game shelf illustration"
            />
            <p className="font-display text-2xl font-extrabold text-[#221D1A] mb-1">
              No matching games on the shelf
            </p>
            <p className="text-sm text-[#5C5249] mb-4">
              Try widening your player count, search term, or mood filters.
            </p>
            <div className="flex justify-center mb-4">
              <TabletopMarkerDivider className="w-48 h-5" accentColor="#B45309" />
            </div>
            <button
              type="button"
              onClick={clearAll}
              className="btn-tactile px-6 py-2.5 rounded-xl text-sm font-extrabold text-white bg-[#B45309] hover:bg-[#92400E]"
            >
              Show All {entries.length} Games
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
