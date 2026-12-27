import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Eye,
  Flame,
  Hand,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SkipForward,
  Sparkles,
  Square,
  Trophy,
  Volume2,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  ChoicePills,
  CompactScoreStrip,
  ConfirmButton,
  GuestSyncCard,
  OptionsDisclosure,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  StageCard,
} from '../../components/GameFlow';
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
  /** Only populated publicly if shareWordWithRoom is true OR round is buzzed */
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
  soundEnabled,
}) => {
  const sync = useGameSync<CatchPhrasePublicState, CatchPhrasePrivateState>(game.id);

  const [category, setCategory] = useState<CatchPhraseCategoryId>('everything');
  const [deck, setDeck] = useState<CatchPhraseItem[]>(() => shuffleItems(CATCH_PHRASE_ITEMS));
  const [deckIdx, setDeckIdx] = useState(0);

  const [team1Name, setTeam1Name] = useState('Coral');
  const [team2Name, setTeam2Name] = useState('Cobalt');
  const [team1Score, setTeam1Score] = useState(0);
  const [team2Score, setTeam2Score] = useState(0);
  const targetScore = 7;

  const [activeTeam, setActiveTeam] = useState<1 | 2>(1);
  const [status, setStatus] = useState<HotPotatoStatus>('idle');
  const [tickUrgency, setTickUrgency] = useState<TickUrgency>('calm');
  const [tickPulse, setTickPulse] = useState(false);
  const [wordsSolvedThisRound, setWordsSolvedThisRound] = useState(0);
  const [autoSwapTeamOnGotIt, setAutoSwapTeamOnGotIt] = useState(true);
  const [buzzerSeq, setBuzzerSeq] = useState(0);
  const [unfinishedRevealed, setUnfinishedRevealed] = useState(false);
  const [awardedPlayerIds, setAwardedPlayerIds] = useState<string[]>([]);

  const [holderId, setHolderId] = useState<string | null>(null);
  const [shareWordWithRoom, setShareWordWithRoom] = useState(false);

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
  const currentItemCategoryMeta =
    CATCH_PHRASE_CATEGORIES.find((c) => c.id === currentItem.category) ?? categoryMeta;

  const advancePhrase = useCallback(() => {
    setDeckIdx((prev) => {
      const next = prev + 1;
      if (next >= filteredDeck.length) {
        setDeck(shuffleItems(CATCH_PHRASE_ITEMS));
        return 0;
      }
      return next;
    });
  }, [filteredDeck.length]);

  const scheduleAcceleratingTick = useCallback(() => {
    clearTimerChain();
    if (startedAtMsRef.current === null) return;

    const elapsedNow =
      elapsedBeforePauseMsRef.current + (Date.now() - startedAtMsRef.current);
    const totalMs = totalDurationMsRef.current;

    if (elapsedNow >= totalMs) {
      startedAtMsRef.current = null;
      elapsedBeforePauseMsRef.current = totalMs;
      setUnfinishedRevealed(false);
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

  const hasStartedOnceRef = useRef(false);

  const startRound = useCallback(() => {
    unlockAudio();
    clearTimerChain();
    totalDurationMsRef.current = randomHotPotatoDurationMs();
    elapsedBeforePauseMsRef.current = 0;
    startedAtMsRef.current = Date.now();
    setWordsSolvedThisRound(0);
    setUnfinishedRevealed(false);
    if (hasStartedOnceRef.current) {
      advancePhrase();
    } else {
      hasStartedOnceRef.current = true;
    }
    setStatus('running');
    setTickUrgency('calm');
    scheduleAcceleratingTick();
  }, [clearTimerChain, scheduleAcceleratingTick, advancePhrase]);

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
    setUnfinishedRevealed(false);
    playClick(soundEnabled);
  }, [clearTimerChain, soundEnabled]);

  const handleGotIt = useCallback(() => {
    if (status !== 'running') return;
    setWordsSolvedThisRound((c) => c + 1);
    advancePhrase();
    if (autoSwapTeamOnGotIt) {
      setActiveTeam((t) => (t === 1 ? 2 : 1));
    }
    playChime(soundEnabled);
  }, [status, autoSwapTeamOnGotIt, soundEnabled, advancePhrase]);

  const handleSkip = useCallback(() => {
    if (status !== 'running') return;
    advancePhrase();
    playClick(soundEnabled);
  }, [status, soundEnabled, advancePhrase]);

  const resolveBuzzerRound = (winnerTeam: 1 | 2, includeBonusSteal: boolean) => {
    const pts = includeBonusSteal ? 2 : 1;
    const nextT1 = winnerTeam === 1 ? team1Score + pts : team1Score;
    const nextT2 = winnerTeam === 2 ? team2Score + pts : team2Score;
    setTeam1Score(nextT1);
    setTeam2Score(nextT2);
    setUnfinishedRevealed(false);
    if (nextT1 >= targetScore || nextT2 >= targetScore) {
      setStatus('finished');
    } else {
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
    setUnfinishedRevealed(false);
    setAwardedPlayerIds([]);
    setDeck(shuffleItems(CATCH_PHRASE_ITEMS));
    setDeckIdx(0);
    playChime(soundEnabled);
  };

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

  // Host listens to Guest actions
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

    const isActivePhase = status === 'running' || status === 'paused';
    const showBuzzedPhrase = status === 'buzzed' && unfinishedRevealed;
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
        (isActivePhase && shareWordWithRoom) || showBuzzedPhrase
          ? currentItem.phrase
          : null,
      buzzerSeq,
    };

    const privateByMemberId: Record<string, CatchPhrasePrivateState> = {};
    sync.members.forEach((m) => {
      const isHolder = m.id === effectiveHolderId;
      privateByMemberId[m.id] = {
        isHolder,
        phrase:
          (isActivePhase && (isHolder || shareWordWithRoom)) || showBuzzedPhrase
            ? currentItem.phrase
            : null,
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
    unfinishedRevealed,
  ]);

  // Guest buzzer audio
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
      return <GuestSyncCard title="Syncing Catch Phrase…" />;
    }

    const amHolder = Boolean(priv?.isHolder || pub.shareWordWithRoom);
    const visiblePhrase = priv?.phrase ?? pub.publicPhrase;

    return (
      <div className="space-y-3">
        <CompactScoreStrip
          items={[
            {
              label: pub.team1Name,
              value: pub.team1Score,
              dotColor: '#BE123C',
              tone: pub.activeTeam === 1 ? 'coral' : 'neutral',
            },
            {
              label: pub.team2Name,
              value: pub.team2Score,
              dotColor: '#1D4ED8',
              tone: pub.activeTeam === 2 ? 'cobalt' : 'neutral',
            },
          ]}
          right={<span className="text-xs font-bold text-[#525B6E]">To {pub.targetScore}</span>}
        />

        {pub.status === 'idle' && (
          <StageCard accentColor="#C2410C">
            <div className="py-6 text-center space-y-2">
              <Flame className="w-10 h-10 text-[#C2410C] mx-auto" />
              <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                Waiting for Host to Start…
              </h3>
              <p className="text-xs font-bold text-[#525B6E]">
                {pub.activeTeam === 1 ? pub.team1Name : pub.team2Name} goes first
              </p>
            </div>
          </StageCard>
        )}

        {(pub.status === 'running' || pub.status === 'paused') && (
          <StageCard accentColor={pub.activeTeam === 1 ? '#BE123C' : '#1D4ED8'}>
            <div className="space-y-4 text-center">
              <div
                className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${
                  pub.tickUrgency === 'frantic'
                    ? 'bg-[#B91C1C] text-white animate-pulse'
                    : pub.tickUrgency === 'fast'
                      ? 'bg-[#C2410C] text-white'
                      : 'bg-[#047857] text-white'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                {pub.status === 'paused'
                  ? 'Paused'
                  : pub.tickUrgency === 'frantic'
                    ? 'HURRY! PASS FAST!'
                    : pub.tickUrgency === 'fast'
                      ? 'Heating Up…'
                      : 'Ticking…'}
              </div>

              {visiblePhrase ? (
                <div className="whiteboard-frame rounded-2xl p-6">
                  <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] break-words">
                    {visiblePhrase}
                  </h2>
                </div>
              ) : (
                <div className="rounded-xl border-2 border-dashed border-[#D3C9B8] bg-[#FAF7F2] p-5 space-y-3">
                  <p className="text-sm font-bold text-[#1F2430]">
                    {pub.holderName} holds the Hot Potato!
                  </p>
                  <PrimaryButton
                    size="sm"
                    tone="cobalt"
                    icon={<Hand className="w-4 h-4" />}
                    onClick={() => sync.sendAction('claim-holder')}
                  >
                    Take the Hot Potato
                  </PrimaryButton>
                </div>
              )}

              {amHolder && pub.status === 'running' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <PrimaryButton
                    fullWidth
                    tone="emerald"
                    size="lg"
                    icon={<Check className="w-5 h-5" />}
                    onClick={() => sync.sendAction('got-it')}
                    className="sm:col-span-2 py-4 text-lg"
                  >
                    GOT IT / NEXT
                  </PrimaryButton>
                  <SecondaryButton
                    fullWidth
                    size="lg"
                    icon={<SkipForward className="w-5 h-5" />}
                    onClick={() => sync.sendAction('skip')}
                    className="py-4"
                  >
                    SKIP
                  </SecondaryButton>
                </div>
              )}
            </div>
          </StageCard>
        )}

        {pub.status === 'buzzed' && (
          <RoundEndCard
            eyebrow="Buzzer!"
            title={`${pub.activeTeam === 1 ? pub.team1Name : pub.team2Name} Caught!`}
            detail={pub.publicPhrase ? `Phrase: "${pub.publicPhrase}"` : undefined}
            tone="coral"
            hideHallOfFame
            waitingMessage={`Host awarding point to ${pub.activeTeam === 1 ? pub.team2Name : pub.team1Name}…`}
          />
        )}

        {pub.status === 'finished' && (
          <RoundEndCard
            eyebrow="Match Complete"
            title={`${pub.team1Score >= pub.targetScore ? pub.team1Name : pub.team2Name} Wins!`}
            detail={`${pub.team1Name} ${pub.team1Score} — ${pub.team2Score} ${pub.team2Name}`}
            tone="emerald"
            waitingMessage="Waiting for Host to start a new match…"
          />
        )}
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const caughtTeam = activeTeam;
  const winningBuzzerTeam: 1 | 2 = caughtTeam === 1 ? 2 : 1;
  const winningTeamName = winningBuzzerTeam === 1 ? team1Name : team2Name;
  const caughtTeamName = caughtTeam === 1 ? team1Name : team2Name;

  return (
    <div className="space-y-3">
      {/* Compact Score Strip (Tap Swap to toggle active starter) */}
      <CompactScoreStrip
        items={[
          {
            label: team1Name,
            value: team1Score,
            dotColor: '#BE123C',
            tone: activeTeam === 1 ? 'coral' : 'neutral',
          },
          {
            label: team2Name,
            value: team2Score,
            dotColor: '#1D4ED8',
            tone: activeTeam === 2 ? 'cobalt' : 'neutral',
          },
        ]}
        right={
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-[#525B6E] hidden min-[370px]:inline">
              To {targetScore}
            </span>
            {status !== 'finished' && (
              <button
                type="button"
                onClick={() => {
                  setActiveTeam((t) => (t === 1 ? 2 : 1));
                  playClick(soundEnabled);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-extrabold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                title="Swap active team"
              >
                <ArrowLeftRight className="w-3 h-3" />
                Swap
              </button>
            )}
          </div>
        }
      />

      {/* Options Disclosure */}
      <OptionsDisclosure
        summary={[
          categoryMeta.label,
          'Team Names',
          autoSwapTeamOnGotIt ? 'Auto-Swap' : 'Manual',
        ]}
      >
        <ChoicePills
          label="Category"
          value={category}
          onChange={(next) => {
            setCategory(next);
            setDeckIdx(0);
            playClick(soundEnabled);
          }}
          accentColor="#C2410C"
          size="sm"
          options={CATCH_PHRASE_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))}
        />

        {/* Team Names & Manual Score Adjust */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-2.5 space-y-2">
            <input
              type="text"
              value={team1Name}
              onChange={(e) => setTeam1Name(e.target.value)}
              aria-label="Team 1 Name"
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#9F1239] text-xs font-extrabold uppercase tracking-wider"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#525B6E]">Score: {team1Score}</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setTeam1Score((s) => Math.max(0, s - 1))}
                  className="w-7 h-7 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] font-bold"
                  aria-label="Decrease Team 1 Score"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = team1Score + 1;
                    setTeam1Score(next);
                    if (next >= targetScore) setStatus('finished');
                  }}
                  className="w-7 h-7 rounded-lg bg-[#BE123C] text-white font-bold"
                  aria-label="Increase Team 1 Score"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-2.5 space-y-2">
            <input
              type="text"
              value={team2Name}
              onChange={(e) => setTeam2Name(e.target.value)}
              aria-label="Team 2 Name"
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1E40AF] text-xs font-extrabold uppercase tracking-wider"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#525B6E]">Score: {team2Score}</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setTeam2Score((s) => Math.max(0, s - 1))}
                  className="w-7 h-7 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] font-bold"
                  aria-label="Decrease Team 2 Score"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = team2Score + 1;
                    setTeam2Score(next);
                    if (next >= targetScore) setStatus('finished');
                  }}
                  className="w-7 h-7 rounded-lg bg-[#1D4ED8] text-white font-bold"
                  aria-label="Increase Team 2 Score"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-1.5 font-bold text-[#1F2430] cursor-pointer">
            <input
              type="checkbox"
              checked={autoSwapTeamOnGotIt}
              onChange={(e) => setAutoSwapTeamOnGotIt(e.target.checked)}
              className="rounded border-[#D3C9B8]"
            />
            Auto-pass on GOT IT
          </label>
          {sync.isLiveRoom && (
            <label className="inline-flex items-center gap-1.5 font-bold text-[#1F2430] cursor-pointer">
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

        <div className="flex flex-wrap gap-2">
          <SecondaryButton
            size="sm"
            icon={<Shuffle className="w-3.5 h-3.5" />}
            onClick={() => {
              setDeck(shuffleItems(CATCH_PHRASE_ITEMS));
              setDeckIdx(0);
              playChime(soundEnabled);
            }}
          >
            Shuffle Deck
          </SecondaryButton>
          <ConfirmButton
            label="Reset Match"
            confirmLabel="Confirm Reset?"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onConfirm={resetMatch}
          />
        </div>
      </OptionsDisclosure>

      {/* Main Hot-Potato Stage */}
      {status === 'idle' && (
        <StageCard accentColor="#C2410C">
          <div className="py-5 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#FFF7ED] border-2 border-[#FED7AA] flex items-center justify-center mx-auto">
              <Flame className="w-7 h-7 text-[#C2410C]" />
            </div>
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                {activeTeam === 1 ? team1Name : team2Name}&apos;s Turn
              </h2>
              <p className="text-xs font-bold text-[#525B6E] mt-1">{categoryMeta.label}</p>
            </div>
            <PrimaryButton
              fullWidth
              size="lg"
              accentColor="#C2410C"
              icon={<Play className="w-5 h-5 fill-current" />}
              onClick={startRound}
              className="py-4 text-lg"
            >
              START HOT POTATO!
            </PrimaryButton>
          </div>
        </StageCard>
      )}

      {(status === 'running' || status === 'paused') && (
        <StageCard accentColor={activeTeam === 1 ? '#BE123C' : '#1D4ED8'}>
          <div className="space-y-4 text-center">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider transition-transform ${
                  tickPulse && status === 'running' ? 'scale-105' : 'scale-100'
                } ${
                  tickUrgency === 'frantic'
                    ? 'bg-[#B91C1C] text-white'
                    : tickUrgency === 'fast'
                      ? 'bg-[#C2410C] text-white'
                      : 'bg-[#047857] text-white'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                {status === 'paused'
                  ? 'Paused'
                  : tickUrgency === 'frantic'
                    ? 'FRANTIC!'
                    : tickUrgency === 'fast'
                      ? 'Heating Up…'
                      : 'Ticking…'}
              </span>

              <div className="flex items-center gap-1.5">
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#525B6E] border border-[#E5DFD3] tabular-nums">
                  {wordsSolvedThisRound} solved
                </span>
                {status === 'running' ? (
                  <SecondaryButton
                    size="sm"
                    icon={<Pause className="w-3.5 h-3.5" />}
                    onClick={pauseRound}
                  >
                    Pause
                  </SecondaryButton>
                ) : (
                  <PrimaryButton
                    size="sm"
                    tone="emerald"
                    icon={<Play className="w-3.5 h-3.5" />}
                    onClick={resumeRound}
                  >
                    Resume
                  </PrimaryButton>
                )}
                <SecondaryButton
                  size="sm"
                  variant="danger"
                  icon={<Square className="w-3 h-3 fill-current" />}
                  onClick={stopRound}
                  aria-label="Stop round"
                >
                  Stop
                </SecondaryButton>
              </div>
            </div>

            <div className="whiteboard-frame rounded-2xl p-6 sm:p-8 space-y-2">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#6B7280]">
                  {activeTeam === 1 ? team1Name : team2Name} Describing
                </span>
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border"
                  style={{
                    backgroundColor: currentItemCategoryMeta.softBg,
                    color: currentItemCategoryMeta.softText,
                    borderColor: currentItemCategoryMeta.borderHex,
                  }}
                >
                  {currentItemCategoryMeta.label}
                </span>
              </div>
              <h2
                className={`font-display font-extrabold text-[#1F2430] tracking-tight leading-tight break-words ${
                  currentItem.phrase.length >= 18
                    ? 'text-2xl sm:text-4xl'
                    : 'text-3xl sm:text-5xl'
                }`}
              >
                {currentItem.phrase}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <PrimaryButton
                fullWidth
                tone="emerald"
                size="lg"
                disabled={status !== 'running'}
                icon={<Check className="w-6 h-6" />}
                onClick={handleGotIt}
                className="sm:col-span-2 py-4 text-xl"
              >
                GOT IT / NEXT
              </PrimaryButton>
              <SecondaryButton
                fullWidth
                size="lg"
                disabled={status !== 'running'}
                icon={<SkipForward className="w-5 h-5" />}
                onClick={handleSkip}
                className="py-4 text-base"
              >
                SKIP
              </SecondaryButton>
            </div>
          </div>
        </StageCard>
      )}

      {status === 'buzzed' && (
        <RoundEndCard
          eyebrow="Buzzer! Time's Up"
          title={`${caughtTeamName} Caught!`}
          detail={
            unfinishedRevealed
              ? `Unfinished: "${currentItem.phrase}" · ${wordsSolvedThisRound} solved`
              : `${wordsSolvedThisRound} solved · Phrase hidden for Bonus Steal`
          }
          tone="coral"
          hideHallOfFame
          primaryAction={{
            label: `+1 Point to ${winningTeamName}`,
            onClick: () => resolveBuzzerRound(winningBuzzerTeam, false),
            icon: <Trophy className="w-4 h-4" />,
            tone: 'emerald',
          }}
          secondaryAction={{
            label: `+2 Bonus Steal`,
            onClick: () => resolveBuzzerRound(winningBuzzerTeam, true),
            icon: <Sparkles className="w-4 h-4" />,
          }}
        >
          <div className="space-y-2.5 text-center">
            {!unfinishedRevealed ? (
              <SecondaryButton
                fullWidth
                size="sm"
                variant="warm"
                icon={<Eye className="w-4 h-4" />}
                onClick={() => {
                  setUnfinishedRevealed(true);
                  playClick(soundEnabled);
                }}
              >
                Tap to Reveal Unfinished Phrase
              </SecondaryButton>
            ) : (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-3 py-2">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Unfinished Phrase
                </p>
                <p className="font-display text-lg font-extrabold text-[#1F2430] break-words">
                  {currentItem.phrase}
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveTeam((t) => (t === 1 ? 2 : 1));
                playClick(soundEnabled);
              }}
              className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
            >
              Actually {winningTeamName} held it — swap caught team
            </button>
          </div>
        </RoundEndCard>
      )}

      {status === 'finished' && (
        <RoundEndCard
          eyebrow="Match Complete"
          title={`${team1Score >= targetScore ? team1Name : team2Name} Wins!`}
          detail={`${team1Name} ${team1Score} — ${team2Score} ${team2Name}`}
          tone="emerald"
          primaryAction={{
            label: 'Play New Match (First to 7)',
            onClick: resetMatch,
            icon: <RotateCcw className="w-4 h-4" />,
            tone: 'cobalt',
          }}
        >
          {players.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#525B6E]">Award +3 win bonus:</p>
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
        </RoundEndCard>
      )}
    </div>
  );
};

export default CatchPhraseModule;
