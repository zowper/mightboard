import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  Radio,
  RefreshCw,
  Shuffle,
  Sparkles,
  Timer as TimerIcon,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { useGameSync } from '../../hooks/useGameSync';
import { playBuzzer, playChime, playClick } from '../../utils/audio';
import { getMarkerColor } from '../../utils/colors';
import {
  BACK_TO_BACK_WORDS,
  type BackToBackTier,
  type BackToBackWord,
} from '../data/back-to-back';

type SlateMode = 'physical' | 'digital';
type RoundOutcome = 'pending' | 'miss' | 'single' | 'back-to-back';
type RoundPhase = 'prepare' | 'guessing' | 'bonus' | 'resolved';

interface RoundRecord {
  round: number;
  word: string;
  tier: BackToBackTier;
  cluesUsed: number;
  outcome: RoundOutcome;
}

interface BackToBackPublicState {
  slateMode: SlateMode;
  totalRounds: number;
  currentRound: number;
  phase: RoundPhase;
  tier: BackToBackTier;
  theme: string;
  revealedCount: number;
  /** Strictly ONLY face-up slates in digital mode! */
  revealedSlates: string[];
  /** Strictly null until bonusSlatesRevealed === true! */
  bonusSlates: string[] | null;
  /** Strictly null until mystery word is solved (bonus / resolved)! */
  mysteryWord: string | null;
  clueGiverMemberId: string | null;
  clueGiverName: string | null;
  clueGiverColorId: MarkerColorId;
  history: RoundRecord[];
  totalScore: number;
  gameFinished: boolean;
}

