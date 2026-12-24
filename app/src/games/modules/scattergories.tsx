import React, { useEffect, useRef, useState } from 'react';
import {
  Dices,
  Shuffle,
  Check,
  RotateCcw,
  Trophy,
  Sparkles,
  ListChecks,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Timer as TimerIcon,
  BellRing,
  Radio,
  Send,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { formatTimerClock } from '../../components/TimerWidget';
import { useGameSync } from '../../hooks/useGameSync';
import {
  SCATTERGORIES_DIE_LETTERS,
  SCATTERGORIES_LISTS,
} from '../data/scattergories';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';

interface SyncedRoundClock {
  running: boolean;
  endAtMs: number | null;
  remainingSeconds: number;
  totalSeconds: number;
  finished: boolean;
  syncedAtMs: number;
}

interface ScattergoriesPublicState {
  currentLetter: string;
  rolling: boolean;
  usedLetters: string[];
  listIndex: number;
  listId: number;
  listTitle: string;
  categories: string[];
  roundNumber: 1 | 2 | 3;
  timer: SyncedRoundClock;
}

function ScattergoriesClockCard({
  totalSeconds,
  remainingSeconds,
  running,
  finished,
  label,
  canControl,
  onStart,
  onPause,
  onReset,
}: {
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  finished: boolean;
  label: string;
  canControl: boolean;
  onStart?: () => void;
  onPause?: () => void;
  onReset?: () => void;
}) {
  const progress = totalSeconds > 0 ? remainingSeconds / totalSeconds : 0;
  const isUrgent = remainingSeconds > 0 && remainingSeconds <= 10;
  const ringRadius = 80;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, progress)));

  const ringColor =
    finished || isUrgent
      ? '#E11D48'
      : remainingSeconds <= Math.min(30, totalSeconds * 0.25)
        ? '#D97706'
        : '#059669';

  return (
    <div className="cardstock-card rounded-2xl p-5 flex flex-col items-center">
      <div className="w-full flex items-center justify-between mb-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#525B6E]">
          <TimerIcon className="w-4 h-4 text-[#059669]" />
          {label}
        </span>
        {!canControl && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
            <Radio className="w-2.5 h-2.5" />
            Live Synced
          </span>
        )}
      </div>

      <div className="relative w-48 h-48 flex items-center justify-center">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 192 192">
          <circle cx={96} cy={96} r={ringRadius} fill="none" stroke="#EDE7DC" strokeWidth={12} />
          <circle
            cx={96}
            cy={96}
            r={ringRadius}
            fill="none"
            stroke={ringColor}
            strokeWidth={12}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-300 ease-linear"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className={`font-display text-5xl font-bold tabular-nums tracking-tight ${
              finished || isUrgent ? 'text-[#BE123C]' : 'text-[#1F2430]'
            }`}
          >
            {formatTimerClock(remainingSeconds)}
          </span>
          <span className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#525B6E]">
            {finished ? (
              <span className="inline-flex items-center gap-1 text-[#BE123C]">
                <BellRing className="w-3.5 h-3.5" /> Markers Down!
              </span>
            ) : running ? (
              'Brainstorming!'
            ) : remainingSeconds === totalSeconds ? (
              'Ready'
            ) : (
              'Paused'
            )}
          </span>
        </div>
      </div>

      {canControl && (
        <div className="mt-4 flex items-center gap-2.5 w-full justify-center">
          {!running ? (
            <button
              type="button"
              onClick={onStart}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition min-w-[138px]"
            >
              <Play className="w-4 h-4 fill-current" />
              {finished ? 'Restart' : remainingSeconds < totalSeconds ? 'Resume' : 'Start Timer'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onPause}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm text-white bg-[#B45309] hover:bg-[#92400E] shadow-sm transition min-w-[138px]"
            >
              <Pause className="w-4 h-4 fill-current" />
              Pause
            </button>
          )}
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl font-semibold text-sm text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
        </div>
      )}
    </div>
  );
}

const ScattergoriesCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<ScattergoriesPublicState>(game.id);

  // Official 20-sided Letter Die State
  const [currentLetter, setCurrentLetter] = useState<string>('S');
  const [usedLetters, setUsedLetters] = useState<string[]>(['S']);
  const [rolling, setRolling] = useState(false);
  const [avoidRepeats, setAvoidRepeats] = useState(true);
  const rollIntervalRef = useRef<number | null>(null);

  // 18 Category Lists State
  const [listIndex, setListIndex] = useState(0); // 0..17 (Lists 1..18)
  const [roundNumber, setRoundNumber] = useState<1 | 2 | 3>(1);

  // Synchronized 2:00 / 2:30 / 3:00 Timer State (Host-authoritative)
  const [timerPresetSeconds, setTimerPresetSeconds] = useState<number>(180);
  const [timerRemaining, setTimerRemaining] = useState<number>(180);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [timerFinished, setTimerFinished] = useState<boolean>(false);
  const [timerEndAtMs, setTimerEndAtMs] = useState<number | null>(null);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Guest Lockstep Clock Display
  const [guestRemaining, setGuestRemaining] = useState<number>(180);
  const [guestFinished, setGuestFinished] = useState<boolean>(false);
  const guestLocalEndRef = useRef<number | null>(null);
  const lastGuestListRoundRef = useRef<string>('');
  const [guestSentScore, setGuestSentScore] = useState<boolean>(false);

  // Interactive Local Checkbox Tally per Round (12 categories) — independent on every phone!
  const [checkedItems, setCheckedItems] = useState<boolean[]>(() => Array(12).fill(false));
  const [alliterationBonus, setAlliterationBonus] = useState<boolean[]>(() =>
    Array(12).fill(false)
  );
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(() => players[0]?.id ?? '');
  const [awardedBanner, setAwardedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (players.length > 0 && !players.some((p) => p.id === selectedPlayerId)) {
      setSelectedPlayerId(players[0].id);
    }
  }, [players, selectedPlayerId]);

  useEffect(() => {
    return () => {
      if (rollIntervalRef.current !== null) {
        window.clearInterval(rollIntervalRef.current);
      }
    };
  }, []);

  // Host Timer Ticker
  useEffect(() => {
    if (!timerRunning || !timerEndAtMs) return;
    const id = window.setInterval(() => {
      const secs = Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000));
      setTimerRemaining((prev) => {
        if (secs !== prev) {
          if (secs === 0) playBuzzer(soundRef.current);
          else if (secs <= 5) playTick(true, soundRef.current);
          else if (secs <= 10) playTick(false, soundRef.current);
        }
        return secs;
      });
      if (secs <= 0) {
        setTimerRunning(false);
        setTimerFinished(true);
        setTimerEndAtMs(null);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [timerRunning, timerEndAtMs]);

  // Guest Lockstep Timer Sync
  useEffect(() => {
    if (!sync.isGuest) return;
    const t = sync.publicState?.timer;
    if (!t) return;
    if (t.running && t.endAtMs !== null) {
      const remMs = Math.max(0, t.endAtMs - t.syncedAtMs);
      guestLocalEndRef.current = Date.now() + remMs;
      setGuestRemaining(Math.ceil(remMs / 1000));
      setGuestFinished(false);
    } else {
      guestLocalEndRef.current = null;
      setGuestRemaining(t.remainingSeconds);
      setGuestFinished(t.finished);
    }
  }, [
    sync.isGuest,
    sync.publicState?.timer?.running,
    sync.publicState?.timer?.endAtMs,
    sync.publicState?.timer?.syncedAtMs,
    sync.publicState?.timer?.remainingSeconds,
    sync.publicState?.timer?.finished,
  ]);

  useEffect(() => {
    if (!sync.isGuest || !sync.publicState?.timer?.running) return;
    const id = window.setInterval(() => {
      const endAt = guestLocalEndRef.current;
      if (!endAt) return;
      const secs = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setGuestRemaining(secs);
      if (secs <= 0) {
        setGuestFinished(true);
        guestLocalEndRef.current = null;
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [sync.isGuest, sync.publicState?.timer?.running]);

  // Auto-reset Guest's personal checkboxes when Host switches List or Round or Letter
  useEffect(() => {
    if (!sync.isGuest || !sync.publicState) return;
    const sig = `${sync.publicState.listId}-${sync.publicState.roundNumber}-${sync.publicState.currentLetter}`;
    if (lastGuestListRoundRef.current && lastGuestListRoundRef.current !== sig) {
      setCheckedItems(Array(12).fill(false));
      setAlliterationBonus(Array(12).fill(false));
      setGuestSentScore(false);
    }
    lastGuestListRoundRef.current = sig;
  }, [
    sync.isGuest,
    sync.publicState?.listId,
    sync.publicState?.roundNumber,
    sync.publicState?.currentLetter,
  ]);

  // Host receives optional Guest score submissions and adds directly to their Scorekeeper row!
  useEffect(() => {
    if (!sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (type === 'submit-score') {
        const score = Number((payload as { score?: number })?.score ?? 0);
        if (score <= 0) return;
        const matched = players.find(
          (p) => p.id === from.id || p.name.toLowerCase() === from.name.toLowerCase()
        );
        if (matched) {
          awardPoints(matched.id, score, `Scattergories R${roundNumber} (Letter ${currentLetter})`);
          setAwardedBanner(
            `${from.name} submitted +${score} pts for Round ${roundNumber} (Letter ${currentLetter})!`
          );
          playChime(soundRef.current);
        }
      }
    });
  }, [sync, players, awardPoints, roundNumber, currentLetter]);

  const currentList = SCATTERGORIES_LISTS[listIndex];

  // Host publishes live public state (Letter, List # + all 12 Categories, Used Letters, Round #, Synced Timer)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.publishState({
      currentLetter,
      rolling,
      usedLetters,
      listIndex,
      listId: currentList.id,
      listTitle: currentList.title,
      categories: [...currentList.items],
      roundNumber,
      timer: {
        running: timerRunning,
        endAtMs: timerEndAtMs,
        remainingSeconds: timerRemaining,
        totalSeconds: timerPresetSeconds,
        finished: timerFinished,
        syncedAtMs: Date.now(),
      },
    });
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.publishState,
    currentLetter,
    rolling,
    usedLetters,
    listIndex,
    currentList,
    roundNumber,
    timerRunning,
    timerEndAtMs,
    timerRemaining,
    timerPresetSeconds,
    timerFinished,
  ]);

  const startTimer = () => {
    const startFrom = timerRemaining <= 0 ? timerPresetSeconds : timerRemaining;
    setTimerFinished(false);
    setTimerRemaining(startFrom);
    setTimerEndAtMs(Date.now() + startFrom * 1000);
    setTimerRunning(true);
    playChime(soundEnabled);
  };

  const pauseTimer = () => {
    if (timerEndAtMs) {
      setTimerRemaining(Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000)));
    }
    setTimerRunning(false);
    setTimerEndAtMs(null);
  };

  const resetTimer = (nextTotal?: number) => {
    const dur = nextTotal ?? timerPresetSeconds;
    setTimerRunning(false);
    setTimerFinished(false);
    setTimerEndAtMs(null);
    setTimerPresetSeconds(dur);
    setTimerRemaining(dur);
  };

  const rollLetterDie = () => {
    if (rolling) return;
    setRolling(true);
    setAwardedBanner(null);

    const available = avoidRepeats
      ? SCATTERGORIES_DIE_LETTERS.filter((l) => !usedLetters.includes(l))
      : [...SCATTERGORIES_DIE_LETTERS];

    const pool = available.length > 0 ? available : [...SCATTERGORIES_DIE_LETTERS];
    const finalLetter = pool[Math.floor(Math.random() * pool.length)];

    let steps = 0;
    rollIntervalRef.current = window.setInterval(() => {
      steps += 1;
      const preview =
        SCATTERGORIES_DIE_LETTERS[Math.floor(Math.random() * SCATTERGORIES_DIE_LETTERS.length)];
      setCurrentLetter(preview);
      playTick(steps >= 10, soundEnabled);

      if (steps >= 12) {
        if (rollIntervalRef.current !== null) {
          window.clearInterval(rollIntervalRef.current);
          rollIntervalRef.current = null;
        }
        setCurrentLetter(finalLetter);
        setRolling(false);
        setUsedLetters((prev) =>
          available.length === 0
            ? [finalLetter]
            : prev.includes(finalLetter)
              ? prev
              : [...prev, finalLetter]
        );
        playChime(soundEnabled);
      }
    }, 65);
  };

  const resetLetterHistory = () => {
    setUsedLetters([currentLetter]);
    playClick(soundEnabled);
  };

  const pickRandomList = () => {
    let next = Math.floor(Math.random() * SCATTERGORIES_LISTS.length);
    if (next === listIndex && SCATTERGORIES_LISTS.length > 1) {
      next = (next + 1) % SCATTERGORIES_LISTS.length;
    }
    setListIndex(next);
    setCheckedItems(Array(12).fill(false));
    setAlliterationBonus(Array(12).fill(false));
    setAwardedBanner(null);
    playClick(soundEnabled);
  };

  const toggleCategoryChecked = (idx: number) => {
    setCheckedItems((prev) => {
      const next = [...prev];
      next[idx] = !next[idx];
      if (!next[idx]) {
        setAlliterationBonus((b) => {
          const copy = [...b];
          copy[idx] = false;
          return copy;
        });
      }
      return next;
    });
    playClick(soundEnabled);
  };

  const toggleAlliteration = (idx: number) => {
    setAlliterationBonus((prev) => {
      const next = [...prev];
      next[idx] = !next[idx];
      if (next[idx]) {
        setCheckedItems((c) => {
          const copy = [...c];
          copy[idx] = true;
          return copy;
        });
      }
      return next;
    });
    playClick(soundEnabled);
  };

  const uniqueCount = checkedItems.filter(Boolean).length;
  const bonusCount = alliterationBonus.filter(Boolean).length;
  const totalRoundScore = uniqueCount + bonusCount;

  const clearChecklist = () => {
    setCheckedItems(Array(12).fill(false));
    setAlliterationBonus(Array(12).fill(false));
    setAwardedBanner(null);
    setGuestSentScore(false);
    playClick(soundEnabled);
  };

  const handleAwardRoundScore = () => {
    if (!selectedPlayerId || totalRoundScore <= 0) return;
    const player = players.find((p) => p.id === selectedPlayerId);
    awardPoints(
      selectedPlayerId,
      totalRoundScore,
      `Scattergories R${roundNumber} (Letter ${currentLetter})`
    );
    setAwardedBanner(
      `Awarded +${totalRoundScore} pts to ${player?.name ?? 'Player'} for Round ${roundNumber} (Letter ${currentLetter})!`
    );
    playChime(soundEnabled);
  };

  const selectTimerDuration = (seconds: number) => {
    resetTimer(seconds);
    playClick(soundEnabled);
  };

  // ============================================================================
  // GUEST FLAGSHIP SIMULTANEOUS VIEW
  // ============================================================================
  if (sync.isGuest) {
    const pub = sync.publicState;
    if (!pub) {
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-2">
          <Radio className="w-8 h-8 text-[#059669] mx-auto animate-pulse" />
          <h3 className="font-display text-xl font-bold text-[#1F2430]">
            Connected to Room {sync.roomCode}
          </h3>
          <p className="text-sm text-[#525B6E]">
            Waiting for Host to roll the Scattergories Letter Die…
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        {/* HUGE Synced Letter Die + Used Letters Strip */}
        <div className="cardstock-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-5">
            <div className="flex items-center gap-5">
              <div
                className={`w-28 h-28 sm:w-32 sm:h-32 rounded-3xl flex flex-col items-center justify-center shadow-md border-4 border-[#047857] bg-[#059669] text-white shrink-0 ${
                  pub.rolling ? 'animate-wobble' : ''
                }`}
              >
                <span className="text-[10px] font-extrabold uppercase tracking-widest opacity-85">
                  Key Letter
                </span>
                <span className="font-display text-6xl sm:text-7xl font-extrabold leading-none mt-0.5">
                  {pub.currentLetter}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                    <Radio className="w-3 h-3" />
                    Live Table • Round {pub.roundNumber} of 3
                  </span>
                </div>
                <h2 className="font-display text-xl font-bold text-[#1F2430]">{pub.listTitle}</h2>
                <p className="text-xs text-[#525B6E] max-w-md">
                  Write answers starting with <strong>{pub.currentLetter}</strong> on your
                  whiteboard, then tap rows below to tally your own unique points!
                </p>
              </div>
            </div>

            <div className="w-full md:w-64 rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Used Letters ({pub.usedLetters.length}/20)
                </span>
                <button
                  type="button"
                  onClick={openScorekeeper}
                  className="text-[11px] font-bold text-[#1D4ED8] hover:underline"
                >
                  Standings
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {pub.usedLetters.map((letter) => (
                  <span
                    key={letter}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold border ${
                      letter === pub.currentLetter
                        ? 'bg-[#047857] text-white border-[#047857]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                    }`}
                  >
                    {letter}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Split: Left = 1–12 Categories with Guest's Own Interactive Checkboxes | Right = Lockstep Timer & Personal Score */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 cardstock-card rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-3 border-b border-[#E5DFD3]">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] flex items-center gap-1.5">
                <ListChecks className="w-4 h-4 text-[#059669]" />
                Your Personal Tally — Letter{' '}
                <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#065F46] font-extrabold">
                  {pub.currentLetter}
                </span>
              </p>
              <button
                type="button"
                onClick={clearChecklist}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                <RotateCcw className="w-3 h-3" />
                Reset My Ticks
              </button>
            </div>

            <div className="space-y-2">
              {pub.categories.map((item, idx) => {
                const checked = checkedItems[idx];
                const bonus = alliterationBonus[idx];
                return (
                  <div
                    key={`${pub.listId}-${idx}`}
                    className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border-2 transition ${
                      checked
                        ? 'bg-[#ECFDF5] border-[#059669]'
                        : 'bg-white border-[#E5DFD3] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleCategoryChecked(idx)}
                      className="flex items-center gap-3 flex-1 text-left min-w-0"
                    >
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 border ${
                          checked
                            ? 'bg-[#047857] text-white border-[#047857]'
                            : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8]'
                        }`}
                      >
                        {checked ? <Check className="w-4 h-4" /> : idx + 1}
                      </span>
                      <span className="font-display text-base sm:text-lg font-bold text-[#1F2430] leading-snug">
                        {item}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleAlliteration(idx)}
                      className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition ${
                        bonus
                          ? 'bg-[#B45309] text-white border-[#92400E]'
                          : 'bg-[#FAF7F2] text-[#525B6E] border-[#E5DFD3] hover:bg-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        +1 Allit.
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <ScattergoriesClockCard
              totalSeconds={pub.timer.totalSeconds}
              remainingSeconds={guestRemaining}
              running={pub.timer.running}
              finished={guestFinished}
              label={`Round ${pub.roundNumber} Scattergories Clock`}
              canControl={false}
            />

            <div className="cardstock-card rounded-2xl p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  My Round {pub.roundNumber} Score
                </h3>
                <button
                  type="button"
                  onClick={openScorekeeper}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  Standings
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] p-2.5">
                  <div className="text-[11px] font-bold text-[#525B6E]">Unique</div>
                  <div className="font-display text-2xl font-extrabold text-[#1F2430] tabular-nums">
                    {uniqueCount}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-2.5">
                  <div className="text-[11px] font-bold text-[#92400E]">Allit. Bonus</div>
                  <div className="font-display text-2xl font-extrabold text-[#B45309] tabular-nums">
                    +{bonusCount}
                  </div>
                </div>
                <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-2.5">
                  <div className="text-[11px] font-bold text-[#065F46]">My Total</div>
                  <div className="font-display text-2xl font-extrabold text-[#047857] tabular-nums">
                    {totalRoundScore}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={totalRoundScore <= 0 || guestSentScore}
                onClick={() => {
                  sync.sendAction('submit-score', { score: totalRoundScore });
                  setGuestSentScore(true);
                  playChime(soundEnabled);
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-bold text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-45 transition"
              >
                <Send className="w-4 h-4" />
                {guestSentScore
                  ? `Sent +${totalRoundScore} pts to Scorekeeper!`
                  : `Send My +${totalRoundScore} pts to Host`}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // SOLO & HOST VIEW
  // ============================================================================
  return (
    <div className="space-y-5">
      {/* Top Pinned Hero: Giant 20-Sided Official Letter Die + Round & History */}
      <div className="cardstock-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={rollLetterDie}
              disabled={rolling}
              aria-label="Roll 20-sided Scattergories Letter Die"
              className={`relative w-28 h-28 sm:w-32 sm:h-32 rounded-3xl flex flex-col items-center justify-center shadow-md border-4 border-[#047857] bg-[#059669] text-white transition hover:brightness-105 active:scale-95 shrink-0 ${
                rolling ? 'animate-wobble' : ''
              }`}
            >
              <span className="text-[10px] font-extrabold uppercase tracking-widest opacity-85">
                Key Letter
              </span>
              <span className="font-display text-6xl sm:text-7xl font-extrabold leading-none mt-0.5">
                {currentLetter}
              </span>
            </button>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                  Official 20-Letter Die
                </span>
                {sync.isLiveRoom && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                    <Radio className="w-3 h-3" />
                    Live on {sync.members.length} phones
                  </span>
                )}
                <div className="inline-flex rounded-lg border border-[#D3C9B8] bg-[#FAF7F2] p-0.5">
                  {([1, 2, 3] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setRoundNumber(r);
                        clearChecklist();
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${
                        roundNumber === r
                          ? 'bg-[#047857] text-white'
                          : 'text-[#1F2430] hover:bg-white'
                      }`}
                    >
                      R{r}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-xs text-[#525B6E] max-w-md">
                Excludes Q, U, V, X, Y, Z. Ignore leading &ldquo;A&rdquo;, &ldquo;An&rdquo;, and
                &ldquo;The&rdquo;. Tap the giant die or button to roll a fresh letter!
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={rollLetterDie}
                  disabled={rolling}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#047857] hover:bg-[#065F46] shadow-xs transition"
                >
                  <Dices className="w-4 h-4" />
                  {rolling ? 'Rolling…' : 'Roll 20-Sided Die'}
                </button>

                <button
                  type="button"
                  onClick={() => setAvoidRepeats((v) => !v)}
                  className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition ${
                    avoidRepeats
                      ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                      : 'bg-white text-[#525B6E] border-[#D3C9B8]'
                  }`}
                >
                  {avoidRepeats ? '✓ No Repeat Letters' : 'Repeats Allowed'}
                </button>
              </div>
            </div>
          </div>

          <div className="w-full md:w-64 rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Used Letters ({usedLetters.length}/20)
              </span>
              <button
                type="button"
                onClick={resetLetterHistory}
                className="text-[11px] font-bold text-[#047857] hover:underline"
              >
                Clear
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {usedLetters.map((letter) => (
                <span
                  key={letter}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold border ${
                    letter === currentLetter
                      ? 'bg-[#047857] text-white border-[#047857]'
                      : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                  }`}
                >
                  {letter}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Left = 18 Category Lists + Interactive Checkboxes | Right = Synced 2m/3m Timer & Scorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 cardstock-card rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-[#E5DFD3]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setListIndex(
                    (i) => (i - 1 + SCATTERGORIES_LISTS.length) % SCATTERGORIES_LISTS.length
                  );
                  clearChecklist();
                }}
                className="p-2 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                aria-label="Previous list"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                value={listIndex}
                onChange={(e) => {
                  setListIndex(Number(e.target.value));
                  clearChecklist();
                }}
                aria-label="Select Scattergories Category List"
                className="px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#059669]"
              >
                {SCATTERGORIES_LISTS.map((list, idx) => (
                  <option key={list.id} value={idx}>
                    {list.title}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setListIndex((i) => (i + 1) % SCATTERGORIES_LISTS.length);
                  clearChecklist();
                }}
                className="p-2 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                aria-label="Next list"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={pickRandomList}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#059669]" />
                Random List
              </button>
              <button
                type="button"
                onClick={clearChecklist}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Ticks
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between mb-3 px-1">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] flex items-center gap-1.5">
              <ListChecks className="w-4 h-4 text-[#059669]" />
              Tap each row to tally unique answers starting with{' '}
              <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#065F46] font-extrabold">
                {currentLetter}
              </span>
            </p>
            <span className="text-xs font-extrabold text-[#047857] tabular-nums">
              {totalRoundScore} pts tallied
            </span>
          </div>

          <div className="space-y-2 flex-1">
            {currentList.items.map((item, idx) => {
              const checked = checkedItems[idx];
              const bonus = alliterationBonus[idx];
              return (
                <div
                  key={`${currentList.id}-${idx}`}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border-2 transition ${
                    checked
                      ? 'bg-[#ECFDF5] border-[#059669]'
                      : 'bg-white border-[#E5DFD3] hover:bg-[#FAF7F2]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleCategoryChecked(idx)}
                    className="flex items-center gap-3 flex-1 text-left min-w-0"
                  >
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 border ${
                        checked
                          ? 'bg-[#047857] text-white border-[#047857]'
                          : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8]'
                      }`}
                    >
                      {checked ? <Check className="w-4 h-4" /> : idx + 1}
                    </span>
                    <span className="font-display text-base sm:text-lg font-bold text-[#1F2430] leading-snug">
                      {item}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleAlliteration(idx)}
                    title="Optional Alliteration Bonus (+1 extra point for double-letter answer like Ronald Reagan)"
                    className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition ${
                      bonus
                        ? 'bg-[#B45309] text-white border-[#92400E]'
                        : 'bg-[#FAF7F2] text-[#525B6E] border-[#E5DFD3] hover:bg-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      +1 Allit.
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT: Synchronized 3:00 / 2:30 / 2:00 Timer + Round Score Awarder */}
        <div className="lg:col-span-5 space-y-5">
          <div className="cardstock-card rounded-2xl p-4">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
              Official Round Timer Speed
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: '3:00 Classic', secs: 180 },
                { label: '2:30 Fast', secs: 150 },
                { label: '2:00 Blitz', secs: 120 },
              ].map((preset) => {
                const active = timerPresetSeconds === preset.secs;
                return (
                  <button
                    key={preset.secs}
                    type="button"
                    onClick={() => selectTimerDuration(preset.secs)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border-2 transition ${
                      active
                        ? 'bg-[#047857] text-white border-[#047857]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <ScattergoriesClockCard
            totalSeconds={timerPresetSeconds}
            remainingSeconds={timerRemaining}
            running={timerRunning}
            finished={timerFinished}
            label={`Round ${roundNumber} Scattergories Clock`}
            canControl={true}
            onStart={startTimer}
            onPause={pauseTimer}
            onReset={() => resetTimer()}
          />

          <div className="cardstock-card rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#1F2430]">
                Round {roundNumber} Score Tally
              </h3>
              <button
                type="button"
                onClick={openScorekeeper}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
              >
                <Trophy className="w-3.5 h-3.5" />
                Full Standings
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] p-2.5">
                <div className="text-[11px] font-bold text-[#525B6E]">Unique</div>
                <div className="font-display text-2xl font-extrabold text-[#1F2430] tabular-nums">
                  {uniqueCount}
                </div>
              </div>
              <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-2.5">
                <div className="text-[11px] font-bold text-[#92400E]">Allit. Bonus</div>
                <div className="font-display text-2xl font-extrabold text-[#B45309] tabular-nums">
                  +{bonusCount}
                </div>
              </div>
              <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-2.5">
                <div className="text-[11px] font-bold text-[#065F46]">Round Total</div>
                <div className="font-display text-2xl font-extrabold text-[#047857] tabular-nums">
                  {totalRoundScore}
                </div>
              </div>
            </div>

            {players.length > 0 ? (
              <div className="space-y-2.5 pt-2 border-t border-[#E5DFD3]">
                <label className="block text-xs font-bold text-[#525B6E]">
                  Award tallied round points to player:
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedPlayerId}
                    onChange={(e) => setSelectedPlayerId(e.target.value)}
                    className="flex-1 px-3 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#059669]"
                  >
                    {players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.score} pts)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={totalRoundScore <= 0}
                    onClick={handleAwardRoundScore}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-40 transition shrink-0"
                  >
                    Add +{totalRoundScore}
                  </button>
                </div>

                {awardedBanner && (
                  <p className="text-xs font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3 py-2">
                    {awardedBanner}
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {players.map((p) => {
                    const color = getMarkerColor(p.colorId);
                    return (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: color.hex }}
                        />
                        {p.name}: <span className="tabular-nums">{p.score}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#525B6E]">
                Add players in the Scorekeeper drawer to log 3-round cumulative totals!
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ScattergoriesCompanion;
