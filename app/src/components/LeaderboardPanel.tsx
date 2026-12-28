import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Calendar,
  Check,
  ChevronDown,
  Crown,
  Download,
  Edit3,
  Medal,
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
import { usePartyRoster } from '../context/PartyContext';
import { useLeaderboard } from '../context/LeaderboardContext';
import { useModalBehavior } from '../hooks/useModalBehavior';
import {
  computePlayerStandings,
  getLeaderboardConfig,
} from '../utils/leaderboardConfig';
import { getMarkerColor, getNextAvailableColor } from '../utils/colors';
import { getGameTheme, getMotifClass } from '../utils/gameThemes';
import {
  TabletopMarkerDivider,
  TrophyCrestIllustration,
} from './assets/TabletopIllustrations';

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
  const { players: activePlayers } = usePartyRoster();
  const { getEntriesForGame, addEntry, updateEntry, deleteEntry } = useLeaderboard();

  const config = useMemo(() => getLeaderboardConfig(game.id), [game.id]);
  const theme = useMemo(() => getGameTheme(game.id), [game.id]);
  const motifClass = getMotifClass(theme.motif);
  const allEntries = getEntriesForGame(game.id);

  const [viewMode, setViewMode] = useState<'standings' | 'sessions'>(config.defaultView);
  const [sortOrder, setSortOrder] = useState<'best' | 'newest'>('best');
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    setViewMode(config.defaultView);
    setActiveFilter('all');
    setFormOpen(false);
    setEditingId(null);
    setConfirmDeleteId(null);
  }, [game.id, config.defaultView]);

  useModalBehavior({
    open: formOpen,
    onClose: () => setFormOpen(false),
    containerRef: formRef,
  });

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
          <label className="block text-xs font-bold text-[#221D1A] mb-1">
            {field.label}
          </label>
          <select
            value={String(val)}
            onChange={(e) =>
              setFormDetails((prev) => ({ ...prev, [field.key]: e.target.value }))
            }
            className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] text-[#221D1A] border border-[#CEBFA7] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--game-primary,#B45309)]"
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
          <label className="block text-xs font-bold text-[#221D1A] mb-1">
            {field.label}
          </label>
          <select
            value={String(val)}
            onChange={(e) =>
              setFormDetails((prev) => ({ ...prev, [field.key]: e.target.value }))
            }
            className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] text-[#221D1A] border border-[#CEBFA7] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--game-primary,#B45309)]"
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
          <label className="block text-xs font-bold text-[#221D1A] mb-1">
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
            className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] text-[#221D1A] border border-[#CEBFA7] text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--game-primary,#B45309)]"
          />
        </div>
      );
    }

    return (
      <div key={field.key}>
        <label className="block text-xs font-bold text-[#221D1A] mb-1">
          {field.label}
        </label>
        <input
          type="text"
          value={String(val)}
          placeholder={field.placeholder}
          onChange={(e) =>
            setFormDetails((prev) => ({ ...prev, [field.key]: e.target.value }))
          }
          className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] text-[#221D1A] border border-[#CEBFA7] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--game-primary,#B45309)]"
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold text-[#221D1A] bg-[#FFFDF9] border-2 hover:bg-[#F5ECDC] shadow-2xs transition whitespace-nowrap"
            style={{ borderColor: theme.border }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Play
          </button>
          <span
            className="font-marker text-sm font-bold truncate"
            style={{ color: theme.badgeText }}
          >
            {game.title} Scorebook &amp; Trophy Board
          </span>
        </div>
      )}

      {/* Zero-Entry Warm Scorebook Empty State */}
      {allEntries.length === 0 ? (
        <div
          className="relative scorepad-paper rounded-3xl border-2 p-6 sm:p-10 text-center shadow-[0_6px_0_rgba(34,29,26,0.07),0_16px_30px_-14px_rgba(34,29,26,0.16)]"
          style={{ borderColor: theme.border }}
        >
          {/* Decorative washi tape strip */}
          <div
            className="washi-tape mx-auto -mt-9 sm:-mt-13 mb-4 h-5 w-28 rounded-xs -rotate-1"
            aria-hidden="true"
          />

          <TrophyCrestIllustration
            className="w-40 h-32 mx-auto mb-2.5"
            title={`${game.title} trophy crest`}
          />

          <div
            className="stamp-badge px-3 py-0.5 text-[11px] mb-2.5"
            style={{
              backgroundColor: theme.badgeBg,
              color: theme.badgeText,
              borderColor: theme.badgeText,
            }}
          >
            <Sparkles className="w-3 h-3" />
            <span>{config.primaryMetricLabel}</span>
          </div>

          <h3 className="font-display text-2xl font-extrabold text-[#221D1A] mb-1.5">
            {game.title} Trophy Board Awaits!
          </h3>
          <p className="text-sm text-[#5C5249] max-w-md mx-auto mb-2">
            {config.primaryMetricHint}
          </p>
          <p className="font-hand text-lg text-[#78350F] mb-3.5">
            Record winners, legendary clues, and favorite table laughs!
          </p>
          <div className="flex justify-center mb-4">
            <TabletopMarkerDivider className="w-48 h-5" accentColor={theme.primary} />
          </div>

          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-extrabold text-sm btn-tactile"
            style={{
              backgroundColor: theme.primary,
              color: theme.primaryText,
            }}
          >
            <Plus className="w-4 h-4" />
            Log First {game.title} Night
          </button>
        </div>
      ) : (
        <>
          {/* Celebratory Trophy Board Hero Banner */}
          <div
            className="relative overflow-hidden rounded-3xl border-2 p-4 sm:p-5 shadow-[0_5px_0_rgba(34,29,26,0.09)]"
            style={{
              backgroundImage: theme.gradient,
              borderColor: theme.primaryDark,
            }}
          >
            <div
              className={`pointer-events-none absolute inset-0 ${motifClass} motif-on-dark`}
              aria-hidden="true"
            />
            <div className="pointer-events-none absolute inset-0 riso-grain" aria-hidden="true" />

            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div className="text-white">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span
                    className="stamp-badge px-2.5 py-0.5 text-[10px] sm:text-[11px]"
                    style={{
                      backgroundColor: theme.accent,
                      color: theme.accentText,
                      borderColor: theme.accentText,
                    }}
                  >
                    <Trophy className="w-3 h-3" />
                    <span>{config.primaryMetricLabel}</span>
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-black/22 text-white border border-white/25 tabular-nums">
                    {allEntries.length} {allEntries.length === 1 ? 'night' : 'nights'} logged
                  </span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white leading-tight">
                  {game.title} Scorebook
                </h2>
                <p className="text-xs sm:text-sm text-white/90 max-w-2xl mt-0.5">
                  {config.primaryMetricHint}
                </p>
              </div>

              <button
                type="button"
                onClick={openNewForm}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-sm border-2 border-white/80 btn-tactile shrink-0 self-start sm:self-auto whitespace-nowrap"
                style={{
                  backgroundColor: theme.accent,
                  color: theme.accentText,
                }}
              >
                <Plus className="w-4 h-4" />
                Log Game Night
              </button>
            </div>
          </div>

          {/* 3 Headline Trophy Plaque Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            {summaryCards.map((card, i) => {
              const borderAccent =
                card.tone === 'accent'
                  ? theme.primary
                  : card.tone === 'emerald'
                    ? '#047857'
                    : card.tone === 'gold'
                      ? '#B45309'
                      : card.tone === 'coral'
                        ? '#BE123C'
                        : theme.secondary;
              return (
                <div
                  key={i}
                  className="scorepad-paper rounded-2xl p-4 sm:p-5 border-2 border-t-4 shadow-[0_4px_0_rgba(34,29,26,0.06)]"
                  style={{
                    borderColor: theme.border,
                    borderTopColor: borderAccent,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C5249]">
                      {card.label}
                    </div>
                    <Medal className="w-4 h-4 shrink-0" style={{ color: borderAccent }} />
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#221D1A] mt-1 tabular-nums leading-tight">
                    {card.value}
                  </div>
                  <div className="text-xs font-semibold text-[#5C5249] mt-1">{card.subtext}</div>
                </div>
              );
            })}
          </div>

          {/* Controls Bar: View Toggle + Difficulty/Mode Filter Pills + Sort */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div
              className="inline-flex max-w-full rounded-2xl border-2 p-1 shadow-2xs"
              style={{
                backgroundColor: theme.surface,
                borderColor: theme.border,
              }}
            >
              <button
                type="button"
                onClick={() => setViewMode('sessions')}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition"
                style={
                  viewMode === 'sessions'
                    ? { backgroundColor: theme.primary, color: theme.primaryText }
                    : { color: theme.ink }
                }
              >
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                Session Log ({filteredEntries.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('standings')}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition"
                style={
                  viewMode === 'standings'
                    ? { backgroundColor: theme.primary, color: theme.primaryText }
                    : { color: theme.ink }
                }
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
                    className="px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition whitespace-nowrap"
                    style={
                      activeFilter === 'all'
                        ? {
                            backgroundColor: theme.primary,
                            color: theme.primaryText,
                            borderColor: theme.primaryDark,
                          }
                        : {
                            backgroundColor: '#FFFDF9',
                            color: theme.ink,
                            borderColor: theme.border,
                          }
                    }
                  >
                    All {filterField.label}
                  </button>
                  {filterField.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setActiveFilter(opt)}
                      className="px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition whitespace-nowrap"
                      style={
                        activeFilter === opt
                          ? {
                              backgroundColor: theme.primary,
                              color: theme.primaryText,
                              borderColor: theme.primaryDark,
                            }
                          : {
                              backgroundColor: '#FFFDF9',
                              color: theme.ink,
                              borderColor: theme.border,
                            }
                      }
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              {viewMode === 'sessions' && filteredEntries.length > 1 && (
                <div
                  className="inline-flex rounded-xl border p-0.5"
                  style={{
                    backgroundColor: '#FFFDF9',
                    borderColor: theme.border,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setSortOrder('best')}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold whitespace-nowrap transition"
                    style={
                      sortOrder === 'best'
                        ? { backgroundColor: theme.badgeBg, color: theme.badgeText }
                        : { color: '#5C5249' }
                    }
                  >
                    Best First
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortOrder('newest')}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold whitespace-nowrap transition"
                    style={
                      sortOrder === 'newest'
                        ? { backgroundColor: theme.badgeBg, color: theme.badgeText }
                        : { color: '#5C5249' }
                    }
                  >
                    Newest
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Filtered Empty State / Player Averages / Session Log */}
          {filteredEntries.length === 0 ? (
            <div
              className="scorepad-paper rounded-3xl border-2 p-8 text-center"
              style={{ borderColor: theme.border }}
            >
              <div
                className="mx-auto mb-3 w-12 h-12 rounded-2xl border flex items-center justify-center"
                style={{
                  backgroundColor: theme.badgeBg,
                  color: theme.badgeText,
                  borderColor: theme.border,
                }}
              >
                <Award className="w-6 h-6" />
              </div>
              <h3 className="font-display text-lg font-extrabold text-[#221D1A] mb-1">
                No entries matching &ldquo;{activeFilter}&rdquo;
              </h3>
              <p className="text-sm text-[#5C5249] max-w-md mx-auto mb-4">
                Try switching back to All or log a new session in this category.
              </p>
              <button
                type="button"
                onClick={openNewForm}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-sm btn-tactile"
                style={{
                  backgroundColor: theme.primary,
                  color: theme.primaryText,
                }}
              >
                <Plus className="w-4 h-4" />
                Log Game Night
              </button>
            </div>
          ) : viewMode === 'standings' ? (
            /* Player Averages: Stacked Mobile Cards + Desktop Scorebook Table */
            <>
              <div className="md:hidden space-y-2.5">
                {standings.map((row, idx) => {
                  const color = getMarkerColor(row.colorId);
                  return (
                    <div
                      key={row.name}
                      className="rounded-2xl border-2 p-3.5 shadow-[0_3px_0_rgba(34,29,26,0.06)]"
                      style={{
                        backgroundColor: '#FFFDF9',
                        borderColor: idx === 0 ? '#F59E0B' : theme.border,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`inline-flex items-center justify-center w-8 h-8 rounded-xl text-xs font-extrabold shrink-0 border-2 ${
                              idx === 0
                                ? 'bg-[#FEF3C7] text-[#78350F] border-[#F59E0B]'
                                : idx === 1
                                  ? 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]'
                                  : idx === 2
                                    ? 'bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]'
                                    : 'bg-[#FBF6EC] text-[#5C5249] border-[#E5D9C5]'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 ring-2 ring-white shadow-2xs"
                            style={{ backgroundColor: color.hex }}
                          />
                          <span className="font-extrabold text-sm text-[#221D1A] truncate">
                            {row.name}
                          </span>
                          {idx === 0 && (
                            <Crown className="w-4 h-4 text-[#D97706] fill-[#FDE68A] shrink-0" />
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <div
                            className="font-display font-extrabold text-base tabular-nums leading-tight"
                            style={{ color: theme.primary }}
                          >
                            {row.averageDisplay}
                          </div>
                          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#5C5249]">
                            Avg
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2.5 border-t border-[#EDE3D2] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#5C5249] tabular-nums">
                          Best:{' '}
                          <strong className="text-[#221D1A] font-extrabold">
                            {row.bestDisplay}
                          </strong>
                        </span>
                        <span className="font-semibold text-[#5C5249] tabular-nums">
                          {config.style === 'competitive'
                            ? `Win Rate: ${row.winRate}% (${row.wins}/${row.gamesPlayed})`
                            : `${row.gamesPlayed} played`}
                        </span>
                        {game.id === 'herd-mentality' &&
                          (row.pinkCowCount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                              🐄 {row.pinkCowCount}×
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-[#786C61]">
                              0 Pink Cows
                            </span>
                          ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div
                className="hidden md:block scorepad-paper rounded-3xl border-2 overflow-hidden shadow-[0_5px_0_rgba(34,29,26,0.06)]"
                style={{ borderColor: theme.border }}
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr
                        className="border-b-2 text-[11px] font-extrabold uppercase tracking-wider"
                        style={{
                          backgroundColor: theme.badgeBg,
                          color: theme.badgeText,
                          borderColor: theme.border,
                        }}
                      >
                        <th className="py-3 px-4 w-16">Rank</th>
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
                    <tbody className="divide-y divide-[#EDE3D2]">
                      {standings.map((row, idx) => {
                        const color = getMarkerColor(row.colorId);
                        return (
                          <tr
                            key={row.name}
                            className="hover:bg-[#FFFDF9]/80 transition"
                          >
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex items-center justify-center w-8 h-8 rounded-xl text-xs font-extrabold border-2 ${
                                  idx === 0
                                    ? 'bg-[#FEF3C7] text-[#78350F] border-[#F59E0B]'
                                    : idx === 1
                                      ? 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]'
                                      : idx === 2
                                        ? 'bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]'
                                        : 'bg-[#FFFDF9] text-[#5C5249] border-[#E5D9C5]'
                                }`}
                              >
                                {idx + 1}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="w-3.5 h-3.5 rounded-full shrink-0 ring-2 ring-white shadow-2xs"
                                  style={{ backgroundColor: color.hex }}
                                />
                                <span className="font-extrabold text-sm text-[#221D1A]">
                                  {row.name}
                                </span>
                                {idx === 0 && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FEF3C7] text-[#78350F] border border-[#F59E0B]">
                                    <Crown className="w-3 h-3 text-[#D97706] fill-[#FDE68A]" />
                                    Champ
                                  </span>
                                )}
                              </div>
                            </td>
                            <td
                              className="py-3.5 px-4 text-right font-display font-extrabold text-base tabular-nums"
                              style={{ color: theme.primary }}
                            >
                              {row.averageDisplay}
                            </td>
                            <td className="py-3.5 px-4 text-right text-sm font-extrabold text-[#221D1A] tabular-nums">
                              {row.bestDisplay}
                            </td>
                            <td className="py-3.5 px-4 text-right text-xs font-semibold text-[#5C5249] tabular-nums">
                              {config.style === 'competitive'
                                ? `${row.winRate}% (${row.wins}/${row.gamesPlayed})`
                                : `${row.gamesPlayed} played`}
                            </td>
                            {game.id === 'herd-mentality' && (
                              <td className="py-3.5 px-4 text-right">
                                {row.pinkCowCount > 0 ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                                    🐄 {row.pinkCowCount}×
                                  </span>
                                ) : (
                                  <span className="text-xs text-[#786C61]">0</span>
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
            /* Session Rankings / Collectible Scorebook Entry Cards */
            <div className="space-y-3.5">
              {rankedSessions.map(({ entry, metric }, idx) => {
                const isTopRecord = sortOrder === 'best' && idx === 0;
                const detailEntries = config.extraFields
                  .map((f) => ({ label: f.label, value: entry.details[f.key] }))
                  .filter((d) => d.value !== undefined && d.value !== '');

                return (
                  <article
                    key={entry.id}
                    className="rounded-3xl border-2 p-4 sm:p-5 shadow-[0_4px_0_rgba(34,29,26,0.06)] transition"
                    style={{
                      backgroundColor: '#FFFDF9',
                      borderColor: isTopRecord ? '#F59E0B' : theme.border,
                    }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      {/* Left: Celebratory Ribbon Rank + Metric + Date */}
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-10 h-10 rounded-2xl flex items-center justify-center font-display font-extrabold text-sm shrink-0 border-2 ${
                            isTopRecord
                              ? 'bg-[#FEF3C7] text-[#78350F] border-[#F59E0B] shadow-xs'
                              : idx === 1 && sortOrder === 'best'
                                ? 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]'
                                : idx === 2 && sortOrder === 'best'
                                  ? 'bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]'
                                  : 'bg-[#FBF6EC] text-[#221D1A] border-[#E5D9C5]'
                          }`}
                        >
                          {isTopRecord ? <Crown className="w-5 h-5 text-[#B45309] fill-[#FDE68A]" /> : `#${idx + 1}`}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="px-3 py-0.5 rounded-xl text-sm font-extrabold tabular-nums shadow-2xs"
                              style={{
                                backgroundColor: theme.primary,
                                color: theme.primaryText,
                              }}
                            >
                              {metric.display}
                            </span>
                            {isTopRecord && (
                              <span className="stamp-badge px-2 py-0.5 text-[10px] bg-[#FEF3C7] text-[#78350F] border-[#D97706]">
                                Table Record
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#5C5249]">
                              <Calendar className="w-3.5 h-3.5" />
                              {formatDisplayDate(entry.date)}
                            </span>
                          </div>
                          {metric.subtext && (
                            <p className="text-xs font-bold text-[#5C5249] mt-1">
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
                          className="p-2 rounded-xl text-[#5C5249] hover:text-[#221D1A] hover:bg-[#F5ECDC] transition"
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
                              className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-[#BE123C] text-white hover:bg-[#9F1239]"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-lg text-xs font-bold bg-[#FFFDF9] border border-[#CEBFA7] text-[#221D1A]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(entry.id)}
                            className="p-2 rounded-xl text-[#5C5249] hover:text-[#BE123C] hover:bg-[#FFF1F2] transition"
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
                            className="px-2.5 py-0.5 rounded-lg text-xs font-bold border"
                            style={{
                              backgroundColor: theme.pageBg,
                              color: theme.ink,
                              borderColor: theme.border,
                            }}
                          >
                            <span className="opacity-70">{d.label}:</span> {String(d.value)}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Player Marker Chips */}
                    {entry.players.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {entry.players.map((p, pIdx) => {
                          const c = getMarkerColor(p.colorId);
                          return (
                            <span
                              key={`${p.name}-${pIdx}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold border"
                              style={{
                                backgroundColor: c.softBg,
                                color: c.softText,
                                borderColor: c.borderHex,
                              }}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: c.hex }}
                              />
                              {p.name}
                              {p.score !== undefined && (
                                <span className="font-extrabold tabular-nums">({p.score})</span>
                              )}
                              {p.isWinner && (
                                <Crown className="w-3.5 h-3.5 text-[#B45309] fill-[#FDE68A]" />
                              )}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {/* Fun Memory Quote Sticky-Note Card */}
                    {entry.comment && (
                      <div className="mt-3.5 sticky-note rounded-2xl px-4 py-3 flex items-start gap-2.5">
                        <MessageSquareQuote className="w-4 h-4 text-[#B45309] shrink-0 mt-1" />
                        <div>
                          <p className="font-hand text-lg sm:text-xl text-[#292014] leading-snug">
                            &ldquo;{entry.comment}&rdquo;
                          </p>
                        </div>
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
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#221D1A]/45 backdrop-blur-[2px]">
          <div
            className="fixed inset-0"
            onClick={() => setFormOpen(false)}
            aria-hidden="true"
          />
          <form
            ref={formRef}
            onSubmit={handleSaveEntry}
            role="dialog"
            aria-modal="true"
            aria-label={editingId ? 'Edit Game Night Entry' : 'Log Game Night'}
            className="relative z-10 w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 overflow-hidden max-h-[92vh] flex flex-col animate-pop-in"
            style={{
              backgroundColor: theme.pageBg,
              borderColor: theme.border,
            }}
          >
            {/* Themed Top Bar */}
            <div
              className="h-2 w-full shrink-0"
              style={{ backgroundImage: theme.gradient }}
              aria-hidden="true"
            />

            {/* Mobile bottom-sheet handle */}
            <div className="sm:hidden flex justify-center pt-2 pb-0.5 bg-[#FFFDF9]">
              <span className="w-10 h-1 rounded-full bg-[#CEBFA7]" />
            </div>

            <div
              className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#FFFDF9] border-b flex items-center justify-between gap-2.5"
              style={{ borderColor: theme.border }}
            >
              <div className="min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#221D1A] truncate">
                  {editingId ? `Edit ${game.title} Entry` : `Log ${game.title} Game Night`}
                </h2>
                <p className="text-xs font-bold text-[#5C5249] truncate">
                  {config.primaryMetricLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-2 rounded-xl text-[#5C5249] hover:text-[#221D1A] hover:bg-[#F5ECDC] shrink-0"
                aria-label="Close log form"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
              {/* Primary Group / Team Score (when coop/teams) */}
              {config.groupScoreLabel && (
                <div>
                  <label className="block text-xs font-extrabold text-[#221D1A] mb-1">
                    {config.groupScoreLabel}
                  </label>
                  <input
                    type="number"
                    step="any"
                    required={config.style === 'coop' || config.style === 'teams'}
                    value={formGroupScore}
                    placeholder={config.groupScorePlaceholder || '0'}
                    onChange={(e) => setFormGroupScore(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] text-[#221D1A] border-2 border-[#CEBFA7] text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--game-primary,#B45309)]"
                  />
                </div>
              )}

              {/* Players & Scores Section (Up Front) */}
              <div
                className="rounded-2xl border-2 bg-[#FFFDF9] p-3.5 sm:p-4"
                style={{ borderColor: theme.border }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="min-w-0">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#221D1A]">
                      Players &amp; Scores
                    </h3>
                    <p className="text-[11px] text-[#5C5249]">
                      Tap the crown to mark winner(s) or pull from Scoreboard
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleImportScoreboard}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: theme.badgeBg,
                      color: theme.badgeText,
                      borderColor: theme.border,
                    }}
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
                          className="w-3.5 h-3.5 rounded-full shrink-0"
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
                          className="flex-1 min-w-0 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#FFFDF9] text-[#221D1A] border border-[#CEBFA7] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--game-primary,#B45309)]"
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
                          className="w-20 sm:w-24 px-2 sm:px-2.5 py-1.5 rounded-xl bg-[#FFFDF9] text-[#221D1A] border border-[#CEBFA7] text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--game-primary,#B45309)]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateFormPlayer(idx, { isWinner: !p.isWinner })
                          }
                          className={`p-1.5 rounded-xl border transition shrink-0 ${
                            p.isWinner
                              ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#78350F]'
                              : 'bg-[#FFFDF9] border-[#CEBFA7] text-[#786C61] hover:text-[#221D1A]'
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
                            className="p-1.5 rounded-xl text-[#786C61] hover:text-[#BE123C] hover:bg-[#FFF1F2] shrink-0"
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
                    className="mt-2.5 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold text-[#221D1A] bg-[#FBF6EC] border border-[#CEBFA7] hover:bg-[#F5ECDC] transition"
                  >
                    <Plus className="w-3.5 h-3.5" style={{ color: theme.primary }} />
                    Add Player
                  </button>
                )}
              </div>

              {/* Fun Comment / Memory */}
              <div>
                <label className="block text-xs font-extrabold text-[#221D1A] mb-1">
                  Fun Comment / Game Night Memory
                </label>
                <textarea
                  rows={2}
                  value={formComment}
                  onChange={(e) => setFormComment(e.target.value)}
                  placeholder={config.commentPlaceholder}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FFFDF9] text-[#221D1A] border-2 border-[#CEBFA7] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--game-primary,#B45309)]"
                />
              </div>

              {/* Secondary Metadata: Date & Game-Specific Details (Collapsed by Default) */}
              <details
                className="group rounded-2xl bg-[#FFFDF9] border-2 overflow-hidden"
                style={{ borderColor: theme.border }}
              >
                <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer px-4 py-3 flex items-center justify-between gap-2 text-xs font-extrabold text-[#221D1A] hover:bg-[#FBF6EC] transition select-none">
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Calendar className="w-3.5 h-3.5 text-[#5C5249] shrink-0" />
                    <span className="whitespace-nowrap">Date &amp; Details</span>
                    <span className="text-[11px] font-semibold text-[#5C5249] truncate">
                      • {formatDisplayDate(formDate)}
                      {config.extraFields.length > 0
                        ? ` · ${config.extraFields.length} option${config.extraFields.length === 1 ? '' : 's'}`
                        : ''}
                    </span>
                  </span>
                  <ChevronDown className="w-4 h-4 text-[#5C5249] transition-transform group-open:rotate-180 shrink-0" />
                </summary>

                <div
                  className="px-4 pb-4 pt-3 border-t space-y-3.5"
                  style={{ borderColor: theme.border }}
                >
                  <div>
                    <label className="block text-xs font-bold text-[#221D1A] mb-1">
                      Game Night Date
                    </label>
                    <input
                      type="date"
                      required
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] text-[#221D1A] border border-[#CEBFA7] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--game-primary,#B45309)]"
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

            <div
              className="px-4 sm:px-6 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-3.5 bg-[#FFFDF9] border-t flex items-center justify-end gap-2.5"
              style={{ borderColor: theme.border }}
            >
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-xl text-sm font-extrabold text-[#221D1A] bg-[#FFFDF9] border-2 border-[#CEBFA7] hover:bg-[#F5ECDC] transition whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 sm:px-6 py-2 rounded-xl text-sm font-extrabold btn-tactile whitespace-nowrap"
                style={{
                  backgroundColor: theme.primary,
                  color: theme.primaryText,
                }}
              >
                {editingId ? 'Save Changes' : 'Save to Scorebook'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