interface BackToBackPrivateState {
  isClueGiver: boolean;
  mysteryWord?: string;
  theme?: string;
  tier?: BackToBackTier;
  allFiveClues?: string[];
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getCoopBenchmark(score: number, totalRounds: number): {
  title: string;
  subtitle: string;
} {
  const ratio = totalRounds > 0 ? score / (totalRounds * 2) : 0;
  if (ratio >= 0.92) {
    return {
      title: 'Word-Association Legends!',
      subtitle: 'Unbelievable on-the-same-wavelength perfection — PlayPunk champions!',
    };
  }
  if (ratio >= 0.74) {
    return {
      title: 'Elite Back-to-Back Masters!',
      subtitle: 'Sharp instincts and fearless bonus guesses!',
    };
  }
  if (ratio >= 0.56) {
    return {
      title: 'Brilliant Teamwork!',
      subtitle: 'Your minds are seriously locked in together.',
    };
  }
  if (ratio >= 0.37) {
    return {
      title: 'Solid Warm-Up!',
      subtitle: 'Good synergy — chase a few more Back-to-Back bonuses next game!',
    };
  }
  return {
    title: 'Warming Up Those Clue-Building Gears!',
    subtitle: 'Try mixing direct and lateral clues on your 5 slates!',
  };
}

const TIER_META: Record<
  BackToBackTier,
  { label: string; bg: string; text: string; border: string }
> = {
  family: { label: 'Family', bg: '#ECFDF5', text: '#065F46', border: '#A7F3D0' },
  classic: { label: 'Classic', bg: '#EFF6FF', text: '#1E40AF', border: '#BFDBFE' },
  tricky: { label: 'Tricky', bg: '#F5F3FF', text: '#5B21B6', border: '#DDD6FE' },
};

const BackToBackCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openTimer,
  soundEnabled,
}) => {
  const sync = useGameSync<BackToBackPublicState, BackToBackPrivateState>(game.id);

  const [tierFilter, setTierFilter] = useState<'all' | BackToBackTier>('all');
  const [slateMode, setSlateMode] = useState<SlateMode>('physical');
  const [totalRounds, setTotalRounds] = useState<number>(8);

  const [wordQueue, setWordQueue] = useState<BackToBackWord[]>(() =>
    shuffleArray(BACK_TO_BACK_WORDS)
  );
  const [wordIdx, setWordIdx] = useState<number>(0);

  const [currentRound, setCurrentRound] = useState<number>(1);
  const [phase, setPhase] = useState<RoundPhase>('prepare');
  const [revealedCount, setRevealedCount] = useState<number>(1);

  // Digital 5-Slate Mode clues (shared for solo/host clue-giver OR guest clue-giver local draft)
  const [draftClues, setDraftClues] = useState<[string, string, string, string, string]>([
    '',
    '',
    '',
    '',
    '',
  ]);
  const [shuffledSlates, setShuffledSlates] = useState<string[]>([]);
  const [bonusSlatesRevealed, setBonusSlatesRevealed] = useState<boolean>(false);
  const [bonusGuessInput, setBonusGuessInput] = useState<string>('');

  // History of 8 (or N) double-sided tokens
  const [history, setHistory] = useState<RoundRecord[]>([]);
  const [clueGiverIdx, setClueGiverIdx] = useState<number>(0);
  const [selectedLiveClueGiverId, setSelectedLiveClueGiverId] = useState<string | null>(null);
  const [wordVisibleAtEnd, setWordVisibleAtEnd] = useState<boolean>(false);

  const filteredPool = useMemo(() => {
    if (tierFilter === 'all') return BACK_TO_BACK_WORDS;
    return BACK_TO_BACK_WORDS.filter((w) => w.tier === tierFilter);
  }, [tierFilter]);

  const currentWord = wordQueue[wordIdx % wordQueue.length] ?? filteredPool[0];

  // Determine active Clue-Giver (in Live Room: from sync.members; in Solo: from players)
  const liveClueGiver = useMemo(() => {
    if (!sync.isLiveRoom || !sync.isHost || sync.members.length === 0) return null;
    if (selectedLiveClueGiverId) {
      const found = sync.members.find((m) => m.id === selectedLiveClueGiverId);
      if (found) return found;
    }
    return sync.members[clueGiverIdx % sync.members.length];
  }, [sync.isLiveRoom, sync.isHost, sync.members, selectedLiveClueGiverId, clueGiverIdx]);

  const soloClueGiver = players.length > 0 ? players[clueGiverIdx % players.length] : null;
  const activeClueGiverName = sync.isLiveRoom
    ? (liveClueGiver?.name ?? 'Clue-Giver')
    : (soloClueGiver?.name ?? 'Clue-Giver');
  const activeClueGiverColorId: MarkerColorId = sync.isLiveRoom
    ? (liveClueGiver?.colorId ?? 'cobalt')
    : (soloClueGiver?.colorId ?? 'cobalt');

  const totalScore = useMemo(
    () =>
      history.reduce(
        (acc, r) => acc + (r.outcome === 'back-to-back' ? 2 : r.outcome === 'single' ? 1 : 0),
        0
      ),
    [history]
  );

  const gameFinished = history.length >= totalRounds;

  // Host publishes live state & strictly private Mystery Word + 5 clues ONLY to Clue-Giver!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    const isWordPublic = phase === 'bonus' || phase === 'resolved';
    const publicPayload: BackToBackPublicState = {
      slateMode,
      totalRounds,
      currentRound,
      phase,
      tier: currentWord.tier,
      theme: currentWord.theme,
      revealedCount,
      revealedSlates:
        slateMode === 'digital' && phase !== 'prepare'
          ? shuffledSlates.slice(0, revealedCount)
          : [],
      bonusSlates:
        slateMode === 'digital' && bonusSlatesRevealed
          ? shuffledSlates.slice(revealedCount)
          : null,
      mysteryWord: isWordPublic ? currentWord.word : null,
      clueGiverMemberId: liveClueGiver?.id ?? null,
      clueGiverName: liveClueGiver?.name ?? null,
      clueGiverColorId: liveClueGiver?.colorId ?? 'cobalt',
      history,
      totalScore,
      gameFinished,
    };

    const privateMap: Record<string, BackToBackPrivateState | null> = {};
    sync.members.forEach((m) => {
      if (liveClueGiver && m.id === liveClueGiver.id) {
        privateMap[m.id] = {
          isClueGiver: true,
          mysteryWord: currentWord.word,
          theme: currentWord.theme,
          tier: currentWord.tier,
          allFiveClues: shuffledSlates.length === 5 ? shuffledSlates : undefined,
        };
      } else {
        privateMap[m.id] = { isClueGiver: false };
      }
    });

    sync.publishState(publicPayload, privateMap);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    slateMode,
    totalRounds,
    currentRound,
    phase,
    currentWord.word,
    currentWord.tier,
    currentWord.theme,
    revealedCount,
    shuffledSlates,
    bonusSlatesRevealed,
    liveClueGiver,
    history,
    totalScore,
    gameFinished,
  ]);

  // Host receives Guest Clue-Giver actions (submit-slates, start-physical-guessing, skip-word)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (!liveClueGiver || from.id !== liveClueGiver.id) return;
      const data = (payload ?? {}) as Record<string, unknown>;
      if (type === 'submit-slates' && phase === 'prepare') {
        const raw = Array.isArray(data.clues) ? data.clues : [];
        const cleaned = raw.map((c) => String(c ?? '').trim()).filter(Boolean);
        if (cleaned.length >= 5) {
          setShuffledSlates(shuffleArray(cleaned.slice(0, 5)));
          setRevealedCount(1);
          setBonusSlatesRevealed(false);
          setBonusGuessInput('');
          setPhase('guessing');
          playChime(soundEnabled);
        }
      } else if (type === 'start-physical-guessing' && phase === 'prepare') {
        setRevealedCount(1);
        setPhase('guessing');
        playChime(soundEnabled);
      } else if (type === 'skip-word' && phase === 'prepare') {
        setWordIdx((prev) => {
          if (prev + 1 >= wordQueue.length) {
            setWordQueue(shuffleArray(filteredPool));
            return 0;
          }
          return prev + 1;
        });
        playClick(soundEnabled);
      }
    });
  }, [sync, liveClueGiver, phase, wordQueue.length, filteredPool, soundEnabled]);

  // Reset Guest's local draft clues on new round
  const viewCurrentRound = sync.isGuest ? (sync.publicState?.currentRound ?? 1) : currentRound;
  useEffect(() => {
    if (sync.isGuest) {
      setDraftClues(['', '', '', '', '']);
    }
  }, [viewCurrentRound, sync.isGuest]);

  const handleTierChange = (next: 'all' | BackToBackTier) => {
    setTierFilter(next);
    const pool =
      next === 'all' ? BACK_TO_BACK_WORDS : BACK_TO_BACK_WORDS.filter((w) => w.tier === next);
    setWordQueue(shuffleArray(pool));
    setWordIdx(0);
    playClick(soundEnabled);
  };

  const skipWord = () => {
    setWordIdx((prev) => {
      if (prev + 1 >= wordQueue.length) {
        setWordQueue(shuffleArray(filteredPool));
        return 0;
      }
      return prev + 1;
    });
    playClick(soundEnabled);
  };

  const startPhysicalGuessing = () => {
    setRevealedCount(1);
    setPhase('guessing');
    playChime(soundEnabled);
  };

  const lockDigitalSlates = () => {
    const cleaned = draftClues.map((c) => c.trim()).filter(Boolean);
    if (cleaned.length < 5) return;
    if (sync.isGuest) {
      sync.sendAction('submit-slates', { clues: cleaned.slice(0, 5) });
      playChime(soundEnabled);
      return;
    }
    setShuffledSlates(shuffleArray(cleaned.slice(0, 5)));
    setRevealedCount(1);
    setBonusSlatesRevealed(false);
    setBonusGuessInput('');
    setPhase('guessing');
    playChime(soundEnabled);
  };

  const flipNextSlate = () => {
    if (revealedCount < 5) {
      setRevealedCount((c) => c + 1);
      playClick(soundEnabled);
    }
  };

  const handleMysteryWordGuessed = () => {
    const hiddenLeft = 5 - revealedCount;
    playChime(soundEnabled);
    if (hiddenLeft > 0) {
      setPhase('bonus');
    } else {
      finalizeRound('single');
    }
  };

  const finalizeRound = (outcome: Exclude<RoundOutcome, 'pending'>) => {
    if (outcome === 'back-to-back') {
      playChime(soundEnabled);
      window.setTimeout(() => playChime(soundEnabled), 220);
    } else if (outcome === 'single') {
      playChime(soundEnabled);
    } else {
      playBuzzer(soundEnabled);
    }

    const record: RoundRecord = {
      round: currentRound,
      word: currentWord.word,
      tier: currentWord.tier,
      cluesUsed: revealedCount,
      outcome,
    };
    setHistory((prev) => [...prev, record]);
    setBonusSlatesRevealed(true);
    setWordVisibleAtEnd(true);
    setPhase('resolved');

    const pts = outcome === 'back-to-back' ? 2 : outcome === 'single' ? 1 : 0;
    if (pts > 0 && players.length > 0) {
      players.forEach((p) => {
        awardPoints(
          p.id,
          pts,
          `Back to Back Rd ${currentRound}${outcome === 'back-to-back' ? ' (2x Bonus!)' : ''}`
        );
      });
    }
  };

  const advanceNextRound = () => {
    setCurrentRound((r) => r + 1);
    setClueGiverIdx((i) => i + 1);
    setSelectedLiveClueGiverId(null);
    skipWord();
    setDraftClues(['', '', '', '', '']);
    setShuffledSlates([]);
    setRevealedCount(1);
    setBonusSlatesRevealed(false);
    setBonusGuessInput('');
    setWordVisibleAtEnd(false);
    setPhase('prepare');
  };

  const resetSession = (roundsCount = totalRounds) => {
    setTotalRounds(roundsCount);
    setHistory([]);
    setCurrentRound(1);
    setClueGiverIdx(0);
    setSelectedLiveClueGiverId(null);
    setDraftClues(['', '', '', '', '']);
    setShuffledSlates([]);
    setRevealedCount(1);
    setBonusSlatesRevealed(false);
    setBonusGuessInput('');
    setWordVisibleAtEnd(false);
    setPhase('prepare');
    setWordQueue(shuffleArray(filteredPool));
    setWordIdx(0);
    playClick(soundEnabled);
  };

  // === Unified View Model ===
  const ps = sync.isGuest ? sync.publicState : null;
  const viewSlateMode: SlateMode = sync.isGuest ? (ps?.slateMode ?? 'physical') : slateMode;
  const viewTotalRounds = sync.isGuest ? (ps?.totalRounds ?? 8) : totalRounds;
  const viewPhase: RoundPhase = sync.isGuest ? (ps?.phase ?? 'prepare') : phase;
  const viewRevealedCount = sync.isGuest ? (ps?.revealedCount ?? 1) : revealedCount;
  const viewHistory = sync.isGuest ? (ps?.history ?? []) : history;
  const viewTotalScore = sync.isGuest ? (ps?.totalScore ?? 0) : totalScore;
  const viewGameFinished = sync.isGuest ? Boolean(ps?.gameFinished) : gameFinished;
  const viewClueGiverName = sync.isGuest ? (ps?.clueGiverName ?? 'Clue-Giver') : activeClueGiverName;
  const viewClueGiverColor = getMarkerColor(
    sync.isGuest ? (ps?.clueGiverColorId ?? 'cobalt') : activeClueGiverColorId
  );

  // Strict Zero-Leak Private Role Check:
  const amIClueGiver = !sync.isLiveRoom || Boolean(sync.myPrivate?.isClueGiver);
  const mySecretWord = !sync.isLiveRoom
    ? currentWord.word
    : sync.myPrivate?.isClueGiver
      ? (sync.myPrivate.mysteryWord ?? null)
      : null;
  const mySecretTier: BackToBackTier = !sync.isLiveRoom
    ? currentWord.tier
    : (sync.myPrivate?.tier ?? ps?.tier ?? currentWord.tier);
  const mySecretTheme = !sync.isLiveRoom
    ? currentWord.theme
    : (sync.myPrivate?.theme ?? ps?.theme ?? currentWord.theme);

  const publicMysteryWord = !sync.isLiveRoom
    ? currentWord.word
    : sync.isGuest
      ? (ps?.mysteryWord ?? null)
      : phase === 'bonus' || phase === 'resolved'
        ? currentWord.word
        : null;

  const viewRevealedSlates = sync.isGuest
    ? (ps?.revealedSlates ?? [])
    : shuffledSlates.slice(0, revealedCount);
  const viewBonusSlates = sync.isGuest
    ? (ps?.bonusSlates ?? null)
    : bonusSlatesRevealed
      ? shuffledSlates.slice(revealedCount)
      : null;
  const viewBonusSlatesRevealed = sync.isGuest
    ? Boolean(ps?.bonusSlates !== null)
    : bonusSlatesRevealed;

  const hiddenRemaining = 5 - viewRevealedCount;
  const filledDigitalCount = draftClues.filter((c) => c.trim().length > 0).length;

  const digitalClueValidation = useMemo(() => {
    const normalized = draftClues.map((c) => c.trim().toLowerCase()).filter(Boolean);
    const uniqueCount = new Set(normalized).size;
    const hasDuplicates = uniqueCount < normalized.length;
    const secretLower = (mySecretWord ?? '').trim().toLowerCase();
    const containsMysteryWord =
      secretLower.length > 0 && normalized.some((c) => c === secretLower);
    return {
      hasDuplicates,
      containsMysteryWord,
      canLock: filledDigitalCount === 5 && !hasDuplicates && !containsMysteryWord,
    };
  }, [draftClues, filledDigitalCount, mySecretWord]);

  const normalizedBonusGuess = bonusGuessInput.trim().toLowerCase();
  const bonusMatchedWord =
    viewBonusSlatesRevealed && normalizedBonusGuess && viewBonusSlates
      ? viewBonusSlates.find((w) => w.trim().toLowerCase() === normalizedBonusGuess) ?? null
      : null;

  if (sync.isGuest && !ps) {
    return (
      <div className="cardstock-card rounded-3xl p-8 text-center space-y-2">
        <Radio className="w-8 h-8 text-[#2563EB] mx-auto animate-pulse" />
        <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
          Syncing Back to Back…
        </h3>
        <p className="text-sm text-[#525B6E]">
          Connected to Live Table <span className="font-mono font-bold">{sync.roomCode}</span>. Waiting for Host’s table state!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Live Table Clue-Giver Assignment Strip */}
      {sync.isLiveRoom && (
        <div className="cardstock-card rounded-2xl p-4 bg-[#EFF6FF] border-[#BFDBFE]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#1E40AF]">
              <Radio className="w-4 h-4" />
              Live Multi-Phone Back to Back • Room {sync.roomCode}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-white text-[#1E40AF] border border-[#BFDBFE]">
              Clue-Giver: {viewClueGiverName}
              {amIClueGiver ? ' (YOU!)' : ''}
            </span>
          </div>

          {sync.isHost ? (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#1E40AF]">
                Tap who is the <strong>Clue-Giver</strong> this round — ONLY their phone receives the secret Mystery Word!
              </p>
              <div className="flex flex-wrap gap-1.5">
                {sync.members.map((m) => {
                  const col = getMarkerColor(m.colorId);
                  const isSelected = liveClueGiver?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={phase !== 'prepare'}
                      onClick={() => {
                        setSelectedLiveClueGiverId(m.id);
                        playClick(soundEnabled);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition disabled:opacity-60 disabled:cursor-not-allowed ${
                        isSelected
                          ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-sm'
                          : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/70"
                        style={{ backgroundColor: col.hex }}
                      />
                      {m.name}
                      {m.id === sync.me?.id ? ' (You)' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="text-xs font-semibold text-[#1E40AF]">
              {amIClueGiver
                ? 'You are the Clue-Giver! Peek at your Mystery Word privately below and craft 5 clever single-word clues.'
                : `${viewClueGiverName} is the Clue-Giver this round — get ready to deduce their 5 shuffled clues!`}
            </p>
          )}
        </div>
      )}

      {/* Top Controls & 8-Round Double-Sided Token Tray */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5">
        {sync.isHost && (
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            {/* Workflow Mode Toggle (locked mid-round so revealed slates stay consistent) */}
            <div className="flex items-center gap-1 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
              <button
                type="button"
                disabled={phase !== 'prepare'}
                onClick={() => {
                  setSlateMode('physical');
                  playClick(soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition disabled:opacity-60 disabled:cursor-not-allowed ${
                  slateMode === 'physical'
                    ? 'bg-[#1D4ED8] text-white shadow-sm'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                5 Physical Whiteboards
              </button>
              <button
                type="button"
                disabled={phase !== 'prepare'}
                onClick={() => {
                  setSlateMode('digital');
                  playClick(soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition disabled:opacity-60 disabled:cursor-not-allowed ${
                  slateMode === 'digital'
                    ? 'bg-[#1D4ED8] text-white shadow-sm'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                Digital 5-Slate Deck
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'family', 'classic', 'tricky'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => handleTierChange(tier)}
                  className={`px-2.5 py-1 rounded-full text-xs font-bold border transition ${
                    tierFilter === tier
                      ? 'bg-[#1F2430] text-white border-[#1F2430]'
                      : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                  }`}
                >
                  {tier === 'all' ? `All (${BACK_TO_BACK_WORDS.length})` : TIER_META[tier].label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => openTimer(90, false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] hover:bg-[#DBEAFE] transition"
              >
                <TimerIcon className="w-3.5 h-3.5" />
                90s Timer
              </button>
            </div>
          </div>
        )}

        {/* 8 Double-Sided Back to Back Tokens Bar */}
        <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                Double-Sided Score Tokens
              </span>
              {sync.isHost && (
                <div className="inline-flex items-center gap-1 text-[11px] font-bold">
                  {([6, 8, 10] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={history.length > 0 && n < history.length}
                      onClick={() => {
                        if (history.length === 0) {
                          setTotalRounds(n);
                          playClick(soundEnabled);
                        } else {
                          setTotalRounds(n);
                          playClick(soundEnabled);
                        }
                      }}
                      className={`px-2 py-0.5 rounded-md border disabled:opacity-45 disabled:cursor-not-allowed ${
                        viewTotalRounds === n
                          ? 'bg-[#1F2430] text-white border-[#1F2430]'
                          : 'bg-white text-[#525B6E] border-[#D3C9B8] hover:text-[#1F2430]'
                      }`}
                    >
                      {n} Rds
                    </button>
                  ))}
                  {history.length > 0 && (
                    <button
                      type="button"
                      onClick={() => resetSession(totalRounds)}
                      className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border bg-white text-[#BE123C] border-[#FECACA] hover:bg-[#FEF2F2]"
                      title="Start a fresh game"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Reset
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="font-display text-xl font-extrabold text-[#1F2430] tabular-nums">
              {viewTotalScore}{' '}
              <span className="text-xs font-sans font-bold text-[#525B6E]">
                / {viewTotalRounds * 2} pts
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {Array.from({ length: viewTotalRounds }, (_, i) => {
              const rec = viewHistory[i];
              const isCurrent = i === viewHistory.length && !viewGameFinished;
              return (
                <div
                  key={i}
                  className={`rounded-xl py-2 px-1 text-center border-2 transition ${
                    rec?.outcome === 'back-to-back'
                      ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E] shadow-sm'
                      : rec?.outcome === 'single'
                        ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1E40AF]'
                        : rec?.outcome === 'miss'
                          ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                          : isCurrent
                            ? 'bg-white border-[#2563EB] border-dashed text-[#1D4ED8]'
                            : 'bg-white/80 border-[#E5DFD3] text-[#525B6E]'
                  }`}
                >
                  <div className="text-[10px] font-extrabold uppercase">Rd {i + 1}</div>
                  <div className="font-display text-base font-extrabold leading-tight mt-0.5">
                    {rec?.outcome === 'back-to-back'
                      ? '2★'
                      : rec?.outcome === 'single'
                        ? '1 pt'
                        : rec?.outcome === 'miss'
                          ? '0'
                          : isCurrent
                            ? 'NOW'
                            : '—'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* End-of-Game Cooperative Rank Banner */}
      {viewGameFinished ? (
        <div className="cardstock-card rounded-3xl p-6 sm:p-8 text-center border-2 border-[#2563EB]">
          <div className="mx-auto mb-3 w-14 h-14 rounded-2xl bg-[#FEF3C7] border border-[#F59E0B] text-[#B45309] flex items-center justify-center">
            <Trophy className="w-7 h-7" />
          </div>
          <span className="text-xs font-extrabold uppercase tracking-widest text-[#1D4ED8]">
            {viewTotalRounds}-Round Cooperative Finish
          </span>
          <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] mt-1">
            {viewTotalScore} / {viewTotalRounds * 2} Points —{' '}
            {getCoopBenchmark(viewTotalScore, viewTotalRounds).title}
          </h3>
          <p className="text-sm text-[#525B6E] mt-1.5 max-w-md mx-auto">
            {getCoopBenchmark(viewTotalScore, viewTotalRounds).subtitle}
          </p>

          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-left max-w-2xl mx-auto">
            {viewHistory.map((r) => (
              <div
                key={r.round}
                className="rounded-xl p-2.5 bg-[#FAF7F2] border border-[#E5DFD3] text-xs"
              >
                <div className="flex items-center justify-between font-extrabold">
                  <span className="text-[#525B6E]">Rd {r.round}</span>
                  <span
                    className={
                      r.outcome === 'back-to-back'
                        ? 'text-[#B45309]'
                        : r.outcome === 'single'
                          ? 'text-[#1D4ED8]'
                          : 'text-[#BE123C]'
                    }
                  >
                    {r.outcome === 'back-to-back' ? '+2 ★' : r.outcome === 'single' ? '+1' : '0'}
                  </span>
                </div>
                <div className="font-bold text-[#1F2430] truncate mt-0.5">{r.word}</div>
              </div>
            ))}
          </div>

          {sync.isHost && (
            <button
              type="button"
              onClick={() => resetSession(viewTotalRounds)}
              className="mt-6 inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl font-extrabold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-md transition"
            >
              <RefreshCw className="w-4 h-4" />
              Play Another {viewTotalRounds}-Round Game
            </button>
          )}
        </div>
      ) : (
        <>
          {/* PHASE 1: Clue-Giver Preparation & Secret Mystery Word */}
          {viewPhase === 'prepare' && (
            <div className="space-y-4">
              {amIClueGiver && mySecretWord ? (
                <>
                  <PrivacyCurtain
                    mode="tap"
                    playerName={viewClueGiverName}
                    markerColorId={
                      sync.isGuest ? (ps?.clueGiverColorId ?? 'cobalt') : activeClueGiverColorId
                    }
                    title={`Round ${viewCurrentRound}: Your Secret Mystery Word`}
                    subtitle={
                      viewSlateMode === 'physical'
                        ? 'Clue-Giver: tap to reveal your Mystery Word privately, write 5 DIFFERENT single-word clues on 5 whiteboards, then hide the screen!'
                        : 'Clue-Giver: tap to reveal your Mystery Word and enter your 5 single-word clues below. The app will blindly shuffle them!'
                    }
                    revealLabel={
                      viewSlateMode === 'physical'
                        ? 'Tap to Reveal Mystery Word'
                        : 'Tap to View Word & Enter 5 Clues'
                    }
                    doneLabel="Hide Secret Screen"
                    resetKey={`${viewCurrentRound}-${viewSlateMode}-${viewClueGiverName}`}
                  >
                    <div className="text-center">
                      <div className="flex flex-wrap items-center justify-center gap-2 mb-2">
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border"
                          style={{
                            backgroundColor: TIER_META[mySecretTier].bg,
                            color: TIER_META[mySecretTier].text,
                            borderColor: TIER_META[mySecretTier].border,
                          }}
                        >
                          {TIER_META[mySecretTier].label} Tier
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FAF7F2] text-[#525B6E] border border-[#E5DFD3]">
                          Theme: {mySecretTheme}
                        </span>
                      </div>

                      <div className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#1F2430] my-3">
                        {mySecretWord}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (sync.isGuest) {
                            sync.sendAction('skip-word');
                            playClick(soundEnabled);
                          } else {
                            skipWord();
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-[#FAF7F2] border border-[#D3C9B8] text-[#1F2430] hover:bg-[#EAE1D3] transition"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Draw Different Word
                      </button>

                      {viewSlateMode === 'digital' && (
                        <div className="mt-5 text-left max-w-md mx-auto space-y-2.5">
                          <p className="text-xs font-bold text-[#525B6E] text-center">
                            Write 5 single-word clues (no shared roots with {mySecretWord}):
                          </p>
                          {draftClues.map((val, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-lg bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] flex items-center justify-center text-xs font-extrabold shrink-0">
                                {idx + 1}
                              </span>
                              <input
                                type="text"
                                value={val}
                                onChange={(e) => {
                                  const next = [...draftClues] as [
                                    string,
                                    string,
                                    string,
                                    string,
                                    string,
                                  ];
                                  next[idx] = e.target.value;
                                  setDraftClues(next);
                                }}
                                placeholder={`Clue #${idx + 1} (single word)`}
                                className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                              />
                            </div>
                          ))}

                          {digitalClueValidation.hasDuplicates && (
                            <p className="text-xs font-bold text-[#BE123C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-1.5 text-center">
                              All 5 clues must be DIFFERENT words — tweak your duplicate clue!
                            </p>
                          )}
                          {digitalClueValidation.containsMysteryWord && (
                            <p className="text-xs font-bold text-[#BE123C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-1.5 text-center">
                              A clue cannot be the Mystery Word ({mySecretWord}) itself!
                            </p>
                          )}

                          <button
                            type="button"
                            disabled={!digitalClueValidation.canLock}
                            onClick={lockDigitalSlates}
                            className="w-full mt-3 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#94A3B8] transition"
                          >
                            <Shuffle className="w-4 h-4" />
                            {filledDigitalCount < 5
                              ? `Enter ${5 - filledDigitalCount} More Clue${5 - filledDigitalCount === 1 ? '' : 's'}`
                              : digitalClueValidation.hasDuplicates
                                ? 'Fix Duplicate Clues to Shuffle'
                                : digitalClueValidation.containsMysteryWord
                                  ? 'Remove Mystery Word From Clues'
                                  : 'Shuffle & Lock 5 Slates Face-Down'}
                          </button>
                        </div>
                      )}
                    </div>
                  </PrivacyCurtain>

                  {viewSlateMode === 'physical' && (
                    <div className="cardstock-card rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                      <div>
                        <h4 className="font-display text-lg font-extrabold text-[#1F2430] flex items-center gap-2">
                          <Layers className="w-5 h-5 text-[#2563EB]" />
                          5 Whiteboards Written &amp; Shuffled?
                        </h4>
                        <p className="text-xs sm:text-sm text-[#525B6E] mt-0.5">
                          Shuffle all 5 whiteboards face-down so nobody—not even {viewClueGiverName}—knows the order, then start flipping!
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (sync.isGuest) {
                            sync.sendAction('start-physical-guessing');
                            playChime(soundEnabled);
                          } else {
                            startPhysicalGuessing();
                          }
                        }}
                        className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-extrabold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
                      >
                        <Eye className="w-4 h-4" />
                        Flip Clue #1 &amp; Start
                      </button>
                    </div>
                  )}
                </>
              ) : (
                /* Non-Clue-Giver Waiting Screen in Live Room (including Host when Guest is Clue-Giver!) */
                <div className="cardstock-card rounded-3xl p-6 sm:p-8 text-center space-y-4">
                  <div className="mx-auto w-14 h-14 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] flex items-center justify-center">
                    <Layers className="w-7 h-7" />
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                    Round {viewCurrentRound} of {viewTotalRounds} • Clue-Giver Writing
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                    {viewClueGiverName} Is Crafting 5 Secret Clues…
                  </h3>
                  <p className="text-sm text-[#525B6E] max-w-md mx-auto">
                    {viewSlateMode === 'digital'
                      ? `${viewClueGiverName} received the secret Mystery Word on their own phone and is typing 5 single-word clues right now!`
                      : `${viewClueGiverName} received the secret Mystery Word on their phone and is writing 5 shuffled clues on physical whiteboards!`}
                  </p>
                  {sync.isHost && viewSlateMode === 'physical' && (
                    <button
                      type="button"
                      onClick={startPhysicalGuessing}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-extrabold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
                    >
                      <Eye className="w-4 h-4" />
                      5 Whiteboards Ready → Flip Clue #1!
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* PHASE 2 & 3 & 4: 5-Slate Reveal Table + Back-to-Back Bonus Stage */}
          {viewPhase !== 'prepare' && (
            <div className="cardstock-card rounded-3xl overflow-hidden">
              <div
                className="h-2 w-full"
                style={{ backgroundColor: viewClueGiverColor.hex }}
              />
              <div className="p-5 sm:p-6 space-y-5">
                {/* Round Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                      Round {viewCurrentRound} of {viewTotalRounds} • {viewClueGiverName}’s 5 Slates
                    </span>
                    <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                      {viewPhase === 'guessing'
                        ? `Clue ${viewRevealedCount} of 5 Revealed`
                        : viewPhase === 'bonus'
                          ? 'BACK TO BACK BONUS SHOT!'
                          : 'Round Complete!'}
                    </h3>
                  </div>

                  {/* Clue-Giver ONLY quick word peek toggle during guessing! */}
                  {viewPhase !== 'resolved' && amIClueGiver && mySecretWord && (
                    <button
                      type="button"
                      onPointerDown={() => setWordVisibleAtEnd(true)}
                      onPointerUp={() => setWordVisibleAtEnd(false)}
                      onPointerLeave={() => setWordVisibleAtEnd(false)}
                      className="select-none touch-none inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#FAF7F2] border border-[#D3C9B8] text-[#1F2430] hover:bg-[#EAE1D3]"
                    >
                      {wordVisibleAtEnd ? (
                        <>
                          <Eye className="w-3.5 h-3.5 text-[#1D4ED8]" />
                          {mySecretWord}
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5 text-[#525B6E]" />
                          Hold to Peek Word
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* 5 Visual Clue Slates Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  {[0, 1, 2, 3, 4].map((idx) => {
                    const isRevealed = idx < viewRevealedCount;
                    const isBonusRevealed = viewBonusSlatesRevealed && !isRevealed;
                    const isNextToFlip = viewPhase === 'guessing' && idx === viewRevealedCount;
                    const revealedText = viewRevealedSlates[idx];
                    const bonusText = viewBonusSlates ? viewBonusSlates[idx - viewRevealedCount] : undefined;

                    return (
                      <div
                        key={idx}
                        className={`rounded-2xl p-4 border-2 text-center flex flex-col items-center justify-center min-h-[112px] transition-all ${
                          isRevealed
                            ? 'bg-white border-[#2563EB] shadow-sm'
                            : isBonusRevealed
                              ? 'bg-[#FFFBEB] border-[#D97706]'
                              : viewPhase === 'bonus'
                                ? 'bg-[#FEF3C7]/60 border-[#D97706] border-dashed'
                                : isNextToFlip
                                  ? 'bg-[#EFF6FF]/60 border-[#93C5FD] border-dashed'
                                  : 'bg-[#FAF7F2] border-[#D3C9B8]'
                        }`}
                      >
                        <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#525B6E] mb-1">
                          Slate #{idx + 1}
                        </span>

                        {isRevealed ? (
                          viewSlateMode === 'digital' ? (
                            <span className="font-display text-xl font-extrabold text-[#1F2430] break-words">
                              {revealedText}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#EFF6FF] text-[#1E40AF]">
                              <Eye className="w-3.5 h-3.5" /> Face-Up
                            </span>
                          )
                        ) : isBonusRevealed ? (
                          viewSlateMode === 'digital' ? (
                            <div>
                              <span className="font-display text-lg font-extrabold text-[#92400E] break-words">
                                {bonusText}
                              </span>
                              <div className="text-[10px] font-bold text-[#B45309] mt-0.5">
                                {bonusMatchedWord &&
                                bonusText?.trim().toLowerCase() === normalizedBonusGuess
                                  ? '★ MATCHES GUESS!'
                                  : 'Hidden Clue!'}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs font-extrabold text-[#92400E]">
                              Unrevealed Bonus Slate
                            </span>
                          )
                        ) : viewPhase === 'bonus' ? (
                          <span className="text-xs font-extrabold text-[#B45309]">
                            ? Hidden Clue ?
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-[#525B6E]">Face-Down</span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* PHASE 2 ACTIONS: Guessing the Mystery Word */}
                {viewPhase === 'guessing' && (
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#525B6E]">
                      <span>
                        Team discusses all face-up clues and makes <strong>ONE collective guess</strong>.
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
                        {hiddenRemaining > 0
                          ? `${hiddenRemaining} face-down slate${hiddenRemaining === 1 ? '' : 's'} left for 2× Bonus!`
                          : 'Final clue — solve for 1 pt!'}
                      </span>
                    </div>

                    {sync.isHost && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={handleMysteryWordGuessed}
                          className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                        >
                          <CheckCircle2 className="w-5 h-5" />
                          We Guessed the Mystery Word! (+1 pt{hiddenRemaining > 0 ? ' + Bonus Shot!' : ''})
                        </button>

                        {revealedCount < 5 ? (
                          <button
                            type="button"
                            onClick={flipNextSlate}
                            className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-extrabold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
                          >
                            <Eye className="w-5 h-5" />
                            Wrong Guess → Flip Clue #{revealedCount + 1}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => finalizeRound('miss')}
                            className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-extrabold text-sm text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-sm transition"
                          >
                            <XCircle className="w-5 h-5" />
                            Out of Clues — Missed (0 pts)
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* PHASE 3 ACTIONS: The Back to Back Bonus Guess! */}
                {viewPhase === 'bonus' && (
                  <div className="rounded-2xl bg-[#FFFBEB] border-2 border-[#D97706] p-5 space-y-4">
                    <div className="text-center">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#B45309] text-white mb-2">
                        <Zap className="w-3.5 h-3.5" />
                        1 Point Locked In — Mystery Word: {publicMysteryWord}!
                      </span>
                      <h4 className="font-display text-2xl font-extrabold text-[#1F2430]">
                        Can You Nail a Hidden Clue for 2 Points?
                      </h4>
                      <p className="text-sm text-[#525B6E] mt-1 max-w-lg mx-auto">
                        There {hiddenRemaining === 1 ? 'is' : 'are'}{' '}
                        <strong>{hiddenRemaining}</strong> face-down slate
                        {hiddenRemaining === 1 ? '' : 's'} left! Make <strong>ONE team guess</strong>{' '}
                        at any clue word written on those hidden boards!
                      </p>
                    </div>

                    {sync.isHost && viewSlateMode === 'digital' && !viewBonusSlatesRevealed && (
                      <div className="max-w-md mx-auto flex gap-2">
                        <input
                          type="text"
                          value={bonusGuessInput}
                          onChange={(e) => setBonusGuessInput(e.target.value)}
                          placeholder="Type team’s bonus clue guess (optional)…"
                          className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setBonusSlatesRevealed(true);
                            playClick(soundEnabled);
                          }}
                          className="px-4 py-2.5 rounded-xl font-extrabold text-xs text-white bg-[#1F2430] hover:bg-[#11151D] transition"
                        >
                          Flip Hidden
                        </button>
                      </div>
                    )}

                    {sync.isHost && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => finalizeRound('back-to-back')}
                          className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-extrabold text-sm text-white bg-[#B45309] hover:bg-[#92400E] shadow-md transition"
                        >
                          <Sparkles className="w-5 h-5" />
                          NAILED IT! BACK TO BACK (+2 pts!)
                        </button>
                        <button
                          type="button"
                          onClick={() => finalizeRound('single')}
                          className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-extrabold text-sm text-[#1F2430] bg-white border-2 border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                        >
                          Missed Bonus — Keep +1 Point
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* PHASE 4: Round Summary & Next Round */}
                {viewPhase === 'resolved' && !viewGameFinished && (
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-5 text-center space-y-3">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                      Mystery Word Was
                    </div>
                    <div className="font-display text-3xl font-extrabold text-[#1F2430]">
                      {publicMysteryWord}
                    </div>
                    <div className="text-sm font-bold text-[#1D4ED8]">
                      {viewHistory[viewHistory.length - 1]?.outcome === 'back-to-back'
                        ? '★ BACK TO BACK! Gold 2-Point Token Earned!'
                        : viewHistory[viewHistory.length - 1]?.outcome === 'single'
                          ? '✓ Silver 1-Point Token Earned!'
                          : 'Tough word! Zero points this round — bounce back next turn!'}
                    </div>
                    {sync.isHost && (
                      <button
                        type="button"
                        onClick={advanceNextRound}
                        className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-extrabold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
                      >
                        <RefreshCw className="w-4 h-4" />
                        Start Round {viewCurrentRound + 1} (Rotate Clue-Giver)
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default BackToBackCompanion;
