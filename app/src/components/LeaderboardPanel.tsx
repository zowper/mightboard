import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Calendar,
  Check,
  ChevronDown,
  Crown,
  Download,
  Edit3,
  MessageSquareQuote,
  Plus,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { GameDefinition, MarkerColorId } from '../types/game';
import type {
  ExtraFieldConfig,
  LeaderboardEntry,
  LeaderboardPlayerScore,
} from '../types/leaderboard';
import { useParty } from '../context/PartyContext';
import { useLeaderboard } from '../context/LeaderboardContext';
import {
  computePlayerStandings,
  getLeaderboardConfig,
} from '../utils/leaderboardConfig';
import { getAccessibleBadgeBg, getMarkerColor, getNextAvailableColor } from '../utils/colors';

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(iso: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

interface LeaderboardPanelProps {
  game: GameDefinition;
  onBackToGame?: () => void;
}

export function LeaderboardPanel({ game, onBackToGame }: LeaderboardPanelProps) {
  const { players: activePlayers } = useParty();
  const { getEntriesForGame, addEntry, updateEntry, deleteEntry } = useLeaderboard();

  const config = useMemo(() => getLeaderboardConfig(game.id), [game.id]);
  const allEntries = getEntriesForGame(game.id);
  const badgeBg = getAccessibleBadgeBg(game.accentColor);

  const [viewMode, setViewMode] = useState<'standings' | 'sessions'>(config.defaultView);
  const [sortOrder, setSortOrder] = useState<'best' | 'newest'>('best');
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setViewMode(config.defaultView);
    setActiveFilter('all');
    setFormOpen(false);
    setEditingId(null);
    setConfirmDeleteId(null);
  }, [game.id, config.defaultView]);

  useEffect(() => {
    if (!formOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFormOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [formOpen]);

  // Form state
  const [formDate, setFormDate] = useState<string>(getTodayIso);
  const [formGroupScore, setFormGroupScore] = useState<string>('');
  const [formPlayers, setFormPlayers] = useState<LeaderboardPlayerScore[]>([]);
  const [formDetails, setFormDetails] = useState<Record<string, string | number>>({});
  const [formComment, setFormComment] = useState<string>('');
  const [importFlash, setImportFlash] = useState(false);

  const filterField = useMemo(
    () => config.extraFields.find((f) => f.key === config.filterFieldKey),
    [config]
  );

  const filteredEntries = useMemo(() => {
    if (activeFilter === 'all' || !config.filterFieldKey) return allEntries;
    return allEntries.filter(
      (e) => String(e.details[config.filterFieldKey!] ?? '') === activeFilter
    );
  }, [allEntries, activeFilter, config.filterFieldKey]);

  const standings = useMemo(
    () => computePlayerStandings(filteredEntries, config),
    [filteredEntries, config]
  );

  const summaryCards = useMemo(
    () => config.computeSummaryCards(filteredEntries, standings),
    [config, filteredEntries, standings]
  );

  const rankedSessions = useMemo(() => {
    const mapped = filteredEntries.map((entry) => ({
      entry,
      metric: config.computeSessionMetric(entry),
    }));
    if (sortOrder === 'best') {
      mapped.sort((a, b) => {
        if (b.metric.sortable !== a.metric.sortable) {
          return b.metric.sortable - a.metric.sortable;
        }
        return b.entry.date.localeCompare(a.entry.date);
      });
    } else {
      mapped.sort((a, b) => {
        const cmp = b.entry.date.localeCompare(a.entry.date);
        return cmp !== 0 ? cmp : b.entry.createdAt - a.entry.createdAt;
      });
    }
    return mapped;
  }, [filteredEntries, config, sortOrder]);

  const buildDefaultDetails = () => {
    const init: Record<string, string | number> = {};
    for (const f of config.extraFields) {
      if (f.defaultValue !== undefined) {
        init[f.key] = f.defaultValue;
      }
    }
    return init;
  };

  const openNewForm = () => {
    setEditingId(null);
    setFormDate(getTodayIso());
    setFormGroupScore('');
    setFormDetails(buildDefaultDetails());
    setFormComment('');
    // Seed player names from active Scoreboard (scores blank unless imported or non-zero)
    const hasScores = activePlayers.some((p) => p.score !== 0);
    const maxScore = hasScores ? Math.max(...activePlayers.map((p) => p.score)) : 0;
    setFormPlayers(
      activePlayers.map((p) => ({
        name: p.name,
        colorId: p.colorId,
        score: hasScores ? p.score : undefined,
        isWinner:
          config.style === 'competitive' && hasScores && p.score === maxScore && maxScore > 0,
      }))
    );
    setFormOpen(true);
  };

  const openEditForm = (entry: LeaderboardEntry) => {
    setEditingId(entry.id);
    setFormDate(entry.date);
    setFormGroupScore(
      entry.teamOrGroupScore !== null && entry.teamOrGroupScore !== undefined
        ? String(entry.teamOrGroupScore)
        : ''
    );
    setFormDetails({ ...buildDefaultDetails(), ...entry.details });
    setFormPlayers(entry.players.map((p) => ({ ...p })));
    setFormComment(entry.comment);
    setFormOpen(true);
  };

  const handleImportScoreboard = () => {
    const maxScore = activePlayers.reduce((m, p) => Math.max(m, p.score), -Infinity);
    setFormPlayers(
      activePlayers.map((p) => ({
        name: p.name,
        colorId: p.colorId,
        score: p.score,
        isWinner:
          config.style === 'competitive' && maxScore > 0 && p.score === maxScore,
      }))
    );
    if (config.style !== 'competitive' && maxScore > 0 && !formGroupScore) {
      setFormGroupScore(String(maxScore));
    }
    setImportFlash(true);
    window.setTimeout(() => setImportFlash(false), 1600);
  };

  const addFormPlayer = () => {
    const used = formPlayers
      .map((p) => p.colorId)
      .filter((c): c is MarkerColorId => Boolean(c));
    setFormPlayers((prev) => [
      ...prev,
      {
        name: `Player ${prev.length + 1}`,
        colorId: getNextAvailableColor(used),
        score: undefined,
        isWinner: false,
      },
    ]);
  };

  const updateFormPlayer = (idx: number, patch: Partial<LeaderboardPlayerScore>) => {
    setFormPlayers((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };

  const removeFormPlayer = (idx: number) => {
    setFormPlayers((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPlayers = formPlayers
      .map((p) => ({
        ...p,
        name: p.name.trim(),
      }))
      .filter((p) => p.name.length > 0);

    const parsedGroup =
      formGroupScore.trim() !== '' && !Number.isNaN(Number(formGroupScore))
        ? Number(formGroupScore)
        : null;

    // Derive denominator if applicable
    let denominator: number | null = config.defaultDenominator ?? null;
    if (game.id === 'just-one' && formDetails.cardsPlayed) {
      denominator = Number(formDetails.cardsPlayed) || 13;
    } else if (game.id === 'top-ten' && formDetails.startingUnicorns) {
      denominator = Number(formDetails.startingUnicorns) || 5;
    } else if (game.id === 'back-to-back' && formDetails.rounds) {
      denominator = Number(formDetails.rounds) || 8;
    } else if (game.id === 'cross-clues') {
      const gs = String(formDetails.gridSize || '');
      denominator = gs.includes('3×3') ? 9 : gs.includes('5×5') ? 25 : 16;
    }

    // Clean empty details
    const cleanedDetails: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(formDetails)) {
      if (v !== '' && v !== undefined && v !== null) {
        cleanedDetails[k] = v;
      }
    }

    const payload = {
      gameId: game.id,
      date: formDate || getTodayIso(),
      players: cleanedPlayers,
      teamOrGroupScore: parsedGroup,
      denominator,
      details: cleanedDetails,
      comment: formComment.trim(),
    };

    if (editingId) {
      updateEntry(editingId, payload);
    } else {
      addEntry(payload);
    }
    setFormOpen(false);
    setEditingId(null);
  };

  const renderExtraField = (field: ExtraFieldConfig) => {
    const val = formDetails[field.key] ?? field.defaultValue ?? '';

    if (field.type === 'select' && field.options) {
      return (
        <div key={field.key}>
          <label className="block text-xs font-bold text-[#1F2430] mb-1">
            {field.label}
          </label>
          <select
            value={String(val)}
            onChange={(e) =>
              setFormDetails((prev) => ({ ...prev, [field.key]: e.target.value }))
            }
            className="w-full px-3 py-2 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          >
            {field.options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      );
    }

    if (field.type === 'player-select') {
      const playerNames = Array.from(
        new Set(formPlayers.map((p) => p.name.trim()).filter(Boolean))
      );
      return (
        <div key={field.key}>
          <label className="block text-xs font-bold text-[#1F2430] mb-1">
            {field.label}
          </label>
          <select
            value={String(val)}
            onChange={(e) =>
              setFormDetails((prev) => ({ ...prev, [field.key]: e.target.value }))
            }
            className="w-full px-3 py-2 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          >
            <option value="">None / Not recorded</option>
            {playerNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      );
    }

    if (field.type === 'number') {
      return (
        <div key={field.key}>
          <label className="block text-xs font-bold text-[#1F2430] mb-1">
            {field.label}
          </label>
          <input
            type="number"
            min={field.min}
            max={field.max}
            value={val === '' ? '' : String(val)}
            placeholder={field.placeholder}
            onChange={(e) =>
              setFormDetails((prev) => ({
                ...prev,
                [field.key]: e.target.value === '' ? '' : Number(e.target.value),
              }))
            }
            className="w-full px-3 py-2 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>
      );
    }

    return (
      <div key={field.key}>
        <label className="block text-xs font-bold text-[#1F2430] mb-1">
          {field.label}
        </label>
        <input
          type="text"
          value={String(val)}
          placeholder={field.placeholder}
          onChange={(e) =>
            setFormDetails((prev) => ({ ...prev, [field.key]: e.target.value }))
          }
          className="w-full px-3 py-2 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
        />
      </div>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Back to Game Bar */}
      {onBackToGame && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToGame}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] shadow-2xs transition whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Game
          </button>
          <span className="text-xs font-bold text-[#525B6E] truncate">
            {game.title} Leaderboard
          </span>
        </div>
      )}

      {/* Zero-Entry Focused Empty State (above the fold on 390×844) */}
      {allEntries.length === 0 ? (
        <div className="cardstock-card rounded-2xl p-6 sm:p-10 text-center">
          <div className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] flex items-center justify-center">
            <Award className="w-6 h-6" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] mb-2">
            <Sparkles className="w-3 h-3" />
            {config.primaryMetricLabel}
          </div>
          <h3 className="font-display text-xl font-bold text-[#1F2430] mb-1.5">
            No {game.title} Nights Logged Yet
          </h3>
          <p className="text-sm text-[#525B6E] max-w-md mx-auto mb-5">
            {config.primaryMetricHint}
          </p>
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            Log First {game.title} Game
          </button>
        </div>
      ) : (
        <>
          {/* Top Smart Scoring Header + Primary Log CTA */}
          <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] mb-1.5">
                <Sparkles className="w-3 h-3" />
                {config.primaryMetricLabel}
              </div>
              <p className="text-sm text-[#525B6E] max-w-2xl">{config.primaryMetricHint}</p>
            </div>

            <button
              type="button"
              onClick={openNewForm}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition shrink-0 self-start sm:self-auto whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Log Game Night
            </button>
          </div>

          {/* 3 Headline Summary Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            {summaryCards.map((card, i) => {
              const borderAccent =
                card.tone === 'accent'
                  ? game.accentColor
                  : card.tone === 'emerald'
                    ? '#059669'
                    : card.tone === 'gold'
                      ? '#D97706'
                      : card.tone === 'coral'
                        ? '#E11D48'
                        : '#94A3B8';
              return (
                <div
                  key={i}
                  className="cardstock-card rounded-2xl p-4 sm:p-5 border-t-4"
                  style={{ borderTopColor: borderAccent }}
                >
                  <div className="text-xs font-bold uppercase tracking-wider text-[#525B6E]">
                    {card.label}
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] mt-1 tabular-nums leading-tight">
                    {card.value}
                  </div>
                  <div className="text-xs font-medium text-[#525B6E] mt-1">{card.subtext}</div>
                </div>
              );
            })}
          </div>

          {/* Controls Bar: View Toggle + Difficulty/Mode Filter Pills + Sort */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="inline-flex max-w-full rounded-xl bg-white border border-[#D3C9B8] p-1">
              <button
                type="button"
                onClick={() => setViewMode('sessions')}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                  viewMode === 'sessions'
                    ? 'bg-[#1F2430] text-white'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                Session Log ({filteredEntries.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('standings')}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                  viewMode === 'standings'
                    ? 'bg-[#1F2430] text-white'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                Player Averages ({standings.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {filterField?.options && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition whitespace-nowrap ${
                      activeFilter === 'all'
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    All {filterField.label}
                  </button>
                  {filterField.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setActiveFilter(opt)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition whitespace-nowrap ${
                        activeFilter === opt
                          ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                          : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              {viewMode === 'sessions' && filteredEntries.length > 1 && (
                <div className="inline-flex rounded-lg bg-white border border-[#D3C9B8] p-0.5">
                  <button
                    type="button"
                    onClick={() => setSortOrder('best')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition ${
                      sortOrder === 'best'
                        ? 'bg-[#F5EFE6] text-[#1F2430]'
                        : 'text-[#525B6E] hover:text-[#1F2430]'
                    }`}
                  >
                    Best First
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortOrder('newest')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition ${
                      sortOrder === 'newest'
                        ? 'bg-[#F5EFE6] text-[#1F2430]'
                        : 'text-[#525B6E] hover:text-[#1F2430]'
                    }`}
                  >
                    Newest
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Filtered Empty State / Player Averages / Session Log */}
          {filteredEntries.length === 0 ? (
            <div className="cardstock-card rounded-2xl p-8 text-center">
              <div className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] flex items-center justify-center">
                <Award className="w-6 h-6" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#1F2430] mb-1">
                No entries matching &ldquo;{activeFilter}&rdquo;
              </h3>
              <p className="text-sm text-[#525B6E] max-w-md mx-auto mb-4">
                Try switching back to All or log a new session in this category.
              </p>
              <button
                type="button"
                onClick={openNewForm}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                Log Game Night
              </button>
            </div>
          ) : viewMode === 'standings' ? (
            /* Player Averages: Stacked Mobile Cards + Desktop Table */
            <>
              <div className="md:hidden space-y-2.5">
                {standings.map((row, idx) => {
                  const color = getMarkerColor(row.colorId);
                  return (
                    <div key={row.name} className="cardstock-card rounded-2xl p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-extrabold shrink-0 ${
                              idx === 0
                                ? 'bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]'
                                : idx === 1
                                  ? 'bg-[#F1F5F9] text-[#334155] border border-[#CBD5E1]'
                                  : idx === 2
                                    ? 'bg-[#FFEDD5] text-[#9A3412] border border-[#FDBA74]'
                                    : 'bg-[#FAF7F2] text-[#525B6E]'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: color.hex }}
                          />
                          <span className="font-bold text-sm text-[#1F2430] truncate">
                            {row.name}
                          </span>
                          {idx === 0 && (
                            <Crown className="w-4 h-4 text-[#D97706] fill-[#FDE68A] shrink-0" />
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-display font-extrabold text-base text-[#1D4ED8] tabular-nums leading-tight">
                            {row.averageDisplay}
                          </div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#525B6E]">
                            Avg
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2.5 border-t border-[#EDE7DC] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#525B6E] tabular-nums">
                          Best:{' '}
                          <strong className="text-[#1F2430] font-bold">
                            {row.bestDisplay}
                          </strong>
                        </span>
                        <span className="font-semibold text-[#525B6E] tabular-nums">
                          {config.style === 'competitive'
                            ? `Win Rate: ${row.winRate}% (${row.wins}/${row.gamesPlayed})`
                            : `${row.gamesPlayed} played`}
                        </span>
                        {game.id === 'herd-mentality' &&
                          (row.pinkCowCount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                              🐄 {row.pinkCowCount}×
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-[#6B7280]">
                              0 Pink Cows
                            </span>
                          ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block cardstock-card rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3] text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                        <th className="py-3 px-4 w-14">Rank</th>
                        <th className="py-3 px-4">Player</th>
                        <th className="py-3 px-4 text-right">Average</th>
                        <th className="py-3 px-4 text-right">Best</th>
                        <th className="py-3 px-4 text-right">
                          {config.style === 'competitive' ? 'Win Rate' : 'Games'}
                        </th>
                        {game.id === 'herd-mentality' && (
                          <th className="py-3 px-4 text-right">Pink Cows</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE7DC]">
                      {standings.map((row, idx) => {
                        const color = getMarkerColor(row.colorId);
                        return (
                          <tr key={row.name} className="hover:bg-[#FAF7F2]/70 transition">
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-extrabold ${
                                  idx === 0
                                    ? 'bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]'
                                    : idx === 1
                                      ? 'bg-[#F1F5F9] text-[#334155] border border-[#CBD5E1]'
                                      : idx === 2
                                        ? 'bg-[#FFEDD5] text-[#9A3412] border border-[#FDBA74]'
                                        : 'bg-[#FAF7F2] text-[#525B6E]'
                                }`}
                              >
                                {idx + 1}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="w-3 h-3 rounded-full shrink-0"
                                  style={{ backgroundColor: color.hex }}
                                />
                                <span className="font-bold text-sm text-[#1F2430]">{row.name}</span>
                                {idx === 0 && (
                                  <Crown className="w-4 h-4 text-[#D97706] fill-[#FDE68A]" />
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right font-display font-extrabold text-base text-[#1D4ED8] tabular-nums">
                              {row.averageDisplay}
                            </td>
                            <td className="py-3.5 px-4 text-right text-sm font-bold text-[#1F2430] tabular-nums">
                              {row.bestDisplay}
                            </td>
                            <td className="py-3.5 px-4 text-right text-xs font-semibold text-[#525B6E] tabular-nums">
                              {config.style === 'competitive'
                                ? `${row.winRate}% (${row.wins}/${row.gamesPlayed})`
                                : `${row.gamesPlayed} played`}
                            </td>
                            {game.id === 'herd-mentality' && (
                              <td className="py-3.5 px-4 text-right">
                                {row.pinkCowCount > 0 ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                                    🐄 {row.pinkCowCount}×
                                  </span>
                                ) : (
                                  <span className="text-xs text-[#6B7280]">0</span>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
        /* Session Rankings / Game Log Cards */
        <div className="space-y-3.5">
          {rankedSessions.map(({ entry, metric }, idx) => {
            const detailEntries = config.extraFields
              .map((f) => ({ label: f.label, value: entry.details[f.key] }))
              .filter((d) => d.value !== undefined && d.value !== '');

            return (
              <article
                key={entry.id}
                className="cardstock-card rounded-2xl p-4 sm:p-5 transition"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  {/* Left: Rank + Metric + Date */}
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-display font-extrabold text-sm shrink-0 ${
                        sortOrder === 'best' && idx === 0
                          ? 'bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]'
                          : 'bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]'
                      }`}
                    >
                      #{idx + 1}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="px-2.5 py-0.5 rounded-lg text-sm font-extrabold text-white tabular-nums"
                          style={{ backgroundColor: badgeBg }}
                        >
                          {metric.display}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#525B6E]">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatDisplayDate(entry.date)}
                        </span>
                      </div>
                      {metric.subtext && (
                        <p className="text-xs font-semibold text-[#525B6E] mt-1">
                          {metric.subtext}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: Edit & Delete */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditForm(entry)}
                      className="p-2 rounded-lg text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6] transition"
                      title="Edit entry"
                      aria-label="Edit leaderboard entry"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    {confirmDeleteId === entry.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            deleteEntry(entry.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#BE123C] text-white hover:bg-[#9F1239]"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-lg text-xs font-semibold bg-white border border-[#D3C9B8] text-[#1F2430]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(entry.id)}
                        className="p-2 rounded-lg text-[#525B6E] hover:text-[#BE123C] hover:bg-[#FFF1F2] transition"
                        title="Delete entry"
                        aria-label="Delete leaderboard entry"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Game-Specific Extra Chips */}
                {detailEntries.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {detailEntries.map((d) => (
                      <span
                        key={d.label}
                        className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]"
                      >
                        <span className="text-[#525B6E]">{d.label}:</span> {String(d.value)}
                      </span>
                    ))}
                  </div>
                )}

                {/* Player Chips */}
                {entry.players.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {entry.players.map((p, pIdx) => {
                      const c = getMarkerColor(p.colorId);
                      return (
                        <span
                          key={`${p.name}-${pIdx}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border"
                          style={{
                            backgroundColor: c.softBg,
                            color: c.softText,
                            borderColor: c.borderHex,
                          }}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: c.hex }}
                          />
                          {p.name}
                          {p.score !== undefined && (
                            <span className="font-extrabold tabular-nums">({p.score})</span>
                          )}
                          {p.isWinner && (
                            <Crown className="w-3 h-3 text-[#B45309] fill-[#FDE68A]" />
                          )}
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Fun Memory Comment */}
                {entry.comment && (
                  <div className="mt-3 rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] px-3.5 py-2.5 flex items-start gap-2">
                    <MessageSquareQuote className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                    <p className="text-sm text-[#1F2430] italic leading-relaxed">
                      &ldquo;{entry.comment}&rdquo;
                    </p>
                  </div>
                )}
              </article>
            );
          })}
        </div>
          )}
        </>
      )}

      {/* Log / Edit Game Night Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#1F2430]/45 backdrop-blur-[2px]">
          <div
            className="fixed inset-0"
            onClick={() => setFormOpen(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSaveEntry}
            role="dialog"
            aria-modal="true"
            aria-label={editingId ? 'Edit Game Night Entry' : 'Log Game Night'}
            className="relative z-10 w-full sm:max-w-2xl bg-[#FAF7F2] rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[#E5DFD3] overflow-hidden max-h-[92vh] flex flex-col"
          >
            {/* Mobile bottom-sheet handle */}
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-white">
              <span className="w-10 h-1 rounded-full bg-[#D3C9B8]" />
            </div>

            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-white border-b border-[#E5DFD3] flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#1F2430] truncate">
                  {editingId ? `Edit ${game.title} Entry` : `Log ${game.title} Game Night`}
                </h2>
                <p className="text-xs text-[#525B6E] truncate">{config.primaryMetricLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-2 rounded-lg text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6] shrink-0"
                aria-label="Close log form"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
              {/* Primary Group / Team Score (when coop/teams) */}
              {config.groupScoreLabel && (
                <div>
                  <label className="block text-xs font-bold text-[#1F2430] mb-1">
                    {config.groupScoreLabel}
                  </label>
                  <input
                    type="number"
                    step="any"
                    required={config.style === 'coop' || config.style === 'teams'}
                    value={formGroupScore}
                    placeholder={config.groupScorePlaceholder || '0'}
                    onChange={(e) => setFormGroupScore(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
              )}

              {/* Players & Scores Section (Up Front) */}
              <div className="cardstock-card rounded-2xl p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="min-w-0">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#1F2430]">
                      Players &amp; Scores
                    </h3>
                    <p className="text-[11px] text-[#525B6E]">
                      Tap the crown to mark winner(s) or pull from Scoreboard
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleImportScoreboard}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#1E40AF] bg-[#EFF6FF] border border-[#BFDBFE] hover:bg-[#DBEAFE] transition whitespace-nowrap shrink-0"
                  >
                    {importFlash ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#047857]" />
                        Imported!
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        Import Scoreboard
                      </>
                    )}
                  </button>
                </div>

                <div className="space-y-2">
                  {formPlayers.map((p, idx) => {
                    const c = getMarkerColor(p.colorId);
                    return (
                      <div key={idx} className="flex items-center gap-1.5 sm:gap-2">
                        <span
                          className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: c.hex }}
                        />
                        <input
                          type="text"
                          value={p.name}
                          placeholder="Player name"
                          onChange={(e) =>
                            updateFormPlayer(idx, { name: e.target.value })
                          }
                          aria-label={`Player ${idx + 1} name`}
                          className="flex-1 min-w-0 px-2.5 sm:px-3 py-1.5 rounded-lg bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                        />
                        <input
                          type="number"
                          step="any"
                          value={p.score === undefined ? '' : String(p.score)}
                          placeholder={config.playerScoreLabel}
                          onChange={(e) =>
                            updateFormPlayer(idx, {
                              score:
                                e.target.value === ''
                                  ? undefined
                                  : Number(e.target.value),
                            })
                          }
                          aria-label={`Player ${idx + 1} score`}
                          className="w-20 sm:w-24 px-2 sm:px-2.5 py-1.5 rounded-lg bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateFormPlayer(idx, { isWinner: !p.isWinner })
                          }
                          className={`p-1.5 rounded-lg border transition shrink-0 ${
                            p.isWinner
                              ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#92400E]'
                              : 'bg-white border-[#D3C9B8] text-[#6B7280] hover:text-[#1F2430]'
                          }`}
                          title={p.isWinner ? 'Marked as winner' : 'Mark as winner'}
                          aria-label={`Toggle winner for ${p.name}`}
                        >
                          <Crown className="w-4 h-4" />
                        </button>
                        {formPlayers.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeFormPlayer(idx)}
                            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#BE123C] hover:bg-[#FFF1F2] shrink-0"
                            aria-label={`Remove ${p.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {formPlayers.length < 12 && (
                  <button
                    type="button"
                    onClick={addFormPlayer}
                    className="mt-2.5 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-[#1F2430] bg-[#FAF7F2] border border-[#D3C9B8] hover:bg-[#F0E9DC] transition"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#2563EB]" />
                    Add Player
                  </button>
                )}
              </div>

              {/* Fun Comment / Memory */}
              <div>
                <label className="block text-xs font-bold text-[#1F2430] mb-1">
                  Fun Comment / Game Night Memory
                </label>
                <textarea
                  rows={2}
                  value={formComment}
                  onChange={(e) => setFormComment(e.target.value)}
                  placeholder={config.commentPlaceholder}
                  className="w-full px-3.5 py-2 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              {/* Secondary Metadata: Date & Game-Specific Details (Collapsed by Default) */}
              <details className="group rounded-2xl bg-white border border-[#E5DFD3] overflow-hidden">
                <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer px-4 py-3 flex items-center justify-between gap-2 text-xs font-bold text-[#1F2430] hover:bg-[#FAF7F2] transition select-none">
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Calendar className="w-3.5 h-3.5 text-[#525B6E] shrink-0" />
                    <span className="whitespace-nowrap">Date &amp; Details</span>
                    <span className="text-[11px] font-semibold text-[#525B6E] truncate">
                      • {formatDisplayDate(formDate)}
                      {config.extraFields.length > 0
                        ? ` · ${config.extraFields.length} option${config.extraFields.length === 1 ? '' : 's'}`
                        : ''}
                    </span>
                  </span>
                  <ChevronDown className="w-4 h-4 text-[#525B6E] transition-transform group-open:rotate-180 shrink-0" />
                </summary>

                <div className="px-4 pb-4 pt-3 border-t border-[#EDE7DC] space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[#1F2430] mb-1">
                      Game Night Date
                    </label>
                    <input
                      type="date"
                      required
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  {config.extraFields.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {config.extraFields.map(renderExtraField)}
                    </div>
                  )}
                </div>
              </details>
            </div>

            <div className="px-4 sm:px-6 py-3.5 bg-white border-t border-[#E5DFD3] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-xl text-sm font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 sm:px-6 py-2 rounded-xl text-sm font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition whitespace-nowrap"
              >
                {editingId ? 'Save Changes' : 'Save to Leaderboard'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
