import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  RefreshCw,
  Shuffle,
  Sparkles,
  Trophy,
  XCircle,
  Zap,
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
      subtitle: 'On-the-same-wavelength perfection!',
    };
  }
  if (ratio >= 0.74) {
    return {
      title: 'Elite Back-to-Back Masters!',
      subtitle: 'Sharp instincts and fearless bonus guesses.',
    };
  }
  if (ratio >= 0.56) {
    return {
      title: 'Brilliant Teamwork!',
      subtitle: 'Your minds are locked in together.',
    };
  }
  if (ratio >= 0.37) {
    return {
      title: 'Solid Warm-Up!',
      subtitle: 'Chase a few more Back-to-Back bonuses next game.',
    };
  }
  return {
    title: 'Warming Up!',
    subtitle: 'Mix direct and lateral clues on your 5 slates.',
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

const WIZARD_STEPS = ['Secret Word', 'Flip Clues', 'Bonus Shot', 'Result'];

const PHASE_TO_STEP: Record<RoundPhase, number> = {
  prepare: 0,
  guessing: 1,
  bonus: 2,
  resolved: 3,
};

const BackToBackCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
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

  const [history, setHistory] = useState<RoundRecord[]>([]);
  const [clueGiverIdx, setClueGiverIdx] = useState<number>(0);
  const [selectedLiveClueGiverId, setSelectedLiveClueGiverId] = useState<string | null>(null);
  const [wordVisibleAtEnd, setWordVisibleAtEnd] = useState<boolean>(false);

  const filteredPool = useMemo(() => {
    if (tierFilter === 'all') return BACK_TO_BACK_WORDS;
    return BACK_TO_BACK_WORDS.filter((w) => w.tier === tierFilter);
  }, [tierFilter]);

  const currentWord = wordQueue[wordIdx % wordQueue.length] ?? filteredPool[0];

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

  // Host receives Guest Clue-Giver actions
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
        if (wordIdx + 1 >= wordQueue.length) {
          setWordQueue(shuffleArray(filteredPool));
          setWordIdx(0);
        } else {
          setWordIdx((prev) => prev + 1);
        }
        playClick(soundEnabled);
      }
    });
  }, [sync, liveClueGiver, phase, wordIdx, wordQueue.length, filteredPool, soundEnabled]);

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
    if (wordIdx + 1 >= wordQueue.length) {
      setWordQueue(shuffleArray(filteredPool));
      setWordIdx(0);
    } else {
      setWordIdx((prev) => prev + 1);
    }
    playClick(soundEnabled);
  };

  const startPhysicalGuessing = () => {
    if (sync.isGuest) {
      sync.sendAction('start-physical-guessing');
      playChime(soundEnabled);
      return;
    }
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
  const viewClueGiverColorId: MarkerColorId = sync.isGuest
    ? (ps?.clueGiverColorId ?? 'cobalt')
    : activeClueGiverColorId;
  const viewClueGiverColor = getMarkerColor(viewClueGiverColorId);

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
    return <GuestSyncCard title="Syncing Back to Back…" />;
  }

  const lastRecord = viewHistory[viewHistory.length - 1];
  const benchmark = getCoopBenchmark(viewTotalScore, viewTotalRounds);

  return (
    <div className="space-y-3">
      {/* Compact Top Score Strip */}
      <CompactScoreStrip
        left={`Rd ${Math.min(viewCurrentRound, viewTotalRounds)}/${viewTotalRounds}`}
        items={[
          { label: 'Score', value: `${viewTotalScore}/${viewTotalRounds * 2}`, tone: 'cobalt' },
          ...(sync.isLiveRoom
            ? [
                {
                  label: 'Clue-Giver',
                  value: amIClueGiver ? `${viewClueGiverName} (You)` : viewClueGiverName,
                  dotColor: viewClueGiverColor.hex,
                  highlight: amIClueGiver,
                },
              ]
            : []),
        ]}
      />

      {/* 4-Step Round Wizard Bar */}
      {!viewGameFinished && (
        <GameStepBar
          steps={WIZARD_STEPS}
          currentStep={PHASE_TO_STEP[viewPhase]}
          accentColor={game.accentColor}
        />
      )}

      {/* Host Options Disclosure (Progressive Disclosure) */}
      {sync.isHost && (
        <OptionsDisclosure
          summary={[
            slateMode === 'physical' ? 'Physical' : 'Digital',
            tierFilter === 'all' ? 'All' : TIER_META[tierFilter].label,
            `${totalRounds} Rds`,
          ]}
        >
          {sync.isLiveRoom && sync.members.length > 0 && (
            <ChoicePills
              label="Clue-Giver This Round (Private Word)"
              value={liveClueGiver?.id ?? ''}
              onChange={(id) => {
                setSelectedLiveClueGiverId(id);
                playClick(soundEnabled);
              }}
              accentColor={game.accentColor}
              size="sm"
              options={sync.members.map((m) => ({
                value: m.id,
                label: m.id === sync.me?.id ? `${m.name} (You)` : m.name,
                disabled: phase !== 'prepare',
              }))}
            />
          )}

          <ChoicePills
            label="Clue Slates"
            value={slateMode}
            onChange={(next) => {
              setSlateMode(next);
              playClick(soundEnabled);
            }}
            accentColor={game.accentColor}
            size="sm"
            options={[
              { value: 'physical', label: '5 Physical Whiteboards', disabled: phase !== 'prepare' },
              { value: 'digital', label: 'Digital 5-Slate Deck', disabled: phase !== 'prepare' },
            ]}
          />

          <ChoicePills
            label="Word Tier"
            value={tierFilter}
            onChange={handleTierChange}
            accentColor={game.accentColor}
            size="sm"
            options={[
              { value: 'all', label: `All (${BACK_TO_BACK_WORDS.length})` },
              {
                value: 'family',
                label: `Family (${BACK_TO_BACK_WORDS.filter((w) => w.tier === 'family').length})`,
              },
              {
                value: 'classic',
                label: `Classic (${BACK_TO_BACK_WORDS.filter((w) => w.tier === 'classic').length})`,
              },
              {
                value: 'tricky',
                label: `Tricky (${BACK_TO_BACK_WORDS.filter((w) => w.tier === 'tricky').length})`,
              },
            ]}
          />

          <div className="flex flex-wrap items-end justify-between gap-2">
            <ChoicePills
              label="Game Length"
              value={totalRounds}
              onChange={(n) => {
                setTotalRounds(n);
                playClick(soundEnabled);
              }}
              accentColor={game.accentColor}
              size="sm"
              options={[6, 8, 10].map((n) => ({
                value: n,
                label: `${n} Rds`,
                disabled: history.length > 0 && n < history.length,
              }))}
            />

            {history.length > 0 && (
              <ConfirmButton
                label="Reset Match"
                confirmLabel="Confirm Reset?"
                icon={<RefreshCw className="w-3.5 h-3.5" />}
                onConfirm={() => resetSession(totalRounds)}
              />
            )}
          </div>
        </OptionsDisclosure>
      )}

      {/* Main Stage */}
      {viewGameFinished ? (
        <RoundEndCard
          eyebrow={`${viewTotalRounds}-Round Cooperative Finish`}
          title={`${viewTotalScore} / ${viewTotalRounds * 2} pts — ${benchmark.title}`}
          detail={benchmark.subtitle}
          tone="cobalt"
          icon={<Trophy className="w-5 h-5" />}
          primaryAction={
            sync.isHost
              ? {
                  label: `Play Another ${viewTotalRounds}-Round Game`,
                  onClick: () => resetSession(viewTotalRounds),
                  icon: <RefreshCw className="w-4 h-4" />,
                }
              : undefined
          }
          waitingMessage={
            !sync.isHost ? 'Waiting for Host to start a new game…' : undefined
          }
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {viewHistory.map((r) => (
              <div
                key={r.round}
                className="rounded-xl p-2 bg-[#FAF7F2] border border-[#E5DFD3] text-xs"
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
        </RoundEndCard>
      ) : viewPhase === 'prepare' ? (
        /* STEP 1: Secret Word */
        amIClueGiver && mySecretWord ? (
          <PassPhoneCard
            mode="tap"
            playerName={viewClueGiverName}
            stepBadge={`Rd ${viewCurrentRound}/${viewTotalRounds}`}
            markerColorId={viewClueGiverColorId}
            title={`Pass to ${viewClueGiverName}`}
            hint="Only the Clue-Giver should see the Mystery Word."
            revealLabel="Reveal Secret Word"
            doneLabel={viewSlateMode === 'physical' ? 'Hide & Flip Clue #1' : 'Hide Screen'}
            onDone={viewSlateMode === 'physical' ? startPhysicalGuessing : undefined}
            resetKey={`${viewCurrentRound}-${viewSlateMode}-${viewClueGiverName}`}
          >
            <div className="text-center space-y-3">
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <span
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border"
                  style={{
                    backgroundColor: TIER_META[mySecretTier].bg,
                    color: TIER_META[mySecretTier].text,
                    borderColor: TIER_META[mySecretTier].border,
                  }}
                >
                  {TIER_META[mySecretTier].label}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FAF7F2] text-[#525B6E] border border-[#E5DFD3]">
                  {mySecretTheme}
                </span>
              </div>

              <div className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#1F2430] py-1 break-words">
                {mySecretWord}
              </div>

              <div>
                <SecondaryButton
                  size="sm"
                  variant="warm"
                  icon={<RefreshCw className="w-3.5 h-3.5" />}
                  onClick={() => {
                    if (sync.isGuest) {
                      sync.sendAction('skip-word');
                      playClick(soundEnabled);
                    } else {
                      skipWord();
                    }
                  }}
                >
                  Swap Word
                </SecondaryButton>
              </div>

              {viewSlateMode === 'physical' ? (
                <p className="text-xs font-semibold text-[#525B6E]">
                  Write 5 single-word clues on 5 whiteboards, shuffle face-down, then tap below.
                </p>
              ) : (
                <div className="pt-2 text-left max-w-md mx-auto space-y-2">
                  {draftClues.map((val, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] flex items-center justify-center text-xs font-extrabold shrink-0">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={val}
                        onChange={(e) => {
                          const next = [...draftClues] as [string, string, string, string, string];
                          next[idx] = e.target.value;
                          setDraftClues(next);
                        }}
                        placeholder={`Clue #${idx + 1}`}
                        className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                      />
                    </div>
                  ))}

                  {digitalClueValidation.hasDuplicates && (
                    <p className="text-xs font-bold text-[#BE123C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-1.5 text-center">
                      All 5 clues must be different words.
                    </p>
                  )}
                  {digitalClueValidation.containsMysteryWord && (
                    <p className="text-xs font-bold text-[#BE123C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-1.5 text-center">
                      Clues cannot match the Mystery Word.
                    </p>
                  )}

                  <PrimaryButton
                    fullWidth
                    tone="cobalt"
                    disabled={!digitalClueValidation.canLock}
                    icon={<Shuffle className="w-4 h-4" />}
                    onClick={lockDigitalSlates}
                    className="mt-2"
                  >
                    {filledDigitalCount < 5
                      ? `Enter ${5 - filledDigitalCount} More Clue${5 - filledDigitalCount === 1 ? '' : 's'}`
                      : 'Lock & Shuffle 5 Clues'}
                  </PrimaryButton>
                </div>
              )}
            </div>
          </PassPhoneCard>
        ) : (
          <StageCard
            eyebrow={`Round ${viewCurrentRound} of ${viewTotalRounds}`}
            title={`${viewClueGiverName} is writing 5 clues…`}
            accentColor={viewClueGiverColor.hex}
          >
            <div className="py-4 text-center space-y-3">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] flex items-center justify-center">
                <Layers className="w-6 h-6" />
              </div>
              {sync.isHost && viewSlateMode === 'physical' && (
                <PrimaryButton
                  fullWidth
                  tone="cobalt"
                  icon={<Eye className="w-4 h-4" />}
                  onClick={startPhysicalGuessing}
                >
                  Flip Clue #1
                </PrimaryButton>
              )}
            </div>
          </StageCard>
        )
      ) : viewPhase === 'resolved' ? (
        /* STEP 4: Round Result */
        <RoundEndCard
          eyebrow={`Round ${viewCurrentRound} Result`}
          title={`Mystery Word: ${publicMysteryWord ?? ''}`}
          detail={
            lastRecord?.outcome === 'back-to-back'
              ? '★ Back to Back! +2 Points earned.'
              : lastRecord?.outcome === 'single'
                ? '✓ Solved! +1 Point earned.'
                : 'Missed — 0 points this round.'
          }
          tone={
            lastRecord?.outcome === 'back-to-back'
              ? 'amber'
              : lastRecord?.outcome === 'single'
                ? 'cobalt'
                : 'coral'
          }
          hideHallOfFame
          primaryAction={
            sync.isHost
              ? {
                  label: `Start Round ${viewCurrentRound + 1}`,
                  onClick: advanceNextRound,
                  icon: <RefreshCw className="w-4 h-4" />,
                }
              : undefined
          }
          waitingMessage={
            !sync.isHost ? 'Waiting for Host to start the next round…' : undefined
          }
        >
          {viewSlateMode === 'digital' &&
            (sync.isGuest ? viewRevealedSlates.length > 0 : shuffledSlates.length > 0) && (
            <div className="flex flex-wrap gap-1.5">
              {(sync.isGuest
                ? [...viewRevealedSlates, ...(viewBonusSlates ?? [])]
                : shuffledSlates
              ).map((word, idx) => (
                <span
                  key={`${word}-${idx}`}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]"
                >
                  #{idx + 1} {word}
                </span>
              ))}
            </div>
          )}
        </RoundEndCard>
      ) : (
        /* STEP 2 (Flip Clues) & STEP 3 (Bonus Shot) */
        <StageCard
          eyebrow={`${viewClueGiverName}’s 5 Slates`}
          title={
            viewPhase === 'guessing'
              ? `Clue ${viewRevealedCount} of 5 Revealed`
              : 'Back to Back Bonus Shot!'
          }
          accentColor={viewClueGiverColor.hex}
          headerAction={
            amIClueGiver && mySecretWord ? (
              <button
                type="button"
                onPointerDown={() => setWordVisibleAtEnd(true)}
                onPointerUp={() => setWordVisibleAtEnd(false)}
                onPointerLeave={() => setWordVisibleAtEnd(false)}
                className="select-none touch-none inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#FAF7F2] border border-[#D3C9B8] text-[#1F2430] hover:bg-[#EAE1D3]"
              >
                {wordVisibleAtEnd ? (
                  <>
                    <Eye className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    {mySecretWord}
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5 text-[#525B6E]" />
                    Peek Word
                  </>
                )}
              </button>
            ) : undefined
          }
        >
          <div className="space-y-4">
            {/* 5 Visual Slates */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[0, 1, 2, 3, 4].map((idx) => {
                const isRevealed = idx < viewRevealedCount;
                const isBonusRevealed = viewBonusSlatesRevealed && !isRevealed;
                const isNextToFlip = viewPhase === 'guessing' && idx === viewRevealedCount;
                const revealedText = viewRevealedSlates[idx];
                const bonusText = viewBonusSlates
                  ? viewBonusSlates[idx - viewRevealedCount]
                  : undefined;

                return (
                  <div
                    key={idx}
                    className={`rounded-xl p-3 border-2 text-center flex flex-col items-center justify-center min-h-[78px] sm:min-h-[96px] transition ${
                      isRevealed
                        ? 'bg-white border-[#2563EB] shadow-2xs'
                        : isBonusRevealed
                          ? 'bg-[#FFFBEB] border-[#D97706]'
                          : viewPhase === 'bonus'
                            ? 'bg-[#FEF3C7]/60 border-[#D97706] border-dashed'
                            : isNextToFlip
                              ? 'bg-[#EFF6FF]/60 border-[#93C5FD] border-dashed'
                              : 'bg-[#FAF7F2] border-[#D3C9B8]'
                    }`}
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-0.5">
                      Slate {idx + 1}
                    </span>

                    {isRevealed ? (
                      viewSlateMode === 'digital' ? (
                        <span className="font-display text-base sm:text-lg font-extrabold text-[#1F2430] break-words">
                          {revealedText}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#EFF6FF] text-[#1E40AF]">
                          <Eye className="w-3 h-3" /> Up
                        </span>
                      )
                    ) : isBonusRevealed ? (
                      viewSlateMode === 'digital' ? (
                        <div>
                          <span className="font-display text-base font-extrabold text-[#92400E] break-words">
                            {bonusText}
                          </span>
                          {bonusMatchedWord &&
                            bonusText?.trim().toLowerCase() === normalizedBonusGuess && (
                              <div className="text-[10px] font-extrabold text-[#047857]">★ MATCH</div>
                            )}
                        </div>
                      ) : (
                        <span className="text-[11px] font-extrabold text-[#92400E]">Bonus</span>
                      )
                    ) : viewPhase === 'bonus' ? (
                      <span className="text-xs font-extrabold text-[#B45309]">? Hidden ?</span>
                    ) : (
                      <span className="text-[11px] font-bold text-[#525B6E]">Face-Down</span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Step 2: Guessing Actions */}
            {viewPhase === 'guessing' && sync.isHost && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <PrimaryButton
                  fullWidth
                  tone="emerald"
                  size="lg"
                  icon={<CheckCircle2 className="w-5 h-5" />}
                  onClick={handleMysteryWordGuessed}
                >
                  Guessed It! (+1{hiddenRemaining > 0 ? ' + Bonus' : ''})
                </PrimaryButton>

                {revealedCount < 5 ? (
                  <PrimaryButton
                    fullWidth
                    tone="cobalt"
                    size="lg"
                    icon={<Eye className="w-5 h-5" />}
                    onClick={flipNextSlate}
                  >
                    Flip Clue #{revealedCount + 1}
                  </PrimaryButton>
                ) : (
                  <PrimaryButton
                    fullWidth
                    tone="coral"
                    size="lg"
                    icon={<XCircle className="w-5 h-5" />}
                    onClick={() => finalizeRound('miss')}
                  >
                    Out of Clues (0 pts)
                  </PrimaryButton>
                )}
              </div>
            )}

            {/* Step 3: Bonus Shot Actions */}
            {viewPhase === 'bonus' && (
              <div className="rounded-xl bg-[#FFFBEB] border-2 border-[#D97706] p-4 space-y-3">
                <div className="text-center space-y-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#B45309] text-white">
                    <Zap className="w-3.5 h-3.5" />
                    Word: {publicMysteryWord}
                  </span>
                  <p className="text-sm font-bold text-[#1F2430]">
                    Guess 1 word on the {hiddenRemaining} face-down slate
                    {hiddenRemaining === 1 ? '' : 's'} for +2 pts!
                  </p>
                </div>

                {sync.isHost && viewSlateMode === 'digital' && !viewBonusSlatesRevealed && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={bonusGuessInput}
                      onChange={(e) => setBonusGuessInput(e.target.value)}
                      placeholder="Bonus clue guess (optional)…"
                      className="flex-1 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                    />
                    <SecondaryButton
                      size="sm"
                      variant="warm"
                      onClick={() => {
                        setBonusSlatesRevealed(true);
                        playClick(soundEnabled);
                      }}
                    >
                      Flip Hidden
                    </SecondaryButton>
                  </div>
                )}

                {sync.isHost && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <PrimaryButton
                      fullWidth
                      tone="amber"
                      size="lg"
                      icon={<Sparkles className="w-5 h-5" />}
                      onClick={() => finalizeRound('back-to-back')}
                    >
                      Nailed Bonus (+2 pts)
                    </PrimaryButton>
                    <SecondaryButton
                      fullWidth
                      variant="outline"
                      size="lg"
                      onClick={() => finalizeRound('single')}
                    >
                      Missed — Keep +1 pt
                    </SecondaryButton>
                  </div>
                )}
              </div>
            )}
          </div>
        </StageCard>
      )}

      {/* Collapsible 8-Token Visual Grid */}
      <CollapsiblePanel
        title="Round Tokens"
        badge={`${viewHistory.length}/${viewTotalRounds}`}
      >
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {Array.from({ length: viewTotalRounds }, (_, i) => {
            const rec = viewHistory[i];
            const isCurrent = i === viewHistory.length && !viewGameFinished;
            return (
              <div
                key={i}
                className={`rounded-xl py-2 px-1 text-center border-2 ${
                  rec?.outcome === 'back-to-back'
                    ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E]'
                    : rec?.outcome === 'single'
                      ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1E40AF]'
                      : rec?.outcome === 'miss'
                        ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                        : isCurrent
                          ? 'bg-white border-[#2563EB] border-dashed text-[#1D4ED8]'
                          : 'bg-[#FAF7F2] border-[#E5DFD3] text-[#525B6E]'
                }`}
              >
                <div className="text-[10px] font-extrabold uppercase">Rd {i + 1}</div>
                <div className="font-display text-sm font-extrabold leading-tight mt-0.5">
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
      </CollapsiblePanel>
    </div>
  );
};

export default BackToBackCompanion;
