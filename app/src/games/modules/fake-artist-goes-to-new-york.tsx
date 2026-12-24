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
  Radio,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Vote,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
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
  /** Populated ONLY once Fake Artist is caught in 'final-guess' or 'round-over' */
  caughtFakeName: string | null;
  /** Strictly null until phase === 'round-over'! */
  revealedWord: string | null;
  /** Strictly null until phase === 'round-over'! */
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
): FakeArtistPrompt {
  const pool =
    categoryFilter === 'All'
      ? FAKE_ARTIST_WORDS
      : FAKE_ARTIST_WORDS.filter((w) => w.category === categoryFilter);
  const fresh = pool.filter((w) => !usedIds.has(w.id));
  const candidates = fresh.length > 0 ? fresh : pool;
  return candidates[Math.floor(Math.random() * candidates.length)] ?? FAKE_ARTIST_WORDS[0];
}

const FakeArtistCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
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
  const [activePrompt, setActivePrompt] = useState<FakeArtistPrompt>(() =>
    pickRandomPrompt('All', new Set())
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

  // Live phone local privacy toggle for own role card (defaults hidden on each new round to prevent shoulder-peeking!)
  const [myCardRevealed, setMyCardRevealed] = useState<boolean>(false);

  // Auto-populate artist roster from connected sync.members when Hosting a Live Table!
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

  // Host publishes Live Room public state + strictly private per-member role cards!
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
      dealOrder: dealOrder.map((d) => ({ id: d.id, name: d.name, colorId: d.colorId, points: d.points })),
      strokeRound,
      strokeTurnIndex,
      voteCountdown,
      caughtFakeName: isFinalGuess || isRevealed ? (fakePlayer?.name ?? null) : null,
      // STRICT ZERO-LEAK: secretWord & fakeArtistName are ONLY published once round-over!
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
          // NEVER include word for the Fake Artist!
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

  // Allow active Guest artist to tap "Stroke Done" right from their own phone!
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
      promptToUse = pickRandomPrompt(categoryFilter, usedPromptIds);
      setUsedPromptIds((prev) => {
        const next = new Set(prev);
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
    // ZERO PHONE PASSING in Live Room: jump straight to 'drawing' while each phone gets its private card!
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
        `Vote Tied — ${fakePlayer?.name ?? 'Fake Artist'} Escapes!`,
        `A tie spares the Fake Artist! ${fakePlayer?.name ?? 'Fake Artist'}${
          currentQm ? ` & QM ${currentQm.name}` : ''
        } score +2 points!`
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
        `Wrong Accusation! ${innocent?.name ?? 'Innocent Artist'} Was Real!`,
        `${fakePlayer?.name ?? 'The Fake Artist'} blended right in and scores +2 points${
          currentQm ? ` alongside QM ${currentQm.name}` : ''
        }!`
      );
    }
  };

  const handleFinalGuessResolution = (guessedCorrectly: boolean) => {
    const fakePlayer = dealOrder.find((p) => p.id === fakeArtistId);
    if (guessedCorrectly) {
      awardRoundWinners(
        'fake',
        `HEIST COMPLETE! ${fakePlayer?.name ?? 'Fake Artist'} Guessed “${activePrompt.word}”!`,
        `Even after getting caught, the Fake Artist nailed the word! +2 points to ${
          fakePlayer?.name ?? 'Fake Artist'
        }${currentQm ? ` & QM ${currentQm.name}` : ''}!`
      );
    } else {
      awardRoundWinners(
        'artists',
        `REAL ARTISTS WIN! Fake Artist Caught & Stumped!`,
        `Every Real Artist earns +1 point! The secret word was “${activePrompt.word}”.`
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

  if (sync.isGuest && !ps) {
    return (
      <div className="cardstock-card rounded-3xl p-8 text-center space-y-2">
        <Radio className="w-8 h-8 text-[#DC2626] mx-auto animate-pulse" />
        <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
          Syncing Fake Artist Gallery…
        </h3>
        <p className="text-sm text-[#525B6E]">
          Connected to Live Table <span className="font-mono font-bold">{sync.roomCode}</span>. Waiting for Host to deal roles!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* LIVE ROOM PRIVATE ROLE CARD (Displayed strictly from sync.myPrivate on EVERY phone, including Host!) */}
      {sync.isLiveRoom && myPrivate && viewPhase !== 'setup' && viewPhase !== 'round-over' && (
        <div
          className={`cardstock-card rounded-3xl overflow-hidden border-2 ${
            myPrivate.role === 'fake'
              ? 'border-[#DC2626] bg-[#FEF2F2]/60'
              : myPrivate.role === 'qm'
                ? 'border-[#D97706] bg-[#FFFBEB]/60'
                : 'border-[#059669] bg-[#ECFDF5]/60'
          }`}
        >
          <div className="px-4 py-3 bg-white/90 border-b border-[#E5DFD3] flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#1F2430]">
              <Radio className="w-3.5 h-3.5 text-[#DC2626]" />
              Your Private Role Card ({sync.me?.name})
            </span>
            <button
              type="button"
              onClick={() => {
                setMyCardRevealed((r) => !r);
                playClick(soundEnabled);
              }}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold bg-[#FAF7F2] border border-[#D3C9B8] text-[#1F2430] hover:bg-[#EAE1D3]"
            >
              {myCardRevealed ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" /> Hide Screen
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" /> Peek My Role
                </>
              )}
            </button>
          </div>

          <div className="p-5 text-center">
            {!myCardRevealed ? (
              <p className="text-xs font-bold text-[#525B6E] py-2">
                Role hidden to prevent shoulder-peeking. Tap <strong>Peek My Role</strong> anytime!
              </p>
            ) : myPrivate.role === 'fake' ? (
              <div className="space-y-1.5">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-[#FEF2F2] border-2 border-[#DC2626] flex items-center justify-center font-display text-3xl font-extrabold text-[#DC2626]">
                  X
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#B91C1C]">
                  YOU ARE THE FAKE ARTIST!
                </div>
                <p className="text-xs sm:text-sm text-[#525B6E] max-w-md mx-auto">
                  Category: <strong>{myPrivate.category}</strong>. Watch the strokes carefully, blend in, and deduce the word!
                </p>
              </div>
            ) : myPrivate.role === 'qm' ? (
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FEF3C7] text-[#92400E]">
                  <Crown className="w-3.5 h-3.5" /> Question Master
                </span>
                <div className="font-display text-3xl font-extrabold text-[#1F2430]">
                  {myPrivate.word}
                </div>
                <p className="text-xs text-[#525B6E]">
                  Category: <strong>{myPrivate.category}</strong>. Root for the Fake Artist — you both score +2 if they survive or guess it!
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#ECFDF5] text-[#065F46]">
                  <PenTool className="w-3.5 h-3.5" /> Real Artist • {myPrivate.category}
                </span>
                <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                  {myPrivate.word}
                </div>
                <p className="text-xs text-[#525B6E]">
                  Prove you know the word with 2 clever strokes without giving it away to the Fake Artist!
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top Scoreboard & Mode Bar */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
              Round {viewRoundNumber} • Race to 5 pts
            </span>
            <span className="text-xs font-semibold text-[#525B6E]">
              {viewRoster.length} Players {sync.isLiveRoom ? `(Room ${sync.roomCode})` : ''}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openScorekeeper}
              className="text-xs font-bold text-[#1D4ED8] hover:underline"
            >
              Global Scorekeeper
            </button>
            {sync.isHost && (
              <button
                type="button"
                onClick={resetMatch}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset Scores
              </button>
            )}
          </div>
        </div>

        {/* First-to-5 Artist Score Pills */}
        <div className="flex flex-wrap gap-2">
          {viewRoster.map((p) => {
            const col = getMarkerColor(p.colorId);
            const isQm = viewQmId === p.id;
            return (
              <div
                key={p.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border bg-white text-xs font-bold text-[#1F2430]"
                style={{ borderColor: col.borderHex }}
              >
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: col.hex }}
                  title={`${col.name} marker`}
                />
                <span>{p.name}</span>
                {isQm && (
                  <span className="px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[10px] font-extrabold">
                    QM
                  </span>
                )}
                <span className="font-display text-sm font-extrabold text-[#DC2626] tabular-nums">
                  {p.points}/5
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Match Winner Celebration */}
      {viewGameWinner && viewPhase === 'round-over' && (
        <div className="rounded-2xl bg-[#FEF2F2] border-2 border-[#DC2626] p-5 text-center shadow-sm">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-[#991B1B] mb-1">
            <Trophy className="w-4 h-4" />
            New York Gallery Champion!
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
            {viewGameWinner.name} Reaches {viewGameWinner.points} Points &amp; Wins!
          </h3>
          {sync.isHost && (
            <button
              type="button"
              onClick={resetMatch}
              className="mt-3 inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-extrabold text-sm text-white bg-[#B91C1C] hover:bg-[#991B1B] transition"
            >
              <RefreshCw className="w-4 h-4" />
              Play a Fresh Match
            </button>
          )}
        </div>
      )}

      {/* PHASE 1: SETUP & ROSTER */}
      {viewPhase === 'setup' && (
        sync.isGuest ? (
          <div className="cardstock-card rounded-3xl p-8 text-center space-y-3">
            <Palette className="w-10 h-10 text-[#DC2626] mx-auto" />
            <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
              Grab Your Colored Marker!
            </h3>
            <p className="text-sm text-[#525B6E] max-w-md mx-auto">
              Waiting for Host to deal Round {viewRoundNumber} secretly to all {viewRoster.length} phones — zero phone passing!
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="cardstock-card rounded-2xl p-5 space-y-5">
              {sync.isLiveRoom && (
                <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3.5 text-xs font-bold text-[#065F46] flex items-center gap-2">
                  <Radio className="w-4 h-4 shrink-0" />
                  Live Multi-Phone Mode active! Roles &amp; Secret Words deal privately to all {sync.members.length} connected phones simultaneously — even you play fairly!
                </div>
              )}

              {/* Role Mode Selector */}
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
                  Question Master Mode
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRoleMode('auto-qm');
                      playClick(soundEnabled);
                    }}
                    className={`p-3.5 rounded-xl border-2 text-left transition ${
                      roleMode === 'auto-qm'
                        ? 'bg-[#FEF2F2] border-[#DC2626]'
                        : 'bg-[#FAF7F2] border-[#E5DFD3] hover:bg-white'
                    }`}
                  >
                    <div className="font-extrabold text-sm text-[#1F2430]">
                      Auto-QM (Everyone Draws!)
                    </div>
                    <p className="text-xs text-[#525B6E] mt-0.5">
                      App secretly picks the word &amp; Fake Artist so every single player gets a marker!
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleMode('classic-qm');
                      playClick(soundEnabled);
                    }}
                    className={`p-3.5 rounded-xl border-2 text-left transition ${
                      roleMode === 'classic-qm'
                        ? 'bg-[#FEF2F2] border-[#DC2626]'
                        : 'bg-[#FAF7F2] border-[#E5DFD3] hover:bg-white'
                    }`}
                  >
                    <div className="font-extrabold text-sm text-[#1F2430]">
                      Classic Question Master ({roster[qmIndex % roster.length]?.name ?? 'QM'})
                    </div>
                    <p className="text-xs text-[#525B6E] mt-0.5">
                      1 rotating QM picks/enters the word and teams up with the Fake Artist (+2 pts each!).
                    </p>
                  </button>
                </div>
              </div>

              {/* Category Deck Picker OR Classic QM Custom Word */}
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
                  Drawing Word Category ({FAKE_ARTIST_WORDS.length} Curated Words)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {['All', ...FAKE_ARTIST_CATEGORIES].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setCategoryFilter(cat);
                        playClick(soundEnabled);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                        categoryFilter === cat
                          ? 'bg-[#1F2430] text-white border-[#1F2430]'
                          : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {roleMode === 'classic-qm' && (
                  <div className="mt-4 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#92400E]">
                      <Crown className="w-4 h-4 text-[#D97706]" />
                      Optional: {currentQm?.name} Can Type a Custom Category &amp; Secret Word (leave blank for random)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={customCategory}
                        onChange={(e) => setCustomCategory(e.target.value)}
                        placeholder="Custom Category (e.g. Movie)"
                        className="px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
                      />
                      <div className="relative flex items-center">
                        <input
                          type={showCustomWord ? 'text' : 'password'}
                          value={customWord}
                          onChange={(e) => setCustomWord(e.target.value)}
                          placeholder="Secret Word (hidden from bystanders)"
                          className="w-full px-3 py-2 pr-16 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCustomWord((v) => !v)}
                          className="absolute right-2 px-2 py-1 rounded-lg text-[11px] font-bold bg-[#FAF7F2] border border-[#D3C9B8] text-[#1F2430] hover:bg-[#EAE1D3]"
                        >
                          {showCustomWord ? 'Hide' : 'Show'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Artist Roster & Unique Marker Colors */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] flex items-center gap-1.5">
                    <Palette className="w-4 h-4 text-[#DC2626]" />
                    {sync.isLiveRoom
                      ? 'Connected Live Table Artists (Synced automatically)'
                      : 'Artists & Unique Dry-Erase Marker Colors (Tap dot to change color)'}
                  </p>
                  <span className="text-xs font-bold text-[#525B6E]">5–12 players ideal</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                  {roster.map((p) => {
                    const col = getMarkerColor(p.colorId);
                    const isQm = currentQm?.id === p.id;
                    return (
                      <div
                        key={p.id}
                        className="flex items-center gap-2 p-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3]"
                      >
                        <button
                          type="button"
                          onClick={() => !sync.isLiveRoom && cycleArtistColor(p.id)}
                          className="w-7 h-7 rounded-full shrink-0 border-2 border-white shadow-sm transition hover:scale-105"
                          style={{ backgroundColor: col.hex }}
                          title={`Marker: ${col.name}`}
                          aria-label={`Change marker color for ${p.name}`}
                        />
                        {sync.isLiveRoom ? (
                          <span className="flex-1 text-sm font-bold text-[#1F2430] truncate px-1">
                            {p.name}
                          </span>
                        ) : (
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
                            className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
                          />
                        )}
                        <span className="text-[10px] font-bold text-[#525B6E] hidden sm:inline">
                          {isQm ? 'QM' : col.name.split(' ')[0]}
                        </span>
                        {!sync.isLiveRoom && roster.length > 4 && (
                          <button
                            type="button"
                            onClick={() => removeArtist(p.id)}
                            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#BE123C] hover:bg-white transition"
                            title="Remove artist"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {!sync.isLiveRoom && roster.length < 12 && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newPlayerName}
                      onChange={(e) => setNewPlayerName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') addArtist();
                      }}
                      placeholder="Add another artist (up to 12)…"
                      className="flex-1 px-3.5 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
                    />
                    <button
                      type="button"
                      onClick={addArtist}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs text-white bg-[#1F2430] hover:bg-[#11151D] transition"
                    >
                      <Plus className="w-4 h-4" />
                      Add
                    </button>
                  </div>
                )}
              </div>

              {drawingArtists.length < minArtistsRequired && (
                <p className="text-xs font-bold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2 text-center">
                  Need at least {minArtistsRequired} drawing artists to start — add another player or switch to Auto-QM!
                </p>
              )}

              <button
                type="button"
                disabled={drawingArtists.length < minArtistsRequired}
                onClick={startDealingRound}
                className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl font-extrabold text-base text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:bg-[#94A3B8] shadow-md transition"
              >
                <Sparkles className="w-5 h-5" />
                {sync.isLiveRoom
                  ? `Deal Secret Roles to ${drawingArtists.length} Connected Phones`
                  : `Deal Secret Roles to ${drawingArtists.length} Artists`}
              </button>
            </div>
          </div>
        )
      )}

      {/* PHASE 2: SOLO MODE PASS-THE-PHONE PRIVACY CURTAIN ROLE DEALER */}
      {!sync.isLiveRoom && phase === 'dealing' && qmNeedsSoloPeek && currentQm && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#92400E]">
              Question Master Brief (Before Artist 1)
            </span>
            <span className="text-xs font-bold text-[#525B6E]">
              Announce ONLY the Category aloud!
            </span>
          </div>

          <PrivacyCurtain
            mode="tap"
            playerName={currentQm.name}
            markerColorId={currentQm.colorId}
            title={`Hand Phone to Question Master: ${currentQm.name}`}
            subtitle="Peek privately at this round’s Category and Secret Word so you can announce the Category and verify the Fake Artist’s guess!"
            revealLabel={`Reveal Secret Word for QM ${currentQm.name}`}
            doneLabel={`Hide & Pass to ${dealOrder[0]?.name ?? 'Artist 1'}`}
            onDone={() => {
              playClick(soundEnabled);
              setQmNeedsSoloPeek(false);
            }}
            resetKey={`fa-qm-${roundNumber}`}
          >
            <div className="text-center py-2 min-h-[220px] flex flex-col items-center justify-center">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] text-xs font-extrabold uppercase tracking-wider mb-3">
                <Crown className="w-3.5 h-3.5" /> Question Master • Category: {activePrompt.category}
              </span>
              <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                {activePrompt.word}
              </div>
              <p className="text-xs sm:text-sm text-[#525B6E] max-w-sm mx-auto mt-2">
                Announce ONLY <strong>“{activePrompt.category}”</strong> aloud! You team up with the hidden Fake Artist for +2 points each if they survive or guess the word!
              </p>
            </div>
          </PrivacyCurtain>
        </div>
      )}

      {!sync.isLiveRoom && phase === 'dealing' && !qmNeedsSoloPeek && currentDealingPlayer && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
              Dealing Artist {dealIndex + 1} of {dealOrder.length}
            </span>
            <span className="text-xs font-bold text-[#991B1B]">
              1 Fake Artist is hidden among {dealOrder.length} cards
            </span>
          </div>

          <PrivacyCurtain
            mode="tap"
            playerName={currentDealingPlayer.name}
            markerColorId={currentDealingPlayer.colorId}
            title={`Hand Phone to ${currentDealingPlayer.name}`}
            subtitle="Make sure nobody else can see the screen! Tap below to view your secret gallery assignment."
            revealLabel={`Reveal ${currentDealingPlayer.name}’s Role`}
            doneLabel={
              dealIndex + 1 < dealOrder.length
                ? `Hide & Pass to ${dealOrder[dealIndex + 1].name}`
                : 'Hide & Start Drawing!'
            }
            onDone={advanceDeal}
            resetKey={`fa-deal-${roundNumber}-${dealIndex}`}
          >
            <div className="text-center py-2 min-h-[220px] flex flex-col items-center justify-center">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-3">
                Category: <span className="text-[#1F2430]">{activePrompt.category}</span>
              </div>

              {currentDealingPlayer.id === fakeArtistId ? (
                <div className="space-y-2">
                  <div className="mx-auto w-16 h-16 rounded-2xl bg-[#FEF2F2] border-2 border-[#DC2626] flex items-center justify-center font-display text-4xl font-extrabold text-[#DC2626]">
                    X
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#B91C1C]">
                    YOU ARE THE FAKE ARTIST!
                  </div>
                  <p className="text-xs sm:text-sm text-[#525B6E] max-w-sm mx-auto">
                    You only know the category ({activePrompt.category}). Watch the strokes, blend in, and figure out what they’re drawing!
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="mx-auto w-16 h-16 rounded-2xl bg-[#ECFDF5] border-2 border-[#059669] flex items-center justify-center text-[#047857]">
                    <PenTool className="w-8 h-8" />
                  </div>
                  <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                    {activePrompt.word}
                  </div>
                  <p className="text-xs sm:text-sm text-[#525B6E] max-w-sm mx-auto">
                    You are a Real Artist! Prove you know the word without making it too easy for the Fake Artist to guess.
                  </p>
                </div>
              )}

              <div className="mt-4 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E5DFD3] text-xs font-bold text-[#1F2430]">
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: getMarkerColor(currentDealingPlayer.colorId).hex }}
                />
                Use your {getMarkerColor(currentDealingPlayer.colorId).name} marker!
              </div>
            </div>
          </PrivacyCurtain>
        </div>
      )}

      {/* PHASE 3: 2-ROUND ONE-STROKE TURN TRACKER */}
      {viewPhase === 'drawing' && currentStrokePlayer && (
        <div className="cardstock-card rounded-3xl overflow-hidden">
          <div className="bg-[#FEF2F2] border-b border-[#FECACA] px-5 py-4 text-center">
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#991B1B]">
              Announced Category
            </span>
            <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
              {viewCategory}
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {/* Round 1 vs Round 2 Progress */}
            <div className="flex items-center justify-center gap-3">
              <span
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border ${
                  viewStrokeRound === 1
                    ? 'bg-[#DC2626] text-white border-[#DC2626]'
                    : 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                }`}
              >
                {viewStrokeRound === 1 ? '● Stroke Round 1 of 2' : '✓ Round 1 Done'}
              </span>
              <span
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border ${
                  viewStrokeRound === 2
                    ? 'bg-[#DC2626] text-white border-[#DC2626]'
                    : 'bg-[#FAF7F2] text-[#525B6E] border-[#E5DFD3]'
                }`}
              >
                Stroke Round 2 of 2
              </span>
            </div>

            {/* Active Artist Spotlight */}
            <div
              className="rounded-2xl border-2 p-5 text-center"
              style={{
                backgroundColor: getMarkerColor(currentStrokePlayer.colorId).softBg,
                borderColor: getMarkerColor(currentStrokePlayer.colorId).hex,
              }}
            >
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                {isMyTurnToDraw ? 'IT’S YOUR TURN AT THE WHITEBOARD!' : 'Up to the Whiteboard Now'}
              </div>
              <div className="mt-1 flex items-center justify-center gap-2.5">
                <span
                  className="w-5 h-5 rounded-full border-2 border-white shadow"
                  style={{ backgroundColor: getMarkerColor(currentStrokePlayer.colorId).hex }}
                />
                <span className="font-display text-3xl font-extrabold text-[#1F2430]">
                  {currentStrokePlayer.name}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-semibold text-[#525B6E] mt-2">
                Add <strong>ONE single continuous line</strong> in{' '}
                <strong>{getMarkerColor(currentStrokePlayer.colorId).name}</strong> without lifting your marker!
              </p>

              {(sync.isHost || isMyTurnToDraw) && (
                <button
                  type="button"
                  onClick={() => {
                    if (sync.isGuest) {
                      sync.sendAction('advance-stroke');
                      playClick(soundEnabled);
                    } else {
                      advanceStroke();
                    }
                  }}
                  className="mt-4 inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-extrabold text-sm text-white shadow-sm transition hover:brightness-95"
                  style={{ backgroundColor: getMarkerColor(currentStrokePlayer.colorId).buttonBg }}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {viewStrokeRound === 2 && viewStrokeTurnIndex === viewDealOrder.length - 1
                    ? 'Finish Drawing → Time to Vote!'
                    : 'Stroke Done → Next Artist'}
                </button>
              )}
            </div>

            {/* Artist Turn Queue Pills */}
            <div className="flex flex-wrap justify-center gap-2">
              {viewDealOrder.map((a, i) => {
                const col = getMarkerColor(a.colorId);
                const doneThisRound = i < viewStrokeTurnIndex;
                const active = i === viewStrokeTurnIndex;
                return (
                  <div
                    key={a.id}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      active
                        ? 'scale-105 shadow-sm'
                        : doneThisRound
                          ? 'opacity-65 bg-[#FAF7F2] border-[#E5DFD3]'
                          : 'bg-white border-[#E5DFD3]'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: col.softBg,
                            borderColor: col.hex,
                            color: col.softText,
                          }
                        : undefined
                    }
                  >
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: col.hex }} />
                    {a.name}
                    {doneThisRound && ' ✓'}
                  </div>
                );
              })}
            </div>

            {sync.isHost && (
              <div className="text-center pt-2 border-t border-[#E5DFD3]">
                <button
                  type="button"
                  onClick={() => {
                    setPhase('voting');
                    playClick(soundEnabled);
                  }}
                  className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
                >
                  Skip straight to Voting
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PHASE 4: 3-2-1 VOTE-OUT */}
      {viewPhase === 'voting' && (
        <div className="cardstock-card rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] mb-2">
              <Vote className="w-3.5 h-3.5" />
              Gallery Accusation
            </span>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
              Who Is the Fake Artist?
            </h3>
            <p className="text-sm text-[#525B6E] mt-1">
              Debate suspicious strokes, point simultaneously on 3-2-1, and {sync.isHost ? 'tap the accused player!' : 'Host will record the vote!'}
            </p>
          </div>

          {viewVoteCountdown !== null && (
            <div className="text-center">
              <span className="inline-block px-6 py-3 rounded-2xl font-display text-2xl font-extrabold text-white bg-[#DC2626] shadow-md">
                {viewVoteCountdown === 0 ? 'POINT NOW!!' : `${viewVoteCountdown}…`}
              </span>
            </div>
          )}

          {sync.isHost && (
            <>
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setVoteCountdown(3)}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl font-extrabold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] shadow-sm transition"
                >
                  Start 3… 2… 1… POINT! Countdown
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {dealOrder.map((p) => {
                  const col = getMarkerColor(p.colorId);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleVoteSelection(p.id)}
                      className="flex items-center justify-center gap-2 p-3.5 rounded-2xl border-2 bg-white hover:bg-[#FEF2F2] hover:border-[#DC2626] transition font-extrabold text-sm text-[#1F2430]"
                      style={{ borderColor: col.borderHex }}
                    >
                      <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: col.hex }} />
                      {p.name}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => handleVoteSelection('tie')}
                className="w-full py-3 rounded-xl font-bold text-xs text-[#525B6E] bg-[#FAF7F2] border border-[#D3C9B8] hover:bg-[#EAE1D3] transition"
              >
                Votes Tied (Official Rule: Fake Artist Escapes &amp; Scores +2!)
              </button>
            </>
          )}
        </div>
      )}

      {/* PHASE 5: FAKE ARTIST CAUGHT -> FINAL GUESS REDEMPTION! */}
      {viewPhase === 'final-guess' && (
        <div className="cardstock-card rounded-3xl p-6 text-center border-2 border-[#D97706] space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#FFFBEB] border-2 border-[#D97706] text-[#B45309] flex items-center justify-center">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FEF3C7] text-[#92400E]">
            CAUGHT RED-HANDED!
          </span>
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
            {viewCaughtFakeName} WAS the Fake Artist!
          </h3>
          <p className="text-sm text-[#525B6E] max-w-md mx-auto">
            <strong>Final Chance Redemption:</strong> {viewCaughtFakeName} gets{' '}
            <strong>ONE last guess</strong> at the Secret Word (Category:{' '}
            <strong>{viewCategory}</strong>) to steal the victory!
          </p>

          {/* ZERO-LEAK: Only show word confirmation if NOT the Fake Artist! */}
          {sync.isLiveRoom && myPrivate?.role === 'fake' ? (
            <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3.5 max-w-sm mx-auto text-xs font-bold text-[#991B1B]">
              You are the Fake Artist! State your final guess aloud and let the Real Artists confirm whether you nailed it!
            </div>
          ) : (
            (!sync.isLiveRoom || (myPrivate && myPrivate.role !== 'fake' && myPrivate.word)) && (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 max-w-sm mx-auto">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Secret Word Confirmation (Don’t say aloud until they guess!)
                </div>
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs font-extrabold text-[#1D4ED8] inline-flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" /> Tap to Confirm Secret Word
                  </summary>
                  <div className="font-display text-2xl font-extrabold text-[#1F2430] mt-2">
                    {sync.isLiveRoom ? myPrivate?.word : activePrompt.word}
                  </div>
                </details>
              </div>
            )
          )}

          {sync.isHost && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg mx-auto pt-2">
              <button
                type="button"
                onClick={() => handleFinalGuessResolution(true)}
                className="py-3.5 px-4 rounded-xl font-extrabold text-sm text-white bg-[#B91C1C] hover:bg-[#991B1B] shadow-sm transition"
              >
                They Guessed Right! (Fake{viewQmName ? ' & QM' : ''} +2)
              </button>
              <button
                type="button"
                onClick={() => handleFinalGuessResolution(false)}
                className="py-3.5 px-4 rounded-xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
              >
                They Missed! (Real Artists +1 Each)
              </button>
            </div>
          )}
        </div>
      )}

      {/* PHASE 6: ROUND OVER SUMMARY */}
      {viewPhase === 'round-over' && viewRoundSummary && (
        <div
          className={`cardstock-card rounded-3xl p-6 text-center border-2 space-y-4 ${
            viewRoundSummary.winners === 'artists' ? 'border-[#059669]' : 'border-[#DC2626]'
          }`}
        >
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${
              viewRoundSummary.winners === 'artists'
                ? 'bg-[#ECFDF5] text-[#065F46]'
                : 'bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            {viewRoundSummary.winners === 'artists' ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <ShieldAlert className="w-4 h-4" />
            )}
            Round {viewRoundNumber} Result
          </span>

          <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
            {viewRoundSummary.headline}
          </h3>
          <p className="text-sm text-[#525B6E] max-w-lg mx-auto">{viewRoundSummary.detail}</p>

          <div className="inline-flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-bold">
            <span className="text-[#525B6E]">
              Word: <strong className="text-[#1F2430]">{viewRevealedWord}</strong> ({viewCategory})
            </span>
            <span className="text-[#525B6E]">•</span>
            <span className="text-[#991B1B]">
              Fake Artist: <strong>{viewRevealedFakeName}</strong>
            </span>
            {viewAccusedName && (
              <>
                <span className="text-[#525B6E]">•</span>
                <span className="text-[#525B6E]">Accused: {viewAccusedName}</span>
              </>
            )}
          </div>

          {sync.isHost && (
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={startNextRound}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl font-extrabold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
              >
                <Users className="w-4 h-4" />
                Next Round (Fresh Word &amp; New Fake!)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default FakeArtistCompanion;
