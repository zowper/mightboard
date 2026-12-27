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
  RotateCcw,
  Send,
  Shuffle,
  Sparkles,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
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
  timerSecondsLeft: number;
  timerRunning: boolean;
  artistIndex: number;
  totalArtists: number;
  artistId: string | null;
  artistName: string;
  artistColorId: MarkerColorId;
  submittedBlufferIds: string[];
  expectedBluffers: number;
  options: PublicOption[];
  votedPlayerIds: string[];
  expectedVoters: number;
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
const WIZARD_STEPS = ['Prompts', '60s Sketch', 'Fake Titles', 'Vote & Reveal'];

const DrawfulModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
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
  // Splits Solo Step 1 (Deal Prompts) from Step 2 (60s Sketch)
  const [sketchStepActive, setSketchStepActive] = useState(false);

  // Step 1: Assigned private prompt per playerId
  const [assignedPrompts, setAssignedPrompts] = useState<Record<string, string>>({});
  const [peekPlayerIndex, setPeekPlayerIndex] = useState(0);
  const [peekedIds, setPeekedIds] = useState<string[]>([]);
  const [hostSelfRevealed, setHostSelfRevealed] = useState(false);

  // Step 2: Built-in 60s sketch timer
  const [timerSecondsLeft, setTimerSecondsLeft] = useState(SKETCH_DURATION);
  const [timerRunning, setTimerRunning] = useState(false);

  // Step 3-4: Gallery Spotlight state
  const [artistIndex, setArtistIndex] = useState(0);
  const [finishedArtistIds, setFinishedArtistIds] = useState<string[]>([]);
  const [bluffsByAuthor, setBluffsByAuthor] = useState<Record<string, string>>({});
  const [soloBluffAuthorId, setSoloBluffAuthorId] = useState('');
  const [soloBluffText, setSoloBluffText] = useState('');
  const [hostBluffText, setHostBluffText] = useState('');

  // Voting & likes
  const [shuffledOptions, setShuffledOptions] = useState<BluffItem[]>([]);
  const [votesByPlayer, setVotesByPlayer] = useState<Record<string, string>>({});
  const [likesByPlayer, setLikesByPlayer] = useState<Record<string, string>>({});
  const [soloActiveVoterId, setSoloActiveVoterId] = useState('');

  // Banked flag (auto-banked on Reveal)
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

  // Host publishes Live Table state with STRICT ZERO-LEAK PRIVACY
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost || !currentArtist) return;

    const isReveal = phase === 'reveal';
    const publicOptions: PublicOption[] =
      phase === 'voting' || isReveal
        ? shuffledOptions.map((opt) => {
            if (!isReveal) {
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
    setSketchStepActive(false);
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
  };

  const revealGalleryResults = () => {
    // Auto-bank points cleanly on Reveal (no extra Bank Points button needed)
    if (!pointsBanked) {
      bankRevealPoints();
    }
    setPhase('reveal');
    if (currentArtist && !finishedArtistIds.includes(currentArtist.id)) {
      setFinishedArtistIds((prev) => [...prev, currentArtist.id]);
    }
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
      return <GuestSyncCard title="Syncing Drawful…" />;
    }

    const amArtist = Boolean(myId && pub.artistId === myId);
    const pct = Math.max(0, Math.min(100, (pub.timerSecondsLeft / SKETCH_DURATION) * 100));
    const guestStep =
      pub.phase === 'prompts' ? 1 : pub.phase === 'bluffs' ? 2 : 3;

    return (
      <div className="space-y-3">
        <GameStepBar
          steps={WIZARD_STEPS}
          currentStep={guestStep}
          accentColor={game.accentColor}
          rightSlot={
            <span className="text-xs font-extrabold text-[#1F2430]">Rd {pub.round}</span>
          }
        />

        {pub.phase === 'prompts' && (
          <div className="space-y-3">
            <StageCard
              title="Your Secret Prompt"
              hint="Draw on your whiteboard — no letters or words."
              accentColor="#7C3AED"
              padding="compact"
            >
              {guestPromptVisible ? (
                <div className="whiteboard-frame rounded-xl p-5 text-center space-y-3">
                  <p className="font-display text-2xl font-extrabold text-[#1F2430]">
                    {priv?.secretPrompt ?? 'Waiting for Host…'}
                  </p>
                  <SecondaryButton size="sm" variant="warm" onClick={() => setGuestPromptVisible(false)}>
                    Hide Prompt
                  </SecondaryButton>
                </div>
              ) : (
                <PrimaryButton
                  fullWidth
                  tone="plum"
                  size="lg"
                  icon={<Eye className="w-4 h-4" />}
                  onClick={() => {
                    setGuestPromptVisible(true);
                    playClick(soundEnabled);
                  }}
                >
                  Tap to View Secret Prompt
                </PrimaryButton>
              )}
            </StageCard>

            <StageCard title="60s Sketch Clock" padding="compact">
              <div className="text-center space-y-2">
                <div
                  className={`font-display text-4xl font-extrabold tabular-nums ${
                    pub.timerSecondsLeft <= 10 && pub.timerSecondsLeft > 0
                      ? 'text-[#BE123C]'
                      : 'text-[#1F2430]'
                  }`}
                >
                  0:{String(pub.timerSecondsLeft).padStart(2, '0')}
                </div>
                <div className="h-2 rounded-full bg-[#F5EFE6] overflow-hidden border border-[#E5DFD3]">
                  <div
                    className="h-full transition-all duration-500 rounded-full"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: pub.timerSecondsLeft <= 10 ? '#BE123C' : '#047857',
                    }}
                  />
                </div>
              </div>
            </StageCard>
          </div>
        )}

        {pub.phase === 'bluffs' && (
          <StageCard
            eyebrow={`Artwork ${pub.artistIndex + 1} of ${pub.totalArtists}`}
            title={`${pub.artistName}${amArtist ? ' (You!)' : ''}`}
            hint={
              amArtist
                ? 'Hold up your whiteboard while others invent fake titles.'
                : 'Write a believable fake title for this drawing.'
            }
            accentColor={getMarkerColor(pub.artistColorId).hex}
            padding="compact"
          >
            {amArtist ? (
              <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3.5 text-center text-xs font-bold text-[#065F46]">
                {pub.submittedBlufferIds.length} / {pub.expectedBluffers} fake titles submitted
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
                className="space-y-2.5"
              >
                <input
                  type="text"
                  maxLength={90}
                  value={guestBluffInput}
                  onChange={(e) => {
                    setGuestBluffInput(e.target.value);
                    setGuestBluffSent(false);
                  }}
                  placeholder="Type a convincing fake title…"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
                <PrimaryButton
                  type="submit"
                  fullWidth
                  disabled={!guestBluffInput.trim()}
                  icon={<Send className="w-4 h-4" />}
                >
                  {priv?.mySubmittedBluff ? 'Update Fake Title' : 'Submit Fake Title'}
                </PrimaryButton>
                {(priv?.mySubmittedBluff || guestBluffSent) && (
                  <p className="text-xs font-bold text-[#047857] flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    {priv?.mySubmittedBluff ? `Locked: "${priv.mySubmittedBluff}"` : 'Sent!'}
                  </p>
                )}
              </form>
            )}
          </StageCard>
        )}

        {pub.phase === 'voting' && (
          <StageCard
            title={amArtist ? 'Everyone Is Voting!' : `Spot ${pub.artistName}'s Real Prompt`}
            headerAction={
              <span className="text-xs font-bold text-[#525B6E] tabular-nums">
                {pub.votedPlayerIds.length}/{pub.expectedVoters}
              </span>
            }
            padding="compact"
          >
            <div className="space-y-2">
              {pub.options.map((opt, idx) => {
                const isMyDecoy = priv?.myDecoyOptionId === opt.id;
                const isMyVote = priv?.myVotedOptionId === opt.id;
                const isMyLike = priv?.myLikedOptionId === opt.id;
                const canVote = !amArtist && !isMyDecoy;
                return (
                  <div
                    key={opt.id}
                    className={`rounded-xl border-2 p-3 flex items-center gap-2.5 ${
                      isMyVote
                        ? 'bg-[#EFF6FF] border-[#1D4ED8]'
                        : isMyDecoy
                          ? 'bg-[#FAF7F2] border-[#D3C9B8]'
                          : 'bg-white border-[#E5DFD3]'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={!canVote}
                      onClick={() => {
                        sync.sendAction('cast-vote', { optionId: opt.id });
                        playClick(soundEnabled);
                      }}
                      className="flex-1 text-left flex items-center gap-2.5 disabled:cursor-default min-w-0"
                    >
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 ${
                          isMyVote
                            ? 'bg-[#1D4ED8] text-white'
                            : 'bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#1F2430] break-words">{opt.text}</p>
                        {isMyDecoy && (
                          <span className="text-[10px] font-extrabold uppercase text-[#6D28D9]">
                            Your Decoy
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
                      className={`p-2 rounded-lg border shrink-0 ${
                        isMyLike
                          ? 'bg-[#FFF1F2] border-[#BE123C] text-[#BE123C]'
                          : 'bg-white border-[#E5DFD3] text-[#6B7280]'
                      }`}
                      aria-label="Like title"
                    >
                      <Heart className={`w-4 h-4 ${isMyLike ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                );
              })}
            </div>
          </StageCard>
        )}

        {pub.phase === 'reveal' && (
          <div className="space-y-3">
            <StageCard
              eyebrow={`${pub.artistName}'s Real Prompt`}
              title={`"${pub.revealedRealPrompt}"`}
              accentColor="#059669"
              padding="compact"
            >
              <div className="space-y-2">
                {pub.options.map((opt) => (
                  <div
                    key={opt.id}
                    className={`p-3 rounded-xl border-2 ${
                      opt.isTruth
                        ? 'bg-[#ECFDF5] border-[#059669]'
                        : 'bg-white border-[#E5DFD3]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <p className="font-bold text-sm text-[#1F2430]">{opt.text}</p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                          opt.isTruth
                            ? 'bg-[#047857] text-white'
                            : 'bg-[#F5F3FF] text-[#5B21B6]'
                        }`}
                      >
                        {opt.isTruth ? '★ REAL' : opt.authorName}
                      </span>
                    </div>
                    {opt.voterNames && opt.voterNames.length > 0 && (
                      <p className="mt-1 text-xs text-[#525B6E]">
                        {opt.isTruth ? 'Spotted: ' : 'Fooled: '}
                        <strong className="text-[#1F2430]">{opt.voterNames.join(', ')}</strong>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </StageCard>

            {pub.revealScoreRows && pub.revealScoreRows.some((r) => r.totalDelta > 0) && (
              <CompactScoreStrip
                left="Earned"
                items={pub.revealScoreRows
                  .filter((r) => r.totalDelta > 0)
                  .map((r) => ({
                    label: r.playerName,
                    value: `+${r.totalDelta}`,
                    tone: 'emerald' as const,
                    dotColor: getMarkerColor(r.colorId).hex,
                  }))}
              />
            )}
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

  // Strict 4-step wizard index:
  // 0 = Deal Prompts (Solo), 1 = 60s Sketch (Solo after deal, or Live immediate), 2 = Fake Titles, 3 = Vote & Reveal
  const currentStepIdx =
    phase === 'prompts'
      ? sync.isLiveRoom || sketchStepActive
        ? 1
        : 0
      : phase === 'bluffs'
        ? 2
        : 3;

  const currentPeekPlayer = roster[peekPlayerIndex % Math.max(1, roster.length)];
  const activePackLabel =
    categoryFilter === 'all'
      ? 'All Packs'
      : (DRAWFUL_CATEGORIES.find((c) => c.id === categoryFilter)?.label ?? 'All Packs');

  const handleWizardBack = () => {
    if (phase === 'prompts' && sketchStepActive && !sync.isLiveRoom) {
      setSketchStepActive(false);
    } else if (phase === 'bluffs') {
      setPhase('prompts');
      setSketchStepActive(true);
    } else if (phase === 'voting') {
      setPhase('bluffs');
    } else if (phase === 'reveal') {
      setPhase('voting');
    }
    playClick(soundEnabled);
  };

  return (
    <div className="space-y-3">
      {/* 4-Step Wizard Bar */}
      <GameStepBar
        steps={WIZARD_STEPS}
        currentStep={currentStepIdx}
        onBack={currentStepIdx > 0 && !(sync.isLiveRoom && currentStepIdx === 1) ? handleWizardBack : undefined}
        accentColor={game.accentColor}
        rightSlot={
          <span className="text-xs font-extrabold text-[#1F2430] tabular-nums">
            Rd {round}
          </span>
        }
      />

      {/* Compact Options Disclosure */}
      <OptionsDisclosure
        summary={[`${roster.length} Artists`, activePackLabel, 'Re-Deal']}
      >
        <ChoicePills
          label={`Prompt Pack (${DRAWFUL_PROMPTS.length} Prompts)`}
          size="sm"
          options={[
            { value: 'all' as 'all' | DrawfulCategory, label: `All Packs (${DRAWFUL_PROMPTS.length})` },
            ...DRAWFUL_CATEGORIES.map((cat) => ({
              value: cat.id as 'all' | DrawfulCategory,
              label: `${cat.label} (${DRAWFUL_PROMPTS.filter((p) => p.category === cat.id).length})`,
            })),
          ]}
          value={categoryFilter}
          onChange={(val) => {
            setCategoryFilter(val);
            playClick(soundEnabled);
          }}
        />

        {!sync.isLiveRoom && (
          <div className="space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Artists ({roster.length})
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
                placeholder="Add artist name…"
                className="flex-1 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
              <PrimaryButton
                type="submit"
                size="sm"
                disabled={!newPlayerName.trim() || roster.length >= 12}
                icon={<Plus className="w-3.5 h-3.5" />}
              >
                Add
              </PrimaryButton>
            </form>
          </div>
        )}

        <div className="pt-1 flex flex-wrap gap-2">
          <ConfirmButton
            label="Re-Deal Fresh Prompts"
            confirmLabel="Confirm Re-Deal?"
            icon={<Shuffle className="w-3.5 h-3.5" />}
            onConfirm={() => dealFreshPrompts(false)}
          />
        </div>
      </OptionsDisclosure>

      {/* ==================== STEP 1: DEAL SECRET PROMPTS (SOLO) ==================== */}
      {phase === 'prompts' && !sync.isLiveRoom && !sketchStepActive && currentPeekPlayer && (
        <div className="space-y-3">
          <PassPhoneCard
            mode="hold"
            playerName={currentPeekPlayer.name}
            stepBadge={`Artist ${(peekPlayerIndex % roster.length) + 1} of ${roster.length}`}
            markerColorId={currentPeekPlayer.colorId}
            resetKey={`${round}-${peekPlayerIndex}-${assignedPrompts[currentPeekPlayer.id]}`}
            title={`Pass to ${currentPeekPlayer.name}`}
            hint="Hold to memorize your prompt — no words or letters on your whiteboard!"
            revealLabel={`Hold to Peek (${currentPeekPlayer.name})`}
          >
            <div className="text-center space-y-2 py-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                Secret Prompt
              </span>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                {assignedPrompts[currentPeekPlayer.id]}
              </p>
            </div>
          </PassPhoneCard>

          <PrimaryButton
            fullWidth
            size="lg"
            icon={<CheckCircle2 className="w-4 h-4" />}
            onClick={() => {
              const cur = currentPeekPlayer;
              const nextPeeked = peekedIds.includes(cur.id) ? peekedIds : [...peekedIds, cur.id];
              setPeekedIds(nextPeeked);
              if (nextPeeked.length >= roster.length) {
                setSketchStepActive(true);
                playChime(soundEnabled);
              } else {
                const nextUnpeeked = roster.findIndex((p) => !nextPeeked.includes(p.id));
                setPeekPlayerIndex(
                  nextUnpeeked !== -1 ? nextUnpeeked : (peekPlayerIndex + 1) % roster.length
                );
                playClick(soundEnabled);
              }
            }}
          >
            {peekedIds.length + (peekedIds.includes(currentPeekPlayer.id) ? 0 : 1) >= roster.length
              ? 'Got It — Start 60s Sketch!'
              : 'Got It — Next Artist'}
          </PrimaryButton>

          {/* Compact artist peek status chips */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex flex-wrap gap-1.5">
              {roster.map((p, idx) => {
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
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                      isActive
                        ? 'bg-[#1F2430] text-white border-[#1F2430]'
                        : done
                          ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                          : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                    }`}
                  >
                    {done && <Check className="w-3 h-3" />}
                    {p.name}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                setSketchStepActive(true);
                playClick(soundEnabled);
              }}
              className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
            >
              Skip to 60s Timer
            </button>
          </div>
        </div>
      )}

      {/* ==================== STEP 2: 60s SKETCH ==================== */}
      {phase === 'prompts' && (sync.isLiveRoom || sketchStepActive) && (
        <div className="space-y-3">
          {sync.isLiveRoom && (
            <StageCard
              title="Your Private Prompt"
              hint={`Prompts dealt secretly to all ${sync.members.length} phones.`}
              accentColor="#6D28D9"
              padding="compact"
            >
              {hostSelfRevealed ? (
                <div className="whiteboard-frame rounded-xl p-4 text-center space-y-2.5">
                  <p className="font-display text-2xl font-extrabold text-[#1F2430]">
                    {(hostId && assignedPrompts[hostId]) || 'Deal prompts to begin'}
                  </p>
                  <SecondaryButton size="sm" variant="warm" onClick={() => setHostSelfRevealed(false)}>
                    Hide My Prompt
                  </SecondaryButton>
                </div>
              ) : (
                <PrimaryButton
                  fullWidth
                  tone="plum"
                  icon={<Eye className="w-4 h-4" />}
                  onClick={() => {
                    setHostSelfRevealed(true);
                    playClick(soundEnabled);
                  }}
                >
                  Tap to Peek at Your Prompt
                </PrimaryButton>
              )}
            </StageCard>
          )}

          <StageCard
            title="60-Second Sketch"
            hint="Draw simultaneously — no letters or words!"
            accentColor={game.accentColor}
            footer={
              <PrimaryButton
                fullWidth
                tone="ink"
                size="lg"
                trailingIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => openGalleryForArtist(0)}
              >
                Open Art Gallery
              </PrimaryButton>
            }
          >
            <div className="text-center space-y-4">
              <div
                className={`font-display text-6xl font-extrabold tabular-nums ${
                  timerSecondsLeft <= 10 && timerSecondsLeft > 0
                    ? 'text-[#BE123C]'
                    : 'text-[#1F2430]'
                }`}
              >
                0:{String(timerSecondsLeft).padStart(2, '0')}
              </div>

              <div className="h-2.5 rounded-full bg-[#F5EFE6] overflow-hidden border border-[#E5DFD3]">
                <div
                  className="h-full transition-all duration-500 rounded-full"
                  style={{
                    width: `${timerPct}%`,
                    backgroundColor: timerSecondsLeft <= 10 ? '#BE123C' : '#047857',
                  }}
                />
              </div>

              <div className="flex items-center justify-center gap-2">
                <PrimaryButton
                  tone={timerRunning ? 'amber' : 'emerald'}
                  size="lg"
                  icon={timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  onClick={() => {
                    if (timerSecondsLeft === 0) setTimerSecondsLeft(SKETCH_DURATION);
                    setTimerRunning((r) => !r);
                    playClick(soundEnabled);
                  }}
                >
                  {timerRunning ? 'Pause' : timerSecondsLeft === 60 ? 'Start 60s Timer' : 'Resume'}
                </PrimaryButton>
                <SecondaryButton
                  icon={<RotateCcw className="w-4 h-4" />}
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSecondsLeft(SKETCH_DURATION);
                    playClick(soundEnabled);
                  }}
                >
                  Reset
                </SecondaryButton>
              </div>
            </div>
          </StageCard>
        </div>
      )}

      {/* ==================== STEP 3: GALLERY & FAKE TITLES ==================== */}
      {phase === 'bluffs' && currentArtist && (
        <div className="space-y-3">
          <StageCard
            eyebrow={`Artwork ${artistIndex + 1} of ${roster.length}`}
            title={`${currentArtist.name}, Hold Up Your Whiteboard!`}
            accentColor={getMarkerColor(currentArtist.colorId).hex}
            padding="compact"
            footer={
              <PrimaryButton
                fullWidth
                size="lg"
                tone="emerald"
                icon={<Shuffle className="w-4 h-4" />}
                onClick={startVotingPhase}
              >
                Mix Real Prompt + {Object.keys(bluffsByAuthor).length} Decoys &amp; Vote
              </PrimaryButton>
            }
          >
            <div className="space-y-3.5">
              {/* Compact player submission chips (replaces bulky Bluff Box Status vertical list) */}
              <div className="flex flex-wrap items-center gap-1.5">
                {nonArtists.map((p) => {
                  const locked = Boolean(bluffsByAuthor[p.id]);
                  const active = !sync.isLiveRoom && soloBluffAuthorId === p.id;
                  const col = getMarkerColor(p.colorId);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={sync.isLiveRoom}
                      onClick={() => {
                        setSoloBluffAuthorId(p.id);
                        setSoloBluffText('');
                        playClick(soundEnabled);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                        active
                          ? 'text-white shadow-2xs'
                          : locked
                            ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                            : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                      }`}
                      style={
                        active
                          ? { backgroundColor: col.buttonBg, borderColor: col.buttonBg }
                          : undefined
                      }
                    >
                      {locked && <Check className="w-3 h-3" />}
                      {p.name}
                    </button>
                  );
                })}
                <span className="text-[11px] font-bold text-[#525B6E] ml-auto tabular-nums">
                  {Object.keys(bluffsByAuthor).length}/{nonArtists.length} in
                </span>
              </div>

              {sync.isLiveRoom ? (
                hostIsArtist ? (
                  <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3.5 text-center text-xs font-bold text-[#065F46]">
                    You’re the artist! Waiting for fake titles from other phones…
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!hostId || !hostBluffText.trim()) return;
                      submitBluff(hostId, hostBluffText);
                      setHostBluffText('');
                    }}
                    className="space-y-2"
                  >
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={90}
                        value={hostBluffText}
                        onChange={(e) => setHostBluffText(e.target.value)}
                        placeholder="Your fake title…"
                        className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                      />
                      <PrimaryButton
                        type="submit"
                        disabled={!hostBluffText.trim()}
                        icon={<Send className="w-4 h-4" />}
                      >
                        Lock
                      </PrimaryButton>
                    </div>
                    {hostId && bluffsByAuthor[hostId] && (
                      <p className="text-xs font-bold text-[#047857]">
                        ✓ Locked: &ldquo;{bluffsByAuthor[hostId]}&rdquo;
                      </p>
                    )}
                  </form>
                )
              ) : (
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
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    maxLength={90}
                    value={soloBluffText}
                    onChange={(e) => setSoloBluffText(e.target.value)}
                    placeholder={`Fake title by ${roster.find((r) => r.id === soloBluffAuthorId)?.name ?? 'Player'}…`}
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                  <PrimaryButton
                    type="submit"
                    disabled={!soloBluffAuthorId || !soloBluffText.trim()}
                    icon={<Lock className="w-4 h-4" />}
                  >
                    Lock
                  </PrimaryButton>
                </form>
              )}
            </div>
          </StageCard>

          <CollapsiblePanel
            title="Art Gallery Order"
            badge={`${finishedArtistIds.length}/${roster.length}`}
            icon={<Palette className="w-4 h-4" />}
          >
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
                        ? 'text-white'
                        : done
                          ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                          : 'bg-white text-[#1F2430] border-[#D3C9B8]'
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
          </CollapsiblePanel>
        </div>
      )}

      {/* ==================== STEP 4A: SHUFFLED VOTING ==================== */}
      {phase === 'voting' && currentArtist && (
        <StageCard
          eyebrow={`${currentArtist.name}'s Artwork`}
          title="Spot the Real Prompt!"
          headerAction={
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] tabular-nums">
              {Object.keys(votesByPlayer).length}/{nonArtists.length}
            </span>
          }
          accentColor={game.accentColor}
          padding="compact"
          footer={
            <PrimaryButton
              fullWidth
              size="lg"
              tone="coral"
              icon={<Sparkles className="w-4 h-4" />}
              onClick={revealGalleryResults}
            >
              Dramatic Reveal &amp; Score
            </PrimaryButton>
          }
        >
          <div className="space-y-3">
            {/* Compact Voter Chips */}
            <div className="flex flex-wrap gap-1.5">
              {nonArtists.map((p) => {
                const active = !sync.isLiveRoom && soloActiveVoterId === p.id;
                const voted = Boolean(votesByPlayer[p.id]);
                const col = getMarkerColor(p.colorId);
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={sync.isLiveRoom}
                    onClick={() => {
                      setSoloActiveVoterId(p.id);
                      playClick(soundEnabled);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                      active
                        ? 'text-white'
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
                    {voted && <Check className="w-3 h-3" />}
                    {p.name}
                  </button>
                );
              })}
            </div>

            {/* Shuffled Zero-Leak Options */}
            <div className="space-y-2">
              {shuffledOptions.map((opt, idx) => {
                const activeVoterId = sync.isLiveRoom ? hostId : soloActiveVoterId;
                const isOwnDecoy = Boolean(
                  activeVoterId && !opt.isTruth && opt.authorId === activeVoterId
                );
                const canVoteThis = Boolean(
                  activeVoterId && activeVoterId !== currentArtist.id && !isOwnDecoy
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
                    className={`rounded-xl border-2 p-3 flex items-center gap-2.5 transition ${
                      isSelectedByActive
                        ? 'bg-[#EFF6FF] border-[#1D4ED8]'
                        : 'bg-white border-[#E5DFD3]'
                    }`}
                  >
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
                      className="flex-1 text-left flex items-center gap-2.5 disabled:cursor-default min-w-0"
                    >
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-extrabold shrink-0 ${
                          isSelectedByActive
                            ? 'bg-[#1D4ED8] text-white'
                            : 'bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-base sm:text-lg font-bold text-[#1F2430] break-words">
                          {opt.text}
                        </p>
                        {((sync.isLiveRoom && hostOwnDecoy?.id === opt.id) ||
                          (!sync.isLiveRoom && isOwnDecoy)) && (
                          <span className="text-[10px] font-extrabold uppercase text-[#6D28D9]">
                            Own Decoy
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
                      className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-xs font-bold shrink-0 ${
                        isLikedByActive
                          ? 'bg-[#FFF1F2] border-[#BE123C] text-[#BE123C]'
                          : 'bg-white border-[#E5DFD3] text-[#6B7280]'
                      }`}
                      aria-label="Heart title"
                    >
                      <Heart className={`w-3.5 h-3.5 ${isLikedByActive ? 'fill-current' : ''}`} />
                      {totalLikes > 0 && <span>{totalLikes}</span>}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </StageCard>
      )}

      {/* ==================== STEP 4B: DRAMATIC REVEAL & AUTO-BANKED SCORING ==================== */}
      {phase === 'reveal' && currentArtist && (
        <div className="space-y-3">
          <RoundEndCard
            eyebrow={`${currentArtist.name}'s Real Prompt`}
            title={`"${assignedPrompts[currentArtist.id]}"`}
            detail="Points automatically added to standings (+1000 Truth · +500 Artist/Fooled)."
            tone="emerald"
            icon={<Sparkles className="w-5 h-5" />}
            hideHallOfFame={!allArtistsDone}
            primaryAction={{
              label: allArtistsDone
                ? `Deal Fresh Prompts (Round ${round + 1})`
                : 'Next Artist’s Masterpiece',
              onClick: advanceToNextArtist,
              icon: <ArrowRight className="w-4 h-4" />,
            }}
          >
            <div className="space-y-2">
              {shuffledOptions.map((opt) => {
                const voters = Object.entries(votesByPlayer)
                  .filter(([, oid]) => oid === opt.id)
                  .map(([pid]) => roster.find((r) => r.id === pid)?.name ?? 'Player');
                const likes = Object.values(likesByPlayer).filter((oid) => oid === opt.id).length;

                return (
                  <div
                    key={opt.id}
                    className={`p-3 rounded-xl border-2 space-y-1 ${
                      opt.isTruth
                        ? 'bg-[#ECFDF5] border-[#059669]'
                        : voters.length > 0
                          ? 'bg-[#FFFBEB] border-[#F59E0B]'
                          : 'bg-white border-[#E5DFD3]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <p className="font-bold text-sm text-[#1F2430]">{opt.text}</p>
                      <div className="flex items-center gap-1.5">
                        {likes > 0 && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FFF1F2] text-[#9F1239]">
                            <Heart className="w-3 h-3 fill-current" />
                            {likes}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                            opt.isTruth
                              ? 'bg-[#047857] text-white'
                              : 'bg-[#6D28D9] text-white'
                          }`}
                        >
                          {opt.isTruth ? `★ REAL (${currentArtist.name})` : opt.authorName}
                        </span>
                      </div>
                    </div>

                    {voters.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                        <span className="text-[#525B6E]">
                          {opt.isTruth ? 'Spotted: ' : 'Fooled: '}
                          <strong className="text-[#1F2430]">{voters.join(', ')}</strong>
                        </span>
                        <span className="font-extrabold text-[#047857]">
                          +{voters.length * 500}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </RoundEndCard>

          <CompactScoreStrip
            items={revealScoreRows
              .filter((r) => r.totalDelta > 0)
              .map((r) => ({
                label: r.playerName,
                value: `+${r.totalDelta}`,
                tone: 'emerald',
                dotColor: getMarkerColor(r.colorId).hex,
              }))}
          />

          <CollapsiblePanel
            title="Gallery Standings"
            badge={`${sortedLeaderboard[0]?.score.toLocaleString() ?? 0} top`}
            icon={<Trophy className="w-4 h-4" />}
          >
            <div className="space-y-1.5">
              {sortedLeaderboard.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between text-xs font-bold px-3 py-2 rounded-lg bg-[#FAF7F2]"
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
          </CollapsiblePanel>
        </div>
      )}
    </div>
  );
};

export default DrawfulModule;
