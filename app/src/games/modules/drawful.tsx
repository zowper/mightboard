import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  Heart,
  Lock,
  Palette,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Send,
  Shuffle,
  Sparkles,
  Timer,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor, MARKER_COLORS } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import {
  DRAWFUL_CATEGORIES,
  DRAWFUL_PROMPTS,
  type DrawfulCategory,
  type DrawfulPrompt,
} from '../data/drawful';

type DrawfulPhase = 'prompts' | 'bluffs' | 'voting' | 'reveal';

interface DrawfulPlayer {
  id: string;
  name: string;
  colorId: MarkerColorId;
  linkedPlayerId?: string;
  score: number;
}

interface BluffItem {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  isTruth: boolean;
}

interface PublicOption {
  id: string;
  text: string;
  /** STRICTLY omitted until phase === 'reveal' */
  authorId?: string;
  authorName?: string;
  isTruth?: boolean;
  voterNames?: string[];
  likes?: number;
}

interface RevealScoreRow {
  playerId: string;
  playerName: string;
  colorId: MarkerColorId;
  truthPoints: number;
  artistPoints: number;
  bluffPoints: number;
  likesReceived: number;
  totalDelta: number;
}

interface DrawfulPublicState {
  round: number;
  phase: DrawfulPhase;
  roster: {
    id: string;
    name: string;
    colorId: MarkerColorId;
    score: number;
  }[];
  /** Sketch timer */
  timerSecondsLeft: number;
  timerRunning: boolean;
  /** Gallery progress */
  artistIndex: number;
  totalArtists: number;
  artistId: string | null;
  artistName: string;
  artistColorId: MarkerColorId;
  /** Phase 2: who has submitted a decoy title (no text leaked!) */
  submittedBlufferIds: string[];
  expectedBluffers: number;
  /** Phase 3 & 4: shuffled options (zero-leak during voting!) */
  options: PublicOption[];
  votedPlayerIds: string[];
  expectedVoters: number;
  /** Phase 4 ONLY */
  revealedRealPrompt: string | null;
  revealScoreRows: RevealScoreRow[] | null;
  pointsBanked: boolean;
  finishedArtistIds: string[];
}

interface DrawfulPrivateState {
  secretPrompt: string | null;
  mySubmittedBluff: string | null;
  myDecoyOptionId: string | null;
  myVotedOptionId: string | null;
  myLikedOptionId: string | null;
}

function shuffleArray<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildInitialRoster(players: GameCompanionProps['players']): DrawfulPlayer[] {
  if (players.length >= 3) {
    return players.slice(0, 12).map((p) => ({
      id: p.id,
      name: p.name,
      colorId: p.colorId,
      linkedPlayerId: p.id,
      score: 0,
    }));
  }
  if (players.length > 0) {
    const base: DrawfulPlayer[] = players.map((p) => ({
      id: p.id,
      name: p.name,
      colorId: p.colorId,
      linkedPlayerId: p.id,
      score: 0,
    }));
    const used = new Set(base.map((b) => b.colorId));
    while (base.length < 3) {
      const col =
        MARKER_COLORS.find((c) => !used.has(c.id)) ??
        MARKER_COLORS[base.length % MARKER_COLORS.length];
      used.add(col.id);
      base.push({
        id: `df-local-${base.length + 1}`,
        name: `Artist ${base.length + 1}`,
        colorId: col.id,
        score: 0,
      });
    }
    return base;
  }
  return [
    { id: 'df-local-1', name: 'Artist 1', colorId: 'coral', score: 0 },
    { id: 'df-local-2', name: 'Artist 2', colorId: 'cobalt', score: 0 },
    { id: 'df-local-3', name: 'Artist 3', colorId: 'emerald', score: 0 },
    { id: 'df-local-4', name: 'Artist 4', colorId: 'marigold', score: 0 },
  ];
}

const SKETCH_DURATION = 60;

const DrawfulModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  openTimer,
  soundEnabled,
}) => {
  const sync = useGameSync<DrawfulPublicState, DrawfulPrivateState>(game.id);

  // Deck & category
  const [categoryFilter, setCategoryFilter] = useState<'all' | DrawfulCategory>('all');
  const [deck, setDeck] = useState<DrawfulPrompt[]>(() => shuffleArray(DRAWFUL_PROMPTS));
  const [deckCursor, setDeckCursor] = useState(0);

  // Roster & round state
  const [roster, setRoster] = useState<DrawfulPlayer[]>(() => buildInitialRoster(players));
  const [newPlayerName, setNewPlayerName] = useState('');
  const [round, setRound] = useState(1);
  const [phase, setPhase] = useState<DrawfulPhase>('prompts');

  // Phase 1: Assigned private prompt per playerId
  const [assignedPrompts, setAssignedPrompts] = useState<Record<string, string>>({});
  const [peekPlayerIndex, setPeekPlayerIndex] = useState(0);
  const [peekedIds, setPeekedIds] = useState<string[]>([]);
  const [hostSelfRevealed, setHostSelfRevealed] = useState(false);

  // Phase 1: Built-in 60s sketch timer
  const [timerSecondsLeft, setTimerSecondsLeft] = useState(SKETCH_DURATION);
  const [timerRunning, setTimerRunning] = useState(false);

  // Phase 2..4: Gallery Spotlight state
  const [artistIndex, setArtistIndex] = useState(0);
  const [finishedArtistIds, setFinishedArtistIds] = useState<string[]>([]);
  const [bluffsByAuthor, setBluffsByAuthor] = useState<Record<string, string>>({});
  const [soloBluffAuthorId, setSoloBluffAuthorId] = useState('');
  const [soloBluffText, setSoloBluffText] = useState('');
  const [hostBluffText, setHostBluffText] = useState('');

  // Phase 3: Shuffled options & votes & likes
  const [shuffledOptions, setShuffledOptions] = useState<BluffItem[]>([]);
  const [votesByPlayer, setVotesByPlayer] = useState<Record<string, string>>({});
  const [likesByPlayer, setLikesByPlayer] = useState<Record<string, string>>({});
  const [soloActiveVoterId, setSoloActiveVoterId] = useState('');

  // Phase 4: Banked flag
  const [pointsBanked, setPointsBanked] = useState(false);

  // Guest local UI states
  const [guestPromptVisible, setGuestPromptVisible] = useState(false);
  const [guestBluffInput, setGuestBluffInput] = useState('');
  const [guestBluffSent, setGuestBluffSent] = useState(false);

  const prevSecondRef = useRef<number>(SKETCH_DURATION);

  const filteredDeck = useMemo(() => {
    if (categoryFilter === 'all') return deck;
    const sub = deck.filter((p) => p.category === categoryFilter);
    return sub.length > 0 ? sub : deck;
  }, [deck, categoryFilter]);

  // Sync live room members into roster when hosting
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost || sync.members.length === 0) return;
    setRoster((prev) => {
      const oldMap = new Map(prev.map((p) => [p.id, p]));
      return sync.members.slice(0, 12).map((m) => {
        const old = oldMap.get(m.id);
        return {
          id: m.id,
          name: m.name,
          colorId: m.colorId,
          linkedPlayerId: players.find((p) => p.id === m.id || p.name === m.name)?.id,
          score: old?.score ?? 0,
        };
      });
    });
  }, [sync.isLiveRoom, sync.isHost, sync.members, players]);

  // Ensure every player in roster has a unique prompt assigned
  useEffect(() => {
    if (sync.isGuest) return;
    const missing = roster.filter((p) => !assignedPrompts[p.id]);
    if (missing.length === 0) return;

    const usedPrompts = new Set(Object.values(assignedPrompts));
    const additions: Record<string, string> = {};
    let cursor = deckCursor;

    missing.forEach((p) => {
      let picked = filteredDeck[cursor % filteredDeck.length].prompt;
      let tries = 0;
      while (usedPrompts.has(picked) && tries < filteredDeck.length) {
        cursor += 1;
        picked = filteredDeck[cursor % filteredDeck.length].prompt;
        tries += 1;
      }
      usedPrompts.add(picked);
      additions[p.id] = picked;
      cursor += 1;
    });

    setAssignedPrompts((prev) => ({ ...prev, ...additions }));
    setDeckCursor(cursor);
  }, [roster, assignedPrompts, filteredDeck, deckCursor, sync.isGuest]);

  // Built-in 60s sketch countdown effect
  useEffect(() => {
    if (!timerRunning || sync.isGuest) return;
    const interval = window.setInterval(() => {
      setTimerSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playBuzzer(soundEnabled);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning, soundEnabled, sync.isGuest]);

  // Urgent tick sounds during final 10 seconds
  useEffect(() => {
    if (!timerRunning || sync.isGuest) return;
    if (timerSecondsLeft !== prevSecondRef.current) {
      prevSecondRef.current = timerSecondsLeft;
      if (timerSecondsLeft > 0 && timerSecondsLeft <= 10) {
        playTick(true, soundEnabled);
      }
    }
  }, [timerSecondsLeft, timerRunning, soundEnabled, sync.isGuest]);

  const currentArtist = roster[artistIndex % Math.max(1, roster.length)] ?? roster[0];
  const nonArtists = useMemo(
    () => (currentArtist ? roster.filter((p) => p.id !== currentArtist.id) : []),
    [roster, currentArtist]
  );

  // Calculate reveal scoring rows
  const revealScoreRows = useMemo((): RevealScoreRow[] => {
    if (!currentArtist || shuffledOptions.length === 0) return [];
    const truthOption = shuffledOptions.find((o) => o.isTruth);

    let correctGuessersCount = 0;
    const fooledByAuthor: Record<string, number> = {};
    const likesByAuthor: Record<string, number> = {};

    Object.entries(votesByPlayer).forEach(([voterId, optionId]) => {
      if (voterId === currentArtist.id) return;
      const opt = shuffledOptions.find((o) => o.id === optionId);
      if (!opt) return;
      if (opt.isTruth) {
        correctGuessersCount += 1;
      } else if (opt.authorId && opt.authorId !== voterId) {
        fooledByAuthor[opt.authorId] = (fooledByAuthor[opt.authorId] ?? 0) + 1;
      }
    });

    Object.values(likesByPlayer).forEach((optionId) => {
      const opt = shuffledOptions.find((o) => o.id === optionId);
      if (!opt) return;
      const recipientId = opt.isTruth ? currentArtist.id : opt.authorId;
      if (recipientId) {
        likesByAuthor[recipientId] = (likesByAuthor[recipientId] ?? 0) + 1;
      }
    });

    return roster.map((p) => {
      const isArtist = p.id === currentArtist.id;
      const votedTruth =
        !isArtist && Boolean(truthOption && votesByPlayer[p.id] === truthOption.id);
      const truthPoints = votedTruth ? 1000 : 0;
      const artistPoints = isArtist ? correctGuessersCount * 500 : 0;
      const bluffPoints = !isArtist ? (fooledByAuthor[p.id] ?? 0) * 500 : 0;
      const likesReceived = likesByAuthor[p.id] ?? 0;
      return {
        playerId: p.id,
        playerName: p.name,
        colorId: p.colorId,
        truthPoints,
        artistPoints,
        bluffPoints,
        likesReceived,
        totalDelta: truthPoints + artistPoints + bluffPoints,
      };
    });
  }, [currentArtist, shuffledOptions, votesByPlayer, likesByPlayer, roster]);

  // Host receives Guest actions (submit-bluff, cast-vote, toggle-like)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      const data = (payload ?? {}) as Record<string, unknown>;
      if (type === 'submit-bluff' && phase === 'bluffs') {
        if (currentArtist && from.id === currentArtist.id) return;
        const text = String(data.text ?? '').trim();
        if (!text) return;
        setBluffsByAuthor((prev) => ({ ...prev, [from.id]: text }));
        playClick(soundEnabled);
      } else if (type === 'cast-vote' && phase === 'voting') {
        if (currentArtist && from.id === currentArtist.id) return;
        const optionId = String(data.optionId ?? '');
        const target = shuffledOptions.find((o) => o.id === optionId);
        if (!target) return;
        // Players cannot vote for their own decoy!
        if (!target.isTruth && target.authorId === from.id) return;
        setVotesByPlayer((prev) => ({ ...prev, [from.id]: optionId }));
        playClick(soundEnabled);
      } else if (type === 'toggle-like' && (phase === 'voting' || phase === 'reveal')) {
        const optionId = String(data.optionId ?? '');
        if (!optionId) return;
        setLikesByPlayer((prev) => {
          if (prev[from.id] === optionId) {
            const next = { ...prev };
            delete next[from.id];
            return next;
          }
          return { ...prev, [from.id]: optionId };
        });
        playClick(soundEnabled);
      }
    });
  }, [sync, phase, currentArtist, shuffledOptions, soundEnabled]);

  // Reset Guest local drafts when phase/artist/round transitions
  const guestTransitionKey = sync.publicState
    ? `${sync.publicState.round}-${sync.publicState.artistIndex}-${sync.publicState.phase}`
    : '';
  useEffect(() => {
    if (!sync.isGuest) return;
    setGuestBluffInput('');
    setGuestBluffSent(false);
    if (sync.publicState?.phase !== 'prompts') {
      setGuestPromptVisible(false);
    }
  }, [sync.isGuest, guestTransitionKey, sync.publicState?.phase]);

  // Host publishes Live Table state with STRICT ZERO-LEAK PRIVACY!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost || !currentArtist) return;

    const isReveal = phase === 'reveal';
    const publicOptions: PublicOption[] =
      phase === 'voting' || isReveal
        ? shuffledOptions.map((opt) => {
            if (!isReveal) {
              // STRICT ZERO-LEAK: NO authorId, NO authorName, NO isTruth!
              return { id: opt.id, text: opt.text };
            }
            const voterNames = Object.entries(votesByPlayer)
              .filter(([, oid]) => oid === opt.id)
              .map(([pid]) => roster.find((r) => r.id === pid)?.name ?? 'Player');
            const likes = Object.values(likesByPlayer).filter((oid) => oid === opt.id).length;
            return {
              id: opt.id,
              text: opt.text,
              authorId: opt.authorId,
              authorName: opt.authorName,
              isTruth: opt.isTruth,
              voterNames,
              likes,
            };
          })
        : [];

    const publicState: DrawfulPublicState = {
      round,
      phase,
      roster: roster.map((r) => ({
        id: r.id,
        name: r.name,
        colorId: r.colorId,
        score: r.score,
      })),
      timerSecondsLeft,
      timerRunning,
      artistIndex,
      totalArtists: roster.length,
      artistId: currentArtist.id,
      artistName: currentArtist.name,
      artistColorId: currentArtist.colorId,
      submittedBlufferIds: Object.keys(bluffsByAuthor),
      expectedBluffers: nonArtists.length,
      options: publicOptions,
      votedPlayerIds: Object.keys(votesByPlayer),
      expectedVoters: nonArtists.length,
      revealedRealPrompt: isReveal ? (assignedPrompts[currentArtist.id] ?? null) : null,
      revealScoreRows: isReveal ? revealScoreRows : null,
      pointsBanked,
      finishedArtistIds,
    };

    const privateByMemberId: Record<string, DrawfulPrivateState> = {};
    sync.members.forEach((m) => {
      const decoyOpt = shuffledOptions.find((o) => !o.isTruth && o.authorId === m.id);
      privateByMemberId[m.id] = {
        secretPrompt: assignedPrompts[m.id] ?? null,
        mySubmittedBluff: bluffsByAuthor[m.id] ?? null,
        myDecoyOptionId: decoyOpt?.id ?? null,
        myVotedOptionId: votesByPlayer[m.id] ?? null,
        myLikedOptionId: likesByPlayer[m.id] ?? null,
      };
    });

    sync.publishState(publicState, privateByMemberId);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    round,
    phase,
    roster,
    timerSecondsLeft,
    timerRunning,
    artistIndex,
    currentArtist,
    bluffsByAuthor,
    nonArtists.length,
    shuffledOptions,
    votesByPlayer,
    likesByPlayer,
    assignedPrompts,
    revealScoreRows,
    pointsBanked,
    finishedArtistIds,
  ]);

  // ==================== HOST ACTIONS ====================
  const dealFreshPrompts = (nextRound = false) => {
    const freshDeck = shuffleArray(
      categoryFilter === 'all'
        ? DRAWFUL_PROMPTS
        : DRAWFUL_PROMPTS.filter((p) => p.category === categoryFilter)
    );
    const nextAssignments: Record<string, string> = {};
    roster.forEach((p, idx) => {
      nextAssignments[p.id] = freshDeck[idx % freshDeck.length].prompt;
    });
    setDeck(shuffleArray(DRAWFUL_PROMPTS));
    setDeckCursor(roster.length);
    setAssignedPrompts(nextAssignments);
    setPeekPlayerIndex(0);
    setPeekedIds([]);
    setHostSelfRevealed(false);
    setTimerRunning(false);
    setTimerSecondsLeft(SKETCH_DURATION);
    setArtistIndex(0);
    setFinishedArtistIds([]);
    setBluffsByAuthor({});
    setShuffledOptions([]);
    setVotesByPlayer({});
    setLikesByPlayer({});
    setPointsBanked(false);
    setHostBluffText('');
    setSoloBluffText('');
    setPhase('prompts');
    if (nextRound) {
      setRound((r) => r + 1);
    }
    playChime(soundEnabled);
  };

  const openGalleryForArtist = (idx: number) => {
    setTimerRunning(false);
    setArtistIndex(idx);
    setBluffsByAuthor({});
    setShuffledOptions([]);
    setVotesByPlayer({});
    setLikesByPlayer({});
    setPointsBanked(false);
    setHostBluffText('');
    setSoloBluffText('');
    const targetArtist = roster[idx % Math.max(1, roster.length)];
    const firstNonArtist = roster.find((p) => p.id !== targetArtist?.id);
    setSoloBluffAuthorId(firstNonArtist?.id ?? '');
    setSoloActiveVoterId(firstNonArtist?.id ?? '');
    setPhase('bluffs');
    playClick(soundEnabled);
  };

  const addLocalPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPlayerName.trim();
    if (!cleaned || roster.length >= 12) return;
    const used = new Set(roster.map((p) => p.colorId));
    const col =
      MARKER_COLORS.find((c) => !used.has(c.id)) ??
      MARKER_COLORS[roster.length % MARKER_COLORS.length];
    setRoster((prev) => [
      ...prev,
      {
        id: `df-custom-${Date.now()}`,
        name: cleaned,
        colorId: col.id,
        score: 0,
      },
    ]);
    setNewPlayerName('');
    playClick(soundEnabled);
  };

  const removeLocalPlayer = (id: string) => {
    if (roster.length <= 3) return;
    setRoster((prev) => prev.filter((p) => p.id !== id));
    playClick(soundEnabled);
  };

  const submitBluff = (authorId: string, rawText: string) => {
    const text = rawText.trim();
    if (!text || !authorId) return;
    if (currentArtist && authorId === currentArtist.id) return;
    setBluffsByAuthor((prev) => ({ ...prev, [authorId]: text }));
    playClick(soundEnabled);
  };

  const startVotingPhase = () => {
    if (!currentArtist) return;
    const realPrompt = assignedPrompts[currentArtist.id] ?? 'Mystery Masterpiece';
    const entries: BluffItem[] = [
      {
        id: `truth-${currentArtist.id}`,
        authorId: currentArtist.id,
        authorName: currentArtist.name,
        text: realPrompt,
        isTruth: true,
      },
    ];
    Object.entries(bluffsByAuthor).forEach(([authorId, text]) => {
      if (authorId === currentArtist.id) return;
      const author = roster.find((p) => p.id === authorId);
      entries.push({
        id: `decoy-${authorId}`,
        authorId,
        authorName: author?.name ?? 'Player',
        text,
        isTruth: false,
      });
    });

    setShuffledOptions(shuffleArray(entries));
    setVotesByPlayer({});
    setLikesByPlayer({});
    setPointsBanked(false);
    const firstVoter = nonArtists[0];
    setSoloActiveVoterId(firstVoter?.id ?? '');
    setPhase('voting');
    playChime(soundEnabled);
  };

  const revealGalleryResults = () => {
    setPhase('reveal');
    if (currentArtist && !finishedArtistIds.includes(currentArtist.id)) {
      setFinishedArtistIds((prev) => [...prev, currentArtist.id]);
    }
    playChime(soundEnabled);
  };

  const bankRevealPoints = () => {
    if (pointsBanked) return;
    setRoster((prev) =>
      prev.map((p) => {
        const row = revealScoreRows.find((r) => r.playerId === p.id);
        return row ? { ...p, score: p.score + row.totalDelta } : p;
      })
    );
    revealScoreRows.forEach((row) => {
      if (row.totalDelta > 0) {
        const target = roster.find((p) => p.id === row.playerId);
        if (target?.linkedPlayerId) {
          awardPoints(
            target.linkedPlayerId,
            row.totalDelta,
            `Drawful Rd ${round} (${currentArtist?.name}'s Art)`
          );
        }
      }
    });
    setPointsBanked(true);
    playChime(soundEnabled);
  };

  const advanceToNextArtist = () => {
    if (phase === 'reveal' && !pointsBanked) {
      bankRevealPoints();
    }
    const nextIdx = roster.findIndex(
      (p, idx) => idx > artistIndex && !finishedArtistIds.includes(p.id)
    );
    if (nextIdx !== -1) {
      openGalleryForArtist(nextIdx);
      return;
    }
    const remainingIdx = roster.findIndex((p) => !finishedArtistIds.includes(p.id));
    if (remainingIdx !== -1) {
      openGalleryForArtist(remainingIdx);
      return;
    }
    dealFreshPrompts(true);
  };

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    const pub = sync.publicState;
    const priv = sync.myPrivate;
    const myId = sync.me?.id ?? '';

    if (!pub) {
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Live Table · Room {sync.roomCode}
          </div>
          <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
            Connecting to Drawful Gallery…
          </h3>
        </div>
      );
    }

    const amArtist = Boolean(myId && pub.artistId === myId);
    const artistCol = getMarkerColor(pub.artistColorId);
    const pct = Math.max(0, Math.min(100, (pub.timerSecondsLeft / SKETCH_DURATION) * 100));

    return (
      <div className="space-y-5">
        {/* Guest Header Bar */}
        <div className="cardstock-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3.5 h-3.5" />
              Live · Round {pub.round}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
              {pub.phase === 'prompts'
                ? '1. Sketching'
                : pub.phase === 'bluffs'
                  ? '2. Fake Titles'
                  : pub.phase === 'voting'
                    ? '3. Vote!'
                    : '4. Reveal!'}
            </span>
          </div>
          <button
            type="button"
            onClick={openScorekeeper}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
          >
            <Trophy className="w-3.5 h-3.5" />
            Scores
          </button>
        </div>

        {/* GUEST PHASE 1: Secret Prompt + Live 60s Timer */}
        {pub.phase === 'prompts' && (
          <div className="space-y-4">
            <div className="cardstock-card rounded-2xl p-6 text-center space-y-4 border-2 border-[#7C3AED]">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
                <Lock className="w-3.5 h-3.5" />
                Your Secret Drawing Prompt
              </span>

              {guestPromptVisible ? (
                <div className="whiteboard-frame rounded-2xl p-6 space-y-3">
                  <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                    {priv?.secretPrompt ?? 'Waiting for Host to deal prompts…'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setGuestPromptVisible(false)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#F5EFE6] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#EAE1D3]"
                  >
                    Hide Prompt
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl border-2 border-dashed border-[#D3C9B8] bg-[#FAF7F2] p-6 space-y-3">
                  <p className="text-sm text-[#525B6E]">
                    Make sure nobody is peeking over your shoulder!
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setGuestPromptVisible(true);
                      playClick(soundEnabled);
                    }}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-[#6D28D9] hover:bg-[#5B21B6] shadow-sm transition"
                  >
                    <Eye className="w-4 h-4" />
                    Tap to View My Secret Prompt
                  </button>
                </div>
              )}

              <p className="text-xs font-medium text-[#525B6E]">
                Sketch this on your physical whiteboard — NO words or letters allowed!
              </p>
            </div>

            {/* Live Synced 60s Timer */}
            <div className="cardstock-card rounded-2xl p-5 text-center space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                Simultaneous Whiteboard Sketch Clock
              </p>
              <div
                className={`font-display text-5xl font-extrabold tabular-nums ${
                  pub.timerSecondsLeft <= 10 && pub.timerSecondsLeft > 0
                    ? 'text-[#BE123C]'
                    : 'text-[#1F2430]'
                }`}
              >
                0:{String(pub.timerSecondsLeft).padStart(2, '0')}
              </div>
              <div className="h-2.5 rounded-full bg-[#F5EFE6] overflow-hidden border border-[#E5DFD3]">
                <div
                  className="h-full transition-all duration-500 rounded-full"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: pub.timerSecondsLeft <= 10 ? '#BE123C' : '#047857',
                  }}
                />
              </div>
              <p className="text-xs text-[#525B6E]">
                {pub.timerRunning
                  ? 'Markers down at 0:00 — draw fast!'
                  : pub.timerSecondsLeft === 0
                    ? 'Time’s up! Put your caps on!'
                    : 'Waiting for Host to start the 60s clock…'}
              </p>
            </div>
          </div>
        )}

        {/* GUEST PHASE 2: Gallery Spotlight & Bluff Box */}
        {pub.phase === 'bluffs' && (
          <div className="cardstock-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                style={{
                  backgroundColor: artistCol.softBg,
                  color: artistCol.softText,
                  borderColor: artistCol.borderHex,
                }}
              >
                <Palette className="w-3.5 h-3.5" />
                Artwork {pub.artistIndex + 1} of {pub.totalArtists}
              </span>
              <span className="text-xs font-bold text-[#525B6E]">
                {pub.submittedBlufferIds.length} / {pub.expectedBluffers} fake titles in
              </span>
            </div>

            <div className="whiteboard-frame rounded-2xl p-5 text-center space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                Featured Artist on Stage
              </p>
              <h2 className="font-display text-3xl font-extrabold text-[#1F2430]">
                {pub.artistName}
                {amArtist ? ' (That’s You!)' : ''}
              </h2>
              <p className="text-sm text-[#525B6E]">
                {amArtist
                  ? 'Hold your whiteboard up high! Keep a straight face while everyone invents fake titles.'
                  : `Stare at ${pub.artistName}'s masterpiece and invent a hilariously believable fake title!`}
              </p>
            </div>

            {amArtist ? (
              <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-4 text-center">
                <p className="text-sm font-bold text-[#065F46]">
                  Sit tight, Picasso! Waiting for everyone else to submit fake titles…
                </p>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const cleaned = guestBluffInput.trim();
                  if (!cleaned) return;
                  sync.sendAction('submit-bluff', { text: cleaned });
                  setGuestBluffSent(true);
                  playClick(soundEnabled);
                }}
                className="space-y-3"
              >
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#1F2430]">
                  Your Convincing Fake Title
                </label>
                <input
                  type="text"
                  maxLength={90}
                  value={guestBluffInput}
                  onChange={(e) => {
                    setGuestBluffInput(e.target.value);
                    setGuestBluffSent(false);
                  }}
                  placeholder="e.g. A penguin applying for a mortgage..."
                  className="w-full px-4 py-3 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {priv?.mySubmittedBluff ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#047857]">
                      <Check className="w-4 h-4" />
                      Locked in: &ldquo;{priv.mySubmittedBluff}&rdquo;
                    </span>
                  ) : guestBluffSent ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#047857]">
                      <Check className="w-4 h-4" />
                      Sent to Gallery!
                    </span>
                  ) : (
                    <span className="text-xs text-[#525B6E]">
                      Short, punchy titles fool the most friends!
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={!guestBluffInput.trim()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 shadow-sm transition"
                  >
                    <Send className="w-4 h-4" />
                    {priv?.mySubmittedBluff ? 'Update Fake Title' : 'Submit Fake Title'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* GUEST PHASE 3: Shuffled Voting */}
        {pub.phase === 'voting' && (
          <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
                {amArtist
                  ? `Watch Everyone Guess Your Prompt!`
                  : `Which Title Is ${pub.artistName}'s REAL Prompt?`}
              </h3>
              <span className="text-xs font-bold text-[#525B6E]">
                {pub.votedPlayerIds.length} / {pub.expectedVoters} voted
              </span>
            </div>

            <div className="space-y-2.5">
              {pub.options.map((opt, idx) => {
                const isMyDecoy = priv?.myDecoyOptionId === opt.id;
                const isMyVote = priv?.myVotedOptionId === opt.id;
                const isMyLike = priv?.myLikedOptionId === opt.id;
                const canVote = !amArtist && !isMyDecoy;

                return (
                  <div
                    key={opt.id}
                    className={`rounded-xl border-2 p-3.5 transition ${
                      isMyVote
                        ? 'bg-[#EFF6FF] border-[#1D4ED8]'
                        : isMyDecoy
                          ? 'bg-[#FAF7F2] border-[#D3C9B8]'
                          : 'bg-white border-[#E5DFD3]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={!canVote}
                        onClick={() => {
                          sync.sendAction('cast-vote', { optionId: opt.id });
                          playClick(soundEnabled);
                        }}
                        className="flex-1 text-left flex items-center gap-3 disabled:cursor-default"
                      >
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-extrabold shrink-0 ${
                            isMyVote
                              ? 'bg-[#1D4ED8] text-white'
                              : 'bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-base font-bold text-[#1F2430] break-words">
                            {opt.text}
                          </p>
                          {isMyDecoy && (
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#6D28D9]">
                              Your Fake Title (Cannot Vote)
                            </span>
                          )}
                          {isMyVote && (
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                              ✓ Your Vote Locked
                            </span>
                          )}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          sync.sendAction('toggle-like', { optionId: opt.id });
                          playClick(soundEnabled);
                        }}
                        className={`p-2 rounded-lg border transition shrink-0 ${
                          isMyLike
                            ? 'bg-[#FFF1F2] border-[#BE123C] text-[#BE123C]'
                            : 'bg-white border-[#E5DFD3] text-[#6B7280] hover:text-[#BE123C]'
                        }`}
                        title="Give a Heart Like!"
                      >
                        <Heart className={`w-4 h-4 ${isMyLike ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* GUEST PHASE 4: Reveal */}
        {pub.phase === 'reveal' && (
          <div className="space-y-4">
            <div className="cardstock-card rounded-2xl p-6 bg-[#ECFDF5] border-2 border-[#059669] text-center space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-white text-[#065F46] border border-[#A7F3D0]">
                <Sparkles className="w-3.5 h-3.5" />
                {pub.artistName}&apos;s Real Prompt Revealed!
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                &ldquo;{pub.revealedRealPrompt}&rdquo;
              </h2>
            </div>

            <div className="cardstock-card rounded-2xl p-5 space-y-2.5">
              {pub.options.map((opt) => (
                <div
                  key={opt.id}
                  className={`p-3.5 rounded-xl border-2 ${
                    opt.isTruth
                      ? 'bg-[#ECFDF5] border-[#059669]'
                      : 'bg-white border-[#E5DFD3]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-[#1F2430]">{opt.text}</p>
                    <div className="flex items-center gap-2">
                      {(opt.likes ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                          <Heart className="w-3 h-3 fill-current" />
                          {opt.likes}
                        </span>
                      )}
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                          opt.isTruth
                            ? 'bg-[#047857] text-white'
                            : 'bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]'
                        }`}
                      >
                        {opt.isTruth ? '★ REAL PROMPT' : `Decoy by ${opt.authorName}`}
                      </span>
                    </div>
                  </div>
                  {opt.voterNames && opt.voterNames.length > 0 && (
                    <p className="mt-1.5 text-xs font-semibold text-[#525B6E]">
                      {opt.isTruth ? 'Spotted by: ' : 'Fooled: '}
                      <strong className="text-[#1F2430]">{opt.voterNames.join(', ')}</strong>
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const hostId = sync.isLiveRoom ? sync.me?.id ?? null : null;
  const hostIsArtist = Boolean(hostId && currentArtist && hostId === currentArtist.id);
  const hostOwnDecoy = hostId
    ? shuffledOptions.find((o) => !o.isTruth && o.authorId === hostId)
    : null;
  const timerPct = Math.max(0, Math.min(100, (timerSecondsLeft / SKETCH_DURATION) * 100));
  const sortedLeaderboard = [...roster].sort((a, b) => b.score - a.score);
  const allArtistsDone = roster.every((p) => finishedArtistIds.includes(p.id));

  return (
    <div className="space-y-5">
      {/* Top Control Bar & Phase Progress */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
              Round {round}
            </span>
            {sync.isLiveRoom && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                <Radio className="w-3 h-3" />
                Live Table · {sync.members.length}
              </span>
            )}
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
              {DRAWFUL_PROMPTS.length} Prompts Loaded
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openTimer(60, true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Timer className="w-3.5 h-3.5 text-[#BE123C]" />
              Popout 60s
            </button>
            <button
              type="button"
              onClick={() => dealFreshPrompts(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Re-Deal Prompts
            </button>
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
            >
              <Trophy className="w-3.5 h-3.5" />
              Scoreboard
            </button>
          </div>
        </div>

        {/* 4-Step Phase Breadcrumb */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E5DFD3] text-[11px] font-extrabold uppercase tracking-wider">
          {[
            { id: 'prompts', label: '1. Secret Prompts & 60s Sketch' },
            { id: 'bluffs', label: '2. Gallery & Fake Titles' },
            { id: 'voting', label: '3. Shuffled Vote' },
            { id: 'reveal', label: '4. Reveal & Points' },
          ].map((step) => {
            const active = phase === step.id;
            return (
              <span
                key={step.id}
                className={`px-2.5 py-1 rounded-lg border ${
                  active
                    ? 'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3]'
                    : 'bg-[#FAF7F2] text-[#6B7280] border-[#E5DFD3]'
                }`}
              >
                {step.label}
              </span>
            );
          })}
        </div>
      </div>

      {/* ==================== PHASE 1: PRIVATE PROMPTS & 60s SKETCH ==================== */}
      {phase === 'prompts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-5">
            {/* Category Filter */}
            <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Prompt Pack Filter
                </p>
                <span className="text-xs font-semibold text-[#525B6E]">
                  {filteredDeck.length} drawable prompts
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('all');
                    playClick(soundEnabled);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    categoryFilter === 'all'
                      ? 'bg-[#1F2430] text-white border-[#1F2430]'
                      : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                  }`}
                >
                  All ({DRAWFUL_PROMPTS.length})
                </button>
                {DRAWFUL_CATEGORIES.map((cat) => {
                  const active = categoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setCategoryFilter(cat.id);
                        playClick(soundEnabled);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        active
                          ? 'text-white shadow-sm'
                          : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                      }`}
                      style={
                        active
                          ? { backgroundColor: cat.buttonBg, borderColor: cat.buttonBg }
                          : undefined
                      }
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Room: Host sees ONLY their own secret prompt; Solo: Pass-and-Peek PrivacyCurtain */}
            {sync.isLiveRoom ? (
              <div className="cardstock-card rounded-2xl p-6 space-y-4 border-2 border-[#6D28D9]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
                    <Lock className="w-3.5 h-3.5" />
                    Private Prompts Sent to All {sync.members.length} Phones!
                  </span>
                </div>
                <p className="text-sm text-[#525B6E]">
                  Every player received their own unique secret prompt on their device. Tap below to
                  peek at <strong>your</strong> prompt only (other players&apos; prompts stay strictly
                  hidden!).
                </p>

                {hostSelfRevealed ? (
                  <div className="whiteboard-frame rounded-2xl p-6 text-center space-y-3">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#6D28D9]">
                      {sync.me?.name ?? 'Host'}&apos;s Secret Prompt
                    </p>
                    <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                      {(hostId && assignedPrompts[hostId]) || 'Deal prompts to begin'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setHostSelfRevealed(false)}
                      className="px-4 py-1.5 rounded-xl text-xs font-bold bg-[#F5EFE6] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#EAE1D3]"
                    >
                      Hide My Prompt
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setHostSelfRevealed(true);
                      playClick(soundEnabled);
                    }}
                    className="w-full py-3.5 rounded-xl font-bold text-sm text-white bg-[#6D28D9] hover:bg-[#5B21B6] shadow-sm transition inline-flex items-center justify-center gap-2"
                  >
                    <Eye className="w-4 h-4" />
                    Tap to Peek at Your Own Prompt
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {/* Pass-and-Peek Player Selector */}
                <div className="cardstock-card rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                      Pass Phone to Deal Secret Prompts ({peekedIds.length}/{roster.length} peeked)
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {roster.map((p, idx) => {
                      const col = getMarkerColor(p.colorId);
                      const isActive = idx === peekPlayerIndex % roster.length;
                      const done = peekedIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setPeekPlayerIndex(idx);
                            playClick(soundEnabled);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                            isActive
                              ? 'text-white shadow-sm'
                              : done
                                ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                                : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                          }`}
                          style={
                            isActive
                              ? { backgroundColor: col.buttonBg, borderColor: col.buttonBg }
                              : undefined
                          }
                        >
                          {done && <Check className="w-3.5 h-3.5" />}
                          {p.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {roster[peekPlayerIndex % roster.length] && (
                  <PrivacyCurtain
                    mode="hold"
                    playerName={roster[peekPlayerIndex % roster.length].name}
                    markerColorId={roster[peekPlayerIndex % roster.length].colorId}
                    resetKey={`${round}-${peekPlayerIndex}-${assignedPrompts[roster[peekPlayerIndex % roster.length].id]}`}
                    title={`Pass to ${roster[peekPlayerIndex % roster.length].name}`}
                    subtitle="Press & hold to memorize your absurd secret prompt — remember, NO words or numbers on your whiteboard!"
                    revealLabel={`Hold to Peek (${roster[peekPlayerIndex % roster.length].name})`}
                  >
                    <div className="text-center space-y-3 py-2">
                      <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                        Secret Drawing Prompt
                      </span>
                      <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                        {assignedPrompts[roster[peekPlayerIndex % roster.length].id]}
                      </p>
                    </div>
                  </PrivacyCurtain>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const cur = roster[peekPlayerIndex % roster.length];
                      if (cur && !peekedIds.includes(cur.id)) {
                        setPeekedIds((prev) => [...prev, cur.id]);
                      }
                      setPeekPlayerIndex((i) => (i + 1) % roster.length);
                      playClick(soundEnabled);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Got It — Next Player
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: 60s Simultaneous Sketch Timer & Roster */}
          <div className="lg:col-span-5 space-y-5">
            <div className="cardstock-card rounded-2xl p-5 sm:p-6 text-center space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  60-Second Sketch Timer
                </span>
                <span className="text-xs font-bold text-[#9F1239]">No Letters / Words!</span>
              </div>

              <div
                className={`font-display text-6xl font-extrabold tabular-nums transition ${
                  timerSecondsLeft <= 10 && timerSecondsLeft > 0
                    ? 'text-[#BE123C]'
                    : 'text-[#1F2430]'
                }`}
              >
                0:{String(timerSecondsLeft).padStart(2, '0')}
              </div>

              <div className="h-3 rounded-full bg-[#F5EFE6] overflow-hidden border border-[#E5DFD3]">
                <div
                  className="h-full transition-all duration-500 rounded-full"
                  style={{
                    width: `${timerPct}%`,
                    backgroundColor: timerSecondsLeft <= 10 ? '#BE123C' : '#047857',
                  }}
                />
              </div>

              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (timerSecondsLeft === 0) setTimerSecondsLeft(SKETCH_DURATION);
                    setTimerRunning((r) => !r);
                    playClick(soundEnabled);
                  }}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white shadow-sm transition ${
                    timerRunning
                      ? 'bg-[#B45309] hover:bg-[#92400E]'
                      : 'bg-[#047857] hover:bg-[#065F46]'
                  }`}
                >
                  {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {timerRunning ? 'Pause' : timerSecondsLeft === 60 ? 'Start 60s Sketch!' : 'Resume'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSecondsLeft(SKETCH_DURATION);
                    playClick(soundEnabled);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset
                </button>
              </div>

              <div className="pt-3 border-t border-[#E5DFD3]">
                <button
                  type="button"
                  onClick={() => openGalleryForArtist(0)}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] shadow-sm transition"
                >
                  Sketching Done — Open Art Gallery!
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Local Player Manager (Solo Mode only) */}
            {!sync.isLiveRoom && (
              <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                    <Users className="w-3.5 h-3.5" />
                    Artists ({roster.length})
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {roster.map((p) => {
                    const col = getMarkerColor(p.colorId);
                    return (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border"
                        style={{
                          backgroundColor: col.softBg,
                          color: col.softText,
                          borderColor: col.borderHex,
                        }}
                      >
                        {p.name}
                        {roster.length > 3 && (
                          <button
                            type="button"
                            onClick={() => removeLocalPlayer(p.id)}
                            className="hover:opacity-75"
                            title={`Remove ${p.name}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
                <form onSubmit={addLocalPlayer} className="flex gap-2">
                  <input
                    type="text"
                    value={newPlayerName}
                    onChange={(e) => setNewPlayerName(e.target.value)}
                    placeholder="Add artist name..."
                    className="flex-1 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                  <button
                    type="submit"
                    disabled={!newPlayerName.trim() || roster.length >= 12}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== PHASE 2: GALLERY SPOTLIGHT & BLUFF BOX ==================== */}
      {phase === 'bluffs' && currentArtist && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-5">
            {/* Artist Switcher Strip */}
            <div className="cardstock-card rounded-2xl p-4 space-y-2.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                Art Gallery Order ({finishedArtistIds.length}/{roster.length} completed)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {roster.map((p, idx) => {
                  const isCurrent = p.id === currentArtist.id;
                  const done = finishedArtistIds.includes(p.id);
                  const col = getMarkerColor(p.colorId);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => openGalleryForArtist(idx)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        isCurrent
                          ? 'text-white shadow-sm'
                          : done
                            ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                            : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                      }`}
                      style={
                        isCurrent
                          ? { backgroundColor: col.buttonBg, borderColor: col.buttonBg }
                          : undefined
                      }
                    >
                      {done && <Check className="w-3.5 h-3.5" />}
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Artist Stage Callout */}
            <div className="cardstock-card rounded-2xl p-6 text-center space-y-3">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                style={{
                  backgroundColor: getMarkerColor(currentArtist.colorId).softBg,
                  color: getMarkerColor(currentArtist.colorId).softText,
                  borderColor: getMarkerColor(currentArtist.colorId).borderHex,
                }}
              >
                <Palette className="w-3.5 h-3.5" />
                Artwork {artistIndex + 1} of {roster.length}
              </span>

              <div className="whiteboard-frame rounded-2xl p-6 space-y-2">
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                  {currentArtist.name}, Hold Up Your Whiteboard!
                </h2>
                <p className="text-sm text-[#525B6E] max-w-lg mx-auto">
                  Everyone else: inspect this masterpiece and submit a hilarious fake title that
                  could fool the table into thinking it was the real prompt!
                </p>
              </div>
            </div>

            {/* Bluff Entry Box */}
            {sync.isLiveRoom ? (
              hostIsArtist ? (
                <div className="cardstock-card rounded-2xl p-5 bg-[#ECFDF5] border border-[#A7F3D0] text-center space-y-1">
                  <p className="font-bold text-[#065F46]">
                    You&apos;re the Featured Artist! Keep a straight face while friends send fake
                    titles from their phones.
                  </p>
                  <p className="text-xs text-[#047857]">
                    {Object.keys(bluffsByAuthor).length} / {nonArtists.length} fake titles received
                  </p>
                </div>
              ) : (
                <div className="cardstock-card rounded-2xl p-5 space-y-3">
                  <h3 className="font-display text-lg font-bold text-[#1F2430]">
                    Submit Your Fake Title ({sync.me?.name ?? 'Host'})
                  </h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!hostId || !hostBluffText.trim()) return;
                      submitBluff(hostId, hostBluffText);
                      setHostBluffText('');
                    }}
                    className="flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      type="text"
                      maxLength={90}
                      value={hostBluffText}
                      onChange={(e) => setHostBluffText(e.target.value)}
                      placeholder="Type a convincing decoy title..."
                      className="flex-1 px-4 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                    <button
                      type="submit"
                      disabled={!hostBluffText.trim()}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                      Lock Title
                    </button>
                  </form>
                  {hostId && bluffsByAuthor[hostId] && (
                    <p className="text-xs font-bold text-[#047857]">
                      ✓ Your decoy is locked: &ldquo;{bluffsByAuthor[hostId]}&rdquo;
                    </p>
                  )}
                </div>
              )
            ) : (
              <div className="cardstock-card rounded-2xl p-5 space-y-3">
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  Anonymous Bluff Box (Pass-and-Type)
                </h3>
                <p className="text-xs text-[#525B6E]">
                  Pick your name, type a fake title, and lock it in — entered titles stay hidden so
                  nobody peeks!
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {nonArtists.map((p) => {
                    const hasSubmitted = Boolean(bluffsByAuthor[p.id]);
                    const active = soloBluffAuthorId === p.id;
                    const col = getMarkerColor(p.colorId);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSoloBluffAuthorId(p.id);
                          setSoloBluffText('');
                          playClick(soundEnabled);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                          active
                            ? 'text-white shadow-sm'
                            : hasSubmitted
                              ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                              : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                        }`}
                        style={
                          active
                            ? { backgroundColor: col.buttonBg, borderColor: col.buttonBg }
                            : undefined
                        }
                      >
                        {hasSubmitted && <Check className="w-3.5 h-3.5" />}
                        {p.name}
                      </button>
                    );
                  })}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!soloBluffAuthorId || !soloBluffText.trim()) return;
                    submitBluff(soloBluffAuthorId, soloBluffText);
                    setSoloBluffText('');
                    const nextPending = nonArtists.find(
                      (p) => p.id !== soloBluffAuthorId && !bluffsByAuthor[p.id]
                    );
                    if (nextPending) setSoloBluffAuthorId(nextPending.id);
                  }}
                  className="flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    maxLength={90}
                    value={soloBluffText}
                    onChange={(e) => setSoloBluffText(e.target.value)}
                    placeholder={`Fake title by ${roster.find((r) => r.id === soloBluffAuthorId)?.name ?? 'Player'}...`}
                    className="flex-1 px-4 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                  <button
                    type="submit"
                    disabled={!soloBluffAuthorId || !soloBluffText.trim()}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50"
                  >
                    <Lock className="w-4 h-4" />
                    Lock Hidden Bluff
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Right Column: Submission Tracker & Mix Button */}
          <div className="lg:col-span-5">
            <div className="cardstock-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  Bluff Box Status
                </h3>
                <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                  {Object.keys(bluffsByAuthor).length} / {nonArtists.length} Ready
                </span>
              </div>

              <div className="space-y-2">
                {nonArtists.map((p) => {
                  const locked = Boolean(bluffsByAuthor[p.id]);
                  return (
                    <div
                      key={p.id}
                      className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-sm font-bold ${
                        locked
                          ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                          : 'bg-[#FAF7F2] border-[#E5DFD3] text-[#525B6E]'
                      }`}
                    >
                      <span>{p.name}</span>
                      <span className="text-xs font-extrabold">
                        {locked ? '✓ Locked (Hidden)' : 'Writing…'}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-[#E5DFD3] space-y-2">
                <button
                  type="button"
                  onClick={startVotingPhase}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                >
                  <Shuffle className="w-4 h-4" />
                  Mix Real Prompt + {Object.keys(bluffsByAuthor).length} Decoys &amp; Vote!
                </button>
                <p className="text-[11px] text-center text-[#525B6E]">
                  {currentArtist.name}&apos;s real prompt will be shuffled invisibly into the list!
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== PHASE 3: SHUFFLED VOTING ==================== */}
      {phase === 'voting' && currentArtist && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-4">
            <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#9F1239]">
                    {currentArtist.name}&apos;s Masterpiece — Cast Your Vote!
                  </span>
                  <h2 className="font-display text-2xl font-extrabold text-[#1F2430]">
                    Spot the Real Prompt!
                  </h2>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                  {Object.keys(votesByPlayer).length} / {nonArtists.length} Votes In
                </span>
              </div>

              {/* Solo mode voter selector */}
              {!sync.isLiveRoom && (
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 space-y-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                    Tap Voter → Then Tap Their Chosen Number Below:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {nonArtists.map((p) => {
                      const active = soloActiveVoterId === p.id;
                      const voted = Boolean(votesByPlayer[p.id]);
                      const col = getMarkerColor(p.colorId);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSoloActiveVoterId(p.id);
                            playClick(soundEnabled);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                            active
                              ? 'text-white shadow-sm'
                              : voted
                                ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                                : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                          }`}
                          style={
                            active
                              ? { backgroundColor: col.buttonBg, borderColor: col.buttonBg }
                              : undefined
                          }
                        >
                          {voted && <Check className="w-3.5 h-3.5" />}
                          {p.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Identical Typography Shuffled Options (ZERO LEAK!) */}
              <div className="space-y-2.5">
                {shuffledOptions.map((opt, idx) => {
                  const activeVoterId = sync.isLiveRoom ? hostId : soloActiveVoterId;
                  const isOwnDecoy = Boolean(
                    activeVoterId && !opt.isTruth && opt.authorId === activeVoterId
                  );
                  const canVoteThis = Boolean(
                    activeVoterId &&
                      activeVoterId !== currentArtist.id &&
                      !isOwnDecoy
                  );
                  const isSelectedByActive = Boolean(
                    activeVoterId && votesByPlayer[activeVoterId] === opt.id
                  );
                  const isLikedByActive = Boolean(
                    activeVoterId && likesByPlayer[activeVoterId] === opt.id
                  );
                  const totalLikes = Object.values(likesByPlayer).filter(
                    (oid) => oid === opt.id
                  ).length;

                  return (
                    <div
                      key={opt.id}
                      className={`rounded-xl border-2 p-4 transition ${
                        isSelectedByActive
                          ? 'bg-[#EFF6FF] border-[#1D4ED8]'
                          : 'bg-white border-[#E5DFD3]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          disabled={!canVoteThis}
                          onClick={() => {
                            if (!activeVoterId || !canVoteThis) return;
                            setVotesByPlayer((prev) => ({ ...prev, [activeVoterId]: opt.id }));
                            if (!sync.isLiveRoom) {
                              const nextVoter = nonArtists.find(
                                (p) => p.id !== activeVoterId && !votesByPlayer[p.id]
                              );
                              if (nextVoter) setSoloActiveVoterId(nextVoter.id);
                            }
                            playClick(soundEnabled);
                          }}
                          className="flex-1 text-left flex items-center gap-3 disabled:cursor-default"
                        >
                          <span
                            className={`w-9 h-9 rounded-xl flex items-center justify-center text-base font-extrabold shrink-0 ${
                              isSelectedByActive
                                ? 'bg-[#1D4ED8] text-white'
                                : 'bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="font-display text-lg sm:text-xl font-bold text-[#1F2430] break-words">
                              {opt.text}
                            </p>
                            {sync.isLiveRoom && hostOwnDecoy?.id === opt.id && (
                              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#6D28D9]">
                                Your Fake Title (Can&apos;t Vote)
                              </span>
                            )}
                            {!sync.isLiveRoom && isOwnDecoy && (
                              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#6D28D9]">
                                Selected Voter&apos;s Own Decoy (Blocked)
                              </span>
                            )}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const likerId = activeVoterId ?? currentArtist.id;
                            setLikesByPlayer((prev) => {
                              if (prev[likerId] === opt.id) {
                                const next = { ...prev };
                                delete next[likerId];
                                return next;
                              }
                              return { ...prev, [likerId]: opt.id };
                            });
                            playClick(soundEnabled);
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-bold transition shrink-0 ${
                            isLikedByActive
                              ? 'bg-[#FFF1F2] border-[#BE123C] text-[#BE123C]'
                              : 'bg-white border-[#E5DFD3] text-[#6B7280] hover:text-[#BE123C]'
                          }`}
                          title="Heart / Like Favorite Title"
                        >
                          <Heart className={`w-4 h-4 ${isLikedByActive ? 'fill-current' : ''}`} />
                          {totalLikes > 0 && <span>{totalLikes}</span>}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Vote Status & Dramatic Reveal Trigger */}
          <div className="lg:col-span-4 space-y-4">
            <div className="cardstock-card rounded-2xl p-5 space-y-4">
              <h3 className="font-display text-lg font-bold text-[#1F2430]">
                Voting Checklist
              </h3>
              <div className="space-y-2">
                {nonArtists.map((p) => {
                  const voted = Boolean(votesByPlayer[p.id]);
                  return (
                    <div
                      key={p.id}
                      className={`px-3 py-2 rounded-xl border flex items-center justify-between text-xs font-bold ${
                        voted
                          ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                          : 'bg-[#FAF7F2] border-[#E5DFD3] text-[#525B6E]'
                      }`}
                    >
                      <span>{p.name}</span>
                      <span>{voted ? '✓ Voted' : 'Deciding…'}</span>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={revealGalleryResults}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-sm transition"
              >
                <Sparkles className="w-4 h-4" />
                Dramatic Reveal &amp; Score!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== PHASE 4: DRAMATIC REVEAL & SCORING ==================== */}
      {phase === 'reveal' && currentArtist && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            {/* Real Prompt Spotlight Banner */}
            <div className="cardstock-card rounded-2xl p-6 bg-[#ECFDF5] border-2 border-[#059669] text-center space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-white text-[#065F46] border border-[#A7F3D0]">
                <Sparkles className="w-3.5 h-3.5" />
                {currentArtist.name}&apos;s Real Secret Prompt
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                &ldquo;{assignedPrompts[currentArtist.id]}&rdquo;
              </h2>
            </div>

            {/* Full Breakdown of Options, Authors, Voters & Hearts */}
            <div className="cardstock-card rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-lg font-bold text-[#1F2430]">
                Who Wrote What — And Who Got Fooled!
              </h3>
              {shuffledOptions.map((opt) => {
                const voters = Object.entries(votesByPlayer)
                  .filter(([, oid]) => oid === opt.id)
                  .map(([pid]) => roster.find((r) => r.id === pid)?.name ?? 'Player');
                const likes = Object.values(likesByPlayer).filter((oid) => oid === opt.id).length;

                return (
                  <div
                    key={opt.id}
                    className={`p-4 rounded-xl border-2 space-y-2 ${
                      opt.isTruth
                        ? 'bg-[#ECFDF5] border-[#059669]'
                        : voters.length > 0
                          ? 'bg-[#FFFBEB] border-[#F59E0B]'
                          : 'bg-white border-[#E5DFD3]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-display text-lg font-extrabold text-[#1F2430]">
                        {opt.text}
                      </p>
                      <div className="flex items-center gap-1.5">
                        {likes > 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                            <Heart className="w-3 h-3 fill-current" />
                            {likes}
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                            opt.isTruth
                              ? 'bg-[#047857] text-white'
                              : 'bg-[#6D28D9] text-white'
                          }`}
                        >
                          {opt.isTruth
                            ? `★ REAL (${currentArtist.name})`
                            : `Fake by ${opt.authorName}`}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#525B6E]">
                        {voters.length > 0 ? (
                          <>
                            {opt.isTruth ? 'Spotted Truth (+1000 ea): ' : 'Fooled! (+500 ea): '}
                            <strong className="text-[#1F2430]">{voters.join(', ')}</strong>
                          </>
                        ) : (
                          'No votes on this title.'
                        )}
                      </span>
                      {voters.length > 0 && (
                        <span className="font-extrabold text-[#047857]">
                          {opt.isTruth
                            ? `${currentArtist.name} +${voters.length * 500}`
                            : `${opt.authorName} +${voters.length * 500}`}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Auto Payouts, Standings & Next Artist */}
          <div className="lg:col-span-5 space-y-4">
            <div className="cardstock-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  Gallery Payouts
                </h3>
                <span className="text-xs font-bold text-[#525B6E]">
                  +1000 Truth · +500 Artist/Bluff
                </span>
              </div>

              <div className="space-y-2">
                {revealScoreRows.map((row) => {
                  const col = getMarkerColor(row.colorId);
                  return (
                    <div
                      key={row.playerId}
                      className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: col.hex }}
                          />
                          <span className="text-sm font-bold text-[#1F2430] truncate">
                            {row.playerName}
                          </span>
                          {row.likesReceived > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#BE123C]">
                              <Heart className="w-3 h-3 fill-current" />
                              {row.likesReceived}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#525B6E]">
                          {[
                            row.truthPoints > 0 && `+${row.truthPoints} Truth`,
                            row.artistPoints > 0 && `+${row.artistPoints} Artist`,
                            row.bluffPoints > 0 && `+${row.bluffPoints} Fooled`,
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'No points this painting'}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-extrabold tabular-nums ${
                          row.totalDelta > 0 ? 'text-[#047857]' : 'text-[#6B7280]'
                        }`}
                      >
                        {row.totalDelta > 0 ? `+${row.totalDelta}` : '0'}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2 pt-2 border-t border-[#E5DFD3]">
                <button
                  type="button"
                  disabled={pointsBanked}
                  onClick={bankRevealPoints}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-sm transition ${
                    pointsBanked
                      ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                      : 'text-white bg-[#047857] hover:bg-[#065F46] shadow-sm'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {pointsBanked ? 'Points Banked to Scoreboard!' : 'Bank Points to Scoreboard'}
                </button>

                <button
                  type="button"
                  onClick={advanceToNextArtist}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] shadow-sm transition"
                >
                  {allArtistsDone
                    ? `Deal Fresh Prompts for Round ${round + 1}!`
                    : 'Next Artist’s Masterpiece'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Mini Leaderboard */}
            <div className="cardstock-card rounded-2xl p-4 space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                Drawful Gallery Standings
              </p>
              {sortedLeaderboard.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between text-xs font-bold px-2.5 py-1.5 rounded-lg bg-[#FAF7F2]"
                >
                  <span className="text-[#1F2430]">
                    #{idx + 1} {p.name}
                  </span>
                  <span className="text-[#1D4ED8] tabular-nums">
                    {p.score.toLocaleString()} pts
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DrawfulModule;
