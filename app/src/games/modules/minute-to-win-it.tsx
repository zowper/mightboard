import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  Flame,
  Heart,
  Layers,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ShieldCheck,
  Shuffle,
  SkipForward,
  Sparkles,
  Target,
  Timer,
  Trophy,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { useGameSync } from '../../hooks/useGameSync';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import {
  MINUTE_BLUEPRINTS,
  type MinuteBlueprint,
  type MinuteDifficulty,
  type MinutePropTier,
} from '../data/minute-to-win-it';

type PlayMode = 'teams' | 'coop';
type PropFilter = 'zero-whiteboard' | 'household' | 'all';
type DifficultyFilter = 'all' | MinuteDifficulty;

interface RoundLogEntry {
  id: string;
  blueprintTitle: string;
  mode: PlayMode;
  resultLabel: string;
  success: boolean;
}

interface MinutePublicState {
  playMode: PlayMode;
  blueprint: MinuteBlueprint;
  secondsLeft: number;
  timerRunning: boolean;
  /** Team Showdown */
  team1Name: string;
  team2Name: string;
  team1Score: number;
  team2Score: number;
  activeTeam: 1 | 2;
  doubleStakes: boolean;
  /** Co-op 10-Stunt Ladder */
  coopRung: number; // 1..10 (11 = cleared all 10!)
  coopLives: number; // 0..3
  /** Recent cheers & log */
  lastCheer: { from: string; text: string; at: number } | null;
  history: RoundLogEntry[];
}

const CLOCK_SECONDS = 60;
const TEAM_WIN_TARGET = 7;
const COOP_MAX_RUNGS = 10;
const COOP_MAX_LIVES = 3;

