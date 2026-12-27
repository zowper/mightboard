import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  Flame,
  Heart,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Shuffle,
  SkipForward,
  XCircle,
  Zap,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  GuestSyncCard,
  OptionsDisclosure,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  StageCard,
} from '../../components/GameFlow';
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
type TurnStep = 'ready' | 'clock' | 'verdict';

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
  soundEnabled,
}) => {
  const sync = useGameSync<MinutePublicState, null>(game.id);

  const [playMode, setPlayMode] = useState<PlayMode>('teams');
  const [propFilter, setPropFilter] = useState<PropFilter>('zero-whiteboard');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>('all');
  const [turnStep, setTurnStep] = useState<TurnStep>('ready');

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
          setTurnStep('verdict');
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
  const startRoundClock = () => {
    setSecondsLeft((s) => (s === 0 ? CLOCK_SECONDS : s));
    setTimerRunning(true);
    setTurnStep('clock');
    playClick(soundEnabled);
  };

  const resetClock = () => {
    setTimerRunning(false);
    setSecondsLeft(CLOCK_SECONDS);
    playClick(soundEnabled);
  };

  const advanceDeck = () => {
    if (deckIdx + 1 >= filteredDeck.length) {
      setDeck(shuffleBlueprints(MINUTE_BLUEPRINTS));
      setDeckIdx(0);
    } else {
      setDeckIdx((i) => i + 1);
    }
  };

  const nextBlueprint = () => {
    advanceDeck();
    setTimerRunning(false);
    setSecondsLeft(CLOCK_SECONDS);
    setTurnStep('ready');
    playClick(soundEnabled);
  };

  const reshuffleAll = () => {
    setDeck(shuffleBlueprints(MINUTE_BLUEPRINTS));
    setDeckIdx(0);
    setTimerRunning(false);
    setSecondsLeft(CLOCK_SECONDS);
    setTurnStep('ready');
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
    advanceDeck();
    setSecondsLeft(CLOCK_SECONDS);
    setTurnStep('ready');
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
      advanceDeck();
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
        advanceDeck();
      }
      setSecondsLeft(CLOCK_SECONDS);
      playBuzzer(soundEnabled);
    }
    setTurnStep('ready');
  };

  const resetCurrentMode = () => {
    setTimerRunning(false);
    setSecondsLeft(CLOCK_SECONDS);
    setTurnStep('ready');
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
    advanceDeck();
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
        <GuestSyncCard
          title="Syncing Minute to Win It Stage…"
          message="Waiting for the Host to share the active 60-second stunt."
        />
      );
    }

    const diff = difficultyBadge(pub.blueprint.difficulty);
    const tier = propTierBadge(pub.blueprint.propTier);

    return (
      <div className="space-y-3.5">
        <CompactScoreStrip
          left={
            <span className="inline-flex items-center gap-1 text-[#065F46]">
              <Radio className="w-3.5 h-3.5" />
              {pub.playMode === 'teams' ? 'Teams' : `Rung ${Math.min(pub.coopRung, COOP_MAX_RUNGS)}/10`}
            </span>
          }
          items={
            pub.playMode === 'teams'
              ? [
                  {
                    label: pub.team1Name,
                    value: `${pub.team1Score}/${TEAM_WIN_TARGET}`,
                    dotColor: '#1D4ED8',
                    highlight: pub.activeTeam === 1,
                  },
                  {
                    label: pub.team2Name,
                    value: `${pub.team2Score}/${TEAM_WIN_TARGET}`,
                    dotColor: '#BE123C',
                    highlight: pub.activeTeam === 2,
                  },
                ]
              : [
                  {
                    label: 'Lives',
                    value: '❤️'.repeat(pub.coopLives) || '0',
                    tone: pub.coopLives <= 1 ? 'coral' : 'emerald',
                  },
                ]
          }
        />

        {/* Synced 60s Clock */}
        <StageCard padding="compact" accentColor={game.accentColor}>
          <div className="text-center space-y-3">
            {renderClockGauge(pub.secondsLeft, pub.timerRunning, true)}
            <div className="flex flex-wrap justify-center gap-1.5 pt-1">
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
        </StageCard>

        {/* Live Blueprint Card */}
        <StageCard
          eyebrow={pub.blueprint.category}
          title={pub.blueprint.title}
          headerAction={
            <span
              className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border"
              style={{ backgroundColor: diff.bg, color: diff.text, borderColor: diff.border }}
            >
              {pub.blueprint.difficulty}
            </span>
          }
        >
          <div className="space-y-2.5 text-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="inline-block px-2.5 py-0.5 rounded-full text-xs font-extrabold border"
                style={{ backgroundColor: tier.bg, color: tier.text, borderColor: tier.border }}
              >
                {tier.label}
              </span>
              {pub.blueprint.propsNeeded.map((prop) => (
                <span
                  key={prop}
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]"
                >
                  {prop}
                </span>
              ))}
            </div>
            <p className="text-[#1F2430]">
              <strong className="text-[#1D4ED8]">Setup:</strong> {pub.blueprint.setup}
            </p>
            <p className="text-[#1F2430]">
              <strong className="text-[#047857]">60s Goal:</strong> {pub.blueprint.goal}
            </p>
            <details className="rounded-xl bg-[#FFF1F2] border border-[#FECDD3] px-3 py-2 text-xs">
              <summary className="font-extrabold text-[#9F1239] cursor-pointer">
                Foul Rule
              </summary>
              <p className="mt-1.5 text-[#1F2430] font-medium">{pub.blueprint.foulRule}</p>
            </details>
          </div>
        </StageCard>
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
  const stepIndex = turnStep === 'ready' ? 0 : turnStep === 'clock' ? 1 : 2;
  const propSummary =
    propFilter === 'zero-whiteboard'
      ? 'Zero + Board'
      : propFilter === 'household'
        ? 'Household'
        : 'All Props';
  const activeTeamName = activeTeam === 1 ? team1Name : team2Name;

  return (
    <div className="space-y-3">
      {/* Compact 1-Line Score Strip */}
      <CompactScoreStrip
        left={
          playMode === 'teams' ? (
            doubleStakes ? (
              <span className="inline-flex items-center gap-1 text-[#B45309]">
                <Zap className="w-3.5 h-3.5" />
                ×2 Finale
              </span>
            ) : (
              `First to ${TEAM_WIN_TARGET}`
            )
          ) : (
            `Rung ${Math.min(coopRung, COOP_MAX_RUNGS)}/${COOP_MAX_RUNGS}`
          )
        }
        items={
          playMode === 'teams'
            ? [
                {
                  label: team1Name,
                  value: team1Score,
                  dotColor: '#1D4ED8',
                  highlight: activeTeam === 1,
                },
                {
                  label: team2Name,
                  value: team2Score,
                  dotColor: '#BE123C',
                  highlight: activeTeam === 2,
                },
              ]
            : [
                {
                  label: 'Lives',
                  value: `${'❤️'.repeat(coopLives)}${coopLives === 0 ? '0' : ''}`,
                  tone: coopLives <= 1 ? 'coral' : 'emerald',
                },
              ]
        }
        right={
          sync.isLiveRoom ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3 h-3" />
              {sync.members.length}
            </span>
          ) : undefined
        }
      />

      {/* 3-Step Loop Bar */}
      <GameStepBar
        steps={['Blueprint Ready', '60s Live Clock', 'Verdict']}
        currentStep={stepIndex}
        accentColor={game.accentColor}
        onBack={
          turnStep === 'clock'
            ? () => {
                setTimerRunning(false);
                setTurnStep('ready');
              }
            : turnStep === 'verdict'
              ? () => setTurnStep('clock')
              : undefined
        }
        rightSlot={
          <span className="text-[11px] font-extrabold text-[#1E40AF] truncate max-w-[130px]">
            {playMode === 'teams' ? `${activeTeamName} Up` : `Rung ${Math.min(coopRung, COOP_MAX_RUNGS)}`}
          </span>
        }
      />

      {/* Live Cheer Banner (when Guests cheer!) */}
      {lastCheer && (
        <div className="rounded-xl px-3.5 py-2 bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-between text-xs font-bold text-[#92400E]">
          <span className="truncate">
            📣 <strong>{lastCheer.from}</strong>: {lastCheer.text}
          </span>
          <button
            type="button"
            onClick={() => setLastCheer(null)}
            className="text-[#92400E] hover:underline shrink-0 ml-2"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Match / Ladder End Banners */}
      {playMode === 'teams' && teamWinner && (
        <RoundEndCard
          eyebrow="Showdown Champions"
          title={`${teamWinner} Wins!`}
          detail={`Final: ${team1Name} ${team1Score} – ${team2Score} ${team2Name}`}
          tone="amber"
          icon={<Crown className="w-5 h-5" />}
          primaryAction={{
            label: 'New Match',
            onClick: resetCurrentMode,
            icon: <RotateCcw className="w-4 h-4" />,
            tone: 'ink',
          }}
          secondaryAction={
            players.length > 0 && !teamSynced
              ? {
                  label: '+3 Bonus to Scoreboard',
                  onClick: () =>
                    syncVictoryToScorekeeper(3, `Minute to Win It: ${teamWinner} Match`),
                }
              : undefined
          }
        />
      )}

      {playMode === 'coop' && (coopWon || coopFailed) && (
        <RoundEndCard
          eyebrow="Co-op 10-Stunt Ladder"
          title={coopWon ? 'All 10 Rungs Conquered!' : `Out of Lives at Rung ${coopRung}`}
          detail={
            coopWon
              ? `Cleared all 10 Blueprints with ${coopLives} ${coopLives === 1 ? 'life' : 'lives'} left!`
              : `Climbed ${coopRung - 1} of ${COOP_MAX_RUNGS} rungs together.`
          }
          tone={coopWon ? 'emerald' : 'coral'}
          primaryAction={{
            label: 'New 10-Stunt Ladder',
            onClick: resetCurrentMode,
            icon: <RotateCcw className="w-4 h-4" />,
          }}
          secondaryAction={
            players.length > 0 && !coopSynced && (coopWon || coopRung > 1)
              ? {
                  label: `Bank +${coopWon ? 10 : coopRung - 1} to All`,
                  onClick: () =>
                    syncVictoryToScorekeeper(
                      coopWon ? 10 : coopRung - 1,
                      `Minute to Win It Co-op (${coopWon ? 'Cleared 10/10!' : `Rung ${coopRung - 1}`})`
                    ),
                }
              : undefined
          }
        />
      )}

      {/* STEP 1: BLUEPRINT READY */}
      {turnStep === 'ready' && (
        <StageCard
          eyebrow={`${currentBlueprint.category} · #${(deckIdx % filteredDeck.length) + 1}/${filteredDeck.length} · ${playMode === 'teams' ? activeTeamName : `Rung ${Math.min(coopRung, COOP_MAX_RUNGS)}`}`}
          title={currentBlueprint.title}
          accentColor={game.accentColor}
          headerAction={
            <SecondaryButton
              size="sm"
              variant="outline"
              icon={<SkipForward className="w-3.5 h-3.5" />}
              onClick={nextBlueprint}
            >
              Skip
            </SecondaryButton>
          }
          footer={
            <PrimaryButton
              tone="emerald"
              size="lg"
              fullWidth
              icon={<Play className="w-5 h-5" />}
              onClick={startRoundClock}
              disabled={playMode === 'coop' && (coopWon || coopFailed)}
            >
              Start 60s Clock
            </PrimaryButton>
          }
        >
          <div className="space-y-2.5">
            {/* Compact Props & Difficulty Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border"
                style={{
                  backgroundColor: tierMeta.bg,
                  color: tierMeta.text,
                  borderColor: tierMeta.border,
                }}
              >
                {tierMeta.label}
              </span>
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border"
                style={{
                  backgroundColor: diffMeta.bg,
                  color: diffMeta.text,
                  borderColor: diffMeta.border,
                }}
              >
                {currentBlueprint.difficulty}
              </span>
              {currentBlueprint.propsNeeded.map((prop) => (
                <span
                  key={prop}
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]"
                >
                  {prop}
                </span>
              ))}
            </div>

            {/* Compact Setup + Goal */}
            <div className="space-y-1.5">
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-3 py-2 text-xs sm:text-sm text-[#1F2430] leading-snug">
                <span className="font-extrabold uppercase tracking-wider text-[11px] text-[#1E40AF] mr-1.5">
                  Setup:
                </span>
                <span className="font-medium">{currentBlueprint.setup}</span>
              </div>

              <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-2 text-xs sm:text-sm text-[#1F2430] leading-snug">
                <span className="font-extrabold uppercase tracking-wider text-[11px] text-[#065F46] mr-1.5">
                  Goal:
                </span>
                <span className="font-bold">{currentBlueprint.goal}</span>
              </div>
            </div>

            {/* Collapsed Foul Rule */}
            <details className="rounded-xl bg-[#FFF1F2] border border-[#FECDD3] px-3 py-1.5 text-xs">
              <summary className="font-extrabold text-[#9F1239] cursor-pointer flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Foul Rule</span>
              </summary>
              <p className="mt-1 text-[#1F2430] font-medium leading-snug">
                {currentBlueprint.foulRule}
              </p>
            </details>
          </div>
        </StageCard>
      )}

      {/* STEP 2: 60s LIVE CLOCK */}
      {turnStep === 'clock' && (
        <StageCard
          eyebrow={
            <span className="inline-flex items-center gap-1 text-[#9A3412]">
              <Flame className="w-3.5 h-3.5" />
              {playMode === 'teams'
                ? `${activeTeamName} On Stage`
                : `Rung ${Math.min(coopRung, COOP_MAX_RUNGS)} Showdown`}
            </span>
          }
          title={currentBlueprint.title}
          hint={currentBlueprint.goal}
          accentColor={game.accentColor}
          footer={
            <div className="w-full space-y-2.5">
              <div className="flex items-center gap-2">
                <SecondaryButton
                  variant={timerRunning ? 'warm' : 'outline'}
                  className="flex-1"
                  icon={timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  onClick={() => {
                    if (secondsLeft === 0) setSecondsLeft(CLOCK_SECONDS);
                    setTimerRunning((r) => !r);
                    playClick(soundEnabled);
                  }}
                >
                  {timerRunning ? 'Pause' : secondsLeft === CLOCK_SECONDS ? 'Start' : 'Resume'}
                </SecondaryButton>
                <SecondaryButton
                  variant="outline"
                  icon={<RotateCcw className="w-4 h-4" />}
                  onClick={resetClock}
                >
                  60s
                </SecondaryButton>
              </div>
              <PrimaryButton
                tone="cobalt"
                size="lg"
                fullWidth
                icon={<CheckCircle2 className="w-5 h-5" />}
                onClick={() => {
                  setTimerRunning(false);
                  setTurnStep('verdict');
                  playClick(soundEnabled);
                }}
              >
                Done — Record Verdict
              </PrimaryButton>
            </div>
          }
        >
          <div className="space-y-3 py-2">
            {renderClockGauge(secondsLeft, timerRunning, false)}
            <details className="rounded-xl bg-[#FFF1F2] border border-[#FECDD3] px-3 py-1.5 text-xs">
              <summary className="font-extrabold text-[#9F1239] cursor-pointer flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Referee Foul Rule</span>
              </summary>
              <p className="mt-1 text-[#1F2430] font-medium leading-snug">
                {currentBlueprint.foulRule}
              </p>
            </details>
          </div>
        </StageCard>
      )}

      {/* STEP 3: VERDICT & NEXT */}
      {turnStep === 'verdict' && (
        <StageCard
          eyebrow="Record Result"
          title={currentBlueprint.title}
          hint={secondsLeft === 0 ? 'Buzzer sounded! Record the outcome.' : `Stopped at 0:${String(secondsLeft).padStart(2, '0')} left.`}
          accentColor={game.accentColor}
        >
          {playMode === 'teams' ? (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => recordTeamResult(1)}
                  className="py-3.5 px-3 rounded-xl font-extrabold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition flex flex-col items-center gap-1"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="truncate max-w-full">{team1Name}</span>
                  <span className="text-[11px] opacity-90">+{doubleStakes ? 2 : 1} pt{doubleStakes ? 's' : ''}</span>
                </button>
                <button
                  type="button"
                  onClick={() => recordTeamResult(2)}
                  className="py-3.5 px-3 rounded-xl font-extrabold text-sm text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-sm transition flex flex-col items-center gap-1"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="truncate max-w-full">{team2Name}</span>
                  <span className="text-[11px] opacity-90">+{doubleStakes ? 2 : 1} pt{doubleStakes ? 's' : ''}</span>
                </button>
              </div>
              <SecondaryButton
                variant="warm"
                fullWidth
                icon={<XCircle className="w-4 h-4 text-[#BE123C]" />}
                onClick={() => recordTeamResult('none')}
              >
                Failed — Next Blueprint &amp; Swap Turn
              </SecondaryButton>
            </div>
          ) : (
            <div className="space-y-2.5">
              <PrimaryButton
                tone="emerald"
                size="lg"
                fullWidth
                disabled={coopWon || coopFailed}
                icon={<CheckCircle2 className="w-5 h-5" />}
                onClick={() => recordCoopResult(true)}
              >
                Rung {Math.min(coopRung, COOP_MAX_RUNGS)} Cleared! Climb ↑
              </PrimaryButton>
              <div className="grid grid-cols-2 gap-2">
                <PrimaryButton
                  tone="coral"
                  size="md"
                  disabled={coopWon || coopFailed}
                  icon={<Heart className="w-4 h-4" />}
                  onClick={() => recordCoopResult(false, false)}
                >
                  Fail (−1 ❤️ · Retry)
                </PrimaryButton>
                <SecondaryButton
                  variant="danger"
                  size="md"
                  disabled={coopWon || coopFailed}
                  icon={<SkipForward className="w-4 h-4" />}
                  onClick={() => recordCoopResult(false, true)}
                >
                  Fail (−1 ❤️ · Swap)
                </SecondaryButton>
              </div>
            </div>
          )}
        </StageCard>
      )}

      {/* OPTIONS DISCLOSURE (Collapsed by Default) */}
      <OptionsDisclosure
        label="Options"
        summary={[
          playMode === 'teams' ? 'Teams' : 'Co-op',
          propSummary,
          difficultyFilter === 'all' ? 'Any Diff' : difficultyFilter,
        ]}
      >
        <ChoicePills<PlayMode>
          label="Play Mode"
          value={playMode}
          onChange={(mode) => {
            setPlayMode(mode);
            setTurnStep('ready');
            setTimerRunning(false);
            setSecondsLeft(CLOCK_SECONDS);
            playClick(soundEnabled);
          }}
          accentColor={game.accentColor}
          options={[
            { value: 'teams', label: 'Team Showdown (First to 7)' },
            { value: 'coop', label: 'Co-op 10-Stunt Ladder' },
          ]}
        />

        <ChoicePills<PropFilter>
          label="Prop Filter"
          value={propFilter}
          onChange={(next) => {
            setPropFilter(next);
            setDeckIdx(0);
            playClick(soundEnabled);
          }}
          size="sm"
          options={[
            { value: 'zero-whiteboard', label: 'Zero + Board', badge: String(zeroWhiteboardCount) },
            { value: 'household', label: 'Household', badge: String(householdCount) },
            { value: 'all', label: 'All', badge: String(MINUTE_BLUEPRINTS.length) },
          ]}
        />

        <ChoicePills<DifficultyFilter>
          label="Difficulty"
          value={difficultyFilter}
          onChange={(d) => {
            setDifficultyFilter(d);
            setDeckIdx(0);
            playClick(soundEnabled);
          }}
          size="sm"
          options={[
            { value: 'all', label: 'Any' },
            { value: 'Easy', label: 'Easy' },
            { value: 'Medium', label: 'Medium' },
            { value: 'Spicy', label: 'Spicy' },
          ]}
        />

        {playMode === 'teams' ? (
          <div className="space-y-2.5 pt-2 border-t border-[#EDE7DC]">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-[#525B6E] mb-1">Team 1</label>
                <input
                  type="text"
                  value={team1Name}
                  onChange={(e) => setTeam1Name(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  aria-label="Team 1 name"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#525B6E] mb-1">Team 2</label>
                <input
                  type="text"
                  value={team2Name}
                  onChange={(e) => setTeam2Name(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#BE123C]"
                  aria-label="Team 2 name"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setDoubleStakes((d) => !d);
                playClick(soundEnabled);
              }}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold border transition ${
                doubleStakes
                  ? 'bg-[#B45309] text-white border-[#B45309]'
                  : 'bg-white text-[#92400E] border-[#FDE68A] hover:bg-[#FFFBEB]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              {doubleStakes ? 'Double-Points Finale ON (+2 pts)' : 'Enable Double-Points Finale (+2)'}
            </button>
          </div>
        ) : (
          <div className="pt-2 border-t border-[#EDE7DC]">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
              10-Rung Progress
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {Array.from({ length: COOP_MAX_RUNGS }).map((_, idx) => {
                const rungNum = idx + 1;
                const cleared = rungNum < coopRung;
                const current = rungNum === coopRung && !coopWon && !coopFailed;
                return (
                  <div
                    key={rungNum}
                    className={`py-1.5 rounded-lg border text-center text-xs font-extrabold ${
                      cleared
                        ? 'bg-[#047857] border-[#047857] text-white'
                        : current
                          ? 'bg-[#FFFBEB] border-[#D97706] text-[#92400E]'
                          : 'bg-[#FAF7F2] border-[#E5DFD3] text-[#6B7280]'
                    }`}
                  >
                    R{rungNum}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EDE7DC]">
          <SecondaryButton
            size="sm"
            variant="outline"
            icon={<Shuffle className="w-3.5 h-3.5" />}
            onClick={reshuffleAll}
          >
            Shuffle Deck
          </SecondaryButton>
          <ConfirmButton
            label={`Reset ${playMode === 'teams' ? 'Match' : 'Ladder'}`}
            confirmLabel="Confirm Reset?"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onConfirm={resetCurrentMode}
          />
        </div>
      </OptionsDisclosure>

      {/* COLLAPSIBLE HISTORY LOG */}
      {history.length > 0 && (
        <CollapsiblePanel title="Completed Blueprints" badge={history.length}>
          <div className="space-y-1.5">
            {history.slice(0, 8).map((item) => (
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
        </CollapsiblePanel>
      )}
    </div>
  );
};

export default MinuteToWinItModule;
