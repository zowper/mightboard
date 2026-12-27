import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  Plus,
  RotateCcw,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Trophy,
  Undo2,
  UserCheck,
  Users,
  Volume2,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  InlineTip,
  OptionsDisclosure,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  ShowTableButton,
  StageCard,
} from '../../components/GameFlow';
import { useLeaderboard } from '../../context/LeaderboardContext';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick } from '../../utils/audio';
import {
  HERD_CATEGORIES,
  HERD_MENTALITY_QUESTIONS,
  type HerdCategory,
  type HerdQuestion,
} from '../data/herd-mentality';

const BASE_WIN_TARGET = 8;
const COOP_TOTAL_ROUNDS = 10;
const COOP_MAX_STRIKES = 3;

type HerdPlayMode = 'classic' | 'coop';
type HerdCoopOutcome = 'unanimous' | 'majority' | 'split' | 'straggler';

interface HerdCoopRoundEntry {
  round: number;
  prompt: string;
  outcome: HerdCoopOutcome;
  points: number;
  strikeAdded: boolean;
}

function getHerdCoopRank(
  score: number,
  strikes: number,
  roundsCompleted: number
): { title: string; subtitle: string; victory: boolean } {
  if (strikes >= COOP_MAX_STRIKES) {
    return {
      title: 'Herd Scattered!',
      subtitle: `3 Pink Cows broke the herd on Round ${roundsCompleted}.`,
      victory: false,
    };
  }
  if (score >= 17 && strikes === 0) {
    return {
      title: 'Telepathic Hive Mind!',
      subtitle: 'Zero Pink Cows and near-unanimous consensus!',
      victory: true,
    };
  }
  if (score >= 14) {
    return {
      title: 'True Herd Legends!',
      subtitle: 'Sharp instincts and strong hive-mind harmony.',
      victory: true,
    };
  }
  if (score >= 11) {
    return {
      title: 'Synchronized Pasture!',
      subtitle: 'You protected the herd across all 10 rounds.',
      victory: true,
    };
  }
  return {
    title: 'Herd Survived!',
    subtitle: 'Close calls with the Pink Cow, but you kept standing!',
    victory: true,
  };
}

interface HerdMentalityPublicState {
  playMode: HerdPlayMode;
  question: HerdQuestion;
  round: number;
  cardIndex: number;
  deckLength: number;
  pinkCowHolderId: string | null;
  pinkCowHolderName: string | null;
  winTarget: number;
  awardedThisRound: string[];
  mooPulseId: number;
  wranglerName: string | null;
  coopScore: number;
  coopStrikes: number;
  coopHistory: HerdCoopRoundEntry[];
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function playMooSound(enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  try {
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.linearRampToValueAtTime(175, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(118, now + 0.82);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.linearRampToValueAtTime(640, now + 0.25);
    filter.frequency.linearRampToValueAtTime(280, now + 0.82);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.08);
    gain.gain.setValueAtTime(0.13, now + 0.55);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.88);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.9);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1050);
  } catch {
    // AudioContext blocked or unavailable
  }
}

const HerdMentalityCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<HerdMentalityPublicState>(game.id);
  const { addEntry } = useLeaderboard();

  const [selectedCategory, setSelectedCategory] = useState<HerdCategory | 'All'>('All');
  const [deck, setDeck] = useState<HerdQuestion[]>(() =>
    shuffleArray(HERD_MENTALITY_QUESTIONS)
  );
  const [index, setIndex] = useState(0);
  const [round, setRound] = useState(1);
  const [step, setStep] = useState<0 | 1>(0); // 0 = Ask Question, 1 = Score Herd & Pink Cow
  const [wranglerIndex, setWranglerIndex] = useState(0);
  const [savedToLeaderboard, setSavedToLeaderboard] = useState(false);

  const [playMode, setPlayMode] = useState<HerdPlayMode>('classic');
  const [coopHistory, setCoopHistory] = useState<HerdCoopRoundEntry[]>([]);
  const [coopSavedToLeaderboard, setCoopSavedToLeaderboard] = useState(false);

  const coopScore = useMemo(
    () => coopHistory.reduce((sum, item) => sum + item.points, 0),
    [coopHistory]
  );
  const coopStrikes = useMemo(
    () => coopHistory.filter((item) => item.strikeAdded).length,
    [coopHistory]
  );
  const coopLost = coopStrikes >= COOP_MAX_STRIKES;
  const coopWon = !coopLost && coopHistory.length >= COOP_TOTAL_ROUNDS;
  const coopFinished = coopLost || coopWon;

  const [pinkCowHolderId, setPinkCowHolderId] = useState<string | null>(null);
  const [awardedThisRound, setAwardedThisRound] = useState<string[]>([]);
  const [mooActive, setMooActive] = useState(false);
  const [mooPulseId, setMooPulseId] = useState(0);
  const lastSeenMooPulseRef = useRef(0);
  const mooTimeoutRef = useRef<number | null>(null);

  const flashMooBanner = useCallback(() => {
    setMooActive(true);
    if (mooTimeoutRef.current !== null) {
      window.clearTimeout(mooTimeoutRef.current);
    }
    mooTimeoutRef.current = window.setTimeout(() => {
      setMooActive(false);
      mooTimeoutRef.current = null;
    }, 1800);
  }, []);

  useEffect(() => {
    return () => {
      if (mooTimeoutRef.current !== null) {
        window.clearTimeout(mooTimeoutRef.current);
      }
    };
  }, []);

  const hostQuestion = deck[index];
  const activeWrangler = players.length > 0 ? players[wranglerIndex % players.length] : null;

  const effectivePinkCowId = sync.isGuest
    ? sync.publicState?.pinkCowHolderId ?? null
    : pinkCowHolderId;

  const { winTarget, winner, tiedEligibleLeaders, blockedHighScorer } = useMemo(() => {
    const eligible = players.filter((p) => p.id !== effectivePinkCowId);
    const maxEligible = eligible.reduce((max, p) => Math.max(max, p.score), 0);
    const eligibleAtTop = eligible.filter((p) => p.score === maxEligible);

    const pinkHolder = players.find((p) => p.id === effectivePinkCowId) ?? null;
    const blocked =
      pinkHolder && pinkHolder.score >= BASE_WIN_TARGET ? pinkHolder : null;

    if (maxEligible >= BASE_WIN_TARGET) {
      if (eligibleAtTop.length === 1) {
        return {
          winTarget: maxEligible,
          winner: eligibleAtTop[0],
          tiedEligibleLeaders: [],
          blockedHighScorer: blocked,
        };
      }
      return {
        winTarget: maxEligible + 1,
        winner: null,
        tiedEligibleLeaders: eligibleAtTop,
        blockedHighScorer: blocked,
      };
    }

    return {
      winTarget: BASE_WIN_TARGET,
      winner: null,
      tiedEligibleLeaders: [],
      blockedHighScorer: blocked,
    };
  }, [players, effectivePinkCowId]);

  const effectivePinkCowHolder = players.find((p) => p.id === effectivePinkCowId) ?? null;

  // Host broadcasts live state
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    const holderName = players.find((p) => p.id === pinkCowHolderId)?.name ?? null;
    sync.publishState({
      playMode,
      question: hostQuestion,
      round,
      cardIndex: index,
      deckLength: deck.length,
      pinkCowHolderId,
      pinkCowHolderName: holderName,
      winTarget,
      awardedThisRound,
      mooPulseId,
      wranglerName: activeWrangler?.name ?? null,
      coopScore,
      coopStrikes,
      coopHistory,
    });
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.publishState,
    sync.members.length,
    playMode,
    hostQuestion,
    round,
    index,
    deck.length,
    pinkCowHolderId,
    players,
    winTarget,
    awardedThisRound,
    mooPulseId,
    activeWrangler?.name,
    coopScore,
    coopStrikes,
    coopHistory,
  ]);

  // Host listens for Guest MOO!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((_from, type) => {
      if (type === 'moo') {
        playMooSound(soundEnabled);
        flashMooBanner();
        setMooPulseId((n) => n + 1);
      }
    });
  }, [sync.isLiveRoom, sync.isHost, sync.onAction, soundEnabled, flashMooBanner]);

  // Guest flashes MOO! on pulse
  useEffect(() => {
    if (!sync.isGuest || !sync.publicState) return;
    const pulse = sync.publicState.mooPulseId;
    if (pulse > lastSeenMooPulseRef.current) {
      lastSeenMooPulseRef.current = pulse;
      playMooSound(soundEnabled);
      flashMooBanner();
    }
  }, [sync.isGuest, sync.publicState?.mooPulseId, soundEnabled, flashMooBanner]);

  const handleSelectCategory = (cat: HerdCategory | 'All') => {
    setSelectedCategory(cat);
    const pool =
      cat === 'All'
        ? HERD_MENTALITY_QUESTIONS
        : HERD_MENTALITY_QUESTIONS.filter((q) => q.category === cat);
    setDeck(shuffleArray(pool));
    setIndex(0);
    playClick(soundEnabled);
  };

  const nextQuestion = () => {
    if (index + 1 >= deck.length) {
      const pool =
        selectedCategory === 'All'
          ? HERD_MENTALITY_QUESTIONS
          : HERD_MENTALITY_QUESTIONS.filter((q) => q.category === selectedCategory);
      setDeck(shuffleArray(pool));
      setIndex(0);
    } else {
      setIndex((i) => i + 1);
    }
    setRound((r) => r + 1);
    setAwardedThisRound([]);
    setStep(0);
    playClick(soundEnabled);
  };

  const prevQuestion = () => {
    if (index <= 0) return;
    setIndex((i) => i - 1);
    setRound((r) => Math.max(1, r - 1));
    setAwardedThisRound([]);
    setStep(0);
    playClick(soundEnabled);
  };

  const reshuffle = () => {
    const pool =
      selectedCategory === 'All'
        ? HERD_MENTALITY_QUESTIONS
        : HERD_MENTALITY_QUESTIONS.filter((q) => q.category === selectedCategory);
    setDeck(shuffleArray(pool));
    setIndex(0);
    setAwardedThisRound([]);
    playChime(soundEnabled);
  };

  const triggerMoo = () => {
    if (sync.isGuest) {
      sync.sendAction('moo');
      playMooSound(soundEnabled);
      flashMooBanner();
      return;
    }
    playMooSound(soundEnabled);
    flashMooBanner();
    setMooPulseId((n) => n + 1);
  };

  const sortedPlayers = useMemo(() => [...players].sort((a, b) => b.score - a.score), [players]);

  const handleSaveToLeaderboard = () => {
    if (savedToLeaderboard || !winner || players.length === 0) return;
    addEntry({
      gameId: game.id,
      date: new Date().toISOString().slice(0, 10),
      players: sortedPlayers.map((p) => ({
        name: p.name,
        score: p.score,
        isWinner: p.id === winner.id,
      })),
      teamOrGroupScore: winner.score,
      details: {
        pinkCowHolder: effectivePinkCowHolder?.name ?? '',
        rounds: round,
      },
      comment: effectivePinkCowHolder
        ? `${winner.name} won with ${winner.score} Cows (${effectivePinkCowHolder.name} ended with the Pink Cow!).`
        : `${winner.name} won the herd with ${winner.score} Cows in ${round} rounds!`,
    });
    setSavedToLeaderboard(true);
    playChime(soundEnabled);
  };

  const toggleMajorityAward = (playerId: string) => {
    const alreadyAwarded = awardedThisRound.includes(playerId);
    if (alreadyAwarded) {
      awardPoints(playerId, -1, `Undo Herd Mentality R${round}`);
      setAwardedThisRound((prev) => prev.filter((id) => id !== playerId));
      playClick(soundEnabled);
    } else {
      awardPoints(playerId, 1, `Herd Mentality R${round} Majority`);
      setAwardedThisRound((prev) => [...prev, playerId]);
      playChime(soundEnabled);
    }
  };

  const togglePinkCow = (playerId: string) => {
    setPinkCowHolderId((prev) => (prev === playerId ? null : playerId));
    playClick(soundEnabled);
  };

  const resetCoopGame = () => {
    setCoopHistory([]);
    setCoopSavedToLeaderboard(false);
    setRound(1);
    setStep(0);
    reshuffle();
  };

  const handleResolveCoopRound = (outcome: HerdCoopOutcome) => {
    if (coopFinished) return;
    const points = outcome === 'unanimous' ? 2 : outcome === 'majority' ? 1 : 0;
    const strikeAdded = outcome === 'straggler';
    const nextRoundNum = coopHistory.length + 1;
    const nextStrikes = coopStrikes + (strikeAdded ? 1 : 0);
    const willFinish = nextStrikes >= COOP_MAX_STRIKES || nextRoundNum >= COOP_TOTAL_ROUNDS;

    const entry: HerdCoopRoundEntry = {
      round: nextRoundNum,
      prompt: hostQuestion?.prompt ?? `Round ${nextRoundNum}`,
      outcome,
      points,
      strikeAdded,
    };
    setCoopHistory((prev) => [...prev, entry]);

    if (strikeAdded) playBuzzer(soundEnabled);
    else if (outcome === 'split') playClick(soundEnabled);
    else playChime(soundEnabled);

    if (!willFinish) {
      if (index + 1 >= deck.length) {
        const pool =
          selectedCategory === 'All'
            ? HERD_MENTALITY_QUESTIONS
            : HERD_MENTALITY_QUESTIONS.filter((q) => q.category === selectedCategory);
        setDeck(shuffleArray(pool));
        setIndex(0);
      } else {
        setIndex((i) => i + 1);
      }
      setRound(nextRoundNum + 1);
      setStep(0);
    }
  };

  const handleUndoCoopRound = () => {
    if (coopHistory.length === 0) return;
    const last = coopHistory[coopHistory.length - 1];
    setCoopHistory((prev) => prev.slice(0, -1));
    setCoopSavedToLeaderboard(false);
    setRound(last.round);
    playClick(soundEnabled);
  };

  const handleSaveCoopToLeaderboard = () => {
    if (coopSavedToLeaderboard || !coopFinished) return;
    const rank = getHerdCoopRank(coopScore, coopStrikes, coopHistory.length);
    const roster =
      players.length > 0
        ? players.map((p) => ({
            name: p.name,
            score: coopScore,
            isWinner: rank.victory,
          }))
        : [{ name: 'The Herd', score: coopScore, isWinner: rank.victory }];
    addEntry({
      gameId: game.id,
      date: new Date().toISOString().slice(0, 10),
      players: roster,
      teamOrGroupScore: coopScore,
      details: {
        mode: 'Co-op: Protect the Herd',
        rounds: coopHistory.length,
        pinkCowStrikes: coopStrikes,
        rank: rank.title,
      },
      comment: rank.victory
        ? `Co-op Victory: ${coopScore} pts (${coopStrikes} Pink Cows) — ${rank.title}`
        : `Co-op: Herd Scattered on Rd ${coopHistory.length} (${coopScore} pts).`,
    });
    setCoopSavedToLeaderboard(true);
    playChime(soundEnabled);
  };

  // Display fields
  const displayPlayMode: HerdPlayMode = sync.isGuest
    ? sync.publicState?.playMode ?? 'classic'
    : playMode;
  const displayQuestion = sync.isGuest ? sync.publicState?.question ?? null : hostQuestion;
  const displayRound = sync.isGuest ? sync.publicState?.round ?? 1 : round;
  const displayWinTarget = sync.isGuest ? sync.publicState?.winTarget ?? winTarget : winTarget;
  const displayAwarded = sync.isGuest
    ? sync.publicState?.awardedThisRound ?? []
    : awardedThisRound;
  const displayPinkHolderName = sync.isGuest
    ? sync.publicState?.pinkCowHolderName ?? effectivePinkCowHolder?.name ?? null
    : effectivePinkCowHolder?.name ?? null;
  const displayWranglerName = sync.isGuest
    ? sync.publicState?.wranglerName ?? null
    : activeWrangler?.name ?? null;
  const displayCoopScore = sync.isGuest ? sync.publicState?.coopScore ?? 0 : coopScore;
  const displayCoopStrikes = sync.isGuest ? sync.publicState?.coopStrikes ?? 0 : coopStrikes;
  const displayCoopHistory = sync.isGuest ? sync.publicState?.coopHistory ?? [] : coopHistory;
  const displayCoopLost = displayCoopStrikes >= COOP_MAX_STRIKES;
  const displayCoopWon = !displayCoopLost && displayCoopHistory.length >= COOP_TOTAL_ROUNDS;
  const displayCoopFinished = displayCoopLost || displayCoopWon;
  const displayCoopRank = getHerdCoopRank(
    displayCoopScore,
    displayCoopStrikes,
    displayCoopHistory.length
  );
  const displayCoopRoundNum = Math.min(COOP_TOTAL_ROUNDS, displayCoopHistory.length + 1);

  return (
    <div className="space-y-3">
      {/* Compact Score Strip */}
      <CompactScoreStrip
        left={
          displayPlayMode === 'coop'
            ? `Rd ${displayCoopRoundNum}/${COOP_TOTAL_ROUNDS}`
            : `Rd ${displayRound}`
        }
        items={
          displayPlayMode === 'coop'
            ? [
                { label: 'Score', value: displayCoopScore, tone: 'emerald' },
                {
                  label: 'Pink Cows',
                  value: `${displayCoopStrikes}/${COOP_MAX_STRIKES}`,
                  tone: displayCoopStrikes >= 2 ? 'coral' : 'neutral',
                },
              ]
            : [
                { label: 'Classic', value: `to ${displayWinTarget}` },
                {
                  label: 'Pink Cow',
                  value: displayPinkHolderName ?? 'None',
                  tone: displayPinkHolderName ? 'coral' : 'neutral',
                },
              ]
        }
      />

      {/* 2-Step Round Loop Bar (Host/Solo) */}
      {!sync.isGuest && (
        <GameStepBar
          steps={['Ask Question', 'Score Round']}
          currentStep={step}
          allowFutureJump
          onStepClick={(idx) => {
            setStep(idx as 0 | 1);
            playClick(soundEnabled);
          }}
          onBack={step === 1 ? () => setStep(0) : undefined}
          accentColor={game.accentColor}
        />
      )}

      {/* Progressive Disclosure Options (Host/Solo) */}
      {!sync.isGuest && (
        <OptionsDisclosure
          summary={[
            playMode === 'classic' ? 'Classic' : 'Co-op',
            selectedCategory === 'All'
              ? `All (${HERD_MENTALITY_QUESTIONS.length})`
              : `${selectedCategory} (${deck.length})`,
            'Shuffle',
          ]}
        >
          <ChoicePills
            label="Mode"
            size="sm"
            options={[
              { value: 'classic' as HerdPlayMode, label: `Classic (to ${BASE_WIN_TARGET})` },
              { value: 'coop' as HerdPlayMode, label: 'Co-op: Protect the Herd' },
            ]}
            value={playMode}
            onChange={(m) => {
              setPlayMode(m);
              setStep(0);
              playClick(soundEnabled);
            }}
            accentColor="#BE123C"
          />

          <ChoicePills
            label="Category"
            size="sm"
            options={(['All', ...HERD_CATEGORIES] as const).map((cat) => ({
              value: cat as HerdCategory | 'All',
              label: cat,
            }))}
            value={selectedCategory}
            onChange={handleSelectCategory}
            accentColor="#BE123C"
          />

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <SecondaryButton size="sm" icon={<Shuffle className="w-3.5 h-3.5" />} onClick={reshuffle}>
              Shuffle Deck
            </SecondaryButton>

            {players.length > 1 && (
              <SecondaryButton
                size="sm"
                icon={<UserCheck className="w-3.5 h-3.5" />}
                onClick={() => {
                  setWranglerIndex((w) => (w + 1) % players.length);
                  playClick(soundEnabled);
                }}
              >
                Wrangler: {activeWrangler?.name}
              </SecondaryButton>
            )}

            {playMode === 'coop' ? (
              <ConfirmButton
                label="New Co-op Run"
                confirmLabel="Confirm Reset?"
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onConfirm={resetCoopGame}
              />
            ) : (
              <ConfirmButton
                label="New Game"
                confirmLabel="Confirm New Game?"
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onConfirm={() => {
                  setPinkCowHolderId(null);
                  setAwardedThisRound([]);
                  setRound(1);
                  setSavedToLeaderboard(false);
                  setStep(0);
                  reshuffle();
                }}
              />
            )}
          </div>
        </OptionsDisclosure>
      )}

      {/* Co-op Finish Banner */}
      {displayPlayMode === 'coop' && displayCoopFinished && (
        <RoundEndCard
          eyebrow={
            displayCoopRank.victory
              ? `10 Rounds Complete · ${displayCoopScore} pts`
              : `3 Pink Cows · ${displayCoopScore} pts`
          }
          title={displayCoopRank.title}
          detail={displayCoopRank.subtitle}
          tone={displayCoopRank.victory ? 'emerald' : 'coral'}
          hideHallOfFame
          icon={
            displayCoopRank.victory ? (
              <Trophy className="w-5 h-5" />
            ) : (
              <AlertTriangle className="w-5 h-5" />
            )
          }
          primaryAction={
            !sync.isGuest
              ? {
                  label: 'Play Again (10 Rounds)',
                  onClick: resetCoopGame,
                  icon: <RotateCcw className="w-4 h-4" />,
                }
              : undefined
          }
          secondaryAction={
            !sync.isGuest
              ? {
                  label: coopSavedToLeaderboard ? 'Saved' : 'Save Score',
                  onClick: handleSaveCoopToLeaderboard,
                  icon: <BookmarkCheck className="w-4 h-4" />,
                  disabled: coopSavedToLeaderboard,
                }
              : undefined
          }
          waitingMessage={
            sync.isGuest ? 'Waiting for Host to start the next 10-round run…' : undefined
          }
        />
      )}

      {/* Classic Winner Banner */}
      {displayPlayMode === 'classic' && winner && (
        <RoundEndCard
          eyebrow="Champion of the Herd!"
          title={`${winner.name} Wins with ${winner.score} Cows!`}
          tone="emerald"
          hideHallOfFame
          icon={<Trophy className="w-5 h-5" />}
          primaryAction={
            !sync.isGuest
              ? {
                  label: 'New Herd Game',
                  onClick: () => {
                    setPinkCowHolderId(null);
                    setAwardedThisRound([]);
                    setRound(1);
                    setSavedToLeaderboard(false);
                    setStep(0);
                    reshuffle();
                  },
                  icon: <RotateCcw className="w-4 h-4" />,
                }
              : undefined
          }
          secondaryAction={
            !sync.isGuest
              ? {
                  label: savedToLeaderboard ? 'Saved' : 'Save Score',
                  onClick: handleSaveToLeaderboard,
                  icon: <BookmarkCheck className="w-4 h-4" />,
                  disabled: savedToLeaderboard,
                }
              : undefined
          }
          waitingMessage={
            sync.isGuest ? 'Waiting for Host to start a new game…' : undefined
          }
        />
      )}

      {/* Tiebreaker / Blocked Leader compact inline alerts */}
      {displayPlayMode === 'classic' && !winner && tiedEligibleLeaders.length > 1 && (
        <InlineTip tone="warm" icon={<Sparkles className="w-4 h-4" />}>
          Overtime tie! Target rises to <strong>{displayWinTarget} Cows</strong>.
        </InlineTip>
      )}
      {displayPlayMode === 'classic' && blockedHighScorer && (
        <InlineTip tone="danger" icon={<Lock className="w-4 h-4" />}>
          <strong>{blockedHighScorer.name}</strong> has {blockedHighScorer.score} Cows, but holds the Pink Cow!
        </InlineTip>
      )}

      {/* ==================== STEP 1: ASK QUESTION ==================== */}
      {(step === 0 || sync.isGuest) && (
        <StageCard
          eyebrow={
            displayQuestion
              ? `${displayQuestion.category}${displayWranglerName ? ` · Wrangler: ${displayWranglerName}` : ''}`
              : 'Herd Question'
          }
          accentColor="#E11D48"
          headerAction={
            <div className="flex items-center gap-1.5">
              {displayQuestion && (
                <ShowTableButton
                  title="Herd Mentality"
                  subtitle={`Round ${displayRound} · ${displayQuestion.category}`}
                  accentColor="#E11D48"
                >
                  <div className="whiteboard-frame rounded-3xl px-6 py-14 sm:px-12 sm:py-20 text-center space-y-5 shadow-md">
                    <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs sm:text-sm font-extrabold uppercase tracking-wider bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                      {displayQuestion.category}
                    </span>
                    <h2 className="font-display text-3xl sm:text-5xl md:text-6xl font-extrabold text-[#1F2430] leading-tight break-words">
                      {displayQuestion.prompt}
                    </h2>
                  </div>
                </ShowTableButton>
              )}
              <button
                type="button"
                onClick={triggerMoo}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                  mooActive
                    ? 'bg-[#BE185D] text-white border-[#BE185D] scale-105'
                    : 'bg-[#FDF2F8] text-[#9D174D] border-[#FBCFE8] hover:bg-[#FCE7F3]'
                }`}
                title="Moo at slow writers!"
              >
                <Volume2 className="w-3.5 h-3.5" />
                {mooActive ? 'MOOOO!' : 'MOO!'}
              </button>
            </div>
          }
          footer={
            !sync.isGuest ? (
              <>
                <PrimaryButton
                  tone="coral"
                  size="lg"
                  className="flex-1"
                  trailingIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => {
                    setStep(1);
                    playClick(soundEnabled);
                  }}
                >
                  Score This Round
                </PrimaryButton>
                <SecondaryButton
                  size="lg"
                  trailingIcon={<ChevronRight className="w-4 h-4" />}
                  onClick={nextQuestion}
                >
                  Next
                </SecondaryButton>
                {index > 0 && (
                  <SecondaryButton
                    size="sm"
                    variant="ghost"
                    icon={<ChevronLeft className="w-4 h-4" />}
                    onClick={prevQuestion}
                    aria-label="Previous question"
                  >
                    Prev
                  </SecondaryButton>
                )}
              </>
            ) : undefined
          }
        >
          <div className="whiteboard-frame rounded-2xl px-5 py-9 sm:py-12 text-center">
            {mooActive && (
              <div className="mb-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDF2F8] border border-[#F472B6] text-[#9D174D] text-xs font-extrabold uppercase tracking-wider">
                Hurry up — MOOO!
              </div>
            )}
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#1F2430] leading-tight break-words">
              {displayQuestion ? displayQuestion.prompt : 'Waiting for Host question…'}
            </h2>
          </div>

          {/* Active Pink Cow Notice ONLY when held (no giant empty card!) */}
          {displayPlayMode === 'classic' && displayPinkHolderName && (
            <div className="mt-3 rounded-xl bg-[#FDF2F8] border border-[#FBCFE8] px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#9D174D]">
                🐄 <strong>{displayPinkHolderName}</strong> holds the Pink Cow
              </span>
              {!sync.isGuest && (
                <button
                  type="button"
                  onClick={() => setPinkCowHolderId(null)}
                  className="font-bold text-[#9D174D] underline"
                >
                  Clear
                </button>
              )}
            </div>
          )}
        </StageCard>
      )}

      {/* ==================== STEP 2: SCORE HERD & PINK COW ==================== */}
      {!sync.isGuest && step === 1 && (
        displayPlayMode === 'coop' ? (
          <StageCard
            title={`Resolve Round ${displayCoopRoundNum} of ${COOP_TOTAL_ROUNDS}`}
            hint="Flip whiteboards and tap the herd outcome."
            accentColor="#047857"
            padding="compact"
          >
            {!displayCoopFinished ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleResolveCoopRound('unanimous')}
                  className="w-full rounded-xl p-3.5 text-left bg-[#047857] hover:bg-[#065F46] text-white transition flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-display text-base font-extrabold">Unanimous Match!</div>
                    <div className="text-xs text-emerald-50">Everyone wrote the same answer</div>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-white text-[#065F46] text-xs font-extrabold">
                    +2 pts
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleResolveCoopRound('majority')}
                  className="w-full rounded-xl p-3.5 text-left bg-[#1D4ED8] hover:bg-[#1E40AF] text-white transition flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-display text-base font-extrabold">Clean Majority</div>
                    <div className="text-xs text-blue-50">Clear majority, zero lone stragglers</div>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-white text-[#1E40AF] text-xs font-extrabold">
                    +1 pt
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleResolveCoopRound('split')}
                  className="w-full rounded-xl p-3.5 text-left bg-[#475569] hover:bg-[#334155] text-white transition flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-display text-base font-extrabold">Split Herd (Tie)</div>
                    <div className="text-xs text-slate-100">Tied majority, zero lone stragglers</div>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-white text-[#334155] text-xs font-extrabold">
                    0 pts
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleResolveCoopRound('straggler')}
                  className="w-full rounded-xl p-3.5 text-left bg-[#BE123C] hover:bg-[#9F1239] text-white transition flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-display text-base font-extrabold">Pink Cow Straggler</div>
                    <div className="text-xs text-rose-50">Someone stranded alone (+1 Strike)</div>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-white text-[#9F1239] text-xs font-extrabold">
                    +1 🐄
                  </span>
                </button>
              </div>
            ) : (
              <PrimaryButton fullWidth tone="coral" onClick={resetCoopGame}>
                Start New 10-Round Run
              </PrimaryButton>
            )}
          </StageCard>
        ) : (
          <StageCard
            title={`Score Round ${displayRound}`}
            hint="Tap +1 for the majority group, and assign the Pink Cow to any lone odd-one-out."
            accentColor="#E11D48"
            padding="compact"
            footer={
              <PrimaryButton
                fullWidth
                size="lg"
                tone="coral"
                trailingIcon={<ChevronRight className="w-4 h-4" />}
                onClick={nextQuestion}
              >
                Next Question (Round {displayRound + 1})
              </PrimaryButton>
            }
          >
            {players.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D3C9B8] bg-[#FAF7F2] p-5 text-center space-y-2.5">
                <Users className="w-6 h-6 text-[#525B6E] mx-auto" />
                <p className="text-sm font-bold text-[#1F2430]">Add players to track Cows</p>
                <PrimaryButton size="sm" tone="coral" onClick={openScorekeeper}>
                  Add Players in Scoreboard
                </PrimaryButton>
              </div>
            ) : (
              <div className="space-y-2">
                {sortedPlayers.map((p) => {
                  const color = getMarkerColor(p.colorId);
                  const hasPinkCow = effectivePinkCowId === p.id;
                  const wonThisRound = displayAwarded.includes(p.id);
                  return (
                    <div
                      key={p.id}
                      className={`rounded-xl p-2.5 border-2 flex items-center justify-between gap-2 ${
                        hasPinkCow
                          ? 'bg-[#FDF2F8] border-[#F472B6]'
                          : wonThisRound
                            ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                            : 'bg-[#FAF7F2] border-[#EDE7DC]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: color.hex }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#1F2430] truncate">{p.name}</div>
                          <div className="text-[11px] font-bold text-[#525B6E] tabular-nums">
                            {p.score}/{displayWinTarget} Cows {hasPinkCow ? '· 🐄 Pink Cow' : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => togglePinkCow(p.id)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                            hasPinkCow
                              ? 'bg-[#DB2777] text-white border-[#DB2777]'
                              : 'bg-white text-[#9D174D] border-[#FBCFE8]'
                          }`}
                        >
                          🐄
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleMajorityAward(p.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                            wonThisRound
                              ? 'bg-white text-[#065F46] border border-[#059669]'
                              : 'bg-[#047857] text-white hover:bg-[#065F46]'
                          }`}
                        >
                          {wonThisRound ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                          {wonThisRound ? '+1' : '+1 Herd'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </StageCard>
        )
      )}

      {/* Collapsed Standings / Co-op Round Log */}
      {displayPlayMode === 'coop' ? (
        displayCoopHistory.length > 0 && (
          <CollapsiblePanel
            title="Round History"
            badge={`${displayCoopHistory.length}/${COOP_TOTAL_ROUNDS}`}
            icon={<ShieldCheck className="w-4 h-4" />}
          >
            <div className="space-y-2">
              {!sync.isGuest && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleUndoCoopRound}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#BE123C] hover:underline"
                  >
                    <Undo2 className="w-3 h-3" />
                    Undo Last
                  </button>
                </div>
              )}
              {displayCoopHistory.map((item) => (
                <div
                  key={item.round}
                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                >
                  <span className="truncate font-semibold text-[#1F2430]">
                    <strong className="text-[#BE123C]">R{item.round}</strong> {item.prompt}
                  </span>
                  <span className="shrink-0 font-extrabold text-[#1F2430]">
                    {item.outcome === 'unanimous'
                      ? '+2'
                      : item.outcome === 'majority'
                        ? '+1'
                        : item.outcome === 'split'
                          ? '0 (Tie)'
                          : '🐄'}
                  </span>
                </div>
              ))}
            </div>
          </CollapsiblePanel>
        )
      ) : (
        players.length > 0 && (
          <CollapsiblePanel
            title="Standings"
            badge={`to ${displayWinTarget}`}
            icon={<Trophy className="w-4 h-4" />}
          >
            <div className="space-y-1.5">
              {sortedPlayers.map((p) => {
                const color = getMarkerColor(p.colorId);
                const hasPinkCow = effectivePinkCowId === p.id;
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] text-xs font-bold"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="text-[#1F2430] truncate">{p.name}</span>
                      {hasPinkCow && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-[#DB2777] text-white">
                          🐄
                        </span>
                      )}
                    </span>
                    <span className="tabular-nums text-[#1F2430]">
                      {p.score}/{displayWinTarget}
                    </span>
                  </div>
                );
              })}
            </div>
          </CollapsiblePanel>
        )
      )}
    </div>
  );
};

export default HerdMentalityCompanion;
