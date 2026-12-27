import { useState } from 'react';
import { CheckCircle2, XCircle, SkipForward, RotateCcw } from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { playChime, playClick } from '../../utils/audio';

const SAMPLE_CARDS: string[][] = [
  ['Lighthouse', 'Cinnamon', 'Submarine', 'Origami', 'Volcano'],
  ['Snowglobe', 'Saxophone', 'Compass', 'Cactus', 'Telescope'],
  ['Hammock', 'Avalanche', 'Pretzel', 'Chameleon', 'Fireworks'],
  ['Backpack', 'Constellation', 'Flamingo', 'Pancake', 'Pyramid'],
  ['Trampoline', 'Espresso', 'Glacier', 'Boomerang', 'Library'],
];

export function DemoJustOne({ soundEnabled }: GameCompanionProps) {
  const [cardIdx, setCardIdx] = useState(0);
  const [selectedNum, setSelectedNum] = useState<number>(1);
  const [cardsRemaining, setCardsRemaining] = useState(13);
  const [score, setScore] = useState(0);

  const cardWords = SAMPLE_CARDS[cardIdx % SAMPLE_CARDS.length];
  const activeWord = cardWords[selectedNum - 1];
  const gameFinished = cardsRemaining <= 0;

  const resolveCard = (outcome: 'correct' | 'pass' | 'wrong') => {
    if (outcome === 'correct') {
      setScore((s) => s + 1);
      setCardsRemaining((c) => Math.max(0, c - 1));
      playChime(soundEnabled);
    } else if (outcome === 'pass') {
      setCardsRemaining((c) => Math.max(0, c - 1));
      playClick(soundEnabled);
    } else {
      setCardsRemaining((c) => Math.max(0, c - 2));
      playClick(soundEnabled);
    }
    setCardIdx((i) => (i + 1) % SAMPLE_CARDS.length);
  };

  const resetDeck = () => {
    setCardsRemaining(13);
    setScore(0);
    setCardIdx((i) => (i + 1) % SAMPLE_CARDS.length);
    playClick(soundEnabled);
  };

  return (
    <div className="space-y-5">
      {/* Co-op Deck Progress Bar */}
      <div className="cardstock-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
              Co-op Score
            </span>
            <div className="font-display text-3xl font-extrabold text-[#047857] tabular-nums">
              {score} <span className="text-base text-[#6B7280] font-semibold">/ 13</span>
            </div>
          </div>
          <div className="h-10 w-px bg-[#E5DFD3]" />
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
              Cards Left
            </span>
            <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
              {cardsRemaining}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={resetDeck}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          New 13-Card Deck
        </button>
      </div>

      {gameFinished ? (
        <div className="cardstock-card rounded-2xl p-8 text-center">
          <h3 className="font-display text-3xl font-extrabold text-[#1F2430] mb-2">
            Deck Complete — {score} / 13!
          </h3>
          <p className="text-sm text-[#525B6E] mb-6">
            {score >= 11
              ? 'Incredible telepathy! Hall-of-fame Just One round.'
              : score >= 8
                ? 'Awesome teamwork! Great whiteboard clues.'
                : 'Fun warm-up! Ready to beat that score?'}
          </p>
          <button
            type="button"
            onClick={resetDeck}
            className="px-6 py-3 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] transition"
          >
            Play Again
          </button>
        </div>
      ) : (
        <>
          {/* Step 1: Guesser Picks 1-5 */}
          <div className="cardstock-card rounded-2xl p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#525B6E] mb-2.5">
              Step 1: Guesser picks a number (1–5), then turns away
            </p>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setSelectedNum(num)}
                  className={`flex-1 py-2.5 rounded-xl font-display text-lg font-extrabold border transition ${
                    selectedNum === num
                      ? 'bg-[#047857] text-white border-[#047857]'
                      : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          {/* Step 2: Privacy Curtain for Clue Givers */}
          <PrivacyCurtain
            mode="tap"
            markerColorId="emerald"
            title={`Mystery Word #${selectedNum}`}
            subtitle="Clue-givers only! Tap below to see the Mystery Word, write 1 unique clue on your whiteboard, then hide."
            revealLabel="Reveal Mystery Word"
            doneLabel="Hide Word (Ready for Guesser)"
            resetKey={`${cardIdx}-${selectedNum}`}
          >
            <div className="text-center py-4">
              <span className="text-xs font-bold uppercase tracking-widest text-[#047857]">
                Word #{selectedNum}
              </span>
              <div className="font-display text-3xl sm:text-5xl font-extrabold text-[#1F2430] mt-1 break-words">
                {activeWord}
              </div>
            </div>
          </PrivacyCurtain>

          {/* Step 3: Resolve Guess */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => resolveCard('correct')}
              className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-xs transition"
            >
              <CheckCircle2 className="w-4 h-4" />
              Correct! (+1 Card)
            </button>
            <button
              type="button"
              onClick={() => resolveCard('pass')}
              className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-bold text-sm text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <SkipForward className="w-4 h-4" />
              Pass (Discard 1)
            </button>
            <button
              type="button"
              onClick={() => resolveCard('wrong')}
              className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-xs transition"
            >
              <XCircle className="w-4 h-4" />
              Wrong (Lose 2 Cards)
            </button>
          </div>
        </>
      )}
    </div>
  );
}
