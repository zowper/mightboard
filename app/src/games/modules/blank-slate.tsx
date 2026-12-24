import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Radio,
  RotateCcw,
  Shuffle,
  Sparkles,
  Timer,
  Trophy,
  Undo2,
  UserCheck,
  Users,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { TimerWidget } from '../../components/TimerWidget';
import { useLeaderboard } from '../../context/LeaderboardContext';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playChime, playClick } from '../../utils/audio';
import {
  BLANK_SLATE_CUES,
  formatCuePlainText,
  type BlankSlateCue,
} from '../data/blank-slate';

const WIN_TARGET = 25;

interface RoundAwardGroup {
  id: string;
  playerIds: string[];
  pointsEach: number;
  label: string;
}

interface BlankSlatePublicGroup {
  id: string;
  playerNames: string[];
  pointsEach: number;
  label: string;
}

interface BlankSlatePublicState {
  cue: BlankSlateCue;
  round: number;
  cardIndex: number;
  deckLength: number;
  roundGroups: BlankSlatePublicGroup[];
  selectorName: string | null;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const BlankSlateCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  openTimer,
  soundEnabled,
}) => {
  const sync = useGameSync<BlankSlatePublicState>(game.id);
  const { addEntry } = useLeaderboard();

  const [deck, setDeck] = useState<BlankSlateCue[]>(() => shuffleArray(BLANK_SLATE_CUES));
  const [index, setIndex] = useState(0);
  const [round, setRound] = useState(1);
  const [selectorIndex, setSelectorIndex] = useState(0);
  const [showInlineTimer, setShowInlineTimer] = useState(false);
  const [showWordRules, setShowWordRules] = useState(false);
  const [totalExactPairs, setTotalExactPairs] = useState(0);
  const [savedToLeaderboard, setSavedToLeaderboard] = useState(false);

  // Interactive match-group builder state (Host / Solo)
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [roundGroups, setRoundGroups] = useState<RoundAwardGroup[]>([]);

  const hostCurrentCue = deck[index];
  const activeSelector = players.length > 0 ? players[selectorIndex % players.length] : null;

  // Prune stale selectedIds if players roster changes
  useEffect(() => {
    const validIds = new Set(players.map((p) => p.id));
    setSelectedIds((prev) => {
      const filtered = prev.filter((id) => validIds.has(id));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [players]);

  // Host broadcasts public cue card, round #, selector, and scored match groups to all connected Guests
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    const publicGroups: BlankSlatePublicGroup[] = roundGroups.map((g) => ({
      id: g.id,
      playerNames: g.playerIds.map(
        (id) => players.find((p) => p.id === id)?.name ?? 'Player'
      ),
      pointsEach: g.pointsEach,
      label: g.label,
    }));
    sync.publishState({
      cue: hostCurrentCue,
      round,
      cardIndex: index,
      deckLength: deck.length,
      roundGroups: publicGroups,
      selectorName: activeSelector?.name ?? null,
    });
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.publishState,
    sync.members.length,
    hostCurrentCue,
    round,
    index,
    deck.length,
    roundGroups,
    players,
    activeSelector?.name,
  ]);

  const sortedPlayers = useMemo(
    () => [...players].sort((a, b) => b.score - a.score),
    [players]
  );

  const highestScore = sortedPlayers[0]?.score ?? 0;
  const winners = useMemo(
    () => (highestScore >= WIN_TARGET ? sortedPlayers.filter((p) => p.score === highestScore) : []),
    [sortedPlayers, highestScore]
  );

  const scoredThisRoundMap = useMemo(() => {
    const map: Record<string, number> = {};
    roundGroups.forEach((group) => {
      group.playerIds.forEach((id) => {
        map[id] = (map[id] ?? 0) + group.pointsEach;
      });
    });
    return map;
  }, [roundGroups]);

  const toggleSelectPlayer = (playerId: string) => {
    if (scoredThisRoundMap[playerId] !== undefined) return;
    playClick(soundEnabled);
    setSelectedIds((prev) =>
      prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId]
    );
  };

  const awardSelectedGroup = () => {
    const validSelected = selectedIds.filter((id) => scoredThisRoundMap[id] === undefined);
    if (validSelected.length < 2) return;
    const isExactPair = validSelected.length === 2;
    const pointsEach = isExactPair ? 3 : 1;
    const label = isExactPair
      ? 'Exact Pair (+3)'
      : `Crowd Match of ${validSelected.length} (+1)`;
    const reason = `Blank Slate R${round}: ${formatCuePlainText(hostCurrentCue)} (${label})`;

    validSelected.forEach((id) => {
      awardPoints(id, pointsEach, reason);
    });

    if (isExactPair) {
      setTotalExactPairs((c) => c + 1);
    }

    setRoundGroups((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        playerIds: [...validSelected],
        pointsEach,
        label,
      },
    ]);
    setSelectedIds([]);
    playChime(soundEnabled);
  };

  const undoGroup = (groupId: string) => {
    const target = roundGroups.find((g) => g.id === groupId);
    if (!target) return;
    target.playerIds.forEach((id) => {
      awardPoints(id, -target.pointsEach, `Undo Blank Slate R${round}`);
    });
    if (target.pointsEach === 3) {
      setTotalExactPairs((c) => Math.max(0, c - 1));
    }
    setRoundGroups((prev) => prev.filter((g) => g.id !== groupId));
    playClick(soundEnabled);
  };

  const nextCue = () => {
    if (index + 1 >= deck.length) {
      setDeck(shuffleArray(BLANK_SLATE_CUES));
      setIndex(0);
    } else {
      setIndex((i) => i + 1);
    }
    setRound((r) => r + 1);
    if (players.length > 0) {
      setSelectorIndex((s) => (s + 1) % players.length);
    }
    setSelectedIds([]);
    setRoundGroups([]);
    playClick(soundEnabled);
  };

  const prevCue = () => {
    if (index <= 0) return;
    setIndex((i) => i - 1);
    setRound((r) => Math.max(1, r - 1));
    if (players.length > 0) {
      setSelectorIndex((s) => (s - 1 + players.length) % players.length);
    }
    setSelectedIds([]);
    setRoundGroups([]);
    playClick(soundEnabled);
  };

  const reshuffleDeck = () => {
    setDeck(shuffleArray(BLANK_SLATE_CUES));
    setIndex(0);
    setSelectedIds([]);
    setRoundGroups([]);
    playChime(soundEnabled);
  };

  const resetRoundSession = () => {
    setDeck(shuffleArray(BLANK_SLATE_CUES));
    setIndex(0);
    setRound(1);
    setSelectorIndex(0);
    setTotalExactPairs(0);
    setSavedToLeaderboard(false);
    setSelectedIds([]);
    setRoundGroups([]);
    playClick(soundEnabled);
  };

  const handleSaveToLeaderboard = () => {
    if (savedToLeaderboard || players.length === 0) return;
    const winnerIds = new Set(winners.map((w) => w.id));
    addEntry({
      gameId: game.id,
      date: new Date().toISOString().slice(0, 10),
      players: sortedPlayers.map((p) => ({
        name: p.name,
        score: p.score,
        isWinner: winnerIds.has(p.id),
      })),
      teamOrGroupScore: highestScore,
      details: {
        rounds: round,
        exactPairs: totalExactPairs,
      },
      comment:
        winners.length === 1
          ? `${winners[0].name} won the race to ${WIN_TARGET} with ${winners[0].score} pts in ${round} rounds!`
          : `Tied finish at ${highestScore} pts across ${round} rounds!`,
    });
    setSavedToLeaderboard(true);
    playChime(soundEnabled);
  };

  // Resolved view values (Guest reads live publicState; Host/Solo reads local state)
  const displayCue = sync.isGuest ? sync.publicState?.cue ?? null : hostCurrentCue;
  const displayRound = sync.isGuest ? sync.publicState?.round ?? 1 : round;
  const displayCardIndex = sync.isGuest ? sync.publicState?.cardIndex ?? 0 : index;
  const displayDeckLength = sync.isGuest
    ? sync.publicState?.deckLength ?? BLANK_SLATE_CUES.length
    : deck.length;
  const displayPublicGroups = sync.isGuest ? sync.publicState?.roundGroups ?? [] : [];
  const displaySelectorName = sync.isGuest
    ? sync.publicState?.selectorName ?? null
    : activeSelector?.name ?? null;

  const selectedCount = selectedIds.length;
  const previewPoints = selectedCount === 2 ? 3 : selectedCount >= 3 ? 1 : 0;

  // Guest View: Huge synced cue card + live round matches + live Race to 25
  if (sync.isGuest) {
    return (
      <div className="space-y-5">
        {winners.length > 0 && (
          <div className="rounded-2xl border-2 border-[#FDE68A] bg-[#FFFBEB] p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#D97706] text-white flex items-center justify-center shrink-0 shadow-xs">
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#92400E]">
                  Race to {WIN_TARGET} Complete!
                </span>
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                  {winners.length === 1
                    ? `${winners[0].name} Wins with ${winners[0].score} Points!`
                    : `Tie at ${highestScore} Points: ${winners.map((w) => w.name).join(' & ')}!`}
                </h3>
              </div>
            </div>
          </div>
        )}

        <div className="cardstock-card rounded-2xl overflow-hidden">
          <div className="h-2 w-full bg-[#2563EB]" />
          <div className="p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                  Round {displayRound}
                </span>
                <span className="text-xs font-semibold text-[#525B6E] tabular-nums">
                  Card {displayCardIndex + 1} of {displayDeckLength}
                </span>
                {displaySelectorName && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
                    Selector: <span className="text-[#1D4ED8]">{displaySelectorName}</span>
                  </span>
                )}
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                Live Table Sync
              </span>
            </div>

            {!displayCue ? (
              <div className="whiteboard-frame rounded-2xl px-5 py-12 text-center">
                <p className="font-display text-2xl font-bold text-[#1F2430]">
                  Waiting for Host&apos;s Word Cue…
                </p>
                <p className="text-xs text-[#525B6E] mt-2">
                  The cue will appear here automatically as soon as the Host deals!
                </p>
              </div>
            ) : (
              <div className="whiteboard-frame rounded-2xl px-5 py-12 sm:py-16 text-center">
                <p className="text-xs font-bold uppercase tracking-widest text-[#525B6E] mb-4">
                  Write 1 word on your whiteboard to complete the phrase
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                  {displayCue.position === 'before' && (
                    <span
                      aria-label="Blank"
                      className="inline-flex items-center justify-center min-w-[140px] sm:min-w-[190px] h-14 sm:h-18 px-4 rounded-xl border-2 border-dashed border-[#2563EB] bg-[#EFF6FF] text-[#1E40AF] font-display text-2xl sm:text-3xl font-extrabold tracking-widest"
                    >
                      ______
                    </span>
                  )}

                  <span className="font-display text-4xl sm:text-6xl font-extrabold text-[#1F2430] tracking-tight leading-none">
                    {displayCue.word}
                  </span>

                  {displayCue.position === 'after' && (
                    <span
                      aria-label="Blank"
                      className="inline-flex items-center justify-center min-w-[140px] sm:min-w-[190px] h-14 sm:h-18 px-4 rounded-xl border-2 border-dashed border-[#2563EB] bg-[#EFF6FF] text-[#1E40AF] font-display text-2xl sm:text-3xl font-extrabold tracking-widest"
                    >
                      ______
                    </span>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-[#525B6E]">
                  <span className="px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                    Exact Pair (2 players) = +3 pts
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                    Crowd Match (3+ players) = +1 pt
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#F5EFE6] text-[#525B6E] border border-[#E5DFD3]">
                    Solo = 0 pts
                  </span>
                </div>

                {/* Official Valid-Word Guidelines (Guest view) */}
                <div className="mt-4 pt-4 border-t border-[#EDE7DC] flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowWordRules((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold text-[#1E40AF] bg-[#EFF6FF] border border-[#BFDBFE] hover:bg-[#DBEAFE] transition"
                  >
                    <Info className="w-3.5 h-3.5" />
                    {showWordRules ? 'Hide Word Rules' : 'Valid Word Rules'}
                  </button>
                </div>

                {showWordRules && (
                  <div className="mt-3 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 text-left text-xs text-[#1F2430] grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <span>✓ Compound words &amp; 2-word phrases (DAYLIGHT, DAY TRIP)</span>
                    <span>✓ Added syllables if root is still heard (TRESPASS)</span>
                    <span>✓ Single-word proper nouns (SUPERMAN)</span>
                    <span className="text-[#BE123C] font-semibold">✕ No single-letter additions (SEAT for SEA___)</span>
                  </div>
                )}
              </div>
            )}

            {displayPublicGroups.length > 0 && (
              <div className="mt-5 pt-4 border-t border-[#E5DFD3]">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
                  Matches Scored in Round {displayRound}
                </p>
                <div className="flex flex-wrap gap-2">
                  {displayPublicGroups.map((group) => (
                    <div
                      key={group.id}
                      className="inline-flex items-center gap-1.5 text-xs bg-[#FAF7F2] border border-[#E5DFD3] rounded-lg px-3 py-1.5"
                    >
                      <span className="font-extrabold text-[#047857]">{group.label}</span>
                      <span className="text-[#1F2430] font-semibold">
                        {group.playerNames.join(', ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Live Race to 25 Leaderboard */}
        {players.length > 0 && (
          <div className="cardstock-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1F2430] flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#D97706]" />
                  Live Race to {WIN_TARGET} Points
                </h3>
                <p className="text-xs text-[#525B6E]">
                  Updates automatically as the Host scores each round.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {sortedPlayers.map((p) => {
                const color = getMarkerColor(p.colorId);
                const pct = Math.min(100, Math.max(0, Math.round((p.score / WIN_TARGET) * 100)));
                const reachedGoal = p.score >= WIN_TARGET;
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl p-3 border transition ${
                      reachedGoal
                        ? 'bg-[#FFFBEB] border-[#FDE68A]'
                        : 'bg-[#FAF7F2] border-[#EDE7DC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: color.hex }}
                        />
                        <span className="text-sm font-bold text-[#1F2430] truncate">
                          {p.name}
                        </span>
                      </div>
                      <span className="text-sm font-extrabold text-[#1F2430] tabular-nums">
                        {p.score}{' '}
                        <span className="text-xs font-semibold text-[#525B6E]">/ {WIN_TARGET}</span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#EDE7DC] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: reachedGoal ? '#D97706' : color.hex,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Host & Solo Mode (Solo works 100% identically; Host also broadcasts live!)
  return (
    <div className="space-y-5">
      {/* Winner Celebration Banner when someone hits 25+ */}
      {winners.length > 0 && (
        <div className="rounded-2xl border-2 border-[#FDE68A] bg-[#FFFBEB] p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#D97706] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#92400E]">
                Race to {WIN_TARGET} Complete!
              </span>
              <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                {winners.length === 1
                  ? `${winners[0].name} Wins with ${winners[0].score} Points!`
                  : `Tie at ${highestScore} Points: ${winners.map((w) => w.name).join(' & ')}!`}
              </h3>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveToLeaderboard}
              disabled={savedToLeaderboard}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
                savedToLeaderboard
                  ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] cursor-default'
                  : 'bg-[#047857] hover:bg-[#065F46] text-white shadow-xs'
              }`}
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              {savedToLeaderboard ? 'Saved to Leaderboard' : 'Save to Leaderboard'}
            </button>
            <button
              type="button"
              onClick={openScorekeeper}
              className="px-4 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              Reset Scores
            </button>
            <button
              type="button"
              onClick={resetRoundSession}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition"
            >
              Fresh Deck
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Huge Word Cue Card + Controls */}
        <div className="lg:col-span-7 space-y-4">
          <div className="cardstock-card rounded-2xl overflow-hidden">
            <div className="h-2 w-full bg-[#2563EB]" />
            <div className="p-5 sm:p-7">
              {/* Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                    Round {round}
                  </span>
                  <span className="text-xs font-semibold text-[#525B6E] tabular-nums">
                    Card {index + 1} of {deck.length}
                  </span>
                  {sync.isLiveRoom && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                      <Radio className="w-3 h-3 animate-pulse" />
                      Synced ({sync.members.length})
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openTimer(30, true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                    title="Start 30s countdown in Party Timer"
                  >
                    <Timer className="w-3.5 h-3.5 text-[#2563EB]" />
                    30s Drawer
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowInlineTimer((v) => !v);
                      playClick(soundEnabled);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                      showInlineTimer
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    <Timer className="w-3.5 h-3.5" />
                    {showInlineTimer ? 'Hide Timer' : 'Inline Timer'}
                  </button>
                  <button
                    type="button"
                    onClick={reshuffleDeck}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    Shuffle
                  </button>
                </div>
              </div>

              {/* Huge Living-Room Readable Cue Display */}
              <div className="whiteboard-frame rounded-2xl px-5 py-12 sm:py-16 text-center">
                <p className="text-xs font-bold uppercase tracking-widest text-[#525B6E] mb-4">
                  Write 1 word on your whiteboard to complete the phrase
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                  {hostCurrentCue.position === 'before' && (
                    <span
                      aria-label="Blank"
                      className="inline-flex items-center justify-center min-w-[140px] sm:min-w-[190px] h-14 sm:h-18 px-4 rounded-xl border-2 border-dashed border-[#2563EB] bg-[#EFF6FF] text-[#1E40AF] font-display text-2xl sm:text-3xl font-extrabold tracking-widest"
                    >
                      ______
                    </span>
                  )}

                  <span className="font-display text-4xl sm:text-6xl font-extrabold text-[#1F2430] tracking-tight leading-none">
                    {hostCurrentCue.word}
                  </span>

                  {hostCurrentCue.position === 'after' && (
                    <span
                      aria-label="Blank"
                      className="inline-flex items-center justify-center min-w-[140px] sm:min-w-[190px] h-14 sm:h-18 px-4 rounded-xl border-2 border-dashed border-[#2563EB] bg-[#EFF6FF] text-[#1E40AF] font-display text-2xl sm:text-3xl font-extrabold tracking-widest"
                    >
                      ______
                    </span>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-[#525B6E]">
                  <span className="px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                    Exact Pair (2 players) = +3 pts
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                    Crowd Match (3+ players) = +1 pt
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#F5EFE6] text-[#525B6E] border border-[#E5DFD3]">
                    Solo = 0 pts
                  </span>
                </div>

                {/* Rotating Selector & Official Valid-Word Guidelines */}
                <div className="mt-4 pt-4 border-t border-[#EDE7DC] flex flex-wrap items-center justify-center gap-2">
                  {activeSelector && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: getMarkerColor(activeSelector.colorId).hex }}
                      />
                      Selector: <span className="text-[#1D4ED8]">{activeSelector.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectorIndex((s) => (s + 1) % players.length);
                          playClick(soundEnabled);
                        }}
                        className="ml-1 inline-flex items-center gap-0.5 text-[11px] font-bold text-[#525B6E] hover:text-[#1F2430] underline"
                      >
                        <UserCheck className="w-3 h-3" />
                        Next
                      </button>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowWordRules((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold text-[#1E40AF] bg-[#EFF6FF] border border-[#BFDBFE] hover:bg-[#DBEAFE] transition"
                  >
                    <Info className="w-3.5 h-3.5" />
                    {showWordRules ? 'Hide Word Rules' : 'Valid Word Rules'}
                  </button>
                </div>

                {showWordRules && (
                  <div className="mt-3 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 text-left text-xs text-[#1F2430] grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <span>✓ Compound words &amp; 2-word phrases (DAYLIGHT, DAY TRIP)</span>
                    <span>✓ Added syllables if root is still heard (TRESPASS)</span>
                    <span>✓ Single-word proper nouns (SUPERMAN)</span>
                    <span className="text-[#BE123C] font-semibold">✕ No single-letter additions (SEAT for SEA___)</span>
                  </div>
                )}
              </div>

              {/* Navigation Footer */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={prevCue}
                  disabled={index === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-sm text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>

                <button
                  type="button"
                  onClick={nextCue}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
                >
                  Next Word Cue
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {showInlineTimer && (
            <TimerWidget
              initialSeconds={30}
              soundEnabled={soundEnabled}
              compact
              label="Blank Slate Speed Timer"
            />
          )}
        </div>

        {/* Right: Interactive Match-Group Scorer */}
        <div className="lg:col-span-5 cardstock-card rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-1">
            <h3 className="font-display text-lg font-bold text-[#1F2430] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#2563EB]" />
              Round {round} Match Scorer
            </h3>
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
            >
              <Trophy className="w-3.5 h-3.5" />
              Scorekeeper
            </button>
          </div>
          <p className="text-xs text-[#525B6E] mb-4">
            Tap players who wrote the <strong>same word</strong>, then award their group. Repeat for every match!
          </p>

          {players.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-[#D3C9B8] bg-[#FAF7F2] p-6 text-center my-auto">
              <Users className="w-7 h-7 text-[#525B6E] mx-auto mb-2" />
              <p className="text-sm font-bold text-[#1F2430] mb-1">No players added yet</p>
              <p className="text-xs text-[#525B6E] mb-4">
                Add your table roster in the Scorekeeper to score pairs and track the race to {WIN_TARGET}.
              </p>
              <button
                type="button"
                onClick={openScorekeeper}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition"
              >
                Add Players
              </button>
            </div>
          ) : (
            <>
              {/* Selectable Player Chips */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 mb-4">
                {players.map((p) => {
                  const color = getMarkerColor(p.colorId);
                  const isSelected = selectedIds.includes(p.id);
                  const roundEarned = scoredThisRoundMap[p.id] ?? 0;
                  const alreadyScored = roundEarned > 0;

                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={alreadyScored}
                      onClick={() => toggleSelectPlayer(p.id)}
                      className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border-2 text-left transition ${
                        alreadyScored
                          ? 'bg-[#ECFDF5]/60 border-[#A7F3D0] cursor-default opacity-85'
                          : isSelected
                            ? 'bg-[#EFF6FF] border-[#2563EB] shadow-xs'
                            : 'bg-[#FAF7F2] border-[#EDE7DC] hover:border-[#D3C9B8]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition ${
                            alreadyScored
                              ? 'bg-[#047857] border-[#047857] text-white'
                              : isSelected
                                ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                                : 'bg-white border-[#D3C9B8]'
                          }`}
                        >
                          {(isSelected || alreadyScored) && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </span>
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: color.hex }}
                        />
                        <span className="text-sm font-bold text-[#1F2430] truncate">
                          {p.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {roundEarned > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                            +{roundEarned}
                          </span>
                        )}
                        <span className="text-xs font-extrabold text-[#525B6E] tabular-nums min-w-[36px] text-right">
                          {p.score} pt{p.score === 1 ? '' : 's'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Award Action Box */}
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5 mb-4">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-xs font-bold text-[#525B6E]">
                    {selectedCount === 0
                      ? 'Tap 2+ matching players above'
                      : selectedCount === 1
                        ? 'Select 1 more player for an Exact Pair (+3)'
                        : selectedCount === 2
                          ? 'Exact Pair! +3 pts each'
                          : `Crowd Match (${selectedCount})! +1 pt each`}
                  </span>
                  {selectedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={awardSelectedGroup}
                  disabled={selectedCount < 2}
                  className={`w-full py-2.5 px-4 rounded-xl font-bold text-sm text-white shadow-xs transition disabled:opacity-40 disabled:cursor-not-allowed ${
                    previewPoints === 3
                      ? 'bg-[#047857] hover:bg-[#065F46]'
                      : 'bg-[#1D4ED8] hover:bg-[#1E40AF]'
                  }`}
                >
                  {selectedCount < 2
                    ? 'Select at least 2 players'
                    : previewPoints === 3
                      ? 'Award Exact Pair (+3 pts each)'
                      : 'Award Crowd Match (+1 pt each)'}
                </button>
              </div>

              {/* Logged Matches This Round */}
              {roundGroups.length > 0 && (
                <div className="pt-3 border-t border-[#E5DFD3]">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
                    Scored in Round {round}
                  </p>
                  <div className="space-y-1.5">
                    {roundGroups.map((group) => {
                      const names = group.playerIds
                        .map((id) => players.find((p) => p.id === id)?.name ?? 'Player')
                        .join(', ');
                      return (
                        <div
                          key={group.id}
                          className="flex items-center justify-between gap-2 text-xs bg-white border border-[#E5DFD3] rounded-lg px-2.5 py-1.5"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-[#047857] mr-1.5">
                              {group.label}
                            </span>
                            <span className="text-[#525B6E] truncate">{names}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => undoGroup(group.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#BE123C] hover:underline shrink-0"
                            title="Undo this group"
                          >
                            <Undo2 className="w-3 h-3" />
                            Undo
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Race to 25 Leaderboard Strip */}
      {players.length > 0 && (
        <div className="cardstock-card rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1F2430] flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#D97706]" />
                Race to {WIN_TARGET} Points
              </h3>
              <p className="text-xs text-[#525B6E]">
                First player to {WIN_TARGET} wins (highest total wins if multiple cross on the same round).
              </p>
            </div>
            <button
              type="button"
              onClick={resetRoundSession}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Deck
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {sortedPlayers.map((p) => {
              const color = getMarkerColor(p.colorId);
              const pct = Math.min(100, Math.max(0, Math.round((p.score / WIN_TARGET) * 100)));
              const reachedGoal = p.score >= WIN_TARGET;

              return (
                <div
                  key={p.id}
                  className={`rounded-xl p-3 border transition ${
                    reachedGoal
                      ? 'bg-[#FFFBEB] border-[#FDE68A]'
                      : 'bg-[#FAF7F2] border-[#EDE7DC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="text-sm font-bold text-[#1F2430] truncate">
                        {p.name}
                      </span>
                    </div>
                    <span className="text-sm font-extrabold text-[#1F2430] tabular-nums">
                      {p.score}{' '}
                      <span className="text-xs font-semibold text-[#525B6E]">/ {WIN_TARGET}</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#EDE7DC] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: reachedGoal ? '#D97706' : color.hex,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default BlankSlateCompanion;