function shuffleBlueprints(list: readonly MinuteBlueprint[]): MinuteBlueprint[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function difficultyBadge(diff: MinuteDifficulty): { bg: string; text: string; border: string } {
  if (diff === 'Easy') return { bg: '#ECFDF5', text: '#065F46', border: '#A7F3D0' };
  if (diff === 'Medium') return { bg: '#FFFBEB', text: '#92400E', border: '#FDE68A' };
  return { bg: '#FFF1F2', text: '#9F1239', border: '#FECDD3' };
}

function propTierBadge(tier: MinutePropTier): { label: string; bg: string; text: string; border: string } {
  if (tier === 'zero-prop') {
    return { label: 'Zero Props', bg: '#ECFDF5', text: '#065F46', border: '#A7F3D0' };
  }
  if (tier === 'whiteboard') {
    return { label: 'Whiteboard / Marker', bg: '#EFF6FF', text: '#1E40AF', border: '#BFDBFE' };
  }
  return { label: 'Household Prop', bg: '#FFF7ED', text: '#9A3412', border: '#FED7AA' };
}

const MinuteToWinItModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  openTimer,
  soundEnabled,
}) => {
  const sync = useGameSync<MinutePublicState, null>(game.id);

  const [playMode, setPlayMode] = useState<PlayMode>('teams');
  const [propFilter, setPropFilter] = useState<PropFilter>('zero-whiteboard');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>('all');

  const [deck, setDeck] = useState<MinuteBlueprint[]>(() => shuffleBlueprints(MINUTE_BLUEPRINTS));
  const [deckIdx, setDeckIdx] = useState(0);

  // Oversized 60s Game-Show Clock
  const [secondsLeft, setSecondsLeft] = useState(CLOCK_SECONDS);
  const [timerRunning, setTimerRunning] = useState(false);

  // Team Showdown State
  const [team1Name, setTeam1Name] = useState('Team Cobalt');
  const [team2Name, setTeam2Name] = useState('Team Coral');
  const [team1Score, setTeam1Score] = useState(0);
  const [team2Score, setTeam2Score] = useState(0);
  const [activeTeam, setActiveTeam] = useState<1 | 2>(1);
  const [doubleStakes, setDoubleStakes] = useState(false);

  // Co-op 10-Stunt Ladder State
  const [coopRung, setCoopRung] = useState(1);
  const [coopLives, setCoopLives] = useState(COOP_MAX_LIVES);
  const [coopSynced, setCoopSynced] = useState(false);
  const [teamSynced, setTeamSynced] = useState(false);

  // History & Live Cheers
  const [history, setHistory] = useState<RoundLogEntry[]>([]);
  const [lastCheer, setLastCheer] = useState<{ from: string; text: string; at: number } | null>(
    null
  );

  const prevSecondRef = useRef<number>(CLOCK_SECONDS);

  const filteredDeck = useMemo(() => {
    const byProp = deck.filter((b) => {
      if (propFilter === 'all') return true;
      if (propFilter === 'zero-whiteboard') {
        return b.propTier === 'zero-prop' || b.propTier === 'whiteboard';
      }
      return b.propTier === 'household';
    });
    const byDiff =
      difficultyFilter === 'all'
        ? byProp
        : byProp.filter((b) => b.difficulty === difficultyFilter);
    return byDiff.length > 0 ? byDiff : byProp.length > 0 ? byProp : deck;
  }, [deck, propFilter, difficultyFilter]);

  const currentBlueprint = filteredDeck[deckIdx % filteredDeck.length] ?? MINUTE_BLUEPRINTS[0];

  const teamWinner =
    team1Score >= TEAM_WIN_TARGET
      ? team1Name
      : team2Score >= TEAM_WIN_TARGET
        ? team2Name
        : null;
  const coopWon = coopRung > COOP_MAX_RUNGS;
  const coopFailed = coopLives <= 0 && !coopWon;

  // Countdown tick loop
  useEffect(() => {
    if (!timerRunning || sync.isGuest) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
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

  // Urgent 10s Web Audio ticks
  useEffect(() => {
    if (!timerRunning || sync.isGuest) return;
    if (secondsLeft !== prevSecondRef.current) {
      prevSecondRef.current = secondsLeft;
      if (secondsLeft > 0 && secondsLeft <= 10) {
        playTick(true, soundEnabled);
      }
    }
  }, [secondsLeft, timerRunning, soundEnabled, sync.isGuest]);

  // Host receives Guest live cheers!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (type === 'cheer') {
        const text = String((payload as { text?: string } | undefined)?.text ?? '🔥 Let’s Go!');
        setLastCheer({ from: from.name, text, at: Date.now() });
        playClick(soundEnabled);
      }
    });
  }, [sync, soundEnabled]);

  // Host publishes live table state
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.publishState({
      playMode,
      blueprint: currentBlueprint,
      secondsLeft,
      timerRunning,
      team1Name,
      team2Name,
      team1Score,
      team2Score,
      activeTeam,
      doubleStakes,
      coopRung,
      coopLives,
      lastCheer,
      history: history.slice(0, 8),
    });
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.publishState,
    playMode,
    currentBlueprint,
    secondsLeft,
    timerRunning,
    team1Name,
    team2Name,
    team1Score,
    team2Score,
    activeTeam,
    doubleStakes,
    coopRung,
    coopLives,
    lastCheer,
    history,
  ]);

  // ==================== HOST ACTIONS ====================
  const resetClock = () => {
    setTimerRunning(false);
    setSecondsLeft(CLOCK_SECONDS);
    playClick(soundEnabled);
  };

  const nextBlueprint = () => {
    setDeckIdx((i) => i + 1);
    setTimerRunning(false);
    setSecondsLeft(CLOCK_SECONDS);
    playClick(soundEnabled);
  };

  const reshuffleAll = () => {
    setDeck(shuffleBlueprints(MINUTE_BLUEPRINTS));
    setDeckIdx(0);
    setTimerRunning(false);
    setSecondsLeft(CLOCK_SECONDS);
    playChime(soundEnabled);
  };

  const recordTeamResult = (winner: 1 | 2 | 'none') => {
    setTimerRunning(false);
    const pts = doubleStakes ? 2 : 1;
    if (winner === 1) {
      setTeam1Score((s) => s + pts);
      setHistory((prev) => [
        {
          id: `log-${Date.now()}`,
          blueprintTitle: currentBlueprint.title,
          mode: 'teams',
          resultLabel: `${team1Name} cleared (+${pts})`,
          success: true,
        },
        ...prev,
      ]);
      playChime(soundEnabled);
    } else if (winner === 2) {
      setTeam2Score((s) => s + pts);
      setHistory((prev) => [
        {
          id: `log-${Date.now()}`,
          blueprintTitle: currentBlueprint.title,
          mode: 'teams',
          resultLabel: `${team2Name} cleared (+${pts})`,
          success: true,
        },
        ...prev,
      ]);
      playChime(soundEnabled);
    } else {
      setHistory((prev) => [
        {
          id: `log-${Date.now()}`,
          blueprintTitle: currentBlueprint.title,
          mode: 'teams',
          resultLabel: 'Failed — 0 pts awarded',
          success: false,
        },
        ...prev,
      ]);
      playBuzzer(soundEnabled);
    }

    setActiveTeam((t) => (t === 1 ? 2 : 1));
    setDeckIdx((i) => i + 1);
    setSecondsLeft(CLOCK_SECONDS);
  };

  const recordCoopResult = (cleared: boolean, advanceCardOnFail = false) => {
    setTimerRunning(false);
    if (cleared) {
      const nextRung = coopRung + 1;
      setCoopRung(nextRung);
      setHistory((prev) => [
        {
          id: `log-${Date.now()}`,
          blueprintTitle: currentBlueprint.title,
          mode: 'coop',
          resultLabel: `Rung ${coopRung} Cleared!`,
          success: true,
        },
        ...prev,
      ]);
      setDeckIdx((i) => i + 1);
      setSecondsLeft(CLOCK_SECONDS);
      playChime(soundEnabled);
    } else {
      const nextLives = Math.max(0, coopLives - 1);
      setCoopLives(nextLives);
      setHistory((prev) => [
        {
          id: `log-${Date.now()}`,
          blueprintTitle: currentBlueprint.title,
          mode: 'coop',
          resultLabel: `Rung ${coopRung} Missed (−1 ❤️, ${nextLives} left)`,
          success: false,
        },
        ...prev,
      ]);
      if (advanceCardOnFail) {
        setDeckIdx((i) => i + 1);
      }
      setSecondsLeft(CLOCK_SECONDS);
      playBuzzer(soundEnabled);
    }
  };

  const resetCurrentMode = () => {
    setTimerRunning(false);
    setSecondsLeft(CLOCK_SECONDS);
    if (playMode === 'teams') {
      setTeam1Score(0);
      setTeam2Score(0);
      setActiveTeam(1);
      setDoubleStakes(false);
      setTeamSynced(false);
    } else {
      setCoopRung(1);
      setCoopLives(COOP_MAX_LIVES);
      setCoopSynced(false);
    }
    setHistory([]);
    setDeckIdx((i) => i + 1);
    playChime(soundEnabled);
  };

  const syncVictoryToScorekeeper = (bonusPts: number, reason: string) => {
    players.forEach((p) => {
      awardPoints(p.id, bonusPts, reason);
    });
    if (playMode === 'coop') setCoopSynced(true);
    else setTeamSynced(true);
    playChime(soundEnabled);
  };

  // ==================== SHARED CLOCK RENDERER ====================
  const renderClockGauge = (secs: number, running: boolean, compact = false) => {
    const pct = Math.max(0, Math.min(100, (secs / CLOCK_SECONDS) * 100));
    const urgent = secs <= 10 && secs > 0;
    const finished = secs === 0;
    const radius = compact ? 54 : 74;
    const stroke = compact ? 9 : 11;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - pct / 100);
    const strokeColor = finished ? '#9F1239' : urgent ? '#BE123C' : running ? '#047857' : '#1D4ED8';

    return (
      <div className="flex flex-col items-center justify-center gap-3">
        <div className="relative inline-flex items-center justify-center">
          <svg
            width={(radius + stroke) * 2}
            height={(radius + stroke) * 2}
            className="-rotate-90"
            aria-hidden="true"
          >
            <circle
              cx={radius + stroke}
              cy={radius + stroke}
              r={radius}
              fill="none"
              stroke="#E5DFD3"
              strokeWidth={stroke}
            />
            <circle
              cx={radius + stroke}
              cy={radius + stroke}
              r={radius}
              fill="none"
              stroke={strokeColor}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 0.35s ease, stroke 0.25s ease' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              className={`font-display font-extrabold tabular-nums leading-none ${
                compact ? 'text-4xl' : 'text-5xl sm:text-6xl'
              } ${urgent || finished ? 'text-[#BE123C]' : 'text-[#1F2430]'}`}
            >
              {secs === 60 ? '1:00' : `0:${String(secs).padStart(2, '0')}`}
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#525B6E] mt-1">
              {finished ? 'BUZZER!' : running ? 'LIVE CLOCK' : 'READY'}
            </span>
          </div>
        </div>

        {/* Linear urgent bar */}
        <div className="w-full max-w-xs h-2.5 rounded-full bg-[#F5EFE6] overflow-hidden border border-[#E5DFD3]">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${pct}%`, backgroundColor: strokeColor }}
          />
        </div>
      </div>
    );
  };

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    const pub = sync.publicState;
    if (!pub) {
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Live Table · Room {sync.roomCode}
          </div>
          <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
            Syncing Minute to Win It Stage…
          </h3>
        </div>
      );
    }

    const diff = difficultyBadge(pub.blueprint.difficulty);
    const tier = propTierBadge(pub.blueprint.propTier);

    return (
      <div className="space-y-5">
        <div className="cardstock-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3.5 h-3.5" />
              {pub.playMode === 'teams' ? 'Team Showdown' : `Co-op Ladder · Rung ${Math.min(pub.coopRung, COOP_MAX_RUNGS)}/10`}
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

        {/* Live Mode Score Strip */}
        {pub.playMode === 'teams' ? (
          <div className="grid grid-cols-2 gap-3">
            <div
              className={`cardstock-card rounded-2xl p-4 text-center border-2 ${
                pub.activeTeam === 1 ? 'border-[#1D4ED8] bg-[#EFF6FF]' : 'border-[#E5DFD3]'
              }`}
            >
              <p className="text-xs font-extrabold uppercase text-[#1E40AF]">{pub.team1Name}</p>
              <p className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {pub.team1Score} / {TEAM_WIN_TARGET}
              </p>
            </div>
            <div
              className={`cardstock-card rounded-2xl p-4 text-center border-2 ${
                pub.activeTeam === 2 ? 'border-[#BE123C] bg-[#FFF1F2]' : 'border-[#E5DFD3]'
              }`}
            >
              <p className="text-xs font-extrabold uppercase text-[#9F1239]">{pub.team2Name}</p>
              <p className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {pub.team2Score} / {TEAM_WIN_TARGET}
              </p>
            </div>
          </div>
        ) : (
          <div className="cardstock-card rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase text-[#525B6E]">Co-op Ladder</p>
              <p className="font-display text-2xl font-extrabold text-[#1F2430]">
                Rung {Math.min(pub.coopRung, COOP_MAX_RUNGS)} of {COOP_MAX_RUNGS}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {Array.from({ length: COOP_MAX_LIVES }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`w-6 h-6 ${
                    idx < pub.coopLives
                      ? 'text-[#E11D48] fill-[#E11D48]'
                      : 'text-[#D3C9B8]'
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Synced 60s Clock */}
        <div className="cardstock-card rounded-2xl p-5 text-center space-y-3">
          {renderClockGauge(pub.secondsLeft, pub.timerRunning, true)}
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {['🔥 YOU GOT THIS!', '👏 NICE!', '⚡ FASTER!'].map((cheer) => (
              <button
                key={cheer}
                type="button"
                onClick={() => {
                  sync.sendAction('cheer', { text: cheer });
                  playClick(soundEnabled);
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                {cheer}
              </button>
            ))}
          </div>
        </div>

        {/* Live Blueprint Card */}
        <div className="cardstock-card rounded-2xl p-5 space-y-3 border-2 border-[#1D4ED8]">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="px-2.5 py-0.5 rounded-full text-xs font-extrabold border"
              style={{ backgroundColor: tier.bg, color: tier.text, borderColor: tier.border }}
            >
              {tier.label}
            </span>
            <span
              className="px-2.5 py-0.5 rounded-full text-xs font-extrabold border"
              style={{ backgroundColor: diff.bg, color: diff.text, borderColor: diff.border }}
            >
              {pub.blueprint.difficulty}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
              {pub.blueprint.category}
            </span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-[#1F2430]">
            {pub.blueprint.title}
          </h2>
          <div className="space-y-2 text-sm">
            <p className="text-[#1F2430]">
              <strong className="text-[#1D4ED8]">Setup:</strong> {pub.blueprint.setup}
            </p>
            <p className="text-[#1F2430]">
              <strong className="text-[#047857]">60s Goal:</strong> {pub.blueprint.goal}
            </p>
            <p className="text-[#525B6E] text-xs">
              <strong className="text-[#BE123C]">Foul Rule:</strong> {pub.blueprint.foulRule}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const diffMeta = difficultyBadge(currentBlueprint.difficulty);
  const tierMeta = propTierBadge(currentBlueprint.propTier);
  const zeroWhiteboardCount = MINUTE_BLUEPRINTS.filter(
    (b) => b.propTier === 'zero-prop' || b.propTier === 'whiteboard'
  ).length;
  const householdCount = MINUTE_BLUEPRINTS.filter((b) => b.propTier === 'household').length;

  return (
    <div className="space-y-5">
      {/* Mode Switcher & Prop Filters */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Play Mode Tabs */}
          <div className="inline-flex p-1 rounded-xl bg-[#FAF7F2] border border-[#D3C9B8]">
            <button
              type="button"
              onClick={() => {
                setPlayMode('teams');
                playClick(soundEnabled);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold transition ${
                playMode === 'teams'
                  ? 'bg-[#1D4ED8] text-white shadow-sm'
                  : 'text-[#1F2430] hover:bg-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Team Showdown (First to 7)
            </button>
            <button
              type="button"
              onClick={() => {
                setPlayMode('coop');
                playClick(soundEnabled);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold transition ${
                playMode === 'coop'
                  ? 'bg-[#047857] text-white shadow-sm'
                  : 'text-[#1F2430] hover:bg-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Co-op 10-Stunt Ladder
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sync.isLiveRoom && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                <Radio className="w-3 h-3" />
                Live · {sync.members.length}
              </span>
            )}
            <button
              type="button"
              onClick={() => openTimer(60, true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Timer className="w-3.5 h-3.5 text-[#1D4ED8]" />
              Popout 60s
            </button>
            <button
              type="button"
              onClick={reshuffleAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle
            </button>
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D]"
            >
              <Trophy className="w-3.5 h-3.5" />
              Scoreboard
            </button>
          </div>
        </div>

        {/* 1-Tap Prop Filter + Difficulty Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5DFD3]">
          <div className="flex flex-wrap gap-1.5">
            {[
              {
                id: 'zero-whiteboard' as PropFilter,
                label: `Zero Props / Whiteboards (${zeroWhiteboardCount})`,
                bg: '#047857',
              },
              {
                id: 'household' as PropFilter,
                label: `Household Props (${householdCount})`,
                bg: '#C2410C',
              },
              {
                id: 'all' as PropFilter,
                label: `All Blueprints (${MINUTE_BLUEPRINTS.length})`,
                bg: '#1F2430',
              },
            ].map((f) => {
              const active = propFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setPropFilter(f.id);
                    setDeckIdx(0);
                    playClick(soundEnabled);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    active
                      ? 'text-white shadow-sm'
                      : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                  }`}
                  style={active ? { backgroundColor: f.bg, borderColor: f.bg } : undefined}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1">
            {(['all', 'Easy', 'Medium', 'Spicy'] as DifficultyFilter[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDifficultyFilter(d);
                  setDeckIdx(0);
                  playClick(soundEnabled);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition ${
                  difficultyFilter === d
                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                    : 'bg-white text-[#525B6E] border-[#D3C9B8] hover:text-[#1F2430]'
                }`}
              >
                {d === 'all' ? 'Any Diff' : d}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Cheer Banner (when Guests cheer!) */}
      {lastCheer && (
        <div className="cardstock-card rounded-xl px-4 py-2.5 bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-between text-xs font-bold text-[#92400E]">
          <span>
            📣 <strong>{lastCheer.from}</strong> cheered: {lastCheer.text}
          </span>
          <button
            type="button"
            onClick={() => setLastCheer(null)}
            className="text-[#92400E] hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ==================== MODE SCOREBOARD / LADDER BANNER ==================== */}
      {playMode === 'teams' ? (
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-4">
          {teamWinner && (
            <div className="rounded-2xl p-4 bg-[#FFFBEB] border-2 border-[#D97706] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#B45309] text-white flex items-center justify-center">
                  <Crown className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#92400E]">
                    Blueprint Showdown Champions!
                  </p>
                  <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                    {teamWinner} Wins!
                  </h3>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {players.length > 0 && !teamSynced && (
                  <button
                    type="button"
                    onClick={() =>
                      syncVictoryToScorekeeper(3, `Minute to Win It: ${teamWinner} Match`)
                    }
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46]"
                  >
                    +3 Bonus to Scorekeeper
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetCurrentMode}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  New Match
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Team 1 */}
            <div
              className={`rounded-2xl p-4 border-2 transition ${
                activeTeam === 1
                  ? 'bg-[#EFF6FF] border-[#1D4ED8]'
                  : 'bg-[#FAF7F2] border-[#E5DFD3]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <input
                  type="text"
                  value={team1Name}
                  onChange={(e) => setTeam1Name(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-extrabold w-40 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  aria-label="Team 1 name"
                />
                <button
                  type="button"
                  onClick={() => setActiveTeam(1)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                    activeTeam === 1
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-white text-[#525B6E] border border-[#D3C9B8]'
                  }`}
                >
                  {activeTeam === 1 ? 'ON STAGE' : 'Set Active'}
                </button>
              </div>
              <div className="flex items-end justify-between">
                <span className="font-display text-4xl font-extrabold text-[#1E40AF] tabular-nums">
                  {team1Score}{' '}
                  <span className="text-base font-bold text-[#525B6E]">/ {TEAM_WIN_TARGET}</span>
                </span>
                <div className="flex gap-1">
                  {Array.from({ length: TEAM_WIN_TARGET }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-3.5 h-3.5 rounded-full border ${
                        idx < team1Score
                          ? 'bg-[#1D4ED8] border-[#1D4ED8]'
                          : 'bg-white border-[#BFDBFE]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Team 2 */}
            <div
              className={`rounded-2xl p-4 border-2 transition ${
                activeTeam === 2
                  ? 'bg-[#FFF1F2] border-[#BE123C]'
                  : 'bg-[#FAF7F2] border-[#E5DFD3]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <input
                  type="text"
                  value={team2Name}
                  onChange={(e) => setTeam2Name(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-extrabold w-40 focus:outline-none focus:ring-2 focus:ring-[#BE123C]"
                  aria-label="Team 2 name"
                />
                <button
                  type="button"
                  onClick={() => setActiveTeam(2)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                    activeTeam === 2
                      ? 'bg-[#BE123C] text-white'
                      : 'bg-white text-[#525B6E] border border-[#D3C9B8]'
                  }`}
                >
                  {activeTeam === 2 ? 'ON STAGE' : 'Set Active'}
                </button>
              </div>
              <div className="flex items-end justify-between">
                <span className="font-display text-4xl font-extrabold text-[#9F1239] tabular-nums">
                  {team2Score}{' '}
                  <span className="text-base font-bold text-[#525B6E]">/ {TEAM_WIN_TARGET}</span>
                </span>
                <div className="flex gap-1">
                  {Array.from({ length: TEAM_WIN_TARGET }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-3.5 h-3.5 rounded-full border ${
                        idx < team2Score
                          ? 'bg-[#BE123C] border-[#BE123C]'
                          : 'bg-white border-[#FECDD3]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5DFD3]">
            <button
              type="button"
              onClick={() => {
                setDoubleStakes((d) => !d);
                playClick(soundEnabled);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                doubleStakes
                  ? 'bg-[#B45309] text-white border-[#B45309] shadow-sm'
                  : 'bg-white text-[#92400E] border-[#FDE68A] hover:bg-[#FFFBEB]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              {doubleStakes ? 'DOUBLE-POINTS FINALE ACTIVE (+2 pts!)' : 'Toggle Double-Points Finale (+2)'}
            </button>
            <button
              type="button"
              onClick={resetCurrentMode}
              className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
            >
              Reset Team Scores
            </button>
          </div>
        </div>
      ) : (
        /* CO-OP 10-STUNT LADDER BANNER */
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#065F46]">
                Co-op 10-Stunt Ladder
              </span>
              <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                {coopWon
                  ? '🏆 ALL 10 RUNGS CONQUERED!'
                  : coopFailed
                    ? `Out of Lives at Rung ${coopRung}!`
                    : `Climbing Rung ${coopRung} of ${COOP_MAX_RUNGS}`}
              </h3>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFF1F2] border border-[#FECDD3]">
                {Array.from({ length: COOP_MAX_LIVES }).map((_, idx) => (
                  <Heart
                    key={idx}
                    className={`w-5 h-5 transition ${
                      idx < coopLives
                        ? 'text-[#E11D48] fill-[#E11D48]'
                        : 'text-[#D3C9B8]'
                    }`}
                  />
                ))}
                <span className="ml-1 text-xs font-extrabold text-[#9F1239]">
                  {coopLives}/{COOP_MAX_LIVES} Lives
                </span>
              </div>
              <button
                type="button"
                onClick={resetCurrentMode}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart
              </button>
            </div>
          </div>

          {/* 10-Rung Visual Ladder */}
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
            {Array.from({ length: COOP_MAX_RUNGS }).map((_, idx) => {
              const rungNum = idx + 1;
              const cleared = rungNum < coopRung;
              const current = rungNum === coopRung && !coopWon && !coopFailed;
              return (
                <div
                  key={rungNum}
                  className={`py-2 px-1 rounded-xl border-2 text-center transition ${
                    cleared
                      ? 'bg-[#047857] border-[#047857] text-white'
                      : current
                        ? 'bg-[#FFFBEB] border-[#D97706] text-[#92400E] shadow-sm'
                        : 'bg-[#FAF7F2] border-[#E5DFD3] text-[#6B7280]'
                  }`}
                >
                  <p className="text-[10px] font-extrabold uppercase">Rung</p>
                  <p className="font-display text-lg font-extrabold leading-tight">{rungNum}</p>
                </div>
              );
            })}
          </div>

          {(coopWon || coopFailed) && (
            <div
              className={`rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 border-2 ${
                coopWon
                  ? 'bg-[#ECFDF5] border-[#059669]'
                  : 'bg-[#FFF1F2] border-[#E11D48]'
              }`}
            >
              <p className="text-sm font-bold text-[#1F2430]">
                {coopWon
                  ? `Unstoppable! Your crew cleared all 10 Blueprints with ${coopLives} ${coopLives === 1 ? 'life' : 'lives'} to spare!`
                  : `Valiant run! You climbed ${coopRung - 1} of 10 rungs together.`}
              </p>
              <div className="flex flex-wrap gap-2">
                {players.length > 0 && !coopSynced && (coopWon || coopRung > 1) && (
                  <button
                    type="button"
                    onClick={() =>
                      syncVictoryToScorekeeper(
                        coopWon ? 10 : coopRung - 1,
                        `Minute to Win It Co-op (${coopWon ? 'Cleared 10/10!' : `Rung ${coopRung - 1}`})`
                      )
                    }
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46]"
                  >
                    Bank +{coopWon ? 10 : coopRung - 1} pts to All Players
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetCurrentMode}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D]"
                >
                  Run Fresh 10-Stunt Ladder
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== MAIN SPLIT: BLUEPRINT CARD + 60s CLOCK ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Structured Blueprint Card */}
        <div className="lg:col-span-7 space-y-5">
          <div className="cardstock-card rounded-2xl overflow-hidden border-2 border-[#1D4ED8]">
            {/* Blueprint Header Strip */}
            <div className="bg-[#EFF6FF] border-b border-[#BFDBFE] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#1E40AF]">
                  <Target className="w-4 h-4" />
                  Blueprint #{(deckIdx % filteredDeck.length) + 1} / {filteredDeck.length}
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-full text-xs font-extrabold border"
                  style={{
                    backgroundColor: tierMeta.bg,
                    color: tierMeta.text,
                    borderColor: tierMeta.border,
                  }}
                >
                  {tierMeta.label}
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-full text-xs font-extrabold border"
                  style={{
                    backgroundColor: diffMeta.bg,
                    color: diffMeta.text,
                    borderColor: diffMeta.border,
                  }}
                >
                  {currentBlueprint.difficulty}
                </span>
              </div>
              <button
                type="button"
                onClick={nextBlueprint}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#BFDBFE] hover:bg-[#DBEAFE] transition"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Skip Blueprint
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  {currentBlueprint.category} Challenge
                </span>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] mt-0.5">
                  {currentBlueprint.title}
                </h2>
              </div>

              {/* Props Needed Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mr-1">
                  Props:
                </span>
                {currentBlueprint.propsNeeded.length === 0 ? (
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                    None — Zero Props!
                  </span>
                ) : (
                  currentBlueprint.propsNeeded.map((prop) => (
                    <span
                      key={prop}
                      className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]"
                    >
                      {prop}
                    </span>
                  ))
                )}
              </div>

              {/* Structured Setup / Goal / Foul Boxes */}
              <div className="space-y-3">
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#1E40AF] mb-1 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Setup
                  </p>
                  <p className="text-sm font-medium text-[#1F2430] leading-relaxed">
                    {currentBlueprint.setup}
                  </p>
                </div>

                <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-4">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#065F46] mb-1 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    60-Second Win Goal
                  </p>
                  <p className="text-sm font-bold text-[#1F2430] leading-relaxed">
                    {currentBlueprint.goal}
                  </p>
                </div>

                <div className="rounded-xl bg-[#FFF1F2] border border-[#FECDD3] p-3.5">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#9F1239] mb-1 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Foul Rule
                  </p>
                  <p className="text-xs font-semibold text-[#1F2430] leading-relaxed">
                    {currentBlueprint.foulRule}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Round History Feed */}
          {history.length > 0 && (
            <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-2.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                Completed Blueprints Log
              </p>
              <div className="space-y-1.5">
                {history.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                      item.success
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                        : 'bg-[#FAF7F2] border-[#E5DFD3] text-[#525B6E]'
                    }`}
                  >
                    <span className="font-bold text-[#1F2430] truncate">{item.blueprintTitle}</span>
                    <span className="font-extrabold shrink-0">{item.resultLabel}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Oversized 60-Second Game-Show Clock & Outcome Buttons */}
        <div className="lg:col-span-5">
          <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFF7ED] text-[#9A3412] border border-[#FED7AA]">
                <Flame className="w-3.5 h-3.5" />
                {playMode === 'teams'
                  ? `${activeTeam === 1 ? team1Name : team2Name} Up Now!`
                  : `Rung ${Math.min(coopRung, COOP_MAX_RUNGS)} Showdown`}
              </span>
            </div>

            {renderClockGauge(secondsLeft, timerRunning, false)}

            {/* Clock Controls */}
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (secondsLeft === 0) setSecondsLeft(CLOCK_SECONDS);
                  setTimerRunning((r) => !r);
                  playClick(soundEnabled);
                }}
                className={`flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-extrabold text-sm text-white shadow-sm transition ${
                  timerRunning
                    ? 'bg-[#B45309] hover:bg-[#92400E]'
                    : 'bg-[#047857] hover:bg-[#065F46]'
                }`}
              >
                {timerRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                {timerRunning
                  ? 'Pause Clock'
                  : secondsLeft === CLOCK_SECONDS
                    ? 'START 60s CLOCK!'
                    : 'Resume Clock'}
              </button>
              <button
                type="button"
                onClick={resetClock}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3.5 rounded-xl font-bold text-sm text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                title="Reset to 60 seconds"
              >
                <RotateCcw className="w-4 h-4" />
                60s
              </button>
            </div>

            {/* Mode-Specific Outcome Controls */}
            <div className="pt-4 border-t border-[#E5DFD3] space-y-2.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] text-center">
                Record Blueprint Result
              </p>

              {playMode === 'teams' ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => recordTeamResult(1)}
                      className="py-3 px-3 rounded-xl font-extrabold text-xs sm:text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition flex flex-col items-center gap-1"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{team1Name}</span>
                      <span className="text-[11px] opacity-90">
                        +{doubleStakes ? 2 : 1} Blueprint{doubleStakes ? 's' : ''}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => recordTeamResult(2)}
                      className="py-3 px-3 rounded-xl font-extrabold text-xs sm:text-sm text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-sm transition flex flex-col items-center gap-1"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{team2Name}</span>
                      <span className="text-[11px] opacity-90">
                        +{doubleStakes ? 2 : 1} Blueprint{doubleStakes ? 's' : ''}
                      </span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => recordTeamResult('none')}
                    className="w-full py-2.5 px-4 rounded-xl font-bold text-xs text-[#1F2430] bg-[#FAF7F2] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition inline-flex items-center justify-center gap-1.5"
                  >
                    <XCircle className="w-4 h-4 text-[#BE123C]" />
                    Buzzer / Failed — Next Blueprint &amp; Swap Turn
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={coopWon || coopFailed}
                    onClick={() => recordCoopResult(true)}
                    className="w-full py-3.5 px-4 rounded-xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-50 shadow-sm transition inline-flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    RUNG {Math.min(coopRung, COOP_MAX_RUNGS)} CLEARED! Climb ↑
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={coopWon || coopFailed}
                      onClick={() => recordCoopResult(false, false)}
                      className="py-2.5 px-3 rounded-xl font-extrabold text-xs text-white bg-[#BE123C] hover:bg-[#9F1239] disabled:opacity-50 shadow-sm transition inline-flex items-center justify-center gap-1.5"
                    >
                      <Heart className="w-4 h-4" />
                      Fail (−1 ❤️ · Retry)
                    </button>
                    <button
                      type="button"
                      disabled={coopWon || coopFailed}
                      onClick={() => recordCoopResult(false, true)}
                      className="py-2.5 px-3 rounded-xl font-extrabold text-xs text-[#9F1239] bg-[#FFF1F2] border border-[#FECDD3] hover:bg-[#FFE4E6] disabled:opacity-50 transition inline-flex items-center justify-center gap-1.5"
                    >
                      <SkipForward className="w-4 h-4" />
                      Fail (−1 ❤️ · Swap)
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MinuteToWinItModule;
