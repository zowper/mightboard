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
import {
  ChoicePills,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  OptionsDisclosure,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  StageCard,
} from '../../components/GameFlow';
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

const TIMER_OPTIONS = [
  { value: 45, label: '45s' },
  { value: 60, label: '60s' },
  { value: 90, label: '90s' },
];

const GOAL_OPTIONS = [
  { value: 15, label: '15 pts' },
  { value: 25, label: '25 pts' },
  { value: 35, label: '35 pts' },
];

const TabooModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  soundEnabled,
}) => {
  const sync = useGameSync<TabooPublicState, TabooPrivateState>(game.id);

  const [deck, setDeck] = useState<TabooCard[]>(() => shuffleCards(TABOO_CARDS));
  const [deckIdx, setDeckIdx] = useState(0);

  // Teams & Scoreboard (Race to 25)
  const [teamAName, setTeamAName] = useState('Team A');
  const [teamBName, setTeamBName] = useState('Team B');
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
  const activeTeamName = activeTeam === 'A' ? teamAName : teamBName;
  const rivalTeamName = rivalTeam === 'A' ? teamAName : teamBName;

  // Authoritative countdown timer (Host / Solo)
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
    sync.members.find((m) => m.id === effectiveWatchdogId)?.name ?? 'Watchdog';

  const advanceDeck = useCallback(() => {
    setDeckIdx((prev) => {
      const next = prev + 1;
      if (next >= deck.length) {
        setDeck(shuffleCards(TABOO_CARDS));
        return 0;
      }
      return next;
    });
  }, [deck.length]);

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

      advanceDeck();

      if (nextScoreA >= targetScore || nextScoreB >= targetScore) {
        setTimerEndAtMs(null);
        setTurnPhase('finished');
        playChime(soundRef.current);
      }
    },
    [turnPhase, deck, deckIdx, activeTeam, rivalTeam, scoreA, scoreB, watchdogName, targetScore, advanceDeck]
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
    if (turnNumber > 1) {
      advanceDeck();
    }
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
      <div className="bg-[#1F2430] text-white px-5 py-4 text-center space-y-1">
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
        <h2
          className={`font-display font-extrabold tracking-tight leading-tight break-words ${
            card.word.length >= 13 ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
          }`}
        >
          {card.word}
        </h2>
      </div>

      {/* 5 Forbidden Words */}
      <div className="bg-white p-3.5 sm:p-4 space-y-1.5">
        <p className="text-center text-[10px] font-extrabold uppercase tracking-widest text-[#B91C1C] mb-1">
          Forbidden Words
        </p>
        {card.forbidden.map((word) => (
          <div
            key={word}
            className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] font-extrabold text-sm sm:text-base tracking-wide"
          >
            <Ban className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" />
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
        <StageCard padding="normal">
          <div className="py-4 text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              Room {sync.roomCode}
            </span>
            <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
              Connecting to Taboo…
            </h3>
          </div>
        </StageCard>
      );
    }

    const myRole = priv?.role ?? 'guesser';

    return (
      <div className="space-y-3">
        <CompactScoreStrip
          items={[
            {
              label: pub.teamAName,
              value: `${pub.scoreA}`,
              dotColor: '#BE123C',
              highlight: pub.activeTeam === 'A',
            },
            {
              label: pub.teamBName,
              value: `${pub.scoreB}`,
              dotColor: '#1D4ED8',
              highlight: pub.activeTeam === 'B',
            },
          ]}
          right={
            <span className="text-[11px] font-extrabold text-[#525B6E] tabular-nums">
              Goal {pub.targetScore}
            </span>
          }
        />

        {/* Role Selector Strip for Guests */}
        <div className="cardstock-card rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[#525B6E] truncate">
            Clues: <strong className="text-[#1F2430]">{pub.clueGiverName}</strong> · Watchdog:{' '}
            <strong className="text-[#B91C1C]">{pub.watchdogName}</strong>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => sync.sendAction('claim-clue-giver')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                myRole === 'clue-giver'
                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                  : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              {myRole === 'clue-giver' ? 'Clue-Giver ✓' : 'Clue-Giver'}
            </button>
            <button
              type="button"
              onClick={() => sync.sendAction('claim-watchdog')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                myRole === 'watchdog'
                  ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                  : 'bg-white text-[#991B1B] border-[#FECACA] hover:bg-[#FEF2F2]'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              {myRole === 'watchdog' ? 'Watchdog ✓' : 'Watchdog'}
            </button>
          </div>
        </div>

        {pub.lastBuzzBanner && pub.turnPhase === 'active' && (
          <div className="rounded-xl bg-[#FEF2F2] border-2 border-[#B91C1C] px-3 py-2 text-center font-extrabold text-xs text-[#991B1B]">
            BUZZED BY {pub.lastBuzzBanner.byName.toUpperCase()} on &ldquo;{pub.lastBuzzBanner.word}
            &rdquo; (+1 Rival)
          </div>
        )}

        {pub.turnPhase === 'active' && (
          <div className="space-y-3">
            <div className="flex items-center justify-center">
              <span
                className={`inline-flex items-center gap-2 px-5 py-1.5 rounded-full font-display text-2xl font-extrabold tabular-nums ${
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
                  myRole === 'watchdog' ? 'WATCHDOG' : 'CLUE-GIVER'
                )}

                {myRole === 'watchdog' ? (
                  <button
                    type="button"
                    onClick={() => {
                      unlockAudio();
                      playTabooHarshBuzz(soundEnabled);
                      sync.sendAction('buzz');
                    }}
                    className="w-full py-5 px-6 rounded-2xl font-display text-2xl sm:text-3xl font-extrabold text-white bg-[#B91C1C] hover:bg-[#991B1B] active:scale-[0.97] shadow-lg transition flex items-center justify-center gap-3"
                  >
                    <AlertOctagon className="w-8 h-8" />
                    BUZZ! (+1 RIVAL)
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 max-w-md mx-auto">
                    <button
                      type="button"
                      onClick={() => sync.sendAction('got-it')}
                      className="py-4 px-4 rounded-2xl font-display text-lg sm:text-xl font-extrabold text-white bg-[#047857] hover:bg-[#065F46] active:scale-[0.98] shadow-md transition flex items-center justify-center gap-2"
                    >
                      <Check className="w-5 h-5" />
                      GOT IT (+1)
                    </button>
                    <button
                      type="button"
                      onClick={() => sync.sendAction('pass')}
                      className="py-4 px-4 rounded-2xl font-bold text-base text-white bg-[#B45309] hover:bg-[#92400E] active:scale-[0.98] shadow-md transition flex items-center justify-center gap-2"
                    >
                      <SkipForward className="w-5 h-5" />
                      PASS (+1 Rival)
                    </button>
                  </div>
                )}
              </>
            ) : (
              <StageCard>
                <div className="py-4 text-center space-y-2">
                  <Eye className="w-8 h-8 text-[#1D4ED8] mx-auto" />
                  <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
                    Guessing Mode — Shout Answers!
                  </h3>
                  <p className="text-xs text-[#525B6E]">Card hidden on Guesser phones.</p>
                </div>
              </StageCard>
            )}
          </div>
        )}

        {pub.turnPhase === 'ready' && (
          <StageCard
            eyebrow={`Turn ${pub.turnNumber}`}
            title={`${pub.activeTeam === 'A' ? pub.teamAName : pub.teamBName} Up Next`}
            hint="Waiting for Host to start the turn."
          >
            <p className="text-xs text-[#525B6E]">
              Tap <strong>Clue-Giver</strong> or <strong>Watchdog</strong> above to claim your role.
            </p>
          </StageCard>
        )}

        {(pub.turnPhase === 'summary' || pub.turnPhase === 'finished') && (
          <StageCard
            title={
              pub.turnPhase === 'finished'
                ? `${pub.scoreA >= pub.targetScore ? pub.teamAName : pub.teamBName} Wins!`
                : `Turn ${pub.turnNumber} Recap`
            }
          >
            {pub.turnLog.length > 0 ? (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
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
                          ? 'BUZZ (+1 Rival)'
                          : 'PASS (+1 Rival)'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#525B6E]">No cards logged this turn.</p>
            )}
          </StageCard>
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

  const currentStepIdx =
    turnPhase === 'ready' ? 0 : turnPhase === 'active' ? 1 : 2;

  return (
    <div className="space-y-3">
      {/* Compact 1-Line Team Score Strip */}
      <CompactScoreStrip
        items={[
          {
            label: teamAName,
            value: scoreA,
            dotColor: '#BE123C',
            highlight: activeTeam === 'A' && turnPhase !== 'finished',
          },
          {
            label: teamBName,
            value: scoreB,
            dotColor: '#1D4ED8',
            highlight: activeTeam === 'B' && turnPhase !== 'finished',
          },
        ]}
        right={
          <span className="text-[11px] font-extrabold text-[#525B6E] tabular-nums">
            Goal {targetScore}
          </span>
        }
      />

      {/* 3-Step Turn Progress */}
      <GameStepBar
        steps={['Ready', `${turnDuration}s Turn`, 'Recap']}
        currentStep={currentStepIdx}
        accentColor={game.accentColor}
        rightSlot={
          <span className="text-xs font-bold text-[#525B6E] tabular-nums">
            Turn {turnNumber}
          </span>
        }
      />

      {/* STEP 1: READY */}
      {turnPhase === 'ready' && (
        <StageCard
          accentColor={activeTeam === 'A' ? '#BE123C' : '#1D4ED8'}
          eyebrow={
            <span
              className="inline-flex items-center gap-1.5"
              style={{ color: activeTeam === 'A' ? '#9F1239' : '#1E40AF' }}
            >
              Active Team · Turn {turnNumber}
            </span>
          }
          title={`${activeTeamName}'s Turn`}
          hint="Hand phone to Clue-Giver & let Watchdog peek."
        >
          <div className="space-y-3.5">
            {sync.isLiveRoom && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-[#FAF7F2] border border-[#E5DFD3] rounded-xl p-2.5">
                <label className="flex items-center gap-2">
                  <span className="font-extrabold text-[#1E40AF] shrink-0">Clue-Giver</span>
                  <select
                    value={effectiveClueGiverId ?? ''}
                    onChange={(e) => setClueGiverId(e.target.value)}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] font-bold text-xs"
                  >
                    {sync.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2">
                  <span className="font-extrabold text-[#991B1B] shrink-0">Watchdog</span>
                  <select
                    value={effectiveWatchdogId ?? ''}
                    onChange={(e) => setWatchdogId(e.target.value)}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] font-bold text-xs"
                  >
                    <option value="">Same Phone</option>
                    {sync.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            <PrimaryButton
              fullWidth
              size="lg"
              tone="emerald"
              onClick={startTurn}
              icon={<Play className="w-5 h-5 fill-current" />}
            >
              Start {turnDuration}s Turn
            </PrimaryButton>
          </div>
        </StageCard>
      )}

      {/* STEP 2: ACTIVE 60s CARD & BUZZER */}
      {turnPhase === 'active' && (
        <div className="space-y-3">
          {/* Countdown & Quick Turn Controls */}
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full font-display text-2xl font-extrabold tabular-nums ${
                remainingSeconds <= 10
                  ? 'bg-[#B91C1C] text-white animate-pulse'
                  : 'bg-[#1F2430] text-white'
              }`}
            >
              <Timer className="w-5 h-5" />
              {remainingSeconds}s
            </span>

            <div className="flex items-center gap-1.5">
              {turnLog.length > 0 && (
                <SecondaryButton
                  size="sm"
                  onClick={undoLastEntry}
                  icon={<Undo2 className="w-3.5 h-3.5" />}
                >
                  Undo
                </SecondaryButton>
              )}
              <SecondaryButton size="sm" onClick={finishTurnEarly}>
                End Turn
              </SecondaryButton>
            </div>
          </div>

          {lastBuzzBanner && (
            <div className="rounded-xl bg-[#FEF2F2] border-2 border-[#B91C1C] px-3 py-2 text-center font-extrabold text-xs text-[#991B1B]">
              BUZZED! &ldquo;{lastBuzzBanner.word}&rdquo; — +1 {rivalTeamName}
            </div>
          )}

          {/* Active Card (Hidden if Host is playing as Guesser in Live Room!) */}
          {hostRole === 'guesser' ? (
            <StageCard>
              <div className="py-5 text-center space-y-2">
                <Eye className="w-8 h-8 text-[#1D4ED8] mx-auto" />
                <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
                  You&apos;re Guessing!
                </h3>
                <p className="text-xs text-[#525B6E]">
                  <strong>{clueGiverName}</strong> gives clues ·{' '}
                  <strong>{watchdogName}</strong> watches the buzzer.
                </p>
              </div>
            </StageCard>
          ) : (
            renderTabooCard(currentCard, sync.isLiveRoom ? hostRole.toUpperCase() : undefined)
          )}

          {/* Three Oversized Thumb Buttons */}
          {hostRole !== 'guesser' && (
            <div className="space-y-2.5 max-w-md mx-auto">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => recordCardAction('got-it', sync.me?.name)}
                  className="py-4 px-3 rounded-2xl font-display text-lg sm:text-xl font-extrabold text-white bg-[#047857] hover:bg-[#065F46] active:scale-[0.97] shadow-md transition flex items-center justify-center gap-1.5"
                >
                  <Check className="w-6 h-6 shrink-0" />
                  GOT IT (+1)
                </button>
                <button
                  type="button"
                  onClick={() => recordCardAction('pass', sync.me?.name)}
                  className="py-4 px-3 rounded-2xl font-display text-base sm:text-lg font-extrabold text-white bg-[#B45309] hover:bg-[#92400E] active:scale-[0.97] shadow-md transition flex items-center justify-center gap-1.5"
                >
                  <SkipForward className="w-5 h-5 shrink-0" />
                  PASS (+1 Rival)
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  recordCardAction('buzz', sync.me?.name ?? 'Watchdog');
                }}
                className="w-full py-4 px-5 rounded-2xl font-display text-2xl font-extrabold text-white bg-[#B91C1C] hover:bg-[#991B1B] active:scale-[0.97] shadow-lg transition flex items-center justify-center gap-2.5"
              >
                <AlertOctagon className="w-7 h-7 shrink-0" />
                BUZZ! (+1 {rivalTeamName})
              </button>
            </div>
          )}
        </div>
      )}

      {/* STEP 3: TURN RECAP */}
      {turnPhase === 'summary' && (
        <RoundEndCard
          eyebrow={`Time's Up · Turn ${turnNumber}`}
          title={`${activeTeamName} +${turnLog.filter((l) => l.outcome === 'got-it').length} · ${rivalTeamName} +${turnLog.filter((l) => l.outcome !== 'got-it').length}`}
          tone="amber"
          hideHallOfFame
          primaryAction={{
            label: `Next Turn: ${rivalTeamName}`,
            onClick: prepareNextTurn,
            tone: 'cobalt',
          }}
          secondaryAction={
            turnLog.length > 0
              ? {
                  label: 'Undo Last',
                  onClick: undoLastEntry,
                  icon: <Undo2 className="w-4 h-4" />,
                }
              : undefined
          }
        >
          {turnLog.length > 0 && (
            <div className="space-y-1.5 max-h-52 overflow-y-auto">
              {turnLog.map((entry) => (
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
                      ? `GOT IT (+1 ${entry.teamAwarded === 'A' ? teamAName : teamBName})`
                      : entry.outcome === 'buzz'
                        ? `BUZZ (+1 ${entry.teamAwarded === 'A' ? teamAName : teamBName})`
                        : `PASS (+1 ${entry.teamAwarded === 'A' ? teamAName : teamBName})`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </RoundEndCard>
      )}

      {/* MATCH COMPLETE */}
      {turnPhase === 'finished' && (
        <RoundEndCard
          eyebrow="Match Complete"
          title={`${scoreA >= targetScore ? teamAName : teamBName} Wins Taboo!`}
          detail={`Final Score: ${teamAName} ${scoreA} — ${scoreB} ${teamBName}`}
          tone="emerald"
          icon={<Trophy className="w-5 h-5" />}
          primaryAction={{
            label: 'Play New Match',
            onClick: resetMatch,
            icon: <RotateCcw className="w-4 h-4" />,
            tone: 'cobalt',
          }}
        >
          {players.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#525B6E]">
                Tap winning players to award +3 pts:
              </p>
              <div className="flex flex-wrap gap-1.5">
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
        </RoundEndCard>
      )}

      {/* COLLAPSED OPTIONS DISCLOSURE */}
      {turnPhase !== 'active' && (
        <OptionsDisclosure
          label="Options"
          summary={[`${turnDuration}s`, `First to ${targetScore}`]}
        >
          <ChoicePills
            label="Turn Timer"
            options={TIMER_OPTIONS}
            value={turnDuration}
            onChange={(v) => {
              setTurnDuration(v);
              setRemainingSeconds(v);
              playClick(soundEnabled);
            }}
            size="sm"
          />

          <ChoicePills
            label="Target Score"
            options={GOAL_OPTIONS}
            value={targetScore}
            onChange={(v) => {
              setTargetScore(v);
              playClick(soundEnabled);
            }}
            size="sm"
          />

          {/* Team Names & Manual Score Overrides */}
          <div className="space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
              Teams &amp; Scores
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#BE123C] shrink-0" />
                <input
                  type="text"
                  value={teamAName}
                  onChange={(e) => setTeamAName(e.target.value)}
                  aria-label="Team A Name"
                  className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
                />
                <button
                  type="button"
                  onClick={() => setScoreA((s) => Math.max(0, s - 1))}
                  className="w-7 h-7 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] font-bold text-xs hover:bg-[#F5EFE6] shrink-0"
                  aria-label="Decrease Team A Score"
                >
                  −
                </button>
                <span className="w-6 text-center font-extrabold text-sm text-[#1F2430] tabular-nums">
                  {scoreA}
                </span>
                <button
                  type="button"
                  onClick={() => setScoreA((s) => s + 1)}
                  className="w-7 h-7 rounded-lg bg-[#BE123C] text-white font-bold text-xs hover:bg-[#9F1239] shrink-0"
                  aria-label="Increase Team A Score"
                >
                  +
                </button>
              </div>

              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1D4ED8] shrink-0" />
                <input
                  type="text"
                  value={teamBName}
                  onChange={(e) => setTeamBName(e.target.value)}
                  aria-label="Team B Name"
                  className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
                />
                <button
                  type="button"
                  onClick={() => setScoreB((s) => Math.max(0, s - 1))}
                  className="w-7 h-7 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] font-bold text-xs hover:bg-[#F5EFE6] shrink-0"
                  aria-label="Decrease Team B Score"
                >
                  −
                </button>
                <span className="w-6 text-center font-extrabold text-sm text-[#1F2430] tabular-nums">
                  {scoreB}
                </span>
                <button
                  type="button"
                  onClick={() => setScoreB((s) => s + 1)}
                  className="w-7 h-7 rounded-lg bg-[#1D4ED8] text-white font-bold text-xs hover:bg-[#1E40AF] shrink-0"
                  aria-label="Increase Team B Score"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <SecondaryButton
              size="sm"
              onClick={() => {
                setDeck(shuffleCards(TABOO_CARDS));
                setDeckIdx(0);
                playChime(soundEnabled);
              }}
              icon={<Shuffle className="w-3.5 h-3.5" />}
            >
              Shuffle Deck
            </SecondaryButton>
            <ConfirmButton
              label="Reset Match"
              confirmLabel="Confirm Reset?"
              onConfirm={resetMatch}
              icon={<RotateCcw className="w-3.5 h-3.5" />}
            />
          </div>
        </OptionsDisclosure>
      )}
    </div>
  );
};

export default TabooModule;
