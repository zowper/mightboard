import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Flame,
  Info,
  RotateCcw,
  SkipForward,
  Sparkles,
  Undo2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick } from '../../utils/audio';
import {
  JUST_ONE_CARDS,
  getJustOneRank,
  type JustOneCard,
} from '../data/just-one';

const DECK_SIZE = 13;

type CardOutcome = 'won' | 'passed' | 'wrong';

interface RoundLogEntry {
  roundNumber: number;
  word: string;
  selectedNumber: number;
  outcome: CardOutcome;
  burnedExtraCard: boolean;
  lostWonCardPenalty: boolean;
  guesserName?: string;
}

interface GameSnapshot {
  score: number;
  cardsRemaining: number;
  passedCount: number;
  wrongCount: number;
  burnedCount: number;
  cardCursor: number;
  guesserIndex: number;
  selectedNum: number;
  history: RoundLogEntry[];
  slots: Array<'won' | 'passed' | 'wrong' | 'burned' | 'upcoming'>;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createInitialSlots(): Array<'won' | 'passed' | 'wrong' | 'burned' | 'upcoming'> {
  return Array.from({ length: DECK_SIZE }, () => 'upcoming');
}

const JustOneCompanion: React.FC<GameCompanionProps> = ({
  players,
  soundEnabled,
}) => {
  const [masterDeck, setMasterDeck] = useState<JustOneCard[]>(() =>
    shuffleArray(JUST_ONE_CARDS)
  );
  const [cardCursor, setCardCursor] = useState(0);
  const [selectedNum, setSelectedNum] = useState<number>(1);
  const [guesserIndex, setGuesserIndex] = useState(0);
  const [curtainMode, setCurtainMode] = useState<'tap' | 'hold'>('tap');

  const [score, setScore] = useState(0);
  const [cardsRemaining, setCardsRemaining] = useState(DECK_SIZE);
  const [passedCount, setPassedCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [burnedCount, setBurnedCount] = useState(0);
  const [history, setHistory] = useState<RoundLogEntry[]>([]);
  const [slots, setSlots] = useState<
    Array<'won' | 'passed' | 'wrong' | 'burned' | 'upcoming'>
  >(() => createInitialSlots());
  const [undoStack, setUndoStack] = useState<GameSnapshot[]>([]);

  const currentCard = masterDeck[cardCursor % masterDeck.length];
  const activeWord = currentCard.words[selectedNum - 1];
  const gameFinished = cardsRemaining <= 0;
  const activeGuesser =
    players.length > 0 ? players[guesserIndex % players.length] : null;
  const isSmallGroupVariant = players.length >= 3 && players.length <= 4;

  const rank = useMemo(() => getJustOneRank(score), [score]);

  const currentSlotIndex = useMemo(
    () => slots.findIndex((s) => s === 'upcoming'),
    [slots]
  );

  const pushSnapshot = () => {
    setUndoStack((prev) => [
      ...prev,
      {
        score,
        cardsRemaining,
        passedCount,
        wrongCount,
        burnedCount,
        cardCursor,
        guesserIndex,
        selectedNum,
        history: [...history],
        slots: [...slots],
      },
    ]);
  };

  const advanceCursor = (current: number): number => {
    const next = current + 1;
    if (next >= masterDeck.length) {
      setMasterDeck(shuffleArray(JUST_ONE_CARDS));
      return 0;
    }
    return next;
  };

  const resolveRound = (outcome: CardOutcome) => {
    if (gameFinished) return;
    pushSnapshot();

    const nextSlots = [...slots];
    const firstOpen = nextSlots.findIndex((s) => s === 'upcoming');

    let nextScore = score;
    let nextRemaining = cardsRemaining;
    let nextPassed = passedCount;
    let nextWrong = wrongCount;
    let nextBurned = burnedCount;
    let burnedExtraCard = false;
    let lostWonCardPenalty = false;

    if (outcome === 'won') {
      nextScore += 1;
      nextRemaining = Math.max(0, nextRemaining - 1);
      if (firstOpen !== -1) nextSlots[firstOpen] = 'won';
      playChime(soundEnabled);
    } else if (outcome === 'passed') {
      nextPassed += 1;
      nextRemaining = Math.max(0, nextRemaining - 1);
      if (firstOpen !== -1) nextSlots[firstOpen] = 'passed';
      playClick(soundEnabled);
    } else {
      // Official Just One Wrong Guess Rule:
      // Discard this card AND discard 1 extra card from remaining deck.
      // If this was the final card (0 left in deck after discarding it), remove 1 previously won card!
      nextWrong += 1;
      if (firstOpen !== -1) nextSlots[firstOpen] = 'wrong';

      if (nextRemaining >= 2) {
        nextRemaining -= 2;
        nextBurned += 1;
        burnedExtraCard = true;
        // Mark the last upcoming card as burned
        const lastOpen = nextSlots.lastIndexOf('upcoming');
        if (lastOpen !== -1) nextSlots[lastOpen] = 'burned';
      } else {
        nextRemaining = 0;
        if (nextScore > 0) {
          nextScore -= 1;
          lostWonCardPenalty = true;
          const lastWon = nextSlots.lastIndexOf('won');
          if (lastWon !== -1) nextSlots[lastWon] = 'burned';
        }
      }
      playBuzzer(soundEnabled);
    }

    setScore(nextScore);
    setCardsRemaining(nextRemaining);
    setPassedCount(nextPassed);
    setWrongCount(nextWrong);
    setBurnedCount(nextBurned);
    setSlots(nextSlots);
    setHistory((prev) => [
      {
        roundNumber: prev.length + 1,
        word: activeWord,
        selectedNumber: selectedNum,
        outcome,
        burnedExtraCard,
        lostWonCardPenalty,
        guesserName: activeGuesser?.name,
      },
      ...prev,
    ]);

    setCardCursor((c) => advanceCursor(c));
    if (players.length > 0) {
      setGuesserIndex((g) => (g + 1) % players.length);
    }
  };

  const undoLastRound = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setScore(prev.score);
    setCardsRemaining(prev.cardsRemaining);
    setPassedCount(prev.passedCount);
    setWrongCount(prev.wrongCount);
    setBurnedCount(prev.burnedCount);
    setCardCursor(prev.cardCursor);
    setGuesserIndex(prev.guesserIndex);
    setSelectedNum(prev.selectedNum);
    setHistory(prev.history);
    setSlots(prev.slots);
    setUndoStack((stack) => stack.slice(0, -1));
    playClick(soundEnabled);
  };

  const startFreshDeck = () => {
    setScore(0);
    setCardsRemaining(DECK_SIZE);
    setPassedCount(0);
    setWrongCount(0);
    setBurnedCount(0);
    setHistory([]);
    setSlots(createInitialSlots());
    setUndoStack([]);
    setSelectedNum(1);
    setCardCursor((c) => advanceCursor(c));
    playChime(soundEnabled);
  };

  const swapCurrentCard = () => {
    setCardCursor((c) => advanceCursor(c));
    playClick(soundEnabled);
  };

  return (
    <div className="space-y-5">
      {/* 13-Card Co-op Deck Progress Tracker */}
      <div className="cardstock-card rounded-2xl overflow-hidden">
        <div className="h-2 w-full bg-[#D97706]" />
        <div className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div className="flex flex-wrap items-center gap-5">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Won Words
                </span>
                <div className="font-display text-3xl font-extrabold text-[#047857] tabular-nums leading-none mt-0.5">
                  {score}
                  <span className="text-base font-semibold text-[#6B7280]"> / {DECK_SIZE}</span>
                </div>
              </div>

              <div className="h-9 w-px bg-[#E5DFD3]" />

              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Deck Left
                </span>
                <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums leading-none mt-0.5">
                  {cardsRemaining}
                </div>
              </div>

              <div className="h-9 w-px bg-[#E5DFD3] hidden sm:block" />

              <div className="flex items-center gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] tabular-nums">
                  Skipped: {passedCount}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3] tabular-nums">
                  Wrong: {wrongCount}
                </span>
                {burnedCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] tabular-nums">
                    <Flame className="w-3 h-3" />
                    Burned: {burnedCount}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {undoStack.length > 0 && (
                <button
                  type="button"
                  onClick={undoLastRound}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Undo
                </button>
              )}
              <button
                type="button"
                onClick={startFreshDeck}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                New 13-Card Deck
              </button>
            </div>
          </div>

          {/* Visual 13-Card Slot Bar */}
          <div
            className="grid gap-1 sm:gap-1.5"
            style={{ gridTemplateColumns: 'repeat(13, minmax(0, 1fr))' }}
            aria-label="13-card co-op progress bar"
          >
            {slots.map((slot, idx) => {
              const isCurrent = !gameFinished && idx === currentSlotIndex;
              let slotClass = 'bg-[#FAF7F2] border-[#D3C9B8] text-[#6B7280]';
              let symbol = String(idx + 1);

              if (slot === 'won') {
                slotClass = 'bg-[#047857] border-[#047857] text-white';
                symbol = '✓';
              } else if (slot === 'passed') {
                slotClass = 'bg-[#FEF3C7] border-[#F59E0B] text-[#92400E]';
                symbol = '–';
              } else if (slot === 'wrong') {
                slotClass = 'bg-[#BE123C] border-[#BE123C] text-white';
                symbol = '✕';
              } else if (slot === 'burned') {
                slotClass = 'bg-[#FFE4E6] border-[#FDA4AF] text-[#9F1239]';
                symbol = '🔥';
              } else if (isCurrent) {
                slotClass =
                  'bg-[#FFFBEB] border-[#D97706] text-[#92400E] ring-2 ring-[#FDE68A]';
              }

              return (
                <div
                  key={`slot-${idx + 1}`}
                  title={`Card ${idx + 1}: ${slot}`}
                  className={`h-8 sm:h-9 rounded-lg border-2 flex items-center justify-center text-[11px] font-extrabold tabular-nums transition ${slotClass}`}
                >
                  {symbol}
                </div>
              );
            })}
          </div>

          {/* 3-4 Player Rule Reminder & Active Guesser */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            {activeGuesser ? (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3]">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: getMarkerColor(activeGuesser.colorId).hex }}
                />
                <span className="text-xs font-bold text-[#1F2430]">
                  Active Guesser: <span className="text-[#B45309]">{activeGuesser.name}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setGuesserIndex((g) => (g + 1) % players.length);
                    playClick(soundEnabled);
                  }}
                  className="ml-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#525B6E] hover:text-[#1F2430] underline"
                >
                  <UserCheck className="w-3 h-3" />
                  Switch
                </button>
              </div>
            ) : (
              <span className="text-xs text-[#525B6E]">
                Rotate the Active Guesser clockwise after every card.
              </span>
            )}

            {isSmallGroupVariant && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                <Info className="w-3.5 h-3.5" />
                3–4 Player Rule: Each clue-giver writes 2 clues!
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main Stage: Finished Rating OR Active Card Play */}
      {gameFinished ? (
        <div
          className="rounded-2xl border-2 p-6 sm:p-8 text-center"
          style={{
            backgroundColor: rank.badgeBg,
            borderColor: rank.borderHex,
          }}
        >
          <div className="w-14 h-14 rounded-2xl bg-white border border-[#E5DFD3] flex items-center justify-center mx-auto mb-3 shadow-xs">
            <Award className="w-7 h-7" style={{ color: rank.badgeText }} />
          </div>
          <span
            className="text-xs font-extrabold uppercase tracking-wider"
            style={{ color: rank.badgeText }}
          >
            13-Card Deck Complete
          </span>
          <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] mt-1 mb-2">
            {rank.title}
          </h3>
          <p className="text-sm text-[#525B6E] max-w-lg mx-auto mb-6">{rank.subtitle}</p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {undoStack.length > 0 && (
              <button
                type="button"
                onClick={undoLastRound}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-sm text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                <Undo2 className="w-4 h-4" />
                Undo Last Card
              </button>
            )}
            <button
              type="button"
              onClick={startFreshDeck}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-[#B45309] hover:bg-[#92400E] shadow-sm transition"
            >
              <Sparkles className="w-4 h-4" />
              Deal Fresh 13-Card Deck
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Step 1: Guesser Picks 1-5 */}
          <div className="cardstock-card rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                Step 1: {activeGuesser ? `${activeGuesser.name} picks` : 'Guesser picks'} a number (1–5) &amp; looks away
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={swapCurrentCard}
                  className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
                >
                  Skip to Different Card
                </button>
                <button
                  type="button"
                  onClick={() => setCurtainMode((m) => (m === 'tap' ? 'hold' : 'tap'))}
                  className="text-xs font-bold text-[#B45309] hover:underline"
                >
                  Curtain: {curtainMode === 'tap' ? 'Tap' : 'Hold'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((num) => {
                const active = selectedNum === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setSelectedNum(num);
                      playClick(soundEnabled);
                    }}
                    className={`py-3 rounded-xl font-display text-xl font-extrabold border-2 transition ${
                      active
                        ? 'bg-[#B45309] text-white border-[#B45309] shadow-xs'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FFFBEB] hover:border-[#F59E0B]'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: PrivacyCurtain for Clue-Givers */}
          <PrivacyCurtain
            mode={curtainMode}
            markerColorId="marigold"
            playerName="Clue-Givers"
            title={`Card #${DECK_SIZE - cardsRemaining + 1} • Mystery Word #${selectedNum}`}
            subtitle="Make sure the Guesser is NOT looking! Reveal the word, write 1 unique clue each, cancel duplicates, then hide."
            revealLabel={`Reveal Mystery Word #${selectedNum}`}
            doneLabel="Hide Word — Ready for Guesser"
            resetKey={`${cardCursor}-${selectedNum}`}
          >
            <div className="text-center py-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-widest bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                Mystery Word #{selectedNum}
              </span>
              <div className="font-display text-4xl sm:text-6xl font-extrabold text-[#1F2430] tracking-tight mt-3 mb-5">
                {activeWord}
              </div>

              {/* Classic 5-Word Card Reference Strip */}
              <div className="max-w-md mx-auto rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 text-left">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mb-2 text-center">
                  Full 5-Word Card (tap another if unknown)
                </p>
                <div className="space-y-1">
                  {currentCard.words.map((word, idx) => {
                    const num = idx + 1;
                    const isPicked = num === selectedNum;
                    return (
                      <button
                        key={`${currentCard.id}-${num}`}
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => {
                          setSelectedNum(num);
                          playClick(soundEnabled);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-sm font-bold transition ${
                          isPicked
                            ? 'bg-[#B45309] text-white'
                            : 'bg-white text-[#1F2430] hover:bg-[#FFFBEB] border border-[#EDE7DC]'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center text-xs font-extrabold ${
                            isPicked
                              ? 'bg-white/20 text-white'
                              : 'bg-[#F5EFE6] text-[#525B6E]'
                          }`}
                        >
                          {num}
                        </span>
                        <span>{word}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </PrivacyCurtain>

          {/* Step 3: Resolve Guess */}
          <div className="cardstock-card rounded-2xl p-4 sm:p-5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-3">
              Step 3: Record the Guesser&apos;s Result
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => resolveRound('won')}
                className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-xs transition"
              >
                <CheckCircle2 className="w-4 h-4" />
                Correct! (+1 Point)
              </button>

              <button
                type="button"
                onClick={() => resolveRound('passed')}
                className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-bold text-sm text-[#1F2430] bg-white border-2 border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                <SkipForward className="w-4 h-4 text-[#B45309]" />
                Skip / Pass (0 Pts)
              </button>

              <button
                type="button"
                onClick={() => resolveRound('wrong')}
                className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-xs transition"
              >
                <XCircle className="w-4 h-4" />
                {cardsRemaining === 1
                  ? 'Wrong (-1 Won Card)'
                  : 'Wrong (Burn Extra Card)'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Round History Log */}
      {history.length > 0 && (
        <div className="cardstock-card rounded-2xl p-5">
          <h4 className="font-display text-base font-bold text-[#1F2430] mb-3">
            Words Played This Deck ({history.length})
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {history.map((entry) => (
              <div
                key={`hist-${entry.roundNumber}`}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
              >
                <div className="min-w-0">
                  <span className="font-extrabold text-[#1F2430]">{entry.word}</span>
                  {entry.guesserName && (
                    <span className="text-[#525B6E] ml-1.5">({entry.guesserName})</span>
                  )}
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full font-extrabold shrink-0 ${
                    entry.outcome === 'won'
                      ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                      : entry.outcome === 'passed'
                        ? 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]'
                        : 'bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]'
                  }`}
                >
                  {entry.outcome === 'won'
                    ? '+1 Won'
                    : entry.outcome === 'passed'
                      ? 'Skipped'
                      : entry.burnedExtraCard
                        ? 'Wrong (-2)'
                        : entry.lostWonCardPenalty
                          ? 'Wrong (-1 Won)'
                          : 'Wrong'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default JustOneCompanion;
