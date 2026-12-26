import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  ArrowUpRight,
  Clock,
  Dices,
  Play,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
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
import { compareGameTitles } from '../games/registry';
import { readStorage } from '../utils/storage';
import { getAccessibleBadgeBg } from '../utils/colors';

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

const CURATED_COLLECTIONS: { id: CuratedCollection; label: string }[] = [
  { id: 'all', label: 'All Games' },
  { id: 'big-groups', label: 'Big Groups 10–12' },
  { id: 'stunts', label: 'Stunts & Laughs' },
  { id: 'puzzles', label: 'Puzzles & Dice' },
  { id: 'drawing', label: 'Drawing' },
  { id: 'coop', label: 'Co-op' },
  { id: 'new-picks', label: 'Expansion Picks' },
  { id: 'pdf-classics', label: 'Original Classics' },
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
  const artworkSrc = game.artworkUrl || `./artwork/${game.id}.png`;
  const [imgStatus, setImgStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const imgRef = useRef<HTMLImageElement | null>(null);
  const numberLabel = String(game.number).padStart(2, '0');
  const badgeBg = getAccessibleBadgeBg(game.accentColor);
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
      className={`relative ${sizeClass} rounded-xl overflow-hidden border border-[#E5DFD3] bg-[#FAF7F2] shrink-0 flex items-center justify-center`}
    >
      <div
        className="absolute top-0 left-0 right-0 h-1 z-10"
        style={{ backgroundColor: game.accentColor }}
      />
      <span
        className={`font-display text-sm font-extrabold select-none transition-opacity duration-200 ${
          showArtwork ? 'opacity-0' : 'opacity-40'
        }`}
        style={{ color: badgeBg }}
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

  const activePanelFilterCount =
    (collection !== 'all' ? 1 : 0) +
    (modeFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (sortBy !== 'title' ? 1 : 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = entries.filter((entry) => {
      const g = entry.definition;
      if (!matchesCollection(entry, collection)) return false;
      if (q) {
        const haystack =
          `${g.title} ${g.tagline} ${g.mode} ${g.categories.join(' ')} ${g.cardRules.overview}`.toLowerCase();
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
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
      <LiveTableBanner />
      <HolidayBanner />

      {/* Recently Played Horizontal Strip (hidden cleanly when empty) */}
      {recentEntries.length > 0 && (
        <section aria-label="Recently played games" className="mb-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
              <Clock className="w-3.5 h-3.5 text-[#1D4ED8]" />
              Recently Played
            </h2>
            <span className="text-[11px] font-semibold text-[#6B7280]">
              1-tap resume
            </span>
          </div>

          <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1.5 snap-x">
            {recentEntries.map((entry) => {
              const g = entry.definition;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onSelectGame(g.id)}
                  className="group shrink-0 snap-start w-[206px] sm:w-[228px] text-left rounded-xl bg-white border border-[#E5DFD3] hover:border-[#C7BCA9] hover:shadow-sm p-2.5 flex items-center gap-2.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <GameThumb game={g} sizeClass="w-11 h-11" />
                  <div className="min-w-0 flex-1">
                    <div className="font-display font-bold text-sm text-[#1F2430] truncate group-hover:text-[#1D4ED8] transition-colors">
                      {g.title}
                    </div>
                    <div className="text-[11px] font-semibold text-[#525B6E] truncate mt-0.5">
                      {g.players}p · {g.playTime}
                    </div>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0 opacity-70 group-hover:opacity-100 group-hover:translate-x-0.5 transition" />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Compact Shelf Header */}
      <section className="flex items-baseline justify-between gap-3 mb-3.5">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] tracking-tight">
            Game Shelf
          </h1>
        </div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#525B6E] shrink-0 tabular-nums">
          {filtered.length} of {entries.length}{' '}
          {entries.length === 1 ? 'game' : 'games'}
        </p>
      </section>

      {/* Streamlined Quick Pick Bar */}
      <section
        aria-label="Quick Pick controls"
        className="cardstock-card rounded-2xl p-3 sm:p-4 mb-4"
      >
        {/* Row 1: Compact Search + Surprise Me + Filters Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${entries.length} games...`}
              aria-label={`Search ${entries.length} games`}
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-white border border-[#D3C9B8] text-sm font-medium text-[#1F2430] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#6B7280] hover:text-[#1F2430] hover:bg-[#F5EFE6]"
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
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-2xs transition"
            >
              <Sparkles className={`w-4 h-4 shrink-0 ${isSpinning ? 'animate-wobble' : ''}`} />
              <span>Surprise Me</span>
            </button>

            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              aria-controls="game-library-filters-panel"
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition shrink-0 ${
                filtersOpen || activePanelFilterCount > 0
                  ? 'bg-[#1F2430] text-white border-[#1F2430] hover:bg-[#11151D]'
                  : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              <span>
                Filters
                {activePanelFilterCount > 0 ? ` (${activePanelFilterCount})` : ''}
              </span>
            </button>
          </div>
        </div>

        {/* Row 2: Single-Row Player Count Chips (The #1 Game Night Decision) */}
        <div className="mt-2.5 pt-2.5 border-t border-[#EDE7DC] flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] shrink-0">
            <Users className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Players</span>
          </span>

          <div
            role="group"
            aria-label="Filter by player count"
            className="flex items-center gap-1.5 overflow-x-auto min-w-0"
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
                  className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold border transition shrink-0 whitespace-nowrap ${
                    active
                      ? 'bg-[#1F2430] text-white border-[#1F2430] shadow-2xs'
                      : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8] hover:bg-[#F0E9DC]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Collapsible Filter Panel (Vibe / Collection, Mode, Category, Sort) */}
        {filtersOpen && (
          <div
            id="game-library-filters-panel"
            className="mt-3 pt-3.5 border-t border-[#EDE7DC] space-y-3.5"
          >
            {/* Vibe / Collection */}
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
                Vibe / Collection
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CURATED_COLLECTIONS.map((pill) => {
                  const active = collection === pill.id;
                  const count = collectionCounts[pill.id];
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCollection(pill.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                        active
                          ? 'bg-[#1F2430] text-white border-[#1F2430]'
                          : 'bg-[#FAF7F2] text-[#1F2430] border-[#E5DFD3] hover:bg-[#F0E9DC]'
                      }`}
                    >
                      <span>{pill.label}</span>
                      <span
                        className={`text-[10px] font-extrabold tabular-nums px-1.5 py-0.5 leading-none rounded-full ${
                          active ? 'bg-white/20 text-white' : 'bg-white text-[#525B6E]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mode + Sort */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
                  Mode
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
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                          active
                            ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                            : 'bg-[#FAF7F2] text-[#1F2430] border-[#E5DFD3] hover:bg-[#F0E9DC]'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
                  <ArrowUpDown className="w-3 h-3" />
                  Sort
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
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                          active
                            ? 'bg-[#B45309] text-white border-[#B45309]'
                            : 'bg-[#FAF7F2] text-[#1F2430] border-[#E5DFD3] hover:bg-[#F0E9DC]'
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
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
                Category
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
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                        active
                          ? 'bg-[#047857] text-white border-[#047857]'
                          : 'bg-[#FAF7F2] text-[#1F2430] border-[#E5DFD3] hover:bg-[#F0E9DC]'
                      }`}
                    >
                      {cat === 'all' ? 'All Categories' : cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Panel Footer Actions */}
            <div className="pt-2.5 border-t border-[#EDE7DC] flex items-center justify-between gap-2">
              {activePanelFilterCount > 0 ? (
                <button
                  type="button"
                  onClick={clearPanelFilters}
                  className="text-xs font-bold text-[#BE123C] hover:underline px-1 py-1"
                >
                  Reset filters
                </button>
              ) : (
                <span className="text-xs text-[#6B7280]">
                  Narrow down by vibe, mode, or category
                </span>
              )}

              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#1F2430] text-white hover:bg-[#11151D] transition"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Active Panel Filter Pills (always visible even when Filters panel is collapsed) */}
      {activePanelFilterCount > 0 && (
        <div
          aria-label="Active filters"
          className="flex flex-wrap items-center gap-1.5 mb-4"
        >
          {collection !== 'all' && (
            <button
              type="button"
              onClick={() => setCollection('all')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#1F2430] text-white hover:bg-[#11151D] transition"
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
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition"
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
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#047857] text-white hover:bg-[#065F46] transition"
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
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#B45309] text-white hover:bg-[#92400E] transition"
              aria-label={`Reset sort ${activeSortLabel}`}
            >
              <span>Sort: {activeSortLabel}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={clearPanelFilters}
            className="text-xs font-bold text-[#BE123C] hover:underline px-2 py-1"
          >
            Clear
          </button>
        </div>
      )}

      {/* Tonight's Pick Spotlight Card (opened by "Surprise Me") */}
      {spotlightEntry && (
        <section
          aria-label="Tonight's Pick recommendation"
          className="mb-5 rounded-2xl bg-white border-2 border-[#C7BCA9] shadow-sm overflow-hidden relative"
        >
          <div
            className="h-1.5 w-full"
            style={{ backgroundColor: spotlightEntry.definition.accentColor }}
          />
          <div className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#B45309]">
                <Dices className={`w-4 h-4 ${isSpinning ? 'animate-wobble' : ''}`} />
                <span>Tonight&apos;s Pick</span>
                <span className="text-[#6B7280] font-bold">
                  · No. {String(spotlightEntry.definition.number).padStart(2, '0')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSpotlightId(null)}
                className="p-1 rounded-lg text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6] transition"
                aria-label="Dismiss Tonight's Pick"
                title="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-start gap-3.5 sm:gap-4">
              <GameThumb
                game={spotlightEntry.definition}
                sizeClass="w-20 h-20 sm:w-24 sm:h-24"
              />

              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1F2430] leading-tight">
                  {spotlightEntry.definition.title}
                </h2>
                <p className="text-xs sm:text-sm text-[#525B6E] mt-1 line-clamp-2">
                  {spotlightEntry.definition.tagline}
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs font-semibold text-[#1F2430]">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-[#2563EB]" />
                    {spotlightEntry.definition.players} players
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#047857]" />
                    {spotlightEntry.definition.playTime}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#F5EFE6] text-[#1F2430] border border-[#E5DFD3]">
                    {spotlightEntry.definition.mode}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#EDE7DC] flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectGame(spotlightEntry.definition.id)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-2xs transition"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Play Now
              </button>

              <button
                type="button"
                onClick={rollSurpriseGame}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold text-[#1F2430] bg-[#FAF7F2] hover:bg-[#F0E9DC] border border-[#D3C9B8] transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSpinning ? 'animate-spin' : ''}`} />
                Spin Again
              </button>

              <button
                type="button"
                onClick={() => setSpotlightId(null)}
                className="inline-flex items-center justify-center px-3 py-2 rounded-xl text-xs sm:text-sm font-bold text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6] transition ml-auto"
              >
                Dismiss
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Game Card Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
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
        <div className="cardstock-card rounded-2xl p-10 text-center">
          <p className="font-display text-xl font-bold text-[#1F2430] mb-1">
            No matching games found
          </p>
          <p className="text-sm text-[#525B6E] mb-4">
            Try widening your player count, search, or filters.
          </p>
          <button
            type="button"
            onClick={clearAll}
            className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
          >
            Show All Games
          </button>
        </div>
      )}
    </main>
  );
}
