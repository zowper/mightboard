import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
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
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  GuestSyncCard,
  OptionsDisclosure,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  ShowTableButton,
  StageCard,
} from '../../components/GameFlow';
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
      title: 'Mind-Sync Legends',
      subtitle: 'Unreal telepathy — spotless pair precision all night!',
      badge: 'S-Tier',
    };
  }
  if (avg >= 2.5) {
    return {
      title: 'Telepathic Pairs',
      subtitle: 'Clean matches and sharp instincts across the table!',
      badge: 'A-Tier',
    };
  }
  if (avg >= 1.5) {
    return {
      title: 'Mind Meld',
      subtitle: 'Solid teamwork — just a few pileups from perfection!',
      badge: 'B-Tier',
    };
  }
  return {
    title: 'Syncing Up',
    subtitle: 'Great warm-up — tune in and run it back!',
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
  soundEnabled,
}) => {
  const sync = useGameSync<BlankSlatePublicState>(game.id);
  const { addEntry } = useLeaderboard();

  const [deck, setDeck] = useState<BlankSlateCue[]>(() => shuffleArray(BLANK_SLATE_CUES));
  const [index, setIndex] = useState(0);
  const [round, setRound] = useState(1);
  const [selectorIndex, setSelectorIndex] = useState(0);
  const [step, setStep] = useState<'cue' | 'score'>('cue');
  const [showInlineTimer, setShowInlineTimer] = useState(false);
  const [totalExactPairs, setTotalExactPairs] = useState(0);
  const [savedToLeaderboard, setSavedToLeaderboard] = useState(false);

  const [playMode, setPlayMode] = useState<BlankSlatePlayMode>('classic');
  const [coopTargetRounds, setCoopTargetRounds] = useState<CoopRoundLimit>(8);
  const [coopHistory, setCoopHistory] = useState<BlankSlateCoopRound[]>([]);
  const [coopDraftPairs, setCoopDraftPairs] = useState<number>(0);
  const [coopDraftSpotless, setCoopDraftSpotless] = useState<boolean>(false);
  const [coopSavedToLeaderboard, setCoopSavedToLeaderboard] = useState<boolean>(false);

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

  useEffect(() => {
    const validIds = new Set(players.map((p) => p.id));
    setSelectedIds((prev) => {
      const filtered = prev.filter((id) => validIds.has(id));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [players]);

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
    setStep('cue');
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
    setStep('cue');
    playClick(soundEnabled);
  };

  const reshuffleDeck = () => {
    setDeck(shuffleArray(BLANK_SLATE_CUES));
    setIndex(0);
    setSelectedIds([]);
    setRoundGroups([]);
    setStep('cue');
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
    setStep('cue');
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
    setStep('cue');
    playClick(soundEnabled);
  };

  const handleSwitchPlayMode = (nextMode: BlankSlatePlayMode) => {
    if (nextMode === playMode) return;
    setPlayMode(nextMode);
    setStep('cue');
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
    setStep('cue');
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
        ? players.map((p) => ({ name: p.name, score: coopScore, isWinner: true }))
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
      comment: `Co-op Perfect Pairs (${coopTargetRounds} rds): ${coopScore} pts — ${rank.title}!`,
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
      details: { rounds: round, exactPairs: totalExactPairs },
      comment:
        winners.length === 1
          ? `${winners[0].name} won the race to ${WIN_TARGET} with ${winners[0].score} pts!`
          : `Tied finish at ${highestScore} pts!`,
    });
    setSavedToLeaderboard(true);
    playChime(soundEnabled);
  };

  const displayPlayMode: BlankSlatePlayMode = sync.isGuest
    ? (sync.publicState?.playMode ?? 'classic')
    : playMode;
  const displayCue = sync.isGuest ? (sync.publicState?.cue ?? null) : hostCurrentCue;
  const displayRound = sync.isGuest ? (sync.publicState?.round ?? 1) : round;
  const displayPublicGroups = sync.isGuest ? (sync.publicState?.roundGroups ?? []) : [];
  const displaySelectorName = sync.isGuest
    ? (sync.publicState?.selectorName ?? null)
    : (activeSelector?.name ?? null);
  const displayCoopTargetRounds: CoopRoundLimit = sync.isGuest
    ? (sync.publicState?.coopTargetRounds ?? 8)
    : coopTargetRounds;
  const displayCoopScore = sync.isGuest ? (sync.publicState?.coopScore ?? 0) : coopScore;
  const displayCoopSpotless = sync.isGuest
    ? (sync.publicState?.coopSpotlessRounds ?? 0)
    : coopSpotlessRounds;
  const displayCoopTotalPairs = sync.isGuest
    ? (sync.publicState?.coopTotalPairs ?? 0)
    : coopTotalPairs;
  const displayCoopHistory = sync.isGuest ? (sync.publicState?.coopHistory ?? []) : coopHistory;
  const displayCoopComplete = displayCoopHistory.length >= displayCoopTargetRounds;
  const displayCoopRank = getBlankSlateCoopRank(displayCoopScore, displayCoopTargetRounds);
  const currentCoopRoundNum = Math.min(displayCoopTargetRounds, displayCoopHistory.length + 1);
  const draftCoopRoundPoints = coopDraftPairs + (coopDraftSpotless ? 2 : 0);

  const selectedCount = selectedIds.length;
  const previewPoints = selectedCount === 2 ? 3 : selectedCount >= 3 ? 1 : 0;

  const renderCueGraphic = (cue: BlankSlateCue, fullscreen = false) => (
    <div
      className={`whiteboard-frame rounded-2xl text-center ${
        fullscreen ? 'px-6 py-16 sm:py-24 shadow-md' : 'px-4 py-10 sm:py-14'
      }`}
    >
      <div
        className={`flex flex-wrap items-center justify-center ${
          fullscreen ? 'gap-4 sm:gap-6' : 'gap-3 sm:gap-4'
        }`}
      >
        {cue.position === 'before' && (
          <span
            aria-label="Blank"
            className={`inline-flex items-center justify-center rounded-xl border-2 border-dashed border-[#2563EB] bg-[#EFF6FF] text-[#1E40AF] font-display font-extrabold tracking-widest ${
              fullscreen
                ? 'min-w-[170px] sm:min-w-[260px] h-20 sm:h-28 px-6 text-4xl sm:text-6xl'
                : 'min-w-[130px] sm:min-w-[180px] h-14 px-4 text-2xl sm:text-3xl'
            }`}
          >
            ______
          </span>
        )}
        <span
          className={`font-display font-extrabold text-[#1F2430] tracking-tight leading-none break-words ${
            fullscreen
              ? cue.word.length >= 9
                ? 'text-4xl sm:text-6xl md:text-7xl'
                : 'text-5xl sm:text-7xl md:text-8xl'
              : cue.word.length >= 9
                ? 'text-3xl sm:text-5xl'
                : 'text-4xl sm:text-6xl'
          }`}
        >
          {cue.word}
        </span>
        {cue.position === 'after' && (
          <span
            aria-label="Blank"
            className={`inline-flex items-center justify-center rounded-xl border-2 border-dashed border-[#2563EB] bg-[#EFF6FF] text-[#1E40AF] font-display font-extrabold tracking-widest ${
              fullscreen
                ? 'min-w-[170px] sm:min-w-[260px] h-20 sm:h-28 px-6 text-4xl sm:text-6xl'
                : 'min-w-[130px] sm:min-w-[180px] h-14 px-4 text-2xl sm:text-3xl'
            }`}
          >
            ______
          </span>
        )}
      </div>
    </div>
  );

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    if (!sync.publicState) {
      return <GuestSyncCard title="Syncing Blank Slate…" />;
    }

    return (
      <div className="space-y-3">
        <CompactScoreStrip
          left={
            displayPlayMode === 'coop'
              ? `Rd ${currentCoopRoundNum}/${displayCoopTargetRounds}`
              : `Rd ${displayRound}`
          }
          items={
            displayPlayMode === 'coop'
              ? [
                  { label: 'Co-op', value: `${displayCoopScore} pts`, tone: 'cobalt' },
                  { label: 'Spotless', value: displayCoopSpotless, tone: 'emerald' },
                ]
              : [
                  { label: 'Classic', value: `to ${WIN_TARGET}`, tone: 'cobalt' },
                  ...(displaySelectorName ? [{ label: 'Selector', value: displaySelectorName }] : []),
                ]
          }
          right={
            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#065F46]">
              <Radio className="w-3 h-3 animate-pulse" />
              Live
            </span>
          }
        />

        {displayPlayMode === 'classic' && winners.length > 0 && (
          <RoundEndCard
            eyebrow={`Race to ${WIN_TARGET} Complete`}
            title={
              winners.length === 1
                ? `${winners[0].name} Wins (${winners[0].score} pts)!`
                : `Tie at ${highestScore} pts: ${winners.map((w) => w.name).join(' & ')}`
            }
            tone="amber"
            waitingMessage="Waiting for Host to start a fresh deck…"
          />
        )}

        {displayPlayMode === 'coop' && displayCoopComplete && (
          <RoundEndCard
            eyebrow={`Co-op Complete · ${displayCoopScore} pts`}
            title={displayCoopRank.title}
            detail={`${displayCoopTotalPairs} exact pairs · ${displayCoopSpotless} spotless`}
            tone="cobalt"
            waitingMessage="Waiting for Host to start a new run…"
          />
        )}

        <StageCard
          eyebrow={`Round ${displayRound} Word Cue`}
          accentColor={game.accentColor}
          headerAction={
            displayCue ? (
              <ShowTableButton
                title="Blank Slate"
                subtitle={`Round ${displayRound}`}
                accentColor={game.accentColor}
              >
                {renderCueGraphic(displayCue, true)}
              </ShowTableButton>
            ) : undefined
          }
        >
          {!displayCue ? (
            <div className="whiteboard-frame rounded-xl p-10 text-center">
              <p className="font-display text-xl font-bold text-[#1F2430]">
                Waiting for Host&apos;s Word Cue…
              </p>
            </div>
          ) : (
            renderCueGraphic(displayCue)
          )}

          {displayPlayMode === 'classic' && displayPublicGroups.length > 0 && (
            <div className="mt-3 pt-3 border-t border-[#EDE7DC] flex flex-wrap gap-1.5">
              {displayPublicGroups.map((group) => (
                <span
                  key={group.id}
                  className="inline-flex items-center gap-1 text-xs bg-[#FAF7F2] border border-[#E5DFD3] rounded-lg px-2.5 py-1"
                >
                  <strong className="text-[#047857]">{group.label}</strong>
                  <span className="text-[#1F2430]">{group.playerNames.join(', ')}</span>
                </span>
              ))}
            </div>
          )}
        </StageCard>

        {displayPlayMode === 'classic' && players.length > 0 && (
          <CollapsiblePanel title="Standings" badge={`Lead: ${highestScore}/${WIN_TARGET}`}>
            <div className="space-y-2">
              {sortedPlayers.map((p) => {
                const color = getMarkerColor(p.colorId);
                const pct = Math.min(100, Math.round((p.score / WIN_TARGET) * 100));
                return (
                  <div key={p.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="flex items-center gap-1.5 text-[#1F2430]">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: color.hex }}
                        />
                        {p.name}
                      </span>
                      <span className="tabular-nums text-[#1F2430]">
                        {p.score}/{WIN_TARGET}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#EDE7DC] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: color.hex }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </CollapsiblePanel>
        )}

        {displayPlayMode === 'coop' && displayCoopHistory.length > 0 && (
          <CollapsiblePanel
            title="Co-op Round Log"
            badge={`${displayCoopHistory.length}/${displayCoopTargetRounds}`}
          >
            <div className="space-y-1.5">
              {displayCoopHistory.map((item) => (
                <div
                  key={item.round}
                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                >
                  <span className="truncate font-bold text-[#1F2430]">
                    <span className="text-[#1D4ED8] mr-1.5">R{item.round}</span>
                    {item.cueText}
                  </span>
                  <span className="font-extrabold text-[#047857] shrink-0">+{item.points}</span>
                </div>
              ))}
            </div>
          </CollapsiblePanel>
        )}
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  return (
    <div className="space-y-3">
      {/* Compact Score Strip */}
      <CompactScoreStrip
        left={
          playMode === 'coop'
            ? `Rd ${currentCoopRoundNum}/${coopTargetRounds}`
            : `Rd ${round}`
        }
        items={
          playMode === 'coop'
            ? [
                { label: 'Co-op', value: `${coopScore} pts`, tone: 'cobalt' },
                { label: 'Spotless', value: coopSpotlessRounds, tone: 'emerald' },
              ]
            : [
                { label: 'Classic', value: `to ${WIN_TARGET}`, tone: 'cobalt' },
                ...(sortedPlayers[0] && sortedPlayers[0].score > 0
                  ? [
                      {
                        label: sortedPlayers[0].name,
                        value: sortedPlayers[0].score,
                        dotColor: getMarkerColor(sortedPlayers[0].colorId).hex,
                      },
                    ]
                  : []),
              ]
        }
      />

      {/* Options Disclosure */}
      <OptionsDisclosure
        summary={[
          playMode === 'coop' ? `Co-op (${coopTargetRounds} Rds)` : 'Classic',
          activeSelector ? `Selector: ${activeSelector.name}` : 'Shuffle',
        ]}
      >
        <ChoicePills
          label="Mode"
          value={playMode}
          onChange={handleSwitchPlayMode}
          accentColor={game.accentColor}
          size="sm"
          options={[
            { value: 'classic', label: `Classic (to ${WIN_TARGET})` },
            { value: 'coop', label: 'Co-op: Perfect Pairs' },
          ]}
        />

        {playMode === 'coop' && (
          <div className="flex flex-wrap items-end justify-between gap-2">
            <ChoicePills
              label="Rounds"
              value={coopTargetRounds}
              onChange={(limit) => resetCoopSession(limit)}
              accentColor={game.accentColor}
              size="sm"
              options={[
                { value: 6, label: '6 Rds' },
                { value: 8, label: '8 Rds' },
                { value: 10, label: '10 Rds' },
              ]}
            />
            <ConfirmButton
              label="Reset Run"
              confirmLabel="Confirm Reset?"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onConfirm={() => resetCoopSession(coopTargetRounds)}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <SecondaryButton
            size="sm"
            icon={<Shuffle className="w-3.5 h-3.5" />}
            onClick={reshuffleDeck}
          >
            Shuffle Deck
          </SecondaryButton>

          <SecondaryButton
            size="sm"
            variant={showInlineTimer ? 'warm' : 'outline'}
            icon={<Timer className="w-3.5 h-3.5" />}
            onClick={() => {
              setShowInlineTimer((v) => !v);
              playClick(soundEnabled);
            }}
          >
            {showInlineTimer ? 'Hide Timer' : 'Inline Timer'}
          </SecondaryButton>

          {activeSelector && (
            <SecondaryButton
              size="sm"
              icon={<UserCheck className="w-3.5 h-3.5" />}
              onClick={() => {
                setSelectorIndex((s) => (s + 1) % players.length);
                playClick(soundEnabled);
              }}
            >
              Selector: {activeSelector.name}
            </SecondaryButton>
          )}

          {playMode === 'classic' && (
            <ConfirmButton
              label="Reset Deck"
              confirmLabel="Confirm Reset?"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onConfirm={resetRoundSession}
            />
          )}
        </div>

        <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-2.5 text-[11px] text-[#374151] grid grid-cols-1 sm:grid-cols-2 gap-1">
          <span>✓ Compound &amp; 2-word phrases (DAYLIGHT, DAY TRIP)</span>
          <span>✓ Added syllables if root heard (TRESPASS)</span>
          <span>✓ Single-word proper nouns (SUPERMAN)</span>
          <span className="text-[#BE123C] font-semibold">✕ No single-letter adds (SEAT for SEA___)</span>
        </div>
      </OptionsDisclosure>

      {showInlineTimer && (
        <TimerWidget
          initialSeconds={30}
          soundEnabled={soundEnabled}
          compact
          label="Blank Slate Timer"
        />
      )}

      {/* Win / Co-op Finish Cards */}
      {playMode === 'coop' && coopComplete && (
        <RoundEndCard
          eyebrow={`Co-op Complete · ${coopScore} pts`}
          title={displayCoopRank.title}
          detail={`${coopTotalPairs} exact pairs · ${coopSpotlessRounds} spotless rounds`}
          tone="cobalt"
          hideHallOfFame
          primaryAction={{
            label: `New ${coopTargetRounds}-Round Run`,
            onClick: () => resetCoopSession(coopTargetRounds),
            icon: <RotateCcw className="w-4 h-4" />,
          }}
          secondaryAction={{
            label: coopSavedToLeaderboard ? 'Saved' : 'Save Run',
            onClick: handleSaveCoopToLeaderboard,
            disabled: coopSavedToLeaderboard,
            icon: <BookmarkCheck className="w-4 h-4" />,
          }}
        />
      )}

      {playMode === 'classic' && winners.length > 0 && (
        <RoundEndCard
          eyebrow={`Race to ${WIN_TARGET} Complete`}
          title={
            winners.length === 1
              ? `${winners[0].name} Wins (${winners[0].score} pts)!`
              : `Tie at ${highestScore} pts: ${winners.map((w) => w.name).join(' & ')}`
          }
          tone="amber"
          hideHallOfFame
          primaryAction={{
            label: 'Fresh Deck',
            onClick: resetRoundSession,
            icon: <RotateCcw className="w-4 h-4" />,
          }}
          secondaryAction={{
            label: savedToLeaderboard ? 'Saved' : 'Save Score',
            onClick: handleSaveToLeaderboard,
            disabled: savedToLeaderboard,
            icon: <BookmarkCheck className="w-4 h-4" />,
          }}
        />
      )}

      {/* STEP 1: Word Cue */}
      {step === 'cue' ? (
        <StageCard
          eyebrow={`Round ${round} · Cue ${index + 1}/${deck.length}`}
          accentColor={game.accentColor}
          headerAction={
            <ShowTableButton
              title="Blank Slate"
              subtitle={`Round ${round}`}
              accentColor={game.accentColor}
            >
              {renderCueGraphic(hostCurrentCue, true)}
            </ShowTableButton>
          }
          footer={
            <div className="w-full flex flex-col sm:flex-row gap-2">
              <PrimaryButton
                fullWidth
                tone="cobalt"
                size="lg"
                icon={<Sparkles className="w-4 h-4" />}
                onClick={() => {
                  setStep('score');
                  playClick(soundEnabled);
                }}
              >
                Score This Round
              </PrimaryButton>
              <div className="flex gap-2">
                {index > 0 && (
                  <SecondaryButton
                    size="lg"
                    onClick={prevCue}
                    aria-label="Previous Cue"
                    icon={<ChevronLeft className="w-4 h-4" />}
                  >
                    Prev
                  </SecondaryButton>
                )}
                <SecondaryButton
                  fullWidth
                  size="lg"
                  trailingIcon={<ChevronRight className="w-4 h-4" />}
                  onClick={nextCue}
                >
                  Next Cue
                </SecondaryButton>
              </div>
            </div>
          }
        >
          {renderCueGraphic(hostCurrentCue)}
        </StageCard>
      ) : (
        /* STEP 2: Score Matches */
        <StageCard
          eyebrow={formatCuePlainText(hostCurrentCue)}
          title={playMode === 'coop' ? 'Log Perfect Pairs' : `Score Round ${round}`}
          accentColor={game.accentColor}
          headerAction={
            <SecondaryButton
              size="sm"
              variant="warm"
              icon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={() => setStep('cue')}
            >
              Cue
            </SecondaryButton>
          }
          footer={
            playMode === 'classic' ? (
              <PrimaryButton
                fullWidth
                tone="cobalt"
                size="lg"
                trailingIcon={<ChevronRight className="w-4 h-4" />}
                onClick={nextCue}
              >
                Next Word Cue
              </PrimaryButton>
            ) : undefined
          }
        >
          {playMode === 'coop' ? (
            !coopComplete ? (
              <div className="space-y-3">
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#1F2430]">
                      Exact Pairs (+1 each)
                    </span>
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
                        className="w-9 h-9 rounded-xl bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] disabled:opacity-40 flex items-center justify-center"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-display text-3xl font-extrabold text-[#1D4ED8] tabular-nums w-9 text-center">
                        {coopDraftPairs}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCoopDraftPairs((n) => Math.min(12, n + 1));
                          playClick(soundEnabled);
                        }}
                        aria-label="Increase exact pairs"
                        className="w-9 h-9 rounded-xl bg-[#1D4ED8] text-white hover:bg-[#1E40AF] flex items-center justify-center"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5">
                    {[0, 1, 2, 3, 4].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          setCoopDraftPairs(val);
                          if (val === 0) setCoopDraftSpotless(false);
                          playClick(soundEnabled);
                        }}
                        className={`py-1.5 rounded-lg text-xs font-extrabold border transition ${
                          coopDraftPairs === val
                            ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                            : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>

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
                  className={`w-full rounded-xl p-3 border-2 text-left flex items-center justify-between gap-2 transition ${
                    coopDraftSpotless
                      ? 'bg-[#ECFDF5] border-[#047857]'
                      : 'bg-white border-[#D3C9B8] hover:bg-[#FAF7F2]'
                  }`}
                >
                  <span className="text-sm font-extrabold text-[#1F2430]">
                    Spotless Round (0 solo, 0 pileups)
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                      coopDraftSpotless
                        ? 'bg-[#047857] text-white'
                        : 'bg-[#FAF7F2] text-[#525B6E] border border-[#D3C9B8]'
                    }`}
                  >
                    {coopDraftSpotless ? '+2 Bonus' : 'Off'}
                  </span>
                </button>

                <PrimaryButton
                  fullWidth
                  tone="emerald"
                  size="lg"
                  icon={<Check className="w-4 h-4" />}
                  onClick={handleLockCoopRound}
                >
                  {currentCoopRoundNum >= coopTargetRounds
                    ? `Finish Run (+${draftCoopRoundPoints} pts)`
                    : `Log Round (+${draftCoopRoundPoints} pts) & Next Cue`}
                </PrimaryButton>
              </div>
            ) : (
              <p className="text-sm font-bold text-[#065F46] text-center py-2">
                All {coopTargetRounds} rounds logged!
              </p>
            )
          ) : players.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-[#D3C9B8] bg-[#FAF7F2] p-5 text-center space-y-2.5">
              <Users className="w-6 h-6 text-[#525B6E] mx-auto" />
              <p className="text-sm font-bold text-[#1F2430]">Add players to score matches</p>
              <PrimaryButton size="sm" tone="cobalt" onClick={openScorekeeper}>
                Add Players
              </PrimaryButton>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                          ? 'bg-[#ECFDF5]/60 border-[#A7F3D0] opacity-85'
                          : isSelected
                            ? 'bg-[#EFF6FF] border-[#2563EB]'
                            : 'bg-[#FAF7F2] border-[#EDE7DC] hover:border-[#D3C9B8]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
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
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: color.hex }}
                        />
                        <span className="text-sm font-bold text-[#1F2430] truncate">{p.name}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {roundEarned > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#ECFDF5] text-[#065F46]">
                            +{roundEarned}
                          </span>
                        )}
                        <span className="text-xs font-extrabold text-[#525B6E] tabular-nums">
                          {p.score}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <PrimaryButton
                  fullWidth
                  tone={previewPoints === 3 ? 'emerald' : 'cobalt'}
                  disabled={selectedCount < 2}
                  onClick={awardSelectedGroup}
                >
                  {selectedCount < 2
                    ? 'Tap 2+ Matching Players'
                    : previewPoints === 3
                      ? 'Award Exact Pair (+3 each)'
                      : `Award Crowd Match (${selectedCount}) (+1 each)`}
                </PrimaryButton>
                {selectedCount > 0 && (
                  <SecondaryButton size="md" onClick={() => setSelectedIds([])}>
                    Clear
                  </SecondaryButton>
                )}
              </div>

              {roundGroups.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[#EDE7DC]">
                  {roundGroups.map((group) => {
                    const names = group.playerIds
                      .map((id) => players.find((p) => p.id === id)?.name ?? 'Player')
                      .join(', ');
                    return (
                      <div
                        key={group.id}
                        className="flex items-center justify-between gap-2 text-xs bg-[#FAF7F2] border border-[#E5DFD3] rounded-lg px-2.5 py-1.5"
                      >
                        <span className="min-w-0 truncate">
                          <strong className="text-[#047857] mr-1.5">{group.label}</strong>
                          <span className="text-[#1F2430]">{names}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => undoGroup(group.id)}
                          className="inline-flex items-center gap-1 font-bold text-[#BE123C] hover:underline shrink-0"
                        >
                          <Undo2 className="w-3 h-3" />
                          Undo
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </StageCard>
      )}

      {/* Collapsible Standings / Co-op Log */}
      {playMode === 'classic' && players.length > 0 && (
        <CollapsiblePanel
          title="Standings"
          badge={`Race to ${WIN_TARGET}`}
          icon={<Trophy className="w-4 h-4" />}
        >
          <div className="space-y-2.5">
            {sortedPlayers.map((p) => {
              const color = getMarkerColor(p.colorId);
              const pct = Math.min(100, Math.max(0, Math.round((p.score / WIN_TARGET) * 100)));
              const reachedGoal = p.score >= WIN_TARGET;
              return (
                <div key={p.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-1.5 text-[#1F2430]">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: color.hex }}
                      />
                      {p.name}
                    </span>
                    <span className="tabular-nums text-[#1F2430]">
                      {p.score} / {WIN_TARGET}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EDE7DC] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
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
        </CollapsiblePanel>
      )}

      {playMode === 'coop' && coopHistory.length > 0 && (
        <CollapsiblePanel
          title="Standings & Round Log"
          badge={`${coopHistory.length}/${coopTargetRounds}`}
          icon={<Trophy className="w-4 h-4" />}
        >
          <div className="space-y-2">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleUndoLastCoopRound}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#BE123C] hover:underline"
              >
                <Undo2 className="w-3 h-3" />
                Undo Last Round
              </button>
            </div>
            {coopHistory.map((item) => (
              <div
                key={item.round}
                className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
              >
                <span className="min-w-0 truncate">
                  <strong className="text-[#1D4ED8] mr-1.5">R{item.round}</strong>
                  <strong className="text-[#1F2430]">{item.cueText}</strong>
                  <span className="text-[#525B6E] ml-1.5">
                    ({item.exactPairs}p{item.spotless ? ' · Spotless' : ''})
                  </span>
                </span>
                <span className="font-extrabold text-[#047857] shrink-0">+{item.points}</span>
              </div>
            ))}
          </div>
        </CollapsiblePanel>
      )}
    </div>
  );
};

export default BlankSlateCompanion;
