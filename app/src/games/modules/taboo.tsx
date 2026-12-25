import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  Ban,
  Check,
  Eye,
  Play,
  Radio,
  RotateCcw,
  ShieldAlert,
  Shuffle,
  SkipForward,
  Timer,
  Trophy,
  Undo2,
  UserCheck,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick, unlockAudio } from '../../utils/audio';
import { TABOO_CARDS, type TabooCard } from '../data/taboo';

type TeamKey = 'A' | 'B';
type TurnPhase = 'ready' | 'active' | 'summary' | 'finished';
type OutcomeKind = 'got-it' | 'pass' | 'buzz';

interface TurnLogEntry {
  id: string;
  word: string;
  outcome: OutcomeKind;
  teamAwarded: TeamKey;
  byName?: string;
}

interface SyncedClock {
  running: boolean;
  endAtMs: number | null;
  remainingSeconds: number;
  totalSeconds: number;
}

interface TabooPublicState {
  teamAName: string;
  teamBName: string;
  scoreA: number;
  scoreB: number;
  targetScore: number;
  activeTeam: TeamKey;
  turnNumber: number;
  turnPhase: TurnPhase;
  clock: SyncedClock;
  clueGiverId: string | null;
  clueGiverName: string;
  watchdogId: string | null;
  watchdogName: string;
  /** Revealed only for already-completed cards in this turn (never the current active card!) */
  turnLog: TurnLogEntry[];
  lastBuzzBanner: { seq: number; byName: string; word: string } | null;
}

interface TabooPrivateState {
  role: 'clue-giver' | 'watchdog' | 'guesser';
  /** STRICT ZERO-LEAK: ONLY sent to Clue-Giver & Opposing Watchdog during active turn! */
  activeCard: TabooCard | null;
}

/**
 * Dedicated immediate loud harsh Web Audio Taboo buzz (distinct from end-of-timer buzzer).
 */
function playTabooHarshBuzz(enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  try {
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(145, now);
    osc2.frequency.setValueAtTime(182, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.015);
    gain.gain.setValueAtTime(0.22, now + 0.34);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.48);
    osc2.stop(now + 0.48);

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    playBuzzer(enabled);
  }
}

