import { useMemo, useState } from 'react';
import { ArrowUpDown, Search, SlidersHorizontal, X, Sparkles } from 'lucide-react';
import type {
  GameCategory,
  GameMode,
  GameRegistryEntry,
  PlayerCountFilter,
} from '../types/game';
import { GameCard } from './GameCard';
import { HolidayBanner } from './HolidayBanner';
import { LiveTableBanner } from './LiveTableBanner';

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

type SortOption = 'number' | 'title' | 'players' | 'quickest';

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

function parseMinMinutes(playTime: string): number {
  const match = playTime.match(/\d+/);
  return match ? parseInt(match[0], 10) : 30;
}

const PLAYER_FILTERS: { id: PlayerCountFilter; label: string }[] = [
  { id: 'all', label: 'Any Size' },
  { id: '2', label: '2 Players' },
  { id: '3-4', label: '3–4' },
  { id: '5-6', label: '5–6' },
  { id: '7-12', label: '7–12+' },
];

const MODE_FILTERS: ('all' | GameMode)[] = [
  'all',
  'Cooperative',
  'Competitive',
  'Teams',
  'Hidden Role',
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
  'Betting',
];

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

export function GameLibrary({ entries, onSelectGame }: GameLibraryProps) {
  const [search, setSearch] = useState('');
  const [collection, setCollection] = useState<CuratedCollection>('all');
  const [playerFilter, setPlayerFilter] = useState<PlayerCountFilter>('all');
  const [modeFilter, setModeFilter] = useState<'all' | GameMode>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | GameCategory>('all');
  const [sortBy, setSortBy] = useState<SortOption>('number');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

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

  const activeFilterCount =
    (collection !== 'all' ? 1 : 0) +
    (playerFilter !== 'all' ? 1 : 0) +
    (modeFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0);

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
      if (modeFilter !== 'all' && g.mode !== modeFilter) return false;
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

    if (sortBy === 'title') {
      return [...list].sort((a, b) => a.definition.title.localeCompare(b.definition.title));
    }
    if (sortBy === 'players') {
      return [...list].sort(
        (a, b) =>
          b.definition.maxPlayers - a.definition.maxPlayers ||
          a.definition.number - b.definition.number
      );
    }
    if (sortBy === 'quickest') {
      return [...list].sort(
        (a, b) =>
          parseMinMinutes(a.definition.playTime) - parseMinMinutes(b.definition.playTime) ||
          a.definition.number - b.definition.number
      );
    }
    return list;
  }, [entries, collection, search, playerFilter, modeFilter, categoryFilter, sortBy]);

  const clearAll = () => {
    setSearch('');
    setCollection('all');
    setPlayerFilter('all');
    setModeFilter('all');
    setCategoryFilter('all');
  };

  const pickRandomGame = () => {
    const pool = filtered.length > 0 ? filtered : entries;
    if (pool.length === 0) return;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    onSelectGame(chosen.definition.id);
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <LiveTableBanner />
      <HolidayBanner />

      {/* Editorial Hero Header + Surprise Me CTA */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] tracking-tight">
            Game Shelf
          </h1>
          <p className="text-sm sm:text-base text-[#525B6E] mt-1">
            Grab your dry-erase boards, pick a game below, and let the companion app deal prompts, dials &amp; timers.
          </p>
        </div>

        <button
          type="button"
          onClick={pickRandomGame}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition self-start sm:self-auto shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          Surprise Me
        </button>
      </section>

      {/* Curated Collection Quick-Pick Pills */}
      <section aria-label="Curated collections" className="mb-4 flex flex-wrap items-center gap-2">
        {CURATED_COLLECTIONS.map((pill) => {
          const active = collection === pill.id;
          const count = collectionCounts[pill.id];
          return (
            <button
              key={pill.id}
              type="button"
              aria-pressed={active}
              onClick={() => setCollection(pill.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold border transition ${
                active
                  ? 'bg-[#1F2430] text-white border-[#1F2430] shadow-xs'
                  : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
              }`}
            >
              <span>{pill.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[11px] font-extrabold tabular-nums ${
                  active ? 'bg-white/20 text-white' : 'bg-[#F5EFE6] text-[#525B6E]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </section>

      {/* Search & Filter Card */}
      <section className="cardstock-card rounded-2xl p-4 sm:p-5 mb-7">
        {/* Top Row: Search Input + Mobile Filter Toggle */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search all ${entries.length} games by name, vibe, or mechanic...`}
              aria-label="Search games"
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white border border-[#D3C9B8] text-sm font-medium text-[#1F2430] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#6B7280] hover:text-[#1F2430] hover:bg-[#F5EFE6]"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowFiltersMobile((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6]"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#1D4ED8] text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Filter Rows */}
        <div
          className={`mt-4 pt-4 border-t border-[#EDE7DC] space-y-3 ${
            showFiltersMobile ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Row 1: Players + Mode */}
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-6">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mr-1">
                Players
              </span>
              {PLAYER_FILTERS.map((opt) => {
                const active = playerFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPlayerFilter(opt.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                      active
                        ? 'bg-[#1F2430] text-white border-[#1F2430]'
                        : 'bg-[#FAF7F2] text-[#1F2430] border-[#E5DFD3] hover:bg-[#F0E9DC]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mr-1">
                Mode
              </span>
              {MODE_FILTERS.map((mode) => {
                const active = modeFilter === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setModeFilter(mode)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                      active
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-[#FAF7F2] text-[#1F2430] border-[#E5DFD3] hover:bg-[#F0E9DC]'
                    }`}
                  >
                    {mode === 'all' ? 'All Modes' : mode}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 2: Category + Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mr-1">
                Category
              </span>
              {CATEGORY_FILTERS.map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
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

            {(activeFilterCount > 0 || search) && (
              <button
                type="button"
                onClick={clearAll}
                className="text-xs font-bold text-[#BE123C] hover:underline px-2 py-1"
              >
                Clear all filters
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Results Header + Sort */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <p className="text-xs font-bold uppercase tracking-wider text-[#525B6E]">
          Showing {filtered.length} of {entries.length}{' '}
          {entries.length === 1 ? 'game' : 'games'}
        </p>

        <div className="inline-flex items-center gap-2">
          <label
            htmlFor="game-shelf-sort"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#525B6E]"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            Sort:
          </label>
          <select
            id="game-shelf-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="px-3 py-1.5 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          >
            <option value="number">Box Order (#01–#20)</option>
            <option value="title">Title (A–Z)</option>
            <option value="players">Most Players</option>
            <option value="quickest">Quickest Play Time</option>
          </select>
        </div>
      </div>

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
            Try widening your collection, player count, mode, or category filters.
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
