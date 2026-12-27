import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  Palette,
  PenTool,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Vote,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import {
  ChoicePills,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  GuestSyncCard,
  OptionsDisclosure,
  PassPhoneCard,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  StageCard,
} from '../../components/GameFlow';
import { useGameSync } from '../../hooks/useGameSync';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import { getMarkerColor, MARKER_COLORS } from '../../utils/colors';
import {
  FAKE_ARTIST_CATEGORIES,
  FAKE_ARTIST_WORDS,
  type FakeArtistPrompt,
} from '../data/fake-artist-goes-to-new-york';

type RoleMode = 'auto-qm' | 'classic-qm';
type GamePhase = 'setup' | 'dealing' | 'drawing' | 'voting' | 'final-guess' | 'round-over';

interface ArtistSlot {
  id: string;
  name: string;
  colorId: MarkerColorId;
  linkedPlayerId?: string;
  points: number;
}

interface FakeArtistPublicState {
  roundNumber: number;
  phase: GamePhase;
  roleMode: RoleMode;
  category: string;
  qmMemberId: string | null;
  qmName: string | null;
  roster: { id: string; name: string; colorId: MarkerColorId; points: number }[];
  dealOrder: { id: string; name: string; colorId: MarkerColorId; points: number }[];
  strokeRound: 1 | 2;
  strokeTurnIndex: number;
  voteCountdown: number | null;
  caughtFakeName: string | null;
  revealedWord: string | null;
  revealedFakeName: string | null;
  accusedName: string | null;
  roundSummary: {
    headline: string;
    detail: string;
    winners: 'fake' | 'artists';
  } | null;
  gameWinnerName: string | null;
  gameWinnerPoints: number | null;
}

interface FakeArtistPrivateState {
  role: 'artist' | 'fake' | 'qm';
  category: string;
  /** Strictly omitted for role === 'fake'! */
  word?: string;
}

const WIZARD_STEPS = ['Setup', 'Deal Roles', 'Drawing', 'Vote', 'Result'];

function buildInitialRoster(players: GameCompanionProps['players']): ArtistSlot[] {
  if (players.length >= 5) {
    return players.slice(0, 12).map((p) => ({
      id: p.id,
      name: p.name,
      colorId: p.colorId,
      linkedPlayerId: p.id,
      points: 0,
    }));
  }
  const base: ArtistSlot[] = players.map((p) => ({
    id: p.id,
    name: p.name,
    colorId: p.colorId,
    linkedPlayerId: p.id,
    points: 0,
  }));
  const defaultNames = ['Artist 1', 'Artist 2', 'Artist 3', 'Artist 4', 'Artist 5', 'Artist 6'];
  const usedColors = new Set(base.map((b) => b.colorId));
  let idx = base.length;
  while (base.length < 5) {
    const color =
      MARKER_COLORS.find((c) => !usedColors.has(c.id)) ??
      MARKER_COLORS[idx % MARKER_COLORS.length];
    usedColors.add(color.id);
    base.push({
      id: `fa-local-${idx + 1}`,
      name: defaultNames[idx] ?? `Artist ${idx + 1}`,
      colorId: color.id,
      points: 0,
    });
    idx++;
  }
  return base;
}

function pickRandomPrompt(
  categoryFilter: string,
  usedIds: Set<string>
): { prompt: FakeArtistPrompt; poolExhausted: boolean } {
  const pool =
    categoryFilter === 'All'
      ? FAKE_ARTIST_WORDS
      : FAKE_ARTIST_WORDS.filter((w) => w.category === categoryFilter);
  const fresh = pool.filter((w) => !usedIds.has(w.id));
  const poolExhausted = fresh.length === 0;
  const candidates = poolExhausted ? pool : fresh;
  const prompt = candidates[Math.floor(Math.random() * candidates.length)] ?? FAKE_ARTIST_WORDS[0];
  return { prompt, poolExhausted };
}

const FakeArtistCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  soundEnabled,
}) => {
  const sync = useGameSync<FakeArtistPublicState, FakeArtistPrivateState>(game.id);

  const [roster, setRoster] = useState<ArtistSlot[]>(() => buildInitialRoster(players));
  const [newPlayerName, setNewPlayerName] = useState('');
  const [roleMode, setRoleMode] = useState<RoleMode>('auto-qm');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [customCategory, setCustomCategory] = useState('');
  const [customWord, setCustomWord] = useState('');
  const [showCustomWord, setShowCustomWord] = useState(false);

  // Round state
  const [roundNumber, setRoundNumber] = useState(1);
  const [qmIndex, setQmIndex] = useState(0);
  const [phase, setPhase] = useState<GamePhase>('setup');
  const [qmNeedsSoloPeek, setQmNeedsSoloPeek] = useState(false);
  const [usedPromptIds, setUsedPromptIds] = useState<Set<string>>(() => new Set());
  const [activePrompt, setActivePrompt] = useState<FakeArtistPrompt>(
    () => pickRandomPrompt('All', new Set()).prompt
  );
  const [fakeArtistId, setFakeArtistId] = useState<string>('');
  const [dealOrder, setDealOrder] = useState<ArtistSlot[]>([]);
  const [dealIndex, setDealIndex] = useState<number>(0);

  // 2-round stroke turn tracker
  const [strokeRound, setStrokeRound] = useState<1 | 2>(1);
  const [strokeTurnIndex, setStrokeTurnIndex] = useState<number>(0);

  // Voting & countdown
  const [voteCountdown, setVoteCountdown] = useState<number | null>(null);
  const [accusedId, setAccusedId] = useState<string | null>(null);
  const [roundSummary, setRoundSummary] = useState<{
    headline: string;
    detail: string;
    winners: 'fake' | 'artists';
  } | null>(null);

  // Live phone local privacy toggle for own role card (defaults hidden on each new round)
  const [myCardRevealed, setMyCardRevealed] = useState<boolean>(false);

  // Auto-populate artist roster from connected sync.members when Hosting a Live Table
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost || sync.members.length === 0) return;
    setRoster((prev) => {
      const pointsById = new Map(prev.map((p) => [p.id, p.points]));
      return sync.members.slice(0, 12).map((m) => ({
        id: m.id,
        name: m.name,
        colorId: m.colorId,
        linkedPlayerId: players.find((p) => p.id === m.id || p.name === m.name)?.id,
        points: pointsById.get(m.id) ?? 0,
      }));
    });
  }, [sync.isLiveRoom, sync.isHost, sync.members, players]);

  useEffect(() => {
    if (voteCountdown === null) return;
    if (voteCountdown === 0) {
      playBuzzer(soundEnabled);
      const t = window.setTimeout(() => setVoteCountdown(null), 1600);
      return () => window.clearTimeout(t);
    }
    playTick(true, soundEnabled);
    const t = window.setTimeout(() => setVoteCountdown((c) => (c !== null ? c - 1 : null)), 850);
    return () => window.clearTimeout(t);
  }, [voteCountdown, soundEnabled]);

  const currentQm =
    roleMode === 'classic-qm' && roster.length > 0 ? roster[qmIndex % roster.length] : null;

  const drawingArtists = useMemo(() => {
    if (roleMode === 'auto-qm') return roster;
    return roster.filter((r) => r.id !== currentQm?.id);
  }, [roster, roleMode, currentQm]);

  const gameWinner = useMemo(() => {
    const winners = roster.filter((p) => p.points >= 5);
    if (winners.length === 0) return null;
    return winners.sort((a, b) => b.points - a.points)[0];
  }, [roster]);

  // Host publishes Live Room public state + strictly private per-member role cards
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    const fakePlayer = dealOrder.find((p) => p.id === fakeArtistId);
    const accusedPlayer = accusedId ? dealOrder.find((p) => p.id === accusedId) : null;
    const isRevealed = phase === 'round-over';
    const isFinalGuess = phase === 'final-guess';

    const publicPayload: FakeArtistPublicState = {
      roundNumber,
      phase,
      roleMode,
      category: activePrompt.category,
      qmMemberId: currentQm?.id ?? null,
      qmName: currentQm?.name ?? null,
      roster: roster.map((r) => ({ id: r.id, name: r.name, colorId: r.colorId, points: r.points })),
      dealOrder: dealOrder.map((d) => ({
        id: d.id,
        name: d.name,
        colorId: d.colorId,
        points: d.points,
      })),
      strokeRound,
      strokeTurnIndex,
      voteCountdown,
      caughtFakeName: isFinalGuess || isRevealed ? (fakePlayer?.name ?? null) : null,
      revealedWord: isRevealed ? activePrompt.word : null,
      revealedFakeName: isRevealed ? (fakePlayer?.name ?? null) : null,
      accusedName: isRevealed ? (accusedPlayer?.name ?? null) : null,
      roundSummary: isRevealed ? roundSummary : null,
      gameWinnerName: isRevealed && gameWinner ? gameWinner.name : null,
      gameWinnerPoints: isRevealed && gameWinner ? gameWinner.points : null,
    };

    const privateMap: Record<string, FakeArtistPrivateState | null> = {};
    if (phase === 'setup') {
      sync.members.forEach((m) => {
        privateMap[m.id] = null;
      });
    } else {
      sync.members.forEach((m) => {
        if (currentQm && m.id === currentQm.id) {
          privateMap[m.id] = {
            role: 'qm',
            category: activePrompt.category,
            word: activePrompt.word,
          };
        } else if (m.id === fakeArtistId) {
          privateMap[m.id] = {
            role: 'fake',
            category: activePrompt.category,
          };
        } else if (dealOrder.some((d) => d.id === m.id)) {
          privateMap[m.id] = {
            role: 'artist',
            category: activePrompt.category,
            word: activePrompt.word,
          };
        } else {
          privateMap[m.id] = null;
        }
      });
    }

    sync.publishState(publicPayload, privateMap);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    roundNumber,
    phase,
    roleMode,
    activePrompt.category,
    activePrompt.word,
    currentQm,
    roster,
    dealOrder,
    fakeArtistId,
    strokeRound,
    strokeTurnIndex,
    voteCountdown,
    accusedId,
    roundSummary,
    gameWinner,
  ]);

  // Allow active Guest artist to tap "Stroke Done" from their phone
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type) => {
      if (type === 'advance-stroke' && phase === 'drawing') {
        const currentTurn = dealOrder[strokeTurnIndex];
        if (currentTurn && currentTurn.id === from.id) {
          playClick(soundEnabled);
          if (strokeTurnIndex + 1 < dealOrder.length) {
            setStrokeTurnIndex((i) => i + 1);
          } else if (strokeRound === 1) {
            setStrokeRound(2);
            setStrokeTurnIndex(0);
            playChime(soundEnabled);
          } else {
            setPhase('voting');
            playChime(soundEnabled);
          }
        }
      }
    });
  }, [sync, phase, dealOrder, strokeTurnIndex, strokeRound, soundEnabled]);

  const addArtist = () => {
    const trimmed = newPlayerName.trim();
    if (!trimmed || roster.length >= 12) return;
    const used = new Set(roster.map((r) => r.colorId));
    const nextColor =
      MARKER_COLORS.find((c) => !used.has(c.id)) ??
      MARKER_COLORS[roster.length % MARKER_COLORS.length];
    setRoster((prev) => [
      ...prev,
      { id: `fa-custom-${Date.now()}`, name: trimmed, colorId: nextColor.id, points: 0 },
    ]);
    setNewPlayerName('');
    playClick(soundEnabled);
  };

  const removeArtist = (id: string) => {
    if (roster.length <= 4) return;
    setRoster((prev) => prev.filter((p) => p.id !== id));
    playClick(soundEnabled);
  };

  const cycleArtistColor = (id: string) => {
    setRoster((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const currIdx = MARKER_COLORS.findIndex((c) => c.id === p.colorId);
        const next = MARKER_COLORS[(currIdx + 1) % MARKER_COLORS.length];
        return { ...p, colorId: next.id };
      })
    );
    playClick(soundEnabled);
  };

  const minArtistsRequired = sync.isLiveRoom ? 2 : 3;

  const startDealingRound = () => {
    if (drawingArtists.length < minArtistsRequired) return;

    let promptToUse: FakeArtistPrompt;
    if (roleMode === 'classic-qm' && customCategory.trim() && customWord.trim()) {
      promptToUse = {
        id: `custom-${Date.now()}`,
        category: customCategory.trim(),
        word: customWord.trim(),
      };
    } else {
      const picked = pickRandomPrompt(categoryFilter, usedPromptIds);
      promptToUse = picked.prompt;
      setUsedPromptIds((prev) => {
        const next = new Set(prev);
        if (picked.poolExhausted) {
          const poolIds = new Set(
            (categoryFilter === 'All'
              ? FAKE_ARTIST_WORDS
              : FAKE_ARTIST_WORDS.filter((w) => w.category === categoryFilter)
            ).map((w) => w.id)
          );
          poolIds.forEach((id) => next.delete(id));
        }
        next.add(promptToUse.id);
        return next;
      });
    }

    const chosenFake =
      drawingArtists[Math.floor(Math.random() * drawingArtists.length)] ?? drawingArtists[0];

    setActivePrompt(promptToUse);
    setFakeArtistId(chosenFake.id);
    setDealOrder(drawingArtists);
    setDealIndex(0);
    setStrokeRound(1);
    setStrokeTurnIndex(0);
    setVoteCountdown(null);
    setAccusedId(null);
    setRoundSummary(null);
    setMyCardRevealed(false);
    setQmNeedsSoloPeek(!sync.isLiveRoom && roleMode === 'classic-qm');
    setPhase(sync.isLiveRoom ? 'drawing' : 'dealing');
    playChime(soundEnabled);
  };

  const advanceDeal = () => {
    playClick(soundEnabled);
    if (dealIndex + 1 < dealOrder.length) {
      setDealIndex((i) => i + 1);
    } else {
      setPhase('drawing');
      playChime(soundEnabled);
    }
  };

  const advanceStroke = () => {
    playClick(soundEnabled);
    if (strokeTurnIndex + 1 < dealOrder.length) {
      setStrokeTurnIndex((i) => i + 1);
    } else if (strokeRound === 1) {
      setStrokeRound(2);
      setStrokeTurnIndex(0);
      playChime(soundEnabled);
    } else {
      setPhase('voting');
      playChime(soundEnabled);
    }
  };

  const awardRoundWinners = (winners: 'fake' | 'artists', headline: string, detail: string) => {
    if (winners === 'artists') {
      playChime(soundEnabled);
    } else {
      playBuzzer(soundEnabled);
      window.setTimeout(() => playChime(soundEnabled), 350);
    }

    const dealIds = new Set(dealOrder.map((d) => d.id));
    const awardsToSync: { playerId: string; delta: number }[] = [];
    const nextRoster = roster.map((p) => {
      const isFake = p.id === fakeArtistId;
      const isQm = currentQm?.id === p.id;
      const isRealArtist = dealIds.has(p.id) && !isFake;
      let delta = 0;
      if (winners === 'fake' && (isFake || isQm)) {
        delta = 2;
      } else if (winners === 'artists' && isRealArtist) {
        delta = 1;
      }
      if (delta > 0 && p.linkedPlayerId) {
        awardsToSync.push({ playerId: p.linkedPlayerId, delta });
      }
      return delta > 0 ? { ...p, points: p.points + delta } : p;
    });

    setRoster(nextRoster);
    awardsToSync.forEach(({ playerId, delta }) => {
      awardPoints(
        playerId,
        delta,
        `Fake Artist Rd ${roundNumber} (${winners === 'fake' ? 'Fake Heist!' : 'Caught Fake!'})`
      );
    });

    setVoteCountdown(null);
    setRoundSummary({ headline, detail, winners });
    setPhase('round-over');
  };

  const handleVoteSelection = (selectedId: string | 'tie') => {
    setVoteCountdown(null);
    const fakePlayer = dealOrder.find((p) => p.id === fakeArtistId);
    if (selectedId === 'tie') {
      setAccusedId(null);
      awardRoundWinners(
        'fake',
        `Tie Vote — ${fakePlayer?.name ?? 'Fake Artist'} Escapes!`,
        `A tie spares the Fake Artist. ${fakePlayer?.name ?? 'Fake Artist'}${
          currentQm ? ` & Host ${currentQm.name}` : ''
        } score +2.`
      );
      return;
    }

    setAccusedId(selectedId);
    if (selectedId === fakeArtistId) {
      playChime(soundEnabled);
      setPhase('final-guess');
    } else {
      const innocent = dealOrder.find((p) => p.id === selectedId);
      awardRoundWinners(
        'fake',
        `Wrong Guess — ${innocent?.name ?? 'Artist'} Was Real!`,
        `${fakePlayer?.name ?? 'Fake Artist'} scores +2${
          currentQm ? ` alongside Host ${currentQm.name}` : ''
        }.`
      );
    }
  };

  const handleFinalGuessResolution = (guessedCorrectly: boolean) => {
    const fakePlayer = dealOrder.find((p) => p.id === fakeArtistId);
    if (guessedCorrectly) {
      awardRoundWinners(
        'fake',
        `Heist Complete! ${fakePlayer?.name ?? 'Fake Artist'} Guessed "${activePrompt.word}"`,
        `+2 points to ${fakePlayer?.name ?? 'Fake Artist'}${
          currentQm ? ` & Host ${currentQm.name}` : ''
        }.`
      );
    } else {
      awardRoundWinners(
        'artists',
        'Real Artists Win!',
        `Every Real Artist earns +1. Secret word: "${activePrompt.word}".`
      );
    }
  };

  const startNextRound = () => {
    setRoundNumber((r) => r + 1);
    setQmIndex((q) => q + 1);
    setCustomCategory('');
    setCustomWord('');
    setShowCustomWord(false);
    setVoteCountdown(null);
    setQmNeedsSoloPeek(false);
    setPhase('setup');
    playClick(soundEnabled);
  };

  const resetMatch = () => {
    setRoster((prev) => prev.map((p) => ({ ...p, points: 0 })));
    setRoundNumber(1);
    setQmIndex(0);
    setVoteCountdown(null);
    setQmNeedsSoloPeek(false);
    setPhase('setup');
    playClick(soundEnabled);
  };

  // === Unified View Model ===
  const ps = sync.isGuest ? sync.publicState : null;
  const viewRoundNumber = sync.isGuest ? (ps?.roundNumber ?? 1) : roundNumber;

  useEffect(() => {
    if (sync.isLiveRoom) {
      setMyCardRevealed(false);
    }
  }, [viewRoundNumber, sync.isLiveRoom]);

  const viewPhase: GamePhase = sync.isGuest ? (ps?.phase ?? 'setup') : phase;
  const viewCategory = sync.isGuest ? (ps?.category ?? '') : activePrompt.category;
  const viewQmId = sync.isGuest ? (ps?.qmMemberId ?? null) : (currentQm?.id ?? null);
  const viewQmName = sync.isGuest ? (ps?.qmName ?? null) : (currentQm?.name ?? null);
  const viewRoster = sync.isGuest ? (ps?.roster ?? []) : roster;
  const viewDealOrder = sync.isGuest ? (ps?.dealOrder ?? []) : dealOrder;
  const viewStrokeRound = sync.isGuest ? (ps?.strokeRound ?? 1) : strokeRound;
  const viewStrokeTurnIndex = sync.isGuest ? (ps?.strokeTurnIndex ?? 0) : strokeTurnIndex;
  const viewVoteCountdown = sync.isGuest ? (ps?.voteCountdown ?? null) : voteCountdown;
  const viewCaughtFakeName = sync.isGuest
    ? (ps?.caughtFakeName ?? null)
    : (dealOrder.find((p) => p.id === fakeArtistId)?.name ?? null);
  const viewRevealedWord = sync.isGuest ? (ps?.revealedWord ?? null) : activePrompt.word;
  const viewRevealedFakeName = sync.isGuest
    ? (ps?.revealedFakeName ?? null)
    : (dealOrder.find((p) => p.id === fakeArtistId)?.name ?? null);
  const viewAccusedName = sync.isGuest
    ? (ps?.accusedName ?? null)
    : accusedId && accusedId !== fakeArtistId
      ? (dealOrder.find((p) => p.id === accusedId)?.name ?? null)
      : null;
  const viewRoundSummary = sync.isGuest ? (ps?.roundSummary ?? null) : roundSummary;
  const viewGameWinner = sync.isGuest
    ? ps?.gameWinnerName
      ? { name: ps.gameWinnerName, points: ps.gameWinnerPoints ?? 5 }
      : null
    : gameWinner;

  const currentDealingPlayer = dealOrder[dealIndex];
  const currentStrokePlayer = viewDealOrder[viewStrokeTurnIndex];
  const myPrivate = sync.isLiveRoom ? sync.myPrivate : null;
  const isMyTurnToDraw =
    sync.isLiveRoom &&
    viewPhase === 'drawing' &&
    currentStrokePlayer &&
    sync.me &&
    currentStrokePlayer.id === sync.me.id;

  const stepIndex =
    viewPhase === 'setup'
      ? 0
      : viewPhase === 'dealing'
        ? 1
        : viewPhase === 'drawing'
          ? 2
          : viewPhase === 'voting'
            ? 3
            : 4;

  const showScoreStrip = viewRoundNumber > 1 || viewRoster.some((p) => p.points > 0);

  if (sync.isGuest && !ps) {
    return (
      <GuestSyncCard
        title="Syncing Fake Artist…"
        message="Waiting for the Host to share the current round."
      />
    );
  }

  return (
    <div className="space-y-3">
      {/* 5-Step Wizard Progress Bar */}
      <GameStepBar
        steps={WIZARD_STEPS}
        currentStep={stepIndex}
        accentColor={game.accentColor}
        rightSlot={
          <span className="text-xs font-extrabold text-[#1F2430] tabular-nums">
            Rd {viewRoundNumber}
          </span>
        }
      />

      {/* Compact Score Strip — Hidden on Round 1 when everyone is 0/5 */}
      {showScoreStrip && (
        <CompactScoreStrip
          left="To 5"
          items={viewRoster.map((p) => ({
            label: viewQmId === p.id ? `${p.name} (Host)` : p.name,
            value: `${p.points}/5`,
            dotColor: getMarkerColor(p.colorId).hex,
            tone: p.points >= 5 ? 'coral' : 'neutral',
          }))}
        />
      )}

      {/* LIVE ROOM PRIVATE ROLE CARD (Strictly from sync.myPrivate on every phone) */}
      {sync.isLiveRoom && myPrivate && viewPhase !== 'setup' && viewPhase !== 'round-over' && (
        <StageCard
          title={`Your Role (${sync.me?.name})`}
          accentColor={
            myPrivate.role === 'fake'
              ? '#DC2626'
              : myPrivate.role === 'qm'
                ? '#D97706'
                : '#059669'
          }
          padding="compact"
          headerAction={
            <SecondaryButton
              size="sm"
              variant="warm"
              icon={myCardRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              onClick={() => {
                setMyCardRevealed((r) => !r);
                playClick(soundEnabled);
              }}
            >
              {myCardRevealed ? 'Hide' : 'Peek Role'}
            </SecondaryButton>
          }
        >
          {!myCardRevealed ? (
            <p className="text-xs font-semibold text-[#525B6E] text-center py-1">
              Hidden — tap <strong>Peek Role</strong> to check privately.
            </p>
          ) : myPrivate.role === 'fake' ? (
            <div className="text-center space-y-1 py-1">
              <div className="mx-auto w-12 h-12 rounded-xl bg-[#FEF2F2] border-2 border-[#DC2626] flex items-center justify-center font-display text-2xl font-extrabold text-[#DC2626]">
                X
              </div>
              <div className="font-display text-xl font-extrabold text-[#B91C1C]">
                FAKE ARTIST
              </div>
              <p className="text-xs text-[#525B6E]">
                Category: <strong>{myPrivate.category}</strong> — blend in and deduce the word!
              </p>
            </div>
          ) : myPrivate.role === 'qm' ? (
            <div className="text-center space-y-1 py-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FEF3C7] text-[#92400E]">
                <Crown className="w-3 h-3" /> Human Host · {myPrivate.category}
              </span>
              <div className="font-display text-2xl font-extrabold text-[#1F2430]">
                {myPrivate.word}
              </div>
            </div>
          ) : (
            <div className="text-center space-y-1 py-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#ECFDF5] text-[#065F46]">
                <PenTool className="w-3 h-3" /> Real Artist · {myPrivate.category}
              </span>
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                {myPrivate.word}
              </div>
            </div>
          )}
        </StageCard>
      )}

      {/* Match Winner Celebration */}
      {viewGameWinner && viewPhase === 'round-over' && (
        <RoundEndCard
          eyebrow="Gallery Champion"
          title={`${viewGameWinner.name} Wins with ${viewGameWinner.points} Points!`}
          tone="coral"
          icon={<Trophy className="w-5 h-5" />}
          primaryAction={
            sync.isHost
              ? {
                  label: 'Play a Fresh Match',
                  onClick: resetMatch,
                  icon: <RefreshCw className="w-4 h-4" />,
                }
              : undefined
          }
          waitingMessage={
            !sync.isHost ? 'Waiting for Host to start a fresh match…' : undefined
          }
        />
      )}

      {/* ==================== STEP 1: SETUP ==================== */}
      {viewPhase === 'setup' &&
        (sync.isGuest ? (
          <StageCard
            title="Grab Your Colored Marker"
            hint={`1 player gets "X" (Fake Artist) — everyone else draws the secret word.`}
            accentColor={game.accentColor}
          >
            <div className="flex flex-wrap gap-1.5">
              {viewRoster.map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] border border-[#E5DFD3] text-[#1F2430]"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: getMarkerColor(p.colorId).hex }}
                  />
                  {p.name}
                </span>
              ))}
            </div>
          </StageCard>
        ) : (
          <div className="space-y-3">
            <StageCard
              title={`Ready to Draw (${drawingArtists.length} Artists)`}
              hint='1 player gets "X" (Fake Artist) — everyone else draws the secret word.'
              accentColor={game.accentColor}
              footer={
                <PrimaryButton
                  fullWidth
                  size="lg"
                  tone="coral"
                  disabled={drawingArtists.length < minArtistsRequired}
                  icon={<Sparkles className="w-5 h-5" />}
                  onClick={startDealingRound}
                >
                  {sync.isLiveRoom
                    ? `Deal Secret Roles (${drawingArtists.length} Phones)`
                    : `Deal Secret Roles (${drawingArtists.length} Artists)`}
                </PrimaryButton>
              }
            >
              <div className="space-y-3">
                {/* Compact Artist Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {roster.map((p) => {
                    const col = getMarkerColor(p.colorId);
                    const isQm = currentQm?.id === p.id;
                    return (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border bg-[#FAF7F2] text-xs font-bold text-[#1F2430]"
                        style={{ borderColor: col.borderHex }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: col.hex }}
                        />
                        {p.name}
                        {isQm && (
                          <span className="px-1 rounded bg-[#FEF3C7] text-[#92400E] text-[10px] font-extrabold">
                            Host
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>

                {drawingArtists.length < minArtistsRequired && (
                  <p className="text-xs font-bold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2">
                    Need at least {minArtistsRequired} drawing artists — add a player or use App Picks Word.
                  </p>
                )}
              </div>
            </StageCard>

            {/* Progressive Disclosure: Mode, Categories, Custom Word & Artist Editor */}
            <OptionsDisclosure
              summary={[
                roleMode === 'auto-qm' ? 'App Picks Word' : 'Human Host',
                categoryFilter,
                'Edit Artists',
              ]}
            >
              <ChoicePills
                label="Word Picker"
                size="sm"
                options={[
                  { value: 'auto-qm' as RoleMode, label: 'App Picks Word (All Draw)' },
                  {
                    value: 'classic-qm' as RoleMode,
                    label: `Human Host (${roster[qmIndex % roster.length]?.name ?? 'Host'})`,
                  },
                ]}
                value={roleMode}
                onChange={(v) => {
                  setRoleMode(v);
                  playClick(soundEnabled);
                }}
                accentColor="#DC2626"
              />

              <ChoicePills
                label={`Category (${FAKE_ARTIST_WORDS.length} Prompts)`}
                size="sm"
                options={[
                  { value: 'All', label: `All (${FAKE_ARTIST_WORDS.length})` },
                  ...FAKE_ARTIST_CATEGORIES.map((cat) => ({
                    value: cat,
                    label: `${cat} (${FAKE_ARTIST_WORDS.filter((w) => w.category === cat).length})`,
                  })),
                ]}
                value={categoryFilter}
                onChange={(cat) => {
                  setCategoryFilter(cat);
                  playClick(soundEnabled);
                }}
              />

              {roleMode === 'classic-qm' && (
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 space-y-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#92400E] flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5 text-[#D97706]" />
                    Optional Custom Word ({currentQm?.name})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      placeholder="Custom Category"
                      className="px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
                    />
                    <div className="relative flex items-center">
                      <input
                        type={showCustomWord ? 'text' : 'password'}
                        value={customWord}
                        onChange={(e) => setCustomWord(e.target.value)}
                        placeholder="Secret Word"
                        className="w-full px-3 py-2 pr-14 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCustomWord((v) => !v)}
                        className="absolute right-1.5 px-2 py-1 rounded-lg text-[10px] font-bold bg-[#FAF7F2] border border-[#D3C9B8] text-[#1F2430]"
                      >
                        {showCustomWord ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Artist Editor */}
              {!sync.isLiveRoom && (
                <div className="space-y-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-[#DC2626]" />
                    Artists &amp; Marker Colors
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {roster.map((p) => {
                      const col = getMarkerColor(p.colorId);
                      return (
                        <div
                          key={p.id}
                          className="flex items-center gap-2 p-1.5 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3]"
                        >
                          <button
                            type="button"
                            onClick={() => cycleArtistColor(p.id)}
                            className="w-6 h-6 rounded-full shrink-0 border-2 border-white shadow-xs"
                            style={{ backgroundColor: col.hex }}
                            aria-label={`Change marker color for ${p.name}`}
                          />
                          <input
                            type="text"
                            value={p.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRoster((prev) =>
                                prev.map((item) => (item.id === p.id ? { ...item, name: val } : item))
                              );
                            }}
                            aria-label="Artist name"
                            className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
                          />
                          {roster.length > 4 && (
                            <button
                              type="button"
                              onClick={() => removeArtist(p.id)}
                              className="p-1 rounded-lg text-[#64748B] hover:text-[#BE123C]"
                              title="Remove artist"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {roster.length < 12 && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newPlayerName}
                        onChange={(e) => setNewPlayerName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') addArtist();
                        }}
                        placeholder="Add artist…"
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
                      />
                      <PrimaryButton
                        size="sm"
                        tone="ink"
                        icon={<Plus className="w-3.5 h-3.5" />}
                        onClick={addArtist}
                      >
                        Add
                      </PrimaryButton>
                    </div>
                  )}
                </div>
              )}

              {showScoreStrip && (
                <div className="pt-1">
                  <ConfirmButton
                    label="Reset Match Scores"
                    confirmLabel="Confirm Reset?"
                    icon={<RefreshCw className="w-3.5 h-3.5" />}
                    onConfirm={resetMatch}
                  />
                </div>
              )}
            </OptionsDisclosure>
          </div>
        ))}

      {/* ==================== STEP 2: DEAL ROLES (SOLO PASS-THE-PHONE) ==================== */}
      {!sync.isLiveRoom && phase === 'dealing' && qmNeedsSoloPeek && currentQm && (
        <PassPhoneCard
          mode="tap"
          playerName={currentQm.name}
          stepBadge="Human Host"
          markerColorId={currentQm.colorId}
          title={`Pass to Host: ${currentQm.name}`}
          hint="Announce ONLY the category aloud."
          revealLabel={`Reveal Word (${currentQm.name})`}
          doneLabel={`Hide & Pass to ${dealOrder[0]?.name ?? 'Artist 1'}`}
          onDone={() => {
            playClick(soundEnabled);
            setQmNeedsSoloPeek(false);
          }}
          resetKey={`fa-qm-${roundNumber}`}
        >
          <div className="text-center py-2 space-y-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-xs font-extrabold">
              <Crown className="w-3.5 h-3.5" /> Category: {activePrompt.category}
            </span>
            <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
              {activePrompt.word}
            </div>
          </div>
        </PassPhoneCard>
      )}

      {!sync.isLiveRoom && phase === 'dealing' && !qmNeedsSoloPeek && currentDealingPlayer && (
        <PassPhoneCard
          mode="tap"
          playerName={currentDealingPlayer.name}
          stepBadge={`Artist ${dealIndex + 1} of ${dealOrder.length}`}
          markerColorId={currentDealingPlayer.colorId}
          title={`Pass to ${currentDealingPlayer.name}`}
          hint="1 Fake Artist is hidden among the group."
          revealLabel={`Reveal ${currentDealingPlayer.name}’s Role`}
          doneLabel={
            dealIndex + 1 < dealOrder.length
              ? `Hide & Pass to ${dealOrder[dealIndex + 1].name}`
              : 'Hide & Start Drawing'
          }
          onDone={advanceDeal}
          resetKey={`fa-deal-${roundNumber}-${dealIndex}`}
        >
          <div className="text-center py-2 space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-extrabold text-[#525B6E]">
              Category: <span className="text-[#1F2430]">{activePrompt.category}</span>
            </div>

            {currentDealingPlayer.id === fakeArtistId ? (
              <div className="space-y-1.5">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-[#FEF2F2] border-2 border-[#DC2626] flex items-center justify-center font-display text-3xl font-extrabold text-[#DC2626]">
                  X
                </div>
                <div className="font-display text-2xl font-extrabold text-[#B91C1C]">
                  YOU ARE THE FAKE ARTIST!
                </div>
                <p className="text-xs text-[#525B6E]">Blend in and deduce the secret word!</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-[#ECFDF5] border-2 border-[#059669] flex items-center justify-center text-[#047857]">
                  <PenTool className="w-6 h-6" />
                </div>
                <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                  {activePrompt.word}
                </div>
                <p className="text-xs text-[#525B6E]">Real Artist — prove it in 2 subtle strokes.</p>
              </div>
            )}

            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#E5DFD3] text-xs font-bold text-[#1F2430]">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: getMarkerColor(currentDealingPlayer.colorId).hex }}
              />
              {getMarkerColor(currentDealingPlayer.colorId).name} marker
            </div>
          </div>
        </PassPhoneCard>
      )}

      {/* ==================== STEP 3: 2-ROUND ONE-STROKE DRAWING ==================== */}
      {viewPhase === 'drawing' && currentStrokePlayer && (
        <StageCard
          eyebrow={`Category · Stroke Round ${viewStrokeRound} of 2`}
          title={viewCategory}
          accentColor={getMarkerColor(currentStrokePlayer.colorId).hex}
          padding="compact"
        >
          <div className="space-y-4">
            <div
              className="rounded-2xl border-2 p-4 text-center space-y-2"
              style={{
                backgroundColor: getMarkerColor(currentStrokePlayer.colorId).softBg,
                borderColor: getMarkerColor(currentStrokePlayer.colorId).hex,
              }}
            >
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                {isMyTurnToDraw ? 'Your Turn at the Whiteboard' : 'Up to Draw Now'}
              </div>
              <div className="flex items-center justify-center gap-2">
                <span
                  className="w-4 h-4 rounded-full border-2 border-white shadow-xs"
                  style={{ backgroundColor: getMarkerColor(currentStrokePlayer.colorId).hex }}
                />
                <span className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                  {currentStrokePlayer.name}
                </span>
              </div>
              <p className="text-xs font-semibold text-[#525B6E]">
                1 continuous line in {getMarkerColor(currentStrokePlayer.colorId).name}.
              </p>

              {(sync.isHost || isMyTurnToDraw) && (
                <div className="pt-2">
                  <PrimaryButton
                    fullWidth
                    size="lg"
                    accentColor={getMarkerColor(currentStrokePlayer.colorId).buttonBg}
                    icon={<CheckCircle2 className="w-4 h-4" />}
                    onClick={() => {
                      if (sync.isGuest) {
                        sync.sendAction('advance-stroke');
                        playClick(soundEnabled);
                      } else {
                        advanceStroke();
                      }
                    }}
                  >
                    {viewStrokeRound === 2 && viewStrokeTurnIndex === viewDealOrder.length - 1
                      ? 'Finish Drawing → Vote'
                      : 'Stroke Done → Next Artist'}
                  </PrimaryButton>
                </div>
              )}
            </div>

            {/* Compact Artist Queue */}
            <div className="flex flex-wrap justify-center gap-1.5">
              {viewDealOrder.map((a, i) => {
                const col = getMarkerColor(a.colorId);
                const doneThisRound = i < viewStrokeTurnIndex;
                const active = i === viewStrokeTurnIndex;
                return (
                  <span
                    key={a.id}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                      active
                        ? 'shadow-2xs'
                        : doneThisRound
                          ? 'opacity-60 bg-[#FAF7F2] border-[#E5DFD3]'
                          : 'bg-white border-[#E5DFD3]'
                    }`}
                    style={
                      active
                        ? { backgroundColor: col.softBg, borderColor: col.hex, color: col.softText }
                        : undefined
                    }
                  >
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: col.hex }} />
                    {a.name}
                    {doneThisRound && ' ✓'}
                  </span>
                );
              })}
            </div>

            {sync.isHost && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setPhase('voting');
                    playClick(soundEnabled);
                  }}
                  className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
                >
                  Skip to Voting
                </button>
              </div>
            )}
          </div>
        </StageCard>
      )}

      {/* ==================== STEP 4: 3-2-1 VOTE ==================== */}
      {viewPhase === 'voting' && (
        <StageCard
          eyebrow="Gallery Accusation"
          title="Who Is the Fake Artist?"
          hint={
            sync.isHost
              ? 'Point on 3-2-1, then tap who got the most votes.'
              : 'Point on 3-2-1 — Host records the vote.'
          }
          accentColor="#DC2626"
          padding="compact"
        >
          <div className="space-y-3.5">
            {viewVoteCountdown !== null && (
              <div className="text-center">
                <span className="inline-block px-6 py-2.5 rounded-2xl font-display text-2xl font-extrabold text-white bg-[#DC2626] shadow-sm">
                  {viewVoteCountdown === 0 ? 'POINT NOW!!' : `${viewVoteCountdown}…`}
                </span>
              </div>
            )}

            {sync.isHost && (
              <>
                <PrimaryButton
                  fullWidth
                  tone="ink"
                  icon={<Vote className="w-4 h-4" />}
                  onClick={() => setVoteCountdown(3)}
                >
                  Start 3… 2… 1… POINT!
                </PrimaryButton>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {dealOrder.map((p) => {
                    const col = getMarkerColor(p.colorId);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleVoteSelection(p.id)}
                        className="flex items-center justify-center gap-2 p-3 rounded-xl border-2 bg-white hover:bg-[#FEF2F2] hover:border-[#DC2626] transition font-extrabold text-sm text-[#1F2430]"
                        style={{ borderColor: col.borderHex }}
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: col.hex }}
                        />
                        <span className="truncate">{p.name}</span>
                      </button>
                    );
                  })}
                </div>

                <SecondaryButton
                  fullWidth
                  variant="warm"
                  size="sm"
                  onClick={() => handleVoteSelection('tie')}
                >
                  Votes Tied (Fake Artist Escapes +2)
                </SecondaryButton>
              </>
            )}
          </div>
        </StageCard>
      )}

      {/* ==================== STEP 5A: FINAL GUESS REDEMPTION ==================== */}
      {viewPhase === 'final-guess' && (
        <StageCard
          eyebrow="Caught Red-Handed!"
          title={`${viewCaughtFakeName} Was the Fake Artist!`}
          hint={`One final guess at the "${viewCategory}" secret word to steal the round.`}
          accentColor="#D97706"
          padding="compact"
        >
          <div className="space-y-3.5">
            {sync.isLiveRoom && myPrivate?.role === 'fake' ? (
              <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 text-xs font-bold text-[#991B1B] text-center">
                Say your final guess aloud!
              </div>
            ) : (
              (!sync.isLiveRoom || (myPrivate && myPrivate.role !== 'fake' && myPrivate.word)) && (
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 text-center">
                  <details>
                    <summary className="cursor-pointer text-xs font-extrabold text-[#1D4ED8] inline-flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" /> Confirm Secret Word
                    </summary>
                    <div className="font-display text-2xl font-extrabold text-[#1F2430] mt-1.5">
                      {sync.isLiveRoom ? myPrivate?.word : activePrompt.word}
                    </div>
                  </details>
                </div>
              )
            )}

            {sync.isHost && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <PrimaryButton
                  fullWidth
                  tone="coral"
                  icon={<AlertTriangle className="w-4 h-4" />}
                  onClick={() => handleFinalGuessResolution(true)}
                >
                  Guessed Right! (Fake{viewQmName ? ' & Host' : ''} +2)
                </PrimaryButton>
                <PrimaryButton
                  fullWidth
                  tone="emerald"
                  icon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={() => handleFinalGuessResolution(false)}
                >
                  Missed! (Real Artists +1)
                </PrimaryButton>
              </div>
            )}
          </div>
        </StageCard>
      )}

      {/* ==================== STEP 5B: ROUND OVER ==================== */}
      {viewPhase === 'round-over' && viewRoundSummary && (
        <RoundEndCard
          eyebrow={`Round ${viewRoundNumber} Result`}
          title={viewRoundSummary.headline}
          detail={viewRoundSummary.detail}
          tone={viewRoundSummary.winners === 'artists' ? 'emerald' : 'coral'}
          hideHallOfFame
          icon={
            viewRoundSummary.winners === 'artists' ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <ShieldAlert className="w-5 h-5" />
            )
          }
          primaryAction={
            sync.isHost
              ? {
                  label: 'Next Round',
                  onClick: startNextRound,
                  icon: <Users className="w-4 h-4" />,
                }
              : undefined
          }
          secondaryAction={
            sync.isHost
              ? {
                  label: 'Reset Match',
                  onClick: resetMatch,
                  icon: <RefreshCw className="w-4 h-4" />,
                }
              : undefined
          }
          waitingMessage={
            !sync.isHost ? 'Waiting for Host to start the next round…' : undefined
          }
        >
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#E5DFD3] text-[#1F2430]">
              Word: {viewRevealedWord} ({viewCategory})
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]">
              Fake: {viewRevealedFakeName}
            </span>
            {viewAccusedName && (
              <span className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#E5DFD3] text-[#525B6E]">
                Accused: {viewAccusedName}
              </span>
            )}
          </div>
        </RoundEndCard>
      )}
    </div>
  );
};

export default FakeArtistCompanion;