function shuffleCards<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function useSyncedSeconds(clock: SyncedClock | null | undefined): number {
  const [secs, setSecs] = useState<number>(clock?.remainingSeconds ?? 0);
  useEffect(() => {
    if (!clock) {
      setSecs(0);
      return;
    }
    if (!clock.running || !clock.endAtMs) {
      setSecs(clock.remainingSeconds);
      return;
    }
    const tick = () => {
      setSecs(Math.max(0, Math.ceil((clock.endAtMs! - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [clock?.running, clock?.endAtMs, clock?.remainingSeconds]);
  return secs;
}

const TabooModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<TabooPublicState, TabooPrivateState>(game.id);

  const [deck, setDeck] = useState<TabooCard[]>(() => shuffleCards(TABOO_CARDS));
  const [deckIdx, setDeckIdx] = useState(0);

  // Teams & Scoreboard (Race to 25)
  const [teamAName, setTeamAName] = useState('Team A (Coral)');
  const [teamBName, setTeamBName] = useState('Team B (Cobalt)');
  const [scoreA, setScoreA] = useState(0);
  const [scoreB, setScoreB] = useState(0);
  const [targetScore, setTargetScore] = useState(25);

  // Turn & Timer State
  const [activeTeam, setActiveTeam] = useState<TeamKey>('A');
  const [turnNumber, setTurnNumber] = useState(1);
  const [turnPhase, setTurnPhase] = useState<TurnPhase>('ready');
  const [turnDuration, setTurnDuration] = useState(60);
  const [remainingSeconds, setRemainingSeconds] = useState(60);
  const [timerEndAtMs, setTimerEndAtMs] = useState<number | null>(null);
  const [turnLog, setTurnLog] = useState<TurnLogEntry[]>([]);
  const [lastBuzzBanner, setLastBuzzBanner] = useState<{
    seq: number;
    byName: string;
    word: string;
  } | null>(null);
  const [awardedPlayerIds, setAwardedPlayerIds] = useState<string[]>([]);

  // Live Table Roles (Clue-Giver & Opposing Watchdog)
  const [clueGiverId, setClueGiverId] = useState<string | null>(null);
  const [watchdogId, setWatchdogId] = useState<string | null>(null);

  const soundRef = useRef(soundEnabled);
  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);
  const lastTickSecRef = useRef<number | null>(null);

  const currentCard = deck[deckIdx % deck.length];
  const rivalTeam: TeamKey = activeTeam === 'A' ? 'B' : 'A';

  // Authoritative 60s countdown timer (Host / Solo)
  useEffect(() => {
    if (sync.isGuest) return;
    if (turnPhase !== 'active' || !timerEndAtMs) {
      lastTickSecRef.current = null;
      return;
    }
    const tick = () => {
      const next = Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000));
      setRemainingSeconds(next);
      if (lastTickSecRef.current !== null && next < lastTickSecRef.current) {
        if (next === 0) {
          setTimerEndAtMs(null);
          setTurnPhase('summary');
          playBuzzer(soundRef.current);
        } else if (next <= 5) {
          playTick(true, soundRef.current);
        } else if (next <= 10) {
          playTick(false, soundRef.current);
        }
      }
      lastTickSecRef.current = next;
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [sync.isGuest, turnPhase, timerEndAtMs]);

  const effectiveClueGiverId = useMemo(() => {
    if (!sync.isLiveRoom) return null;
    if (clueGiverId && sync.members.some((m) => m.id === clueGiverId)) return clueGiverId;
    return sync.me?.id ?? null;
  }, [sync.isLiveRoom, sync.members, sync.me?.id, clueGiverId]);

  const effectiveWatchdogId = useMemo(() => {
    if (!sync.isLiveRoom) return null;
    if (watchdogId && sync.members.some((m) => m.id === watchdogId)) return watchdogId;
    const other = sync.members.find((m) => m.id !== effectiveClueGiverId);
    return other?.id ?? null;
  }, [sync.isLiveRoom, sync.members, watchdogId, effectiveClueGiverId]);

  const clueGiverName =
    sync.members.find((m) => m.id === effectiveClueGiverId)?.name ??
    (activeTeam === 'A' ? `${teamAName} Clue-Giver` : `${teamBName} Clue-Giver`);
  const watchdogName =
    sync.members.find((m) => m.id === effectiveWatchdogId)?.name ?? 'Opposing Watchdog';

  const recordCardAction = useCallback(
    (outcome: OutcomeKind, actorName?: string) => {
      if (turnPhase !== 'active') return;
      const card = deck[deckIdx % deck.length];
      const awardedTeam: TeamKey = outcome === 'got-it' ? activeTeam : rivalTeam;

      const nextScoreA = awardedTeam === 'A' ? scoreA + 1 : scoreA;
      const nextScoreB = awardedTeam === 'B' ? scoreB + 1 : scoreB;
      setScoreA(nextScoreA);
      setScoreB(nextScoreB);

      setTurnLog((prev) => [
        {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          word: card.word,
          outcome,
          teamAwarded: awardedTeam,
          byName: actorName,
        },
        ...prev,
      ]);

      if (outcome === 'buzz') {
        playTabooHarshBuzz(soundRef.current);
        setLastBuzzBanner((prev) => ({
          seq: (prev?.seq ?? 0) + 1,
          byName: actorName ?? watchdogName,
          word: card.word,
        }));
      } else if (outcome === 'got-it') {
        playChime(soundRef.current);
      } else {
        playClick(soundRef.current);
      }

      setDeckIdx((i) => i + 1);

      if (nextScoreA >= targetScore || nextScoreB >= targetScore) {
        setTimerEndAtMs(null);
        setTurnPhase('finished');
        playChime(soundRef.current);
      }
    },
    [turnPhase, deck, deckIdx, activeTeam, rivalTeam, scoreA, scoreB, watchdogName, targetScore]
  );

  const undoLastEntry = () => {
    if (turnLog.length === 0) return;
    const [latest, ...rest] = turnLog;
    setTurnLog(rest);
    if (latest.teamAwarded === 'A') {
      setScoreA((s) => Math.max(0, s - 1));
    } else {
      setScoreB((s) => Math.max(0, s - 1));
    }
    playClick(soundEnabled);
  };

  const startTurn = () => {
    unlockAudio();
    setTurnLog([]);
    setLastBuzzBanner(null);
    setDeckIdx((i) => i + 1);
    setRemainingSeconds(turnDuration);
    setTimerEndAtMs(Date.now() + turnDuration * 1000);
    setTurnPhase('active');
    playClick(soundEnabled);
  };

  const finishTurnEarly = () => {
    setTimerEndAtMs(null);
    setTurnPhase('summary');
    playClick(soundEnabled);
  };

  const prepareNextTurn = () => {
    setActiveTeam((t) => (t === 'A' ? 'B' : 'A'));
    setTurnNumber((n) => n + 1);
    setRemainingSeconds(turnDuration);
    setTimerEndAtMs(null);
    setTurnLog([]);
    setLastBuzzBanner(null);
    setTurnPhase('ready');
    playClick(soundEnabled);
  };

  const resetMatch = () => {
    setScoreA(0);
    setScoreB(0);
    setActiveTeam('A');
    setTurnNumber(1);
    setTurnPhase('ready');
    setRemainingSeconds(turnDuration);
    setTimerEndAtMs(null);
    setTurnLog([]);
    setLastBuzzBanner(null);
    setAwardedPlayerIds([]);
    setDeck(shuffleCards(TABOO_CARDS));
    setDeckIdx(0);
    playChime(soundEnabled);
  };

  // Host receives Live Table Guest actions (Watchdog BUZZ!, Clue-Giver GOT IT / PASS, role claims)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type) => {
      if (type === 'claim-watchdog') {
        setWatchdogId(from.id);
        if (clueGiverId === from.id) setClueGiverId(null);
        playClick(soundEnabled);
      } else if (type === 'claim-clue-giver') {
        setClueGiverId(from.id);
        if (watchdogId === from.id) setWatchdogId(null);
        playClick(soundEnabled);
      } else if (type === 'buzz') {
        if (turnPhase === 'active') {
          recordCardAction('buzz', from.name);
        }
      } else if (type === 'got-it') {
        if (turnPhase === 'active' && from.id === effectiveClueGiverId) {
          recordCardAction('got-it', from.name);
        }
      } else if (type === 'pass') {
        if (turnPhase === 'active' && from.id === effectiveClueGiverId) {
          recordCardAction('pass', from.name);
        }
      }
    });
  });

  // Host publishes Live Table State with STRICT ZERO-LEAK PRIVACY
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const publicState: TabooPublicState = {
      teamAName,
      teamBName,
      scoreA,
      scoreB,
      targetScore,
      activeTeam,
      turnNumber,
      turnPhase,
      clock: {
        running: turnPhase === 'active' && timerEndAtMs !== null,
        endAtMs: turnPhase === 'active' ? timerEndAtMs : null,
        remainingSeconds,
        totalSeconds: turnDuration,
      },
      clueGiverId: effectiveClueGiverId,
      clueGiverName,
      watchdogId: effectiveWatchdogId,
      watchdogName,
      turnLog,
      lastBuzzBanner,
    };

    const privateByMemberId: Record<string, TabooPrivateState> = {};
    sync.members.forEach((m) => {
      const role: TabooPrivateState['role'] =
        m.id === effectiveClueGiverId
          ? 'clue-giver'
          : m.id === effectiveWatchdogId
            ? 'watchdog'
            : 'guesser';
      privateByMemberId[m.id] = {
        role,
        activeCard:
          turnPhase === 'active' && (role === 'clue-giver' || role === 'watchdog')
            ? currentCard
            : null,
      };
    });

    sync.publishState(publicState, privateByMemberId);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    teamAName,
    teamBName,
    scoreA,
    scoreB,
    targetScore,
    activeTeam,
    turnNumber,
    turnPhase,
    timerEndAtMs,
    remainingSeconds,
    turnDuration,
    effectiveClueGiverId,
    clueGiverName,
    effectiveWatchdogId,
    watchdogName,
    turnLog,
    lastBuzzBanner,
    currentCard,
  ]);

  const guestClockSecs = useSyncedSeconds(sync.publicState?.clock);

  // Play synced buzz audio on Guest phones when someone hits BUZZ!
  const lastGuestBuzzSeqRef = useRef<number>(0);
  const guestBuzzSeq = sync.publicState?.lastBuzzBanner?.seq ?? 0;
  useEffect(() => {
    if (!sync.isGuest) return;
    if (guestBuzzSeq > lastGuestBuzzSeqRef.current) {
      lastGuestBuzzSeqRef.current = guestBuzzSeq;
      playTabooHarshBuzz(soundRef.current);
    }
  }, [sync.isGuest, guestBuzzSeq]);

  const renderTabooCard = (card: TabooCard, roleBadge?: string) => (
    <div className="cardstock-card rounded-2xl overflow-hidden max-w-md mx-auto border-2 border-[#D3C9B8]">
      {/* Target Word Header */}
      <div className="bg-[#1F2430] text-white px-6 py-5 text-center space-y-1">
        <div className="flex items-center justify-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#FDE68A]">
            {card.category}
          </span>
          {roleBadge && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-white/15 text-white">
              {roleBadge}
            </span>
          )}
        </div>
        <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight break-words">
          {card.word}
        </h2>
      </div>

      {/* 5 Forbidden Words */}
      <div className="bg-white p-5 space-y-2">
        <p className="text-center text-[11px] font-extrabold uppercase tracking-widest text-[#B91C1C] mb-2">
          DO NOT SAY THESE 5 FORBIDDEN WORDS
        </p>
        {card.forbidden.map((word) => (
          <div
            key={word}
            className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] font-extrabold text-base sm:text-lg tracking-wide"
          >
            <Ban className="w-4 h-4 text-[#B91C1C] shrink-0" />
            <span>{word}</span>
          </div>
        ))}
      </div>
    </div>
  );

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    const pub = sync.publicState;
    const priv = sync.myPrivate;

    if (!pub) {
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Live Table · Room {sync.roomCode}
          </div>
          <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
            Connecting to Taboo Table…
          </h3>
        </div>
      );
    }

    const myRole = priv?.role ?? 'guesser';

    return (
      <div className="space-y-5">
        {/* Guest Scoreboard */}
        <div className="grid grid-cols-2 gap-3">
          <div
            className={`cardstock-card rounded-2xl p-4 text-center border-2 ${
              pub.activeTeam === 'A' ? 'border-[#BE123C] bg-[#FFF1F2]' : 'border-[#E5DFD3]'
            }`}
          >
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#9F1239]">
              {pub.teamAName}
            </p>
            <p className="font-display text-4xl font-extrabold text-[#1F2430] tabular-nums">
              {pub.scoreA}{' '}
              <span className="text-sm font-bold text-[#6B7280]">/ {pub.targetScore}</span>
            </p>
          </div>
          <div
            className={`cardstock-card rounded-2xl p-4 text-center border-2 ${
              pub.activeTeam === 'B' ? 'border-[#1D4ED8] bg-[#EFF6FF]' : 'border-[#E5DFD3]'
            }`}
          >
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#1E40AF]">
              {pub.teamBName}
            </p>
            <p className="font-display text-4xl font-extrabold text-[#1F2430] tabular-nums">
              {pub.scoreB}{' '}
              <span className="text-sm font-bold text-[#6B7280]">/ {pub.targetScore}</span>
            </p>
          </div>
        </div>

        {/* Role Selector Strip for Guests */}
        <div className="cardstock-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[#525B6E]">
            Clue-Giver: <strong className="text-[#1F2430]">{pub.clueGiverName}</strong> · Watchdog:{' '}
            <strong className="text-[#B91C1C]">{pub.watchdogName}</strong>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => sync.sendAction('claim-clue-giver')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                myRole === 'clue-giver'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              {myRole === 'clue-giver' ? 'You Are Clue-Giver' : 'Be Clue-Giver'}
            </button>
            <button
              type="button"
              onClick={() => sync.sendAction('claim-watchdog')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                myRole === 'watchdog'
                  ? 'bg-[#B91C1C] text-white'
                  : 'bg-white text-[#991B1B] border border-[#FECACA] hover:bg-[#FEF2F2]'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              {myRole === 'watchdog' ? 'You Are Watchdog!' : 'Be Watchdog (Buzzer!)'}
            </button>
          </div>
        </div>

        {/* Buzz Alert Flash */}
        {pub.lastBuzzBanner && pub.turnPhase === 'active' && (
          <div className="rounded-2xl bg-[#FEF2F2] border-2 border-[#B91C1C] px-4 py-3 text-center font-extrabold text-sm text-[#991B1B]">
            BUZZED BY {pub.lastBuzzBanner.byName.toUpperCase()} on &ldquo;{pub.lastBuzzBanner.word}
            &rdquo;! (+1 Rival Team)
          </div>
        )}

        {/* Active Turn Display */}
        {pub.turnPhase === 'active' && (
          <div className="space-y-4">
            <div className="flex items-center justify-center">
              <span
                className={`inline-flex items-center gap-2 px-5 py-2 rounded-full font-display text-2xl font-extrabold tabular-nums ${
                  guestClockSecs <= 10
                    ? 'bg-[#B91C1C] text-white animate-pulse'
                    : 'bg-[#1F2430] text-white'
                }`}
              >
                <Timer className="w-5 h-5" />
                {guestClockSecs}s
              </span>
            </div>

            {priv?.activeCard ? (
              <>
                {renderTabooCard(
                  priv.activeCard,
                  myRole === 'watchdog' ? 'WATCHDOG VIEW' : 'CLUE-GIVER VIEW'
                )}

                {myRole === 'watchdog' ? (
                  <button
                    type="button"
                    onClick={() => {
                      unlockAudio();
                      playTabooHarshBuzz(soundEnabled);
                      sync.sendAction('buzz');
                    }}
                    className="w-full py-6 px-6 rounded-2xl font-display text-3xl font-extrabold text-white bg-[#B91C1C] hover:bg-[#991B1B] active:scale-[0.97] shadow-lg transition flex items-center justify-center gap-3"
                  >
                    <AlertOctagon className="w-9 h-9" />
                    BUZZ! (+1 RIVAL)
                  </button>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto">
                    <button
                      type="button"
                      onClick={() => sync.sendAction('got-it')}
                      className="py-4 px-5 rounded-2xl font-display text-xl font-extrabold text-white bg-[#047857] hover:bg-[#065F46] active:scale-[0.98] shadow-md transition flex items-center justify-center gap-2"
                    >
                      <Check className="w-6 h-6" />
                      GOT IT (+1)
                    </button>
                    <button
                      type="button"
                      onClick={() => sync.sendAction('pass')}
                      className="py-4 px-5 rounded-2xl font-bold text-base text-white bg-[#B45309] hover:bg-[#92400E] active:scale-[0.98] shadow-md transition flex items-center justify-center gap-2"
                    >
                      <SkipForward className="w-5 h-5" />
                      PASS (+1 Rival)
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="cardstock-card rounded-2xl p-8 text-center space-y-2">
                <Eye className="w-9 h-9 text-[#1D4ED8] mx-auto" />
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                  Guessing Mode — Shout Out Answers!
                </h3>
                <p className="text-xs text-[#525B6E]">
                  The active Taboo card is strictly hidden from Guessers so you can play fair!
                </p>
              </div>
            )}
          </div>
        )}

        {pub.turnPhase === 'ready' && (
          <div className="cardstock-card rounded-2xl p-6 text-center space-y-2">
            <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
              Turn {pub.turnNumber}: {pub.activeTeam === 'A' ? pub.teamAName : pub.teamBName} Up
              Next!
            </h3>
            <p className="text-xs text-[#525B6E]">
              Claim <strong>Watchdog</strong> above if you&apos;re on the opposing team to watch the
              card and smash the remote BUZZ! button!
            </p>
          </div>
        )}

        {(pub.turnPhase === 'summary' || pub.turnPhase === 'finished') && (
          <div className="cardstock-card rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-2xl font-extrabold text-[#1F2430] text-center">
              {pub.turnPhase === 'finished'
                ? `${pub.scoreA >= pub.targetScore ? pub.teamAName : pub.teamBName} Wins Taboo!`
                : `Turn ${pub.turnNumber} Complete!`}
            </h3>
            {pub.turnLog.length > 0 && (
              <div className="space-y-1.5">
                {pub.turnLog.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-bold bg-[#FAF7F2] border-[#E5DFD3]"
                  >
                    <span className="text-[#1F2430] font-extrabold">{entry.word}</span>
                    <span
                      className={
                        entry.outcome === 'got-it'
                          ? 'text-[#047857]'
                          : entry.outcome === 'buzz'
                            ? 'text-[#B91C1C]'
                            : 'text-[#B45309]'
                      }
                    >
                      {entry.outcome === 'got-it'
                        ? 'GOT IT (+1)'
                        : entry.outcome === 'buzz'
                          ? 'BUZZED (+1 Rival)'
                          : 'PASSED (+1 Rival)'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const hostRole: 'clue-giver' | 'watchdog' | 'guesser' = !sync.isLiveRoom
    ? 'clue-giver'
    : sync.me?.id === effectiveClueGiverId
      ? 'clue-giver'
      : sync.me?.id === effectiveWatchdogId
        ? 'watchdog'
        : 'guesser';

  return (
    <div className="space-y-5">
      {/* Team A vs Team B Scoreboard (Race to 25) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div
          className={`cardstock-card rounded-2xl p-4 border-2 transition ${
            activeTeam === 'A' ? 'border-[#BE123C] bg-[#FFF1F2] shadow-sm' : 'border-[#E5DFD3]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={teamAName}
              onChange={(e) => setTeamAName(e.target.value)}
              aria-label="Team A Name"
              className="w-40 px-2.5 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#9F1239] text-xs font-extrabold uppercase tracking-wider"
            />
            {activeTeam === 'A' && turnPhase !== 'finished' && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#BE123C] text-white">
                ACTIVE TURN
              </span>
            )}
          </div>
          <div className="mt-2 flex items-end justify-between">
            <p className="font-display text-4xl font-extrabold text-[#1F2430] tabular-nums">
              {scoreA}
              <span className="text-sm font-bold text-[#6B7280]"> / {targetScore}</span>
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setScoreA((s) => Math.max(0, s - 1))}
                className="w-8 h-8 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] font-bold hover:bg-[#F5EFE6]"
                aria-label="Decrease Team A Score"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => setScoreA((s) => s + 1)}
                className="w-8 h-8 rounded-lg bg-[#BE123C] text-white font-bold hover:bg-[#9F1239]"
                aria-label="Increase Team A Score"
              >
                +
              </button>
            </div>
          </div>
        </div>

        <div
          className={`cardstock-card rounded-2xl p-4 border-2 transition ${
            activeTeam === 'B' ? 'border-[#1D4ED8] bg-[#EFF6FF] shadow-sm' : 'border-[#E5DFD3]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={teamBName}
              onChange={(e) => setTeamBName(e.target.value)}
              aria-label="Team B Name"
              className="w-40 px-2.5 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1E40AF] text-xs font-extrabold uppercase tracking-wider"
            />
            {activeTeam === 'B' && turnPhase !== 'finished' && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#1D4ED8] text-white">
                ACTIVE TURN
              </span>
            )}
          </div>
          <div className="mt-2 flex items-end justify-between">
            <p className="font-display text-4xl font-extrabold text-[#1F2430] tabular-nums">
              {scoreB}
              <span className="text-sm font-bold text-[#6B7280]"> / {targetScore}</span>
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setScoreB((s) => Math.max(0, s - 1))}
                className="w-8 h-8 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] font-bold hover:bg-[#F5EFE6]"
                aria-label="Decrease Team B Score"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => setScoreB((s) => s + 1)}
                className="w-8 h-8 rounded-lg bg-[#1D4ED8] text-white font-bold hover:bg-[#1E40AF]"
                aria-label="Increase Team B Score"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Settings & Live Role Bar */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="px-3 py-1 rounded-full bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
              Turn {turnNumber} · {TABOO_CARDS.length} Cards
            </span>
            <label className="inline-flex items-center gap-1.5 text-[#525B6E]">
              Timer:
              <select
                value={turnDuration}
                disabled={turnPhase === 'active'}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setTurnDuration(v);
                  setRemainingSeconds(v);
                }}
                className="px-2 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] font-bold text-xs"
              >
                <option value={45}>45s</option>
                <option value={60}>60s</option>
                <option value={90}>90s</option>
              </select>
            </label>
            <label className="inline-flex items-center gap-1.5 text-[#525B6E]">
              Goal:
              <select
                value={targetScore}
                onChange={(e) => setTargetScore(Number(e.target.value))}
                className="px-2 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] font-bold text-xs"
              >
                <option value={15}>15 pts</option>
                <option value={25}>25 pts</option>
                <option value={35}>35 pts</option>
              </select>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDeck(shuffleCards(TABOO_CARDS));
                setDeckIdx(0);
                playChime(soundEnabled);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle Deck
            </button>
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
            >
              <Trophy className="w-3.5 h-3.5" />
              Scoreboard
            </button>
          </div>
        </div>

        {/* Live Table Clue-Giver & Watchdog Assigner */}
        {sync.isLiveRoom && (
          <div className="pt-2 border-t border-[#E5DFD3] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-[#1E40AF] shrink-0">Clue-Giver:</span>
              <select
                value={effectiveClueGiverId ?? ''}
                onChange={(e) => setClueGiverId(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] font-bold text-xs"
              >
                {sync.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-[#991B1B] shrink-0">Watchdog (Buzzer):</span>
              <select
                value={effectiveWatchdogId ?? ''}
                onChange={(e) => setWatchdogId(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] font-bold text-xs"
              >
                <option value="">None (Same Phone)</option>
                {sync.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Main Turn Area */}
      {turnPhase === 'ready' && (
        <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center space-y-5">
          <span
            className="inline-block px-3.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider text-white"
            style={{ backgroundColor: activeTeam === 'A' ? '#BE123C' : '#1D4ED8' }}
          >
            {activeTeam === 'A' ? teamAName : teamBName}&apos;s Turn
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
            Ready for {turnDuration} Seconds of Taboo?
          </h2>
          <p className="text-sm text-[#525B6E] max-w-md mx-auto">
            Clue-Giver describes the bold word without saying any of the 5 forbidden words. An
            opposing Watchdog looks over your shoulder (or on their synced phone) ready to smash{' '}
            <strong className="text-[#B91C1C]">BUZZ!</strong>
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={startTurn}
              className="inline-flex items-center gap-2.5 px-8 py-4 rounded-2xl font-display text-xl font-extrabold text-white bg-[#047857] hover:bg-[#065F46] active:scale-[0.98] shadow-md transition"
            >
              <Play className="w-6 h-6 fill-current" />
              START {turnDuration}s TURN
            </button>
          </div>
        </div>
      )}

      {turnPhase === 'active' && (
        <div className="space-y-4">
          {/* Countdown & Buzz Alert */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-2 px-5 py-2 rounded-full font-display text-2xl font-extrabold tabular-nums ${
                remainingSeconds <= 10
                  ? 'bg-[#B91C1C] text-white animate-pulse'
                  : 'bg-[#1F2430] text-white'
              }`}
            >
              <Timer className="w-5 h-5" />
              {remainingSeconds}s
            </span>

            <div className="flex items-center gap-2">
              {turnLog.length > 0 && (
                <button
                  type="button"
                  onClick={undoLastEntry}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Undo Last
                </button>
              )}
              <button
                type="button"
                onClick={finishTurnEarly}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#525B6E] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                End Turn
              </button>
            </div>
          </div>

          {lastBuzzBanner && (
            <div className="rounded-2xl bg-[#FEF2F2] border-2 border-[#B91C1C] px-4 py-2.5 text-center font-extrabold text-sm text-[#991B1B]">
              BUZZED! &ldquo;{lastBuzzBanner.word}&rdquo; — +1 to{' '}
              {rivalTeam === 'A' ? teamAName : teamBName}!
            </div>
          )}

          {/* Active Card (Hidden if Host is playing as Guesser in Live Room!) */}
          {hostRole === 'guesser' ? (
            <div className="cardstock-card rounded-2xl p-8 text-center space-y-2">
              <Eye className="w-9 h-9 text-[#1D4ED8] mx-auto" />
              <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                You&apos;re Guessing This Turn!
              </h3>
              <p className="text-xs text-[#525B6E]">
                The card is hidden on your screen while <strong>{clueGiverName}</strong> gives clues
                and <strong>{watchdogName}</strong> watches the buzzer.
              </p>
            </div>
          ) : (
            renderTabooCard(currentCard, sync.isLiveRoom ? hostRole.toUpperCase() : undefined)
          )}

          {/* Three Oversized Thumb Buttons */}
          {hostRole !== 'guesser' && (
            <div className="space-y-3 max-w-xl mx-auto">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => recordCardAction('got-it', sync.me?.name)}
                  className="py-5 px-4 rounded-2xl font-display text-xl sm:text-2xl font-extrabold text-white bg-[#047857] hover:bg-[#065F46] active:scale-[0.97] shadow-md transition flex items-center justify-center gap-2"
                >
                  <Check className="w-7 h-7" />
                  GOT IT (+1)
                </button>
                <button
                  type="button"
                  onClick={() => recordCardAction('pass', sync.me?.name)}
                  className="py-5 px-4 rounded-2xl font-display text-xl sm:text-2xl font-extrabold text-white bg-[#B45309] hover:bg-[#92400E] active:scale-[0.97] shadow-md transition flex items-center justify-center gap-2"
                >
                  <SkipForward className="w-6 h-6" />
                  PASS (+1 Rival)
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  recordCardAction('buzz', sync.me?.name ?? 'Watchdog');
                }}
                className="w-full py-5 px-6 rounded-2xl font-display text-2xl sm:text-3xl font-extrabold text-white bg-[#B91C1C] hover:bg-[#991B1B] active:scale-[0.97] shadow-lg transition flex items-center justify-center gap-3"
              >
                <AlertOctagon className="w-8 h-8" />
                BUZZ! (+1 {rivalTeam === 'A' ? teamAName : teamBName})
              </button>
            </div>
          )}
        </div>
      )}

      {turnPhase === 'summary' && (
        <div className="cardstock-card rounded-2xl p-6 space-y-5">
          <div className="text-center space-y-1.5">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
              Time&apos;s Up! · Turn {turnNumber} Recap
            </span>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
              {activeTeam === 'A' ? teamAName : teamBName} Scored{' '}
              {turnLog.filter((l) => l.outcome === 'got-it').length} · Rival Earned{' '}
              {turnLog.filter((l) => l.outcome !== 'got-it').length}
            </h3>
          </div>

          {turnLog.length > 0 && (
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {turnLog.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between px-3.5 py-2 rounded-xl border text-xs font-bold bg-[#FAF7F2] border-[#E5DFD3]"
                >
                  <span className="text-[#1F2430] font-extrabold">{entry.word}</span>
                  <span
                    className={
                      entry.outcome === 'got-it'
                        ? 'text-[#047857]'
                        : entry.outcome === 'buzz'
                          ? 'text-[#B91C1C]'
                          : 'text-[#B45309]'
                    }
                  >
                    {entry.outcome === 'got-it'
                      ? `GOT IT (+1 ${entry.teamAwarded === 'A' ? teamAName : teamBName})`
                      : entry.outcome === 'buzz'
                        ? `BUZZ! (+1 ${entry.teamAwarded === 'A' ? teamAName : teamBName})`
                        : `PASS (+1 ${entry.teamAwarded === 'A' ? teamAName : teamBName})`}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {turnLog.length > 0 && (
              <button
                type="button"
                onClick={undoLastEntry}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                <Undo2 className="w-4 h-4" />
                Undo Last Card
              </button>
            )}
            <button
              type="button"
              onClick={prepareNextTurn}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-extrabold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
            >
              Next Turn: {rivalTeam === 'A' ? teamAName : teamBName}
            </button>
          </div>
        </div>
      )}

      {turnPhase === 'finished' && (
        <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center space-y-4 border-2 border-[#047857] bg-[#ECFDF5]/40">
          <Trophy className="w-11 h-11 text-[#B45309] mx-auto" />
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
            {scoreA >= targetScore ? teamAName : teamBName} Wins Taboo!
          </h2>
          <p className="text-sm font-bold text-[#525B6E]">
            Final Score: {teamAName} {scoreA} — {scoreB} {teamBName}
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
                        awardPoints(p.id, 3, 'Taboo Match Victory');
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
              Play New Match
            </button>
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl text-sm font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Trophy className="w-4 h-4 text-[#B45309]" />
              Scoreboard
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default TabooModule;
