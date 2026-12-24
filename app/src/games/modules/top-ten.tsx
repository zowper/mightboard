import React, { useMemo, useState } from 'react';
import {
  Shuffle,
  RefreshCw,
  Eye,
  Users,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Trophy,
  ArrowRight,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import {
  TOP_TEN_SCENARIOS,
  type TopTenCategory,
  type TopTenScenario,
} from '../data/top-ten';
import { MARKER_COLORS } from '../../utils/colors';
import { playBuzzer, playChime, playClick } from '../../utils/audio';

function shuffle<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const CATEGORIES: ('All' | TopTenCategory)[] = [
  'All',
  'Everyday Chaos',
  'Wild Adventures',
  'Work & School',
  'Pop & Fantasy',
  'Food & Home',
  'Social Comedy',
];

function getIntensityStyle(num: number): { bg: string; border: string; text: string; label: string } {
  if (num <= 2) {
    return { bg: '#ECFDF5', border: '#059669', text: '#065F46', label: 'Very Mild (Green)' };
  }
  if (num <= 4) {
    return { bg: '#F0FDFA', border: '#0D9488', text: '#115E59', label: 'Low-Key' };
  }
  if (num <= 6) {
    return { bg: '#FFFBEB', border: '#D97706', text: '#92400E', label: 'Medium Spice' };
  }
  if (num <= 8) {
    return { bg: '#FFF7ED', border: '#EA580C', text: '#9A3412', label: 'Getting Wild!' };
  }
  return { bg: '#FFF1F2', border: '#E11D48', text: '#9F1239', label: 'Maximum Chaos (Red!)' };
}

interface DealtPlayer {
  slotIndex: number;
  name: string;
  secretNumber: number;
  viewed: boolean;
  revealedOrder: number | null; // 1-based order when Cap'n reveals them
  causedDip: boolean;
}

type DealerPhase = 'setup' | 'dealing' | 'ordering';

const MAX_ROUNDS = 5;

const TopTenCompanion: React.FC<GameCompanionProps> = ({
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  // Scenario Deck State
  const [selectedCategory, setSelectedCategory] = useState<'All' | TopTenCategory>('All');
  const [scenarioDeck, setScenarioDeck] = useState<TopTenScenario[]>(() =>
    shuffle(TOP_TEN_SCENARIOS)
  );
  const [scenarioIndex, setScenarioIndex] = useState(0);

  // 5-Round & Unicorn / Poop Token State
  const [playerCount, setPlayerCount] = useState<number>(() =>
    Math.min(9, Math.max(3, players.length >= 3 ? players.length : 5))
  );
  const [customNames, setCustomNames] = useState<string[]>(() => {
    const names: string[] = [];
    for (let i = 0; i < 9; i++) {
      names.push(players[i]?.name || `Player ${i + 1}`);
    }
    return names;
  });

  const maxTokens = Math.min(8, playerCount);
  const [round, setRound] = useState(1); // 1..5
  const [poopCount, setPoopCount] = useState(0); // 0..maxTokens
  const [gameCompleted, setGameCompleted] = useState(false);

  // Pass-the-Phone Secret Number Dealer State
  const [phase, setPhase] = useState<DealerPhase>('setup');
  const [dealtPlayers, setDealtPlayers] = useState<DealtPlayer[]>([]);
  const [currentDealSlot, setCurrentDealSlot] = useState(0);
  const [revealSequence, setRevealSequence] = useState<number[]>([]); // array of secretNumbers revealed in order
  const [allRevealed, setAllRevealed] = useState(false);
  const [dipAlert, setDipAlert] = useState<string | null>(null);

  const filteredScenarios = useMemo(() => {
    if (selectedCategory === 'All') return scenarioDeck;
    const subset = scenarioDeck.filter((s) => s.category === selectedCategory);
    return subset.length > 0 ? subset : scenarioDeck;
  }, [scenarioDeck, selectedCategory]);

  const currentScenario = filteredScenarios[scenarioIndex % filteredScenarios.length];

  const unicornCount = Math.max(0, maxTokens - poopCount);
  const isDefeat = poopCount >= maxTokens;

  const nextScenario = () => {
    setScenarioIndex((i) => (i + 1) % filteredScenarios.length);
    playClick(soundEnabled);
  };

  const shuffleScenarios = () => {
    setScenarioDeck(shuffle(TOP_TEN_SCENARIOS));
    setScenarioIndex(0);
    playChime(soundEnabled);
  };

  const dealSecretNumbers = () => {
    const numbers = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, playerCount);
    const dealt: DealtPlayer[] = numbers.map((num, idx) => ({
      slotIndex: idx,
      name: customNames[idx]?.trim() || `Player ${idx + 1}`,
      secretNumber: num,
      viewed: false,
      revealedOrder: null,
      causedDip: false,
    }));
    setDealtPlayers(dealt);
    setCurrentDealSlot(0);
    setRevealSequence([]);
    setAllRevealed(false);
    setDipAlert(null);
    setPhase('dealing');
    playChime(soundEnabled);
  };

  const handlePlayerDoneViewing = () => {
    setDealtPlayers((prev) =>
      prev.map((dp, idx) => (idx === currentDealSlot ? { ...dp, viewed: true } : dp))
    );
    playClick(soundEnabled);

    if (currentDealSlot + 1 < dealtPlayers.length) {
      setCurrentDealSlot((i) => i + 1);
    } else {
      setPhase('ordering');
      playChime(soundEnabled);
    }
  };

  const revealPlayerInOrder = (slotIndex: number) => {
    const target = dealtPlayers.find((p) => p.slotIndex === slotIndex);
    if (!target || target.revealedOrder !== null) return;

    const prevNumber = revealSequence.length > 0 ? revealSequence[revealSequence.length - 1] : null;
    const dipped = prevNumber !== null && target.secretNumber < prevNumber;
    const nextOrder = revealSequence.length + 1;

    setDealtPlayers((prev) =>
      prev.map((p) =>
        p.slotIndex === slotIndex
          ? { ...p, revealedOrder: nextOrder, causedDip: dipped }
          : p
      )
    );
    setRevealSequence((prev) => [...prev, target.secretNumber]);

    if (dipped) {
      setPoopCount((c) => Math.min(maxTokens, c + 1));
      setDipAlert(
        `Uh oh! ${target.name} was #${target.secretNumber} (lower than #${prevNumber}) — 1 Unicorn flipped to Poop!`
      );
      playBuzzer(soundEnabled);
    } else {
      setDipAlert(null);
      playChime(soundEnabled);
    }
  };

  const revealAllNumbersNow = () => {
    setAllRevealed(true);
    setPhase('ordering');
    playChime(soundEnabled);
  };

  const advanceToNextRound = () => {
    if (round >= MAX_ROUNDS) {
      setGameCompleted(true);
      playChime(soundEnabled);
      return;
    }
    setRound((r) => r + 1);
    setScenarioIndex((i) => (i + 1) % filteredScenarios.length);
    setPhase('setup');
    setDealtPlayers([]);
    setRevealSequence([]);
    setAllRevealed(false);
    setDipAlert(null);
    playClick(soundEnabled);
  };

  const resetFullGame = () => {
    setRound(1);
    setPoopCount(0);
    setGameCompleted(false);
    setPhase('setup');
    setDealtPlayers([]);
    setRevealSequence([]);
    setAllRevealed(false);
    setDipAlert(null);
    playChime(soundEnabled);
  };

  const getFinalRank = () => {
    if (isDefeat) {
      return {
        title: 'Total Flop… Warm-Up Round!',
        subtitle: 'Every Unicorn turned to Poop! Shake it off and deal a fresh 5-round run.',
        bg: '#FFF1F2',
        border: '#E11D48',
        text: '#9F1239',
      };
    }
    if (poopCount === 0) {
      return {
        title: '🦄 Legendary Top Ten Champions!',
        subtitle: 'Not a single Unicorn lost across all 5 rounds—pure comedic telepathy!',
        bg: '#ECFDF5',
        border: '#059669',
        text: '#065F46',
      };
    }
    if (unicornCount >= poopCount) {
      return {
        title: '✨ Certified Professionals!',
        subtitle: `${unicornCount} Unicorns survived vs. ${poopCount} Poop tokens. Brilliant team synergy!`,
        bg: '#FFFBEB',
        border: '#D97706',
        text: '#92400E',
      };
    }
    return {
      title: '👍 Respectable Survivors!',
      subtitle: `You made it through Round 5 with ${unicornCount} Unicorn${
        unicornCount === 1 ? '' : 's'
      } still standing!`,
      bg: '#EFF6FF',
      border: '#2563EB',
      text: '#1E40AF',
    };
  };

  const activeDealingPlayer = dealtPlayers[currentDealSlot];
  const allIndividuallyRevealed =
    dealtPlayers.length > 0 && dealtPlayers.every((p) => p.revealedOrder !== null);

  return (
    <div className="space-y-5">
      {/* Top 5-Round Progress & Unicorn / Poop Token Tracker */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
              Round {round} of {MAX_ROUNDS}
            </span>
            <span className="text-xs font-bold text-[#047857]">
              🦄 {unicornCount} Unicorns Left
            </span>
            <span className="text-xs font-bold text-[#9F1239]">
              💩 {poopCount} Poops
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Trophy className="w-3.5 h-3.5 text-[#D97706]" />
              Scores
            </button>
            <button
              type="button"
              onClick={resetFullGame}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset 5 Rounds
            </button>
          </div>
        </div>

        {/* Interactive Unicorn / Poop Token Row (Tap any token to flip manually too!) */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
              Unicorn / Poop Tokens (Auto-flips on dips, or tap any token to toggle)
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPoopCount((c) => Math.max(0, c - 1));
                  playChime(soundEnabled);
                }}
                disabled={poopCount <= 0}
                className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] disabled:opacity-40"
              >
                +1 🦄
              </button>
              <button
                type="button"
                onClick={() => {
                  setPoopCount((c) => Math.min(maxTokens, c + 1));
                  playBuzzer(soundEnabled);
                }}
                disabled={poopCount >= maxTokens}
                className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3] disabled:opacity-40"
              >
                Flip 💩
              </button>
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {Array.from({ length: maxTokens }, (_, idx) => {
              const isPoop = idx >= unicornCount;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    if (isPoop) {
                      setPoopCount((c) => Math.max(0, c - 1));
                      playChime(soundEnabled);
                    } else {
                      setPoopCount((c) => Math.min(maxTokens, c + 1));
                      playBuzzer(soundEnabled);
                    }
                  }}
                  className={`py-2.5 px-2 rounded-xl border-2 text-center transition active:scale-95 ${
                    isPoop
                      ? 'bg-[#FFF1F2] border-[#E11D48] text-[#9F1239]'
                      : 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                  }`}
                >
                  <div className="text-2xl leading-none">{isPoop ? '💩' : '🦄'}</div>
                  <div className="text-[10px] font-extrabold uppercase mt-1">
                    {isPoop ? 'Poop' : 'Unicorn'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* End-of-Game Victory / Defeat Rank Banner */}
      {(isDefeat || gameCompleted) && (
        <div
          className="rounded-2xl border-2 p-5 space-y-3"
          style={{
            backgroundColor: getFinalRank().bg,
            borderColor: getFinalRank().border,
            color: getFinalRank().text,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl font-extrabold">{getFinalRank().title}</h3>
              <p className="text-sm font-semibold mt-0.5">{getFinalRank().subtitle}</p>
            </div>
            <button
              type="button"
              onClick={resetFullGame}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D]"
            >
              Play New 5-Round Game
            </button>
          </div>

          {!isDefeat && players.length > 0 && (
            <div className="pt-2 border-t border-black/10 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold">Celebrate cooperative victory:</span>
              <button
                type="button"
                onClick={() => {
                  players.forEach((p) =>
                    awardPoints(p.id, unicornCount, `Top Ten Co-op Victory (${unicornCount} Unicorns)`)
                  );
                  playChime(soundEnabled);
                }}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#FAF7F2]"
              >
                Award +{unicornCount} pts to All Players
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Split: Left = Cap'n Scenario Card | Right = Pass-the-Phone Secret Number Dealer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT: Cap'n Scenario Card Stage */}
        <div className="lg:col-span-6 cardstock-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                <Sparkles className="w-3.5 h-3.5" />
                Cap&apos;n Scenario #{currentScenario.id} • {currentScenario.category}
              </span>
              <span className="text-xs font-semibold text-[#525B6E]">
                {TOP_TEN_SCENARIOS.length} scenarios
              </span>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setScenarioIndex(0);
                      playClick(soundEnabled);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                      active
                        ? 'bg-[#B45309] text-white border-[#B45309]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Giant Scenario Prompt Whiteboard */}
            <div className="whiteboard-frame rounded-2xl p-6 text-center">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#6B7280] mb-2">
                Cap&apos;n Reads Aloud
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] leading-snug">
                {currentScenario.prompt}
              </h2>

              {/* 1 (Green Mild) <-> 10 (Red Chaos) Anchors */}
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                <div className="rounded-xl p-3.5 bg-[#ECFDF5] border-2 border-[#059669]">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-6 h-6 rounded-full bg-[#047857] text-white text-xs font-extrabold flex items-center justify-center">
                      1
                    </span>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                      Green • Mildest
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#065F46]">{currentScenario.lowAnchor}</p>
                </div>

                <div className="rounded-xl p-3.5 bg-[#FFF1F2] border-2 border-[#E11D48]">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-6 h-6 rounded-full bg-[#BE123C] text-white text-xs font-extrabold flex items-center justify-center">
                      10
                    </span>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#9F1239]">
                      Red • Wildest Chaos
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#9F1239]">{currentScenario.highAnchor}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Scenario Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5DFD3]">
            <button
              type="button"
              onClick={shuffleScenarios}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle Deck
            </button>
            <button
              type="button"
              onClick={nextScenario}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#B45309] hover:bg-[#92400E] shadow-xs transition"
            >
              <RefreshCw className="w-4 h-4" />
              Next Cap&apos;n Scenario
            </button>
          </div>
        </div>

        {/* RIGHT: Pass-the-Phone Secret Number Dealer (3–9 Players) + Dramatic Reveal */}
        <div className="lg:col-span-6 space-y-5">
          {phase === 'setup' && (
            <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#1F2430] flex items-center gap-2">
                    <Users className="w-5 h-5 text-[#D97706]" />
                    Pass-the-Phone Secret Number Dealer
                  </h3>
                  <p className="text-xs text-[#525B6E]">
                    Deals unique shuffled numbers (1–10) privately to 3–9 players—no cards needed!
                  </p>
                </div>
              </div>

              {/* Player Count Selector (3..9) */}
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
                  Number of Players Receiving Secret Numbers (3–9)
                </p>
                <div className="grid grid-cols-7 gap-1.5">
                  {[3, 4, 5, 6, 7, 8, 9].map((cnt) => {
                    const active = playerCount === cnt;
                    return (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          setPlayerCount(cnt);
                          setPoopCount((p) => Math.min(Math.min(8, cnt), p));
                          playClick(soundEnabled);
                        }}
                        className={`py-2 rounded-xl text-sm font-extrabold border-2 transition ${
                          active
                            ? 'bg-[#B45309] text-white border-[#B45309]'
                            : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        {cnt}
                      </button>
                    );
                  })}
                </div>
                {playerCount === 9 && (
                  <p className="text-[11px] font-semibold text-[#92400E] mt-1.5">
                    Official 9+ rule: Cap&apos;n skips getting a number and ranks the other players!
                  </p>
                )}
              </div>

              {/* Editable Player Name Inputs (Strictly White Inputs!) */}
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
                  Player Names for Round {round}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Array.from({ length: playerCount }, (_, idx) => (
                    <input
                      key={idx}
                      type="text"
                      value={customNames[idx]}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomNames((prev) => prev.map((n, i) => (i === idx ? val : n)));
                      }}
                      placeholder={`Player ${idx + 1}`}
                      className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={dealSecretNumbers}
                className="w-full py-3.5 px-5 rounded-xl font-bold text-base text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition inline-flex items-center justify-center gap-2"
              >
                <Shuffle className="w-5 h-5" />
                Deal Unique Secret Numbers (1–10)
              </button>
            </div>
          )}

          {phase === 'dealing' && activeDealingPlayer && (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Passing Phone: {currentDealSlot + 1} of {dealtPlayers.length}
                </span>
                <button
                  type="button"
                  onClick={() => setPhase('ordering')}
                  className="text-xs font-bold text-[#1D4ED8] hover:underline"
                >
                  Skip to Cap&apos;n Ordering →
                </button>
              </div>

              <PrivacyCurtain
                mode="tap"
                playerName={activeDealingPlayer.name}
                markerColorId={MARKER_COLORS[currentDealSlot % MARKER_COLORS.length].id}
                title={`Pass Phone to ${activeDealingPlayer.name}`}
                subtitle="Tap below to privately peek at your unique intensity number (1–10)."
                revealLabel={`Reveal ${activeDealingPlayer.name}'s Number`}
                doneLabel={
                  currentDealSlot + 1 < dealtPlayers.length
                    ? `Hide & Pass to ${dealtPlayers[currentDealSlot + 1].name}`
                    : 'Hide & Start Cap’n Ordering!'
                }
                onDone={handlePlayerDoneViewing}
                resetKey={`${round}-${currentDealSlot}`}
              >
                {(() => {
                  const style = getIntensityStyle(activeDealingPlayer.secretNumber);
                  return (
                    <div className="text-center space-y-3 py-2">
                      <span
                        className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                        style={{
                          backgroundColor: style.bg,
                          borderColor: style.border,
                          color: style.text,
                        }}
                      >
                        {style.label}
                      </span>

                      <div
                        className="mx-auto w-28 h-28 rounded-3xl border-4 flex items-center justify-center font-display text-6xl font-extrabold shadow-sm"
                        style={{
                          backgroundColor: style.bg,
                          borderColor: style.border,
                          color: style.text,
                        }}
                      >
                        {activeDealingPlayer.secretNumber}
                      </div>

                      <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 text-xs text-[#525B6E] space-y-1">
                        <p className="font-bold text-[#1F2430]">{currentScenario.prompt}</p>
                        <p>
                          <strong className="text-[#065F46]">1:</strong> {currentScenario.lowAnchor}{' '}
                          • <strong className="text-[#9F1239]">10:</strong>{' '}
                          {currentScenario.highAnchor}
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </PrivacyCurtain>
            </div>
          )}

          {phase === 'ordering' && (
            <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#1F2430]">
                    Cap&apos;n Dramatic Ordering Check
                  </h3>
                  <p className="text-xs text-[#525B6E]">
                    Tap players one-by-one from <strong>Lowest (1) → Highest (10)</strong>! Any dip
                    automatically flips a Unicorn to Poop.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={revealAllNumbersNow}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Reveal All Numbers
                </button>
              </div>

              {/* Dip Alert Banner */}
              {dipAlert && (
                <div className="rounded-xl bg-[#FFF1F2] border-2 border-[#E11D48] px-4 py-3 text-xs font-bold text-[#9F1239] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{dipAlert}</span>
                </div>
              )}

              {/* Revealed Order Trail */}
              {revealSequence.length > 0 && (
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-3.5 py-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mr-1">
                    Order:
                  </span>
                  {revealSequence.map((num, idx) => {
                    const prev = idx > 0 ? revealSequence[idx - 1] : null;
                    const dipped = prev !== null && num < prev;
                    return (
                      <span key={idx} className="inline-flex items-center gap-1">
                        {idx > 0 && <span className="text-[#9CA3AF] text-xs">→</span>}
                        <span
                          className={`px-2 py-0.5 rounded-lg text-xs font-extrabold border ${
                            dipped
                              ? 'bg-[#FFF1F2] text-[#9F1239] border-[#E11D48]'
                              : 'bg-[#ECFDF5] text-[#065F46] border-[#059669]'
                          }`}
                        >
                          {num}
                        </span>
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Player Cards Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {dealtPlayers.map((dp) => {
                  const shown = dp.revealedOrder !== null || allRevealed;
                  const style = getIntensityStyle(dp.secretNumber);

                  return (
                    <button
                      key={dp.slotIndex}
                      type="button"
                      disabled={dp.revealedOrder !== null}
                      onClick={() => revealPlayerInOrder(dp.slotIndex)}
                      className={`rounded-2xl p-3.5 border-2 text-center transition ${
                        shown
                          ? 'bg-white'
                          : 'bg-[#FAF7F2] border-dashed border-[#D3C9B8] hover:border-[#D97706] hover:bg-white'
                      }`}
                      style={
                        shown
                          ? {
                              borderColor: dp.causedDip ? '#E11D48' : style.border,
                              backgroundColor: style.bg,
                            }
                          : undefined
                      }
                    >
                      <div className="text-xs font-extrabold text-[#1F2430] truncate mb-1.5">
                        {dp.name}
                      </div>
                      {shown ? (
                        <div className="space-y-1">
                          <div
                            className="font-display text-4xl font-extrabold leading-none"
                            style={{ color: style.text }}
                          >
                            {dp.secretNumber}
                          </div>
                          {dp.revealedOrder !== null && (
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                dp.causedDip
                                  ? 'bg-[#BE123C] text-white'
                                  : 'bg-[#047857] text-white'
                              }`}
                            >
                              {dp.causedDip ? '💩 Dip!' : `#${dp.revealedOrder} Safe`}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="py-2">
                          <div className="font-display text-2xl font-extrabold text-[#9CA3AF]">
                            ?
                          </div>
                          <span className="text-[11px] font-bold text-[#525B6E]">
                            Tap to Reveal
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Round Finish / Next Round Controls */}
              <div className="pt-3 border-t border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setPhase('setup')}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                >
                  Change Players / Redeal
                </button>

                <button
                  type="button"
                  onClick={advanceToNextRound}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#047857] hover:bg-[#065F46] shadow-xs transition"
                >
                  {allIndividuallyRevealed || allRevealed ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                  {round >= MAX_ROUNDS
                    ? 'Finish Round 5 & See Rank'
                    : `Start Round ${round + 1}`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TopTenCompanion;
