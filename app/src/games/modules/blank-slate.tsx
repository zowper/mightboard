import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Minus,
  Plus,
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

type BlankSlatePlayMode = 'classic' | 'coop';
type CoopRoundLimit = 6 | 8 | 10;

interface BlankSlateCoopRound {
  round: number;
  cueText: string;
  exactPairs: number;
  spotless: boolean;
  points: number;
}

function getBlankSlateCoopRank(
  score: number,
  targetRounds: number
): { title: string; subtitle: string; badge: string } {
  const avg = targetRounds > 0 ? score / targetRounds : 0;
  if (avg >= 3.5) {
    return {
      title: 'Psychic Legends',
      subtitle: 'Unreal telepathy — spotless pair precision all night!',
      badge: 'S-Tier Telepathy',
    };
  }
  if (avg >= 2.5) {
    return {
      title: 'Telepathic Pairs',
      subtitle: 'Clean matches and sharp instincts across the whole table!',
      badge: 'A-Tier Sync',
    };
  }
  if (avg >= 1.5) {
    return {
      title: 'Mind Meld',
      subtitle: 'Solid teamwork — just a few pileups away from perfection!',
      badge: 'B-Tier Harmony',
    };
  }
  return {
    title: 'Syncing Up',
    subtitle: 'Great warm-up — tune into your partner’s frequency and run it back!',
    badge: 'Calibrating',
  };
}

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
  playMode: BlankSlatePlayMode;
  cue: BlankSlateCue;
  round: number;
  cardIndex: number;
  deckLength: number;
  roundGroups: BlankSlatePublicGroup[];
  selectorName: string | null;
  coopTargetRounds: CoopRoundLimit;
  coopScore: number;
  coopSpotlessRounds: number;
  coopTotalPairs: number;
  coopHistory: BlankSlateCoopRound[];
  coopDraftPairs: number;
  coopDraftSpotless: boolean;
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

  // Play Mode: Classic (to 25) vs Co-op: Perfect Pairs
  const [playMode, setPlayMode] = useState<BlankSlatePlayMode>('classic');
  const [coopTargetRounds, setCoopTargetRounds] = useState<CoopRoundLimit>(8);
  const [coopHistory, setCoopHistory] = useState<BlankSlateCoopRound[]>([]);
  const [coopDraftPairs, setCoopDraftPairs] = useState<number>(0);
  const [coopDraftSpotless, setCoopDraftSpotless] = useState<boolean>(false);
  const [coopSavedToLeaderboard, setCoopSavedToLeaderboard] = useState<boolean>(false);

  // Interactive match-group builder state (Host / Solo)
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [roundGroups, setRoundGroups] = useState<RoundAwardGroup[]>([]);

  const coopScore = useMemo(
    () => coopHistory.reduce((sum, item) => sum + item.points, 0),
    [coopHistory]
  );
  const coopSpotlessRounds = useMemo(
    () => coopHistory.filter((item) => item.spotless).length,
    [coopHistory]
  );
  const coopTotalPairs = useMemo(
    () => coopHistory.reduce((sum, item) => sum + item.exactPairs, 0),
    [coopHistory]
  );
  const coopComplete = coopHistory.length >= coopTargetRounds;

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
      playMode,
      cue: hostCurrentCue,
      round,
      cardIndex: index,
      deckLength: deck.length,
      roundGroups: publicGroups,
      selectorName: activeSelector?.name ?? null,
      coopTargetRounds,
      coopScore,
      coopSpotlessRounds,
      coopTotalPairs,
      coopHistory,
      coopDraftPairs,
      coopDraftSpotless,
    });
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.publishState,
    sync.members.length,
    playMode,
    hostCurrentCue,
    round,
    index,
    deck.length,
    roundGroups,
    players,
    activeSelector?.name,
    coopTargetRounds,
    coopScore,
    coopSpotlessRounds,
    coopTotalPairs,
    coopHistory,
    coopDraftPairs,
    coopDraftSpotless,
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

  const resetCoopSession = (nextTarget: CoopRoundLimit = coopTargetRounds) => {
    setCoopTargetRounds(nextTarget);
    setCoopHistory([]);
    setCoopDraftPairs(0);
    setCoopDraftSpotless(false);
    setCoopSavedToLeaderboard(false);
    setDeck(shuffleArray(BLANK_SLATE_CUES));
    setIndex(0);
    setRound(1);
    setSelectorIndex(0);
    playClick(soundEnabled);
  };

  const handleSwitchPlayMode = (nextMode: BlankSlatePlayMode) => {
    if (nextMode === playMode) return;
    setPlayMode(nextMode);
    if (nextMode === 'coop') {
      setCoopDraftPairs(0);
      setCoopDraftSpotless(false);
    }
    playClick(soundEnabled);
  };

  const handleLockCoopRound = () => {
    if (coopComplete) return;
    const roundPoints = coopDraftPairs + (coopDraftSpotless ? 2 : 0);
    const nextRoundNum = coopHistory.length + 1;
    const entry: BlankSlateCoopRound = {
      round: nextRoundNum,
      cueText: formatCuePlainText(hostCurrentCue),
      exactPairs: coopDraftPairs,
      spotless: coopDraftSpotless,
      points: roundPoints,
    };
    setCoopHistory((prev) => [...prev, entry]);
    setCoopDraftPairs(0);
    setCoopDraftSpotless(false);
    playChime(soundEnabled);

    if (nextRoundNum < coopTargetRounds) {
      if (index + 1 >= deck.length) {
        setDeck(shuffleArray(BLANK_SLATE_CUES));
        setIndex(0);
      } else {
        setIndex((i) => i + 1);
      }
      setRound(nextRoundNum + 1);
      if (players.length > 0) {
        setSelectorIndex((s) => (s + 1) % players.length);
      }
    }
  };

  const handleUndoLastCoopRound = () => {
    if (coopHistory.length === 0) return;
    const last = coopHistory[coopHistory.length - 1];
    setCoopHistory((prev) => prev.slice(0, -1));
    setCoopDraftPairs(last.exactPairs);
    setCoopDraftSpotless(last.spotless);
    setCoopSavedToLeaderboard(false);
    setRound(last.round);
    playClick(soundEnabled);
  };

  const handleSaveCoopToLeaderboard = () => {
    if (coopSavedToLeaderboard || !coopComplete) return;
    const rank = getBlankSlateCoopRank(coopScore, coopTargetRounds);
    const roster =
      players.length > 0
        ? players.map((p) => ({
            name: p.name,
            score: coopScore,
            isWinner: true,
          }))
        : [{ name: 'Perfect Pairs Team', score: coopScore, isWinner: true }];
    addEntry({
      gameId: game.id,
      date: new Date().toISOString().slice(0, 10),
      players: roster,
      teamOrGroupScore: coopScore,
      details: {
        mode: 'Co-op: Perfect Pairs',
        rounds: coopTargetRounds,
        exactPairs: coopTotalPairs,
        spotlessRounds: coopSpotlessRounds,
        rank: rank.title,
      },
      comment: `Co-op Perfect Pairs (${coopTargetRounds} rds): ${coopScore} pts — ${rank.title} (${coopTotalPairs} pairs, ${coopSpotlessRounds} spotless)!`,
    });
    setCoopSavedToLeaderboard(true);
    playChime(soundEnabled);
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
  const displayPlayMode: BlankSlatePlayMode = sync.isGuest
    ? sync.publicState?.playMode ?? 'classic'
    : playMode;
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
  const displayCoopTargetRounds: CoopRoundLimit = sync.isGuest
    ? sync.publicState?.coopTargetRounds ?? 8
    : coopTargetRounds;
  const displayCoopScore = sync.isGuest ? sync.publicState?.coopScore ?? 0 : coopScore;
  const displayCoopSpotless = sync.isGuest
    ? sync.publicState?.coopSpotlessRounds ?? 0
    : coopSpotlessRounds;
  const displayCoopTotalPairs = sync.isGuest
    ? sync.publicState?.coopTotalPairs ?? 0
    : coopTotalPairs;
  const displayCoopHistory = sync.isGuest ? sync.publicState?.coopHistory ?? [] : coopHistory;
  const displayCoopComplete = displayCoopHistory.length >= displayCoopTargetRounds;
  const displayCoopRank = getBlankSlateCoopRank(displayCoopScore, displayCoopTargetRounds);
  const currentCoopRoundNum = Math.min(displayCoopTargetRounds, displayCoopHistory.length + 1);
  const draftCoopRoundPoints = coopDraftPairs + (coopDraftSpotless ? 2 : 0);

  const selectedCount = selectedIds.length;
  const previewPoints = selectedCount === 2 ? 3 : selectedCount >= 3 ? 1 : 0;

  // Guest View: Huge synced cue card + live round matches + live Race to 25 (or Live Co-op)
  if (sync.isGuest) {
    return (
      <div className="space-y-5">
        {displayPlayMode === 'classic' && winners.length > 0 && (
          <div className="rounded-2xl border-2 border-[#FDE68A] bg-[#FFFBEB] p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#B45309] text-white flex items-center justify-center shrink-0 shadow-xs">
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

        {displayPlayMode === 'coop' && displayCoopComplete && (
          <div className="rounded-2xl border-2 border-[#2563EB] bg-[#EFF6FF] p-5 text-center shadow-sm">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#1E40AF] mb-1">
              <Trophy className="w-4 h-4" />
              Co-op Complete • {displayCoopTargetRounds} Rounds • Final Score: {displayCoopScore} pts
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
              {displayCoopRank.title}
            </h3>
            <p className="text-sm text-[#525B6E] mt-1">{displayCoopRank.subtitle}</p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
              <span className="px-3 py-1 rounded-full bg-white text-[#1E40AF] border border-[#BFDBFE]">
                {displayCoopTotalPairs} Exact Pairs
              </span>
              <span className="px-3 py-1 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                {displayCoopSpotless} Spotless Rounds
              </span>
            </div>
          </div>
        )}

        {displayPlayMode === 'coop' && (
          <div className="cardstock-card rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#1D4ED8] text-white">
                <Sparkles className="w-3.5 h-3.5" />
                Co-op: Perfect Pairs
              </span>
              <span className="text-xs font-bold text-[#525B6E] tabular-nums">
                Round {currentCoopRoundNum} of {displayCoopTargetRounds}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E40AF]">
                  Co-op Score
                </div>
                <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                  {displayCoopScore}
                </div>
              </div>
              <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                  Spotless Rds
                </div>
                <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                  {displayCoopSpotless}
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Progress
                </div>
                <div className="font-display text-2xl font-extrabold text-[#1D4ED8] tabular-nums mt-0.5">
                  {displayCoopHistory.length}/{displayCoopTargetRounds}
                </div>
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
                  {displayPlayMode === 'coop'
                    ? `Round ${currentCoopRoundNum} of ${displayCoopTargetRounds}`
                    : `Round ${displayRound}`}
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
                  {displayPlayMode === 'coop'
                    ? 'Form clean exact pairs — ZERO solo players and ZERO 3+ pileups!'
                    : 'Write 1 word on your whiteboard to complete the phrase'}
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

                {displayPlayMode === 'coop' ? (
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-[#525B6E]">
                    <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                      Each Exact Pair = +1 pt
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                      Spotless Round (0 solo, 0 pileups) = +2 bonus
                    </span>
                  </div>
                ) : (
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
                )}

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

            {displayPlayMode === 'classic' && displayPublicGroups.length > 0 && (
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

        {/* Guest Co-op Round Log */}
        {displayPlayMode === 'coop' && displayCoopHistory.length > 0 && (
          <div className="cardstock-card rounded-2xl p-5">
            <h3 className="font-display text-base font-bold text-[#1F2430] mb-3">
              Co-op Round Log ({displayCoopHistory.length}/{displayCoopTargetRounds})
            </h3>
            <div className="space-y-1.5">
              {displayCoopHistory.map((item) => (
                <div
                  key={item.round}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-extrabold text-[#1D4ED8] mr-2">R{item.round}</span>
                    <span className="font-bold text-[#1F2430]">{item.cueText}</span>
                    <span className="text-[#525B6E] ml-2">
                      ({item.exactPairs} {item.exactPairs === 1 ? 'pair' : 'pairs'}
                      {item.spotless ? ' • Spotless!' : ''})
                    </span>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-full font-extrabold tabular-nums ${
                      item.spotless
                        ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                        : 'bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]'
                    }`}
                  >
                    +{item.points} pts
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Live Race to 25 Leaderboard (Classic mode only) */}
        {displayPlayMode === 'classic' && players.length > 0 && (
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
      {/* Top Mode Toggle Strip (matches Wavelength visual language) */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
            <button
              type="button"
              onClick={() => handleSwitchPlayMode('classic')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                playMode === 'classic'
                  ? 'bg-[#1D4ED8] text-white shadow-sm'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              Classic (to {WIN_TARGET})
            </button>
            <button
              type="button"
              onClick={() => handleSwitchPlayMode('coop')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                playMode === 'coop'
                  ? 'bg-[#1D4ED8] text-white shadow-sm'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              Co-op: Perfect Pairs
            </button>
          </div>

          {playMode === 'coop' ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#525B6E]">Challenge Length:</span>
              <div className="flex items-center gap-1 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
                {([6, 8, 10] as CoopRoundLimit[]).map((limit) => (
                  <button
                    key={limit}
                    type="button"
                    onClick={() => resetCoopSession(limit)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
                      coopTargetRounds === limit
                        ? 'bg-[#1D4ED8] text-white shadow-xs'
                        : 'text-[#525B6E] hover:text-[#1F2430]'
                    }`}
                  >
                    {limit} Rds
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => resetCoopSession(coopTargetRounds)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Run
              </button>
            </div>
          ) : (
            <span className="text-xs font-semibold text-[#525B6E]">
              Match 1 other player for +3 pts • First to {WIN_TARGET} wins
            </span>
          )}
        </div>

        {playMode === 'coop' && (
          <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E40AF]">
                Co-op Score
              </div>
              <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {coopScore}
              </div>
            </div>
            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                Spotless Rounds
              </div>
              <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {coopSpotlessRounds}
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Rounds Logged
              </div>
              <div className="font-display text-3xl font-extrabold text-[#1D4ED8] tabular-nums">
                {coopHistory.length} / {coopTargetRounds}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Co-op End-of-Game Celebratory Rank Banner */}
      {playMode === 'coop' && coopComplete && (
        <div className="rounded-2xl border-2 border-[#2563EB] bg-[#EFF6FF] p-5 text-center shadow-sm">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#1E40AF] mb-1">
            <Trophy className="w-4 h-4" />
            Co-op Perfect Pairs Complete • {coopTargetRounds} Rounds • Final Score: {coopScore} pts
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
            {displayCoopRank.title}
          </h3>
          <p className="text-sm text-[#525B6E] mt-1">{displayCoopRank.subtitle}</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
            <span className="px-3 py-1 rounded-full bg-white text-[#1E40AF] border border-[#BFDBFE]">
              {coopTotalPairs} Exact Pairs
            </span>
            <span className="px-3 py-1 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              {coopSpotlessRounds} Spotless Rounds (+{coopSpotlessRounds * 2} bonus)
            </span>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleSaveCoopToLeaderboard}
              disabled={coopSavedToLeaderboard}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                coopSavedToLeaderboard
                  ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] cursor-default'
                  : 'bg-[#047857] hover:bg-[#065F46] text-white shadow-xs'
              }`}
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              {coopSavedToLeaderboard ? 'Saved to Leaderboard' : 'Save Co-op Run to Leaderboard'}
            </button>
            <button
              type="button"
              onClick={() => resetCoopSession(coopTargetRounds)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New {coopTargetRounds}-Round Run
            </button>
          </div>
        </div>
      )}

      {/* Winner Celebration Banner when someone hits 25+ (Classic mode only) */}
      {playMode === 'classic' && winners.length > 0 && (
        <div className="rounded-2xl border-2 border-[#FDE68A] bg-[#FFFBEB] p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#B45309] text-white flex items-center justify-center shrink-0 shadow-xs">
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
                    {playMode === 'coop'
                      ? `Round ${currentCoopRoundNum} of ${coopTargetRounds}`
                      : `Round ${round}`}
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
                  {playMode === 'coop'
                    ? 'Form clean exact pairs — ZERO solo players and ZERO 3+ pileups!'
                    : 'Write 1 word on your whiteboard to complete the phrase'}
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

                {playMode === 'coop' ? (
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-[#525B6E]">
                    <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                      Each Exact Pair = +1 pt
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                      Spotless Round (0 solo, 0 pileups) = +2 bonus
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                      Solo or 3+ Pileup = No Spotless Bonus
                    </span>
                  </div>
                ) : (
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
                )}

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

        {/* Right: Classic Match-Group Scorer OR Co-op Perfect Pairs Scorer */}
        {playMode === 'coop' ? (
          <div className="lg:col-span-5 cardstock-card rounded-2xl p-5 flex flex-col space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1F2430] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#1D4ED8]" />
                {coopComplete
                  ? `All ${coopTargetRounds} Rounds Complete!`
                  : `Round ${currentCoopRoundNum} of ${coopTargetRounds} — Perfect Pairs`}
              </h3>
              <p className="text-xs text-[#525B6E] mt-0.5">
                Count how many exact 2-player pairs formed on this cue, and mark Spotless if nobody went solo or piled into 3+.
              </p>
            </div>

            {!coopComplete && (
              <div className="space-y-3.5">
                {/* Exact Pairs Counter */}
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#1F2430]">
                        Exact Pairs Formed
                      </span>
                      <p className="text-[11px] text-[#525B6E]">+1 pt per exact 2-player pair</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCoopDraftPairs((n) => {
                            const next = Math.max(0, n - 1);
                            if (next === 0) setCoopDraftSpotless(false);
                            return next;
                          });
                          playClick(soundEnabled);
                        }}
                        disabled={coopDraftPairs === 0}
                        aria-label="Decrease exact pairs"
                        className="w-9 h-9 rounded-xl bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] disabled:opacity-40 flex items-center justify-center font-bold transition"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-display text-3xl font-extrabold text-[#1D4ED8] tabular-nums w-10 text-center">
                        {coopDraftPairs}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCoopDraftPairs((n) => Math.min(12, n + 1));
                          playClick(soundEnabled);
                        }}
                        aria-label="Increase exact pairs"
                        className="w-9 h-9 rounded-xl bg-[#1D4ED8] text-white hover:bg-[#1E40AF] flex items-center justify-center font-bold shadow-xs transition"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Quick Tap Preset Buttons */}
                  <div className="grid grid-cols-5 gap-1.5">
                    {[0, 1, 2, 3, 4].map((val) => {
                      const active = coopDraftPairs === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => {
                            setCoopDraftPairs(val);
                            if (val === 0) setCoopDraftSpotless(false);
                            playClick(soundEnabled);
                          }}
                          className={`py-1.5 rounded-lg text-xs font-extrabold border transition ${
                            active
                              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                              : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                          }`}
                        >
                          {val} {val === 1 ? 'pair' : 'pairs'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Spotless Round Bonus Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    if (coopDraftPairs === 0) {
                      setCoopDraftPairs(1);
                      setCoopDraftSpotless(true);
                    } else {
                      setCoopDraftSpotless((v) => !v);
                    }
                    playClick(soundEnabled);
                  }}
                  className={`w-full rounded-xl p-3.5 border-2 text-left flex items-center justify-between gap-3 transition ${
                    coopDraftSpotless
                      ? 'bg-[#ECFDF5] border-[#047857] shadow-xs'
                      : 'bg-white border-[#D3C9B8] hover:bg-[#FAF7F2]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-[#1F2430] flex items-center gap-1.5">
                      <Sparkles
                        className={`w-4 h-4 ${
                          coopDraftSpotless ? 'text-[#047857]' : 'text-[#525B6E]'
                        }`}
                      />
                      Spotless Round! (0 solo, 0 pileups)
                    </div>
                    <p className="text-xs text-[#525B6E] mt-0.5">
                      Everyone at the table paired cleanly in 2s → <strong>+2 bonus pts</strong>
                    </p>
                  </div>
                  <span
                    className={`shrink-0 px-3 py-1 rounded-full text-xs font-extrabold border ${
                      coopDraftSpotless
                        ? 'bg-[#047857] text-white border-[#047857]'
                        : 'bg-[#FAF7F2] text-[#525B6E] border-[#D3C9B8]'
                    }`}
                  >
                    {coopDraftSpotless ? '✓ +2 Bonus' : 'Off'}
                  </span>
                </button>

                {/* Lock Round Button */}
                <button
                  type="button"
                  onClick={handleLockCoopRound}
                  className="w-full py-3 px-4 rounded-xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  {currentCoopRoundNum >= coopTargetRounds
                    ? `Finish Run (+${draftCoopRoundPoints} pts)`
                    : `Log Round ${currentCoopRoundNum} (+${draftCoopRoundPoints} pts) & Next Cue`}
                </button>
              </div>
            )}

            {/* Round-by-Round Co-op History */}
            <div className="pt-3 border-t border-[#E5DFD3] flex-1 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Round History ({coopHistory.length} / {coopTargetRounds})
                </p>
                {coopHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={handleUndoLastCoopRound}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#BE123C] hover:underline"
                  >
                    <Undo2 className="w-3 h-3" />
                    Undo Last
                  </button>
                )}
              </div>

              {coopHistory.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D3C9B8] bg-[#FAF7F2] p-4 text-center text-xs text-[#525B6E]">
                  No rounds logged yet. Reveal your boards, count exact pairs, and log Round 1!
                </div>
              ) : (
                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                  {coopHistory.map((item) => (
                    <div
                      key={item.round}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-extrabold text-[#1D4ED8] mr-1.5">R{item.round}</span>
                        <span className="font-bold text-[#1F2430] truncate">{item.cueText}</span>
                        <span className="text-[#525B6E] ml-1.5">
                          ({item.exactPairs}p{item.spotless ? ' • Spotless' : ''})
                        </span>
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full font-extrabold tabular-nums ${
                          item.spotless
                            ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                            : 'bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]'
                        }`}
                      >
                        +{item.points}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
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
        )}
      </div>

      {/* Race to 25 Leaderboard Strip (Classic mode only) */}
      {playMode === 'classic' && players.length > 0 && (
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
