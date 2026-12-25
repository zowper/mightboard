import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Flame,
  Hand,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Shuffle,
  SkipForward,
  Sparkles,
  Square,
  Trophy,
  Volume2,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick, unlockAudio } from '../../utils/audio';
import {
  CATCH_PHRASE_CATEGORIES,
  CATCH_PHRASE_ITEMS,
  type CatchPhraseCategoryId,
  type CatchPhraseItem,
} from '../data/catch-phrase';

type HotPotatoStatus = 'idle' | 'running' | 'paused' | 'buzzed' | 'finished';
type TickUrgency = 'calm' | 'fast' | 'frantic';

interface CatchPhrasePublicState {
  team1Name: string;
  team2Name: string;
  team1Score: number;
  team2Score: number;
  targetScore: number;
  category: CatchPhraseCategoryId;
  activeTeam: 1 | 2;
  status: HotPotatoStatus;
  tickUrgency: TickUrgency;
  wordsSolvedThisRound: number;
  holderId: string | null;
  holderName: string;
  shareWordWithRoom: boolean;
  /** Only populated publicly if shareWordWithRoom is true OR round is buzzed (for bonus steal reveal) */
  publicPhrase: string | null;
  buzzerSeq: number;
}

interface CatchPhrasePrivateState {
  isHolder: boolean;
  phrase: string | null;
}

function shuffleItems<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randomHotPotatoDurationMs(): number {
  // Hidden random duration between 45 and 75 seconds!
  return 45000 + Math.floor(Math.random() * 30001);
}

function computeTickIntervalMs(elapsedMs: number, totalMs: number): {
  intervalMs: number;
  urgency: TickUrgency;
} {
  const remainingMs = Math.max(0, totalMs - elapsedMs);
  if (remainingMs <= 8000) {
    return { intervalMs: 180, urgency: 'frantic' };
  }
  const progress = Math.min(1, elapsedMs / Math.max(1, totalMs));
  if (progress >= 0.45) {
    return { intervalMs: 450, urgency: 'fast' };
  }
  return { intervalMs: 900, urgency: 'calm' };
}

const CatchPhraseModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<CatchPhrasePublicState, CatchPhrasePrivateState>(game.id);

  const [category, setCategory] = useState<CatchPhraseCategoryId>('everything');
  const [deck, setDeck] = useState<CatchPhraseItem[]>(() => shuffleItems(CATCH_PHRASE_ITEMS));
  const [deckIdx, setDeckIdx] = useState(0);

  // Teams & Scoreboard (First to 7)
  const [team1Name, setTeam1Name] = useState('Team 1 (Coral)');
  const [team2Name, setTeam2Name] = useState('Team 2 (Cobalt)');
  const [team1Score, setTeam1Score] = useState(0);
  const [team2Score, setTeam2Score] = useState(0);
  const targetScore = 7;

  // Round & Hot-Potato Timer state
  const [activeTeam, setActiveTeam] = useState<1 | 2>(1);
  const [status, setStatus] = useState<HotPotatoStatus>('idle');
  const [tickUrgency, setTickUrgency] = useState<TickUrgency>('calm');
  const [tickPulse, setTickPulse] = useState(false);
  const [wordsSolvedThisRound, setWordsSolvedThisRound] = useState(0);
  const [autoSwapTeamOnGotIt, setAutoSwapTeamOnGotIt] = useState(true);
  const [buzzerSeq, setBuzzerSeq] = useState(0);
  const [awardedPlayerIds, setAwardedPlayerIds] = useState<string[]>([]);

  // Live Table Holder settings
  const [holderId, setHolderId] = useState<string | null>(null);
  const [shareWordWithRoom, setShareWordWithRoom] = useState(false);

  // Hidden timer refs (ONLY mutated/read inside callbacks & effects — never during render!)
  const soundRef = useRef(soundEnabled);
  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  const timeoutRef = useRef<number | null>(null);
  const totalDurationMsRef = useRef<number>(60000);
  const elapsedBeforePauseMsRef = useRef<number>(0);
  const startedAtMsRef = useRef<number | null>(null);

  const clearTimerChain = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  // Clean up all timers on unmount
  useEffect(() => {
    return () => {
      clearTimerChain();
    };
  }, [clearTimerChain]);

  const filteredDeck = useMemo(() => {
    if (category === 'everything') return deck;
    const subset = deck.filter((item) => item.category === category);
    return subset.length > 0 ? subset : deck;
  }, [deck, category]);

  const currentItem = filteredDeck[deckIdx % filteredDeck.length];
  const categoryMeta =
    CATCH_PHRASE_CATEGORIES.find((c) => c.id === category) ?? CATCH_PHRASE_CATEGORIES[0];

  const scheduleAcceleratingTick = useCallback(() => {
    clearTimerChain();
    if (startedAtMsRef.current === null) return;

    const elapsedNow =
      elapsedBeforePauseMsRef.current + (Date.now() - startedAtMsRef.current);
    const totalMs = totalDurationMsRef.current;

    if (elapsedNow >= totalMs) {
      startedAtMsRef.current = null;
      elapsedBeforePauseMsRef.current = totalMs;
      setStatus('buzzed');
      setTickUrgency('frantic');
      setBuzzerSeq((s) => s + 1);
      playBuzzer(soundRef.current);
      return;
    }

    const { intervalMs, urgency } = computeTickIntervalMs(elapsedNow, totalMs);
    setTickUrgency(urgency);
    setTickPulse((p) => !p);
    playTick(urgency === 'frantic', soundRef.current);

    const remainingMs = Math.max(0, totalMs - elapsedNow);
    const nextDelay = Math.min(intervalMs, remainingMs);

    timeoutRef.current = window.setTimeout(() => {
      scheduleAcceleratingTick();
    }, nextDelay);
  }, [clearTimerChain]);

  const startRound = useCallback(() => {
    unlockAudio();
    clearTimerChain();
    totalDurationMsRef.current = randomHotPotatoDurationMs();
    elapsedBeforePauseMsRef.current = 0;
    startedAtMsRef.current = Date.now();
    setWordsSolvedThisRound(0);
    setDeckIdx((i) => i + 1);
    setStatus('running');
    setTickUrgency('calm');
    scheduleAcceleratingTick();
  }, [clearTimerChain, scheduleAcceleratingTick]);

  const pauseRound = useCallback(() => {
    if (status !== 'running') return;
    clearTimerChain();
    if (startedAtMsRef.current !== null) {
      elapsedBeforePauseMsRef.current += Date.now() - startedAtMsRef.current;
      startedAtMsRef.current = null;
    }
    setStatus('paused');
    playClick(soundEnabled);
  }, [status, clearTimerChain, soundEnabled]);

  const resumeRound = useCallback(() => {
    if (status !== 'paused') return;
    unlockAudio();
    startedAtMsRef.current = Date.now();
    setStatus('running');
    scheduleAcceleratingTick();
  }, [status, scheduleAcceleratingTick]);

  const stopRound = useCallback(() => {
    clearTimerChain();
    startedAtMsRef.current = null;
    elapsedBeforePauseMsRef.current = 0;
    setStatus('idle');
    setTickUrgency('calm');
    playClick(soundEnabled);
  }, [clearTimerChain, soundEnabled]);

  const handleGotIt = useCallback(() => {
    if (status !== 'running') return;
    setWordsSolvedThisRound((c) => c + 1);
    setDeckIdx((i) => i + 1);
    if (autoSwapTeamOnGotIt) {
      setActiveTeam((t) => (t === 1 ? 2 : 1));
    }
    playChime(soundEnabled);
  }, [status, autoSwapTeamOnGotIt, soundEnabled]);

  const handleSkip = useCallback(() => {
    if (status !== 'running') return;
    setDeckIdx((i) => i + 1);
    playClick(soundEnabled);
  }, [status, soundEnabled]);

  const resolveBuzzerRound = (winnerTeam: 1 | 2, includeBonusSteal: boolean) => {
    const pts = includeBonusSteal ? 2 : 1;
    const nextT1 = winnerTeam === 1 ? team1Score + pts : team1Score;
    const nextT2 = winnerTeam === 2 ? team2Score + pts : team2Score;
    setTeam1Score(nextT1);
    setTeam2Score(nextT2);
    if (nextT1 >= targetScore || nextT2 >= targetScore) {
      setStatus('finished');
    } else {
      // Caught team starts the next round!
      setActiveTeam(winnerTeam === 1 ? 2 : 1);
      setStatus('idle');
    }
    playChime(soundEnabled);
  };

  const resetMatch = () => {
    clearTimerChain();
    startedAtMsRef.current = null;
    elapsedBeforePauseMsRef.current = 0;
    setTeam1Score(0);
    setTeam2Score(0);
    setActiveTeam(1);
    setStatus('idle');
    setTickUrgency('calm');
    setWordsSolvedThisRound(0);
    setAwardedPlayerIds([]);
    setDeck(shuffleItems(CATCH_PHRASE_ITEMS));
    setDeckIdx(0);
    playChime(soundEnabled);
  };

  // Keep effective holder valid in Live Room
  const effectiveHolderId = useMemo(() => {
    if (!sync.isLiveRoom) return null;
    if (holderId && sync.members.some((m) => m.id === holderId)) return holderId;
    return sync.me?.id ?? null;
  }, [sync.isLiveRoom, sync.members, sync.me?.id, holderId]);

  const effectiveHolderName = useMemo(() => {
    if (!sync.isLiveRoom) return activeTeam === 1 ? team1Name : team2Name;
    const found = sync.members.find((m) => m.id === effectiveHolderId);
    return found?.name ?? (activeTeam === 1 ? team1Name : team2Name);
  }, [sync.isLiveRoom, sync.members, effectiveHolderId, activeTeam, team1Name, team2Name]);

  // Host listens to Guest actions (claim hot potato, Got It, Skip)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type) => {
      if (type === 'claim-holder') {
        setHolderId(from.id);
        playClick(soundEnabled);
      } else if (type === 'got-it') {
        if (shareWordWithRoom || from.id === effectiveHolderId) {
          handleGotIt();
        }
      } else if (type === 'skip') {
        if (shareWordWithRoom || from.id === effectiveHolderId) {
          handleSkip();
        }
      }
    });
  });

  // Host publishes Live Table State
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const showPhraseNow = status === 'running' || status === 'paused' || status === 'buzzed';
    const publicState: CatchPhrasePublicState = {
      team1Name,
      team2Name,
      team1Score,
      team2Score,
      targetScore,
      category,
      activeTeam,
      status,
      tickUrgency,
      wordsSolvedThisRound,
      holderId: effectiveHolderId,
      holderName: effectiveHolderName,
      shareWordWithRoom,
      publicPhrase:
        showPhraseNow && (shareWordWithRoom || status === 'buzzed')
          ? currentItem.phrase
          : null,
      buzzerSeq,
    };

    const privateByMemberId: Record<string, CatchPhrasePrivateState> = {};
    sync.members.forEach((m) => {
      const isHolder = m.id === effectiveHolderId;
      privateByMemberId[m.id] = {
        isHolder,
        phrase: showPhraseNow && (isHolder || shareWordWithRoom) ? currentItem.phrase : null,
      };
    });

    sync.publishState(publicState, privateByMemberId);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    team1Name,
    team2Name,
    team1Score,
    team2Score,
    category,
    activeTeam,
    status,
    tickUrgency,
    wordsSolvedThisRound,
    effectiveHolderId,
    effectiveHolderName,
    shareWordWithRoom,
    currentItem.phrase,
    buzzerSeq,
  ]);

  // Play buzzer audio on Guest phones when buzzerSeq increments!
  const lastGuestBuzzerSeqRef = useRef<number>(0);
  const guestBuzzerSeq = sync.publicState?.buzzerSeq ?? 0;
  useEffect(() => {
    if (!sync.isGuest) return;
    if (guestBuzzerSeq > lastGuestBuzzerSeqRef.current) {
      lastGuestBuzzerSeqRef.current = guestBuzzerSeq;
      playBuzzer(soundRef.current);
    }
  }, [sync.isGuest, guestBuzzerSeq]);

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    const pub = sync.publicState;
    const priv = sync.myPrivate;

    if (!pub) {
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFF7ED] text-[#9A3412] border border-[#FED7AA]">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Live Table · Room {sync.roomCode}
          </div>
          <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
            Connecting to Catch Phrase Hot Potato…
          </h3>
        </div>
      );
    }

    const catMeta =
      CATCH_PHRASE_CATEGORIES.find((c) => c.id === pub.category) ?? CATCH_PHRASE_CATEGORIES[0];
    const amHolder = Boolean(priv?.isHolder || pub.shareWordWithRoom);
    const visiblePhrase = priv?.phrase ?? pub.publicPhrase;

    return (
      <div className="space-y-5">
        {/* Guest Scoreboard Strip */}
        <div className="grid grid-cols-2 gap-3">
          <div
            className={`cardstock-card rounded-2xl p-4 text-center border-2 transition ${
              pub.activeTeam === 1 && pub.status === 'running'
                ? 'border-[#BE123C] bg-[#FFF1F2]'
                : 'border-[#E5DFD3]'
            }`}
          >
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#9F1239]">
              {pub.team1Name}
            </p>
            <p className="font-display text-4xl font-extrabold text-[#1F2430] mt-1 tabular-nums">
              {pub.team1Score}{' '}
              <span className="text-sm font-bold text-[#6B7280]">/ {pub.targetScore}</span>
            </p>
          </div>
          <div
            className={`cardstock-card rounded-2xl p-4 text-center border-2 transition ${
              pub.activeTeam === 2 && pub.status === 'running'
                ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                : 'border-[#E5DFD3]'
            }`}
          >
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#1E40AF]">
              {pub.team2Name}
            </p>
            <p className="font-display text-4xl font-extrabold text-[#1F2430] mt-1 tabular-nums">
              {pub.team2Score}{' '}
              <span className="text-sm font-bold text-[#6B7280]">/ {pub.targetScore}</span>
            </p>
          </div>
        </div>

        {/* Status Card */}
        <div className="cardstock-card rounded-2xl p-5 sm:p-6 text-center space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span
              className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
              style={{
                backgroundColor: catMeta.softBg,
                color: catMeta.softText,
                borderColor: catMeta.borderHex,
              }}
            >
              {catMeta.label}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
              Active: {pub.activeTeam === 1 ? pub.team1Name : pub.team2Name}
            </span>
          </div>

          {pub.status === 'idle' && (
            <div className="py-6 space-y-2">
              <Flame className="w-10 h-10 text-[#C2410C] mx-auto" />
              <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                Waiting for Host to Start the Hot Potato…
              </h3>
              <p className="text-xs text-[#525B6E]">
                Hidden timer runs 45–75 seconds and ticks faster as it gets close!
              </p>
            </div>
          )}

          {(pub.status === 'running' || pub.status === 'paused') && (
            <div className="space-y-4">
              <div
                className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider ${
                  pub.tickUrgency === 'frantic'
                    ? 'bg-[#B91C1C] text-white animate-pulse'
                    : pub.tickUrgency === 'fast'
                      ? 'bg-[#C2410C] text-white'
                      : 'bg-[#047857] text-white'
                }`}
              >
                <Volume2 className="w-4 h-4" />
                {pub.status === 'paused'
                  ? 'Timer Paused'
                  : pub.tickUrgency === 'frantic'
                    ? 'HURRY! ALMOST OUT OF TIME!'
                    : pub.tickUrgency === 'fast'
                      ? 'Picking Up Speed!'
                      : 'Hot Potato Ticking…'}
              </div>

              {visiblePhrase ? (
                <div className="whiteboard-frame rounded-2xl p-6 sm:p-8">
                  <p className="text-xs font-bold uppercase tracking-widest text-[#6B7280] mb-1">
                    Describe This Catch Phrase!
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] break-words">
                    {visiblePhrase}
                  </h2>
                </div>
              ) : (
                <div className="rounded-2xl border-2 border-dashed border-[#D3C9B8] bg-[#FAF7F2] p-6 space-y-3">
                  <p className="text-sm font-bold text-[#1F2430]">
                    {pub.holderName} holds the Hot Potato!
                  </p>
                  <p className="text-xs text-[#525B6E]">
                    Shout out your guesses! If they pass the hot potato to you, tap below:
                  </p>
                  <button
                    type="button"
                    onClick={() => sync.sendAction('claim-holder')}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition"
                  >
                    <Hand className="w-4 h-4" />
                    Take the Hot Potato
                  </button>
                </div>
              )}

              {amHolder && pub.status === 'running' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => sync.sendAction('got-it')}
                    className="sm:col-span-2 py-4 px-6 rounded-2xl font-display text-xl font-extrabold text-white bg-[#047857] hover:bg-[#065F46] active:scale-[0.98] shadow-md transition flex items-center justify-center gap-2"
                  >
                    <Check className="w-6 h-6" />
                    GOT IT / NEXT WORD
                  </button>
                  <button
                    type="button"
                    onClick={() => sync.sendAction('skip')}
                    className="py-4 px-5 rounded-2xl font-bold text-base text-[#1F2430] bg-white border-2 border-[#D3C9B8] hover:bg-[#F5EFE6] transition flex items-center justify-center gap-2"
                  >
                    <SkipForward className="w-5 h-5" />
                    SKIP
                  </button>
                </div>
              )}
            </div>
          )}

          {pub.status === 'buzzed' && (
            <div className="rounded-2xl bg-[#FEF2F2] border-2 border-[#B91C1C] p-6 space-y-2">
              <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#B91C1C] text-white">
                BUZZER! TIME&apos;S UP!
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                {pub.activeTeam === 1 ? pub.team1Name : pub.team2Name} Was Caught!
              </h3>
              {pub.publicPhrase && (
                <p className="text-sm font-bold text-[#991B1B]">
                  Final Phrase: &ldquo;{pub.publicPhrase}&rdquo;
                </p>
              )}
              <p className="text-xs text-[#525B6E]">
                Host is awarding the point to{' '}
                <strong>{pub.activeTeam === 1 ? pub.team2Name : pub.team1Name}</strong>!
              </p>
            </div>
          )}

          {pub.status === 'finished' && (
            <div className="rounded-2xl bg-[#ECFDF5] border-2 border-[#047857] p-6 space-y-2">
              <Trophy className="w-10 h-10 text-[#B45309] mx-auto" />
              <h3 className="font-display text-3xl font-extrabold text-[#1F2430]">
                {pub.team1Score >= pub.targetScore ? pub.team1Name : pub.team2Name} Wins!
              </h3>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const caughtTeam = activeTeam;
  const winningBuzzerTeam: 1 | 2 = caughtTeam === 1 ? 2 : 1;
  const winningTeamName = winningBuzzerTeam === 1 ? team1Name : team2Name;
  const caughtTeamName = caughtTeam === 1 ? team1Name : team2Name;

  return (
    <div className="space-y-5">
      {/* Scoreboard Header (Race First to 7) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div
          className={`cardstock-card rounded-2xl p-4 border-2 transition ${
            activeTeam === 1 && status === 'running'
              ? 'border-[#BE123C] bg-[#FFF1F2] shadow-md'
              : 'border-[#E5DFD3]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={team1Name}
              onChange={(e) => setTeam1Name(e.target.value)}
              aria-label="Team 1 Name"
              className="w-40 px-2.5 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#9F1239] text-xs font-extrabold uppercase tracking-wider"
            />
            {activeTeam === 1 && status !== 'finished' && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#BE123C] text-white">
                HOLDING
              </span>
            )}
          </div>
          <div className="mt-2 flex items-end justify-between">
            <p className="font-display text-4xl font-extrabold text-[#1F2430] tabular-nums">
              {team1Score}
              <span className="text-sm font-bold text-[#6B7280]"> / {targetScore}</span>
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTeam1Score((s) => Math.max(0, s - 1))}
                className="w-8 h-8 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] font-bold hover:bg-[#F5EFE6]"
                aria-label="Decrease Team 1 Score"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = team1Score + 1;
                  setTeam1Score(next);
                  if (next >= targetScore) setStatus('finished');
                }}
                className="w-8 h-8 rounded-lg bg-[#BE123C] text-white font-bold hover:bg-[#9F1239]"
                aria-label="Increase Team 1 Score"
              >
                +
              </button>
            </div>
          </div>
        </div>

        <div
          className={`cardstock-card rounded-2xl p-4 border-2 transition ${
            activeTeam === 2 && status === 'running'
              ? 'border-[#1D4ED8] bg-[#EFF6FF] shadow-md'
              : 'border-[#E5DFD3]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={team2Name}
              onChange={(e) => setTeam2Name(e.target.value)}
              aria-label="Team 2 Name"
              className="w-40 px-2.5 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1E40AF] text-xs font-extrabold uppercase tracking-wider"
            />
            {activeTeam === 2 && status !== 'finished' && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#1D4ED8] text-white">
                HOLDING
              </span>
            )}
          </div>
          <div className="mt-2 flex items-end justify-between">
            <p className="font-display text-4xl font-extrabold text-[#1F2430] tabular-nums">
              {team2Score}
              <span className="text-sm font-bold text-[#6B7280]"> / {targetScore}</span>
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTeam2Score((s) => Math.max(0, s - 1))}
                className="w-8 h-8 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] font-bold hover:bg-[#F5EFE6]"
                aria-label="Decrease Team 2 Score"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = team2Score + 1;
                  setTeam2Score(next);
                  if (next >= targetScore) setStatus('finished');
                }}
                className="w-8 h-8 rounded-lg bg-[#1D4ED8] text-white font-bold hover:bg-[#1E40AF]"
                aria-label="Increase Team 2 Score"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Category Picker & Live Room Options */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATCH_PHRASE_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategory(cat.id);
                    setDeckIdx(0);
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

          <button
            type="button"
            onClick={() => {
              setDeck(shuffleItems(CATCH_PHRASE_ITEMS));
              setDeckIdx(0);
              playChime(soundEnabled);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Shuffle {CATCH_PHRASE_ITEMS.length}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5DFD3] text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-1.5 font-bold text-[#525B6E] cursor-pointer">
              <input
                type="checkbox"
                checked={autoSwapTeamOnGotIt}
                onChange={(e) => setAutoSwapTeamOnGotIt(e.target.checked)}
                className="rounded border-[#D3C9B8]"
              />
              Auto-pass to other team on GOT IT
            </label>
            {sync.isLiveRoom && (
              <label className="inline-flex items-center gap-1.5 font-bold text-[#525B6E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareWordWithRoom}
                  onChange={(e) => setShareWordWithRoom(e.target.checked)}
                  className="rounded border-[#D3C9B8]"
                />
                Show word on all phones
              </label>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="font-bold text-[#525B6E]">Active Team:</span>
            <button
              type="button"
              onClick={() => {
                setActiveTeam((t) => (t === 1 ? 2 : 1));
                playClick(soundEnabled);
              }}
              className="px-2.5 py-1 rounded-lg text-xs font-extrabold text-white transition"
              style={{ backgroundColor: activeTeam === 1 ? '#BE123C' : '#1D4ED8' }}
            >
              {activeTeam === 1 ? team1Name : team2Name} (Tap to Swap)
            </button>
          </div>
        </div>
      </div>

      {/* Main Hot-Potato Stage */}
      <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center space-y-6">
        {status === 'idle' && (
          <div className="space-y-5 py-4">
            <div className="w-16 h-16 rounded-2xl bg-[#FFF7ED] border-2 border-[#FED7AA] flex items-center justify-center mx-auto">
              <Flame className="w-8 h-8 text-[#C2410C]" />
            </div>
            <div className="space-y-1.5">
              <span
                className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                style={{
                  backgroundColor: categoryMeta.softBg,
                  color: categoryMeta.softText,
                  borderColor: categoryMeta.borderHex,
                }}
              >
                {categoryMeta.label} · Hidden 45–75s Timer
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                Ready to Start the Hot Potato?
              </h2>
              <p className="text-sm text-[#525B6E] max-w-md mx-auto">
                <strong>{activeTeam === 1 ? team1Name : team2Name}</strong> goes first! Describe
                each phrase without saying any part of it, tap <strong>GOT IT</strong>, and pass
                fast before the accelerating timer buzzes!
              </p>
            </div>
            <button
              type="button"
              onClick={startRound}
              className="inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl font-display text-xl font-extrabold text-white bg-[#C2410C] hover:bg-[#9A3412] active:scale-[0.98] shadow-md transition"
            >
              <Play className="w-6 h-6 fill-current" />
              START HOT POTATO!
            </button>
          </div>
        )}

        {(status === 'running' || status === 'paused') && (
          <div className="space-y-5">
            {/* Accelerating Energy Indicator (keeps exact seconds hidden!) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider transition-transform ${
                  tickPulse && status === 'running' ? 'scale-105' : 'scale-100'
                } ${
                  tickUrgency === 'frantic'
                    ? 'bg-[#B91C1C] text-white'
                    : tickUrgency === 'fast'
                      ? 'bg-[#C2410C] text-white'
                      : 'bg-[#047857] text-white'
                }`}
              >
                <Flame className="w-4 h-4" />
                {status === 'paused'
                  ? 'PAUSED'
                  : tickUrgency === 'frantic'
                    ? 'FRANTIC! PASS FAST!'
                    : tickUrgency === 'fast'
                      ? 'HEATING UP…'
                      : 'TICKING…'}
              </span>

              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#525B6E] border border-[#E5DFD3]">
                  Solved: {wordsSolvedThisRound}
                </span>
                {status === 'running' ? (
                  <button
                    type="button"
                    onClick={pauseRound}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    Pause
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={resumeRound}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#047857] text-white hover:bg-[#065F46]"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Resume
                  </button>
                )}
                <button
                  type="button"
                  onClick={stopRound}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#B91C1C] border border-[#FECACA] hover:bg-[#FEF2F2]"
                >
                  <Square className="w-3 h-3 fill-current" />
                  Stop
                </button>
              </div>
            </div>

            {/* Active Phrase Whiteboard */}
            <div className="whiteboard-frame rounded-2xl p-7 sm:p-10">
              <p className="text-xs font-extrabold uppercase tracking-widest text-[#6B7280] mb-2">
                {activeTeam === 1 ? team1Name : team2Name} Describing
              </p>
              <h2 className="font-display text-4xl sm:text-5xl font-extrabold text-[#1F2430] tracking-tight break-words">
                {currentItem.phrase}
              </h2>
            </div>

            {/* Giant Thumb Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                disabled={status !== 'running'}
                onClick={handleGotIt}
                className="sm:col-span-2 py-5 px-6 rounded-2xl font-display text-2xl font-extrabold text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-50 active:scale-[0.98] shadow-md transition flex items-center justify-center gap-2.5"
              >
                <Check className="w-7 h-7" />
                GOT IT / NEXT WORD
              </button>
              <button
                type="button"
                disabled={status !== 'running'}
                onClick={handleSkip}
                className="py-5 px-5 rounded-2xl font-bold text-lg text-[#1F2430] bg-white border-2 border-[#D3C9B8] hover:bg-[#F5EFE6] disabled:opacity-50 active:scale-[0.98] transition flex items-center justify-center gap-2"
              >
                <SkipForward className="w-6 h-6" />
                SKIP
              </button>
            </div>
          </div>
        )}

        {status === 'buzzed' && (
          <div className="space-y-5 py-2">
            <div className="rounded-2xl bg-[#FEF2F2] border-2 border-[#B91C1C] p-6 space-y-2">
              <span className="inline-block px-3.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#B91C1C] text-white">
                BUZZER! HOT POTATO EXPLODED!
              </span>
              <h3 className="font-display text-3xl font-extrabold text-[#1F2430]">
                {caughtTeamName} Caught by the Buzzer!
              </h3>
              <p className="text-sm font-semibold text-[#525B6E]">
                Unfinished word: <strong className="text-[#1F2430]">&ldquo;{currentItem.phrase}&rdquo;</strong> ·{' '}
                {wordsSolvedThisRound} solved this round.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => resolveBuzzerRound(winningBuzzerTeam, false)}
                className="py-4 px-5 rounded-2xl font-bold text-base text-white bg-[#047857] hover:bg-[#065F46] shadow-md transition flex items-center justify-center gap-2"
              >
                <Trophy className="w-5 h-5" />
                +1 Point to {winningTeamName}
              </button>
              <button
                type="button"
                onClick={() => resolveBuzzerRound(winningBuzzerTeam, true)}
                className="py-4 px-5 rounded-2xl font-bold text-base text-white bg-[#6D28D9] hover:bg-[#5B21B6] shadow-md transition flex items-center justify-center gap-2"
              >
                <Sparkles className="w-5 h-5" />
                +2 Bonus Steal to {winningTeamName}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                // Swap who was actually caught if they passed right on the buzzer
                setActiveTeam((t) => (t === 1 ? 2 : 1));
                playClick(soundEnabled);
              }}
              className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
            >
              Wait — actually {winningTeamName} was holding it! Swap caught team
            </button>
          </div>
        )}

        {status === 'finished' && (
          <div className="space-y-4 py-4">
            <div className="w-16 h-16 rounded-2xl bg-[#ECFDF5] border-2 border-[#A7F3D0] flex items-center justify-center mx-auto">
              <Trophy className="w-9 h-9 text-[#047857]" />
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
              {team1Score >= targetScore ? team1Name : team2Name} Wins Catch Phrase!
            </h2>
            <p className="text-sm font-semibold text-[#525B6E]">
              Final Score: {team1Name} {team1Score} — {team2Score} {team2Name}
            </p>

            {players.length > 0 && (
              <div className="pt-2 space-y-2">
                <p className="text-xs font-bold text-[#525B6E]">
                  Tap winning players to award +3 pts in Scorekeeper:
                </p>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {players.map((p) => {
                    const col = getMarkerColor(p.colorId);
                    const done = awardedPlayerIds.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={done}
                        onClick={() => {
                          awardPoints(p.id, 3, 'Catch Phrase Match Win');
                          setAwardedPlayerIds((prev) => [...prev, p.id]);
                          playClick(soundEnabled);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                          done
                            ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                            : 'bg-white text-[#1F2430] hover:bg-[#FAF7F2]'
                        }`}
                        style={done ? undefined : { borderColor: col.borderHex }}
                      >
                        {done ? (
                          <Check className="w-3.5 h-3.5 text-[#047857]" />
                        ) : (
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: col.hex }}
                          />
                        )}
                        {done ? `${p.name} (+3)` : `+3 ${p.name}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={resetMatch}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
              >
                <RotateCcw className="w-4 h-4" />
                Play New Match (First to 7)
              </button>
              <button
                type="button"
                onClick={openScorekeeper}
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl text-sm font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                <Trophy className="w-4 h-4 text-[#B45309]" />
                Scoreboard
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CatchPhraseModule;
