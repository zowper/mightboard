import { useState } from 'react';
import { RefreshCw, Shuffle, Timer, Trophy, Check } from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { getMarkerColor } from '../../utils/colors';
import { playChime, playClick } from '../../utils/audio';

const SAMPLE_PROMPTS = [
  '_____ CAKE',
  'HOT _____',
  '_____ HOUSE',
  'SNOW _____',
  '_____ PARTY',
  'SWEET _____',
  '_____ BOARD',
  'NIGHT _____',
  '_____ STAR',
  'PAPER _____',
  '_____ BREAK',
  'GOLD _____',
  '_____ ROOM',
  'DOUBLE _____',
  '_____ LINE',
  'CAMP _____',
];

export function DemoBlankSlate({
  players,
  awardPoints,
  openTimer,
  openScorekeeper,
  soundEnabled,
}: GameCompanionProps) {
  const [deck, setDeck] = useState<string[]>(() => [...SAMPLE_PROMPTS]);
  const [index, setIndex] = useState(0);
  const [round, setRound] = useState(1);
  const [awardedThisRound, setAwardedThisRound] = useState<Record<string, number>>({});

  const currentPrompt = deck[index % deck.length];

  const nextCue = () => {
    setIndex((i) => (i + 1) % deck.length);
    setRound((r) => r + 1);
    setAwardedThisRound({});
    playClick(soundEnabled);
  };

  const shuffleDeck = () => {
    const copy = [...deck];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setDeck(copy);
    setIndex(0);
    setAwardedThisRound({});
    playChime(soundEnabled);
  };

  const givePoints = (playerId: string, pts: number) => {
    awardPoints(playerId, pts, `Blank Slate R${round}`);
    setAwardedThisRound((prev) => ({ ...prev, [playerId]: (prev[playerId] || 0) + pts }));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Main Word Cue Card */}
      <div className="lg:col-span-7 cardstock-card rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2 mb-6">
          <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
            Round {round} • Word Cue
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openTimer(30, true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Timer className="w-3.5 h-3.5 text-[#2563EB]" />
              30s Timer
            </button>
            <button
              type="button"
              onClick={shuffleDeck}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle
            </button>
          </div>
        </div>

        <div className="whiteboard-frame rounded-2xl py-12 px-6 text-center my-2">
          <p className="text-xs font-bold uppercase tracking-widest text-[#6B7280] mb-3">
            Write 1 word on your whiteboard
          </p>
          <div className="font-display text-3xl sm:text-5xl font-extrabold text-[#1F2430] tracking-tight break-words">
            {currentPrompt}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#525B6E]">
            Exact pair = <strong className="text-[#1F2430]">+3 pts</strong> • 3+ match ={' '}
            <strong className="text-[#1F2430]">+1 pt</strong>
          </p>
          <button
            type="button"
            onClick={nextCue}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
          >
            <RefreshCw className="w-4 h-4" />
            Next Word Cue
          </button>
        </div>
      </div>

      {/* Quick Round Scoring Sidebar */}
      <div className="lg:col-span-5 cardstock-card rounded-2xl p-5 flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display text-lg font-bold text-[#1F2430]">
            Quick Round Scoring
          </h3>
          <button
            type="button"
            onClick={openScorekeeper}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
          >
            <Trophy className="w-3.5 h-3.5" />
            Full Board
          </button>
        </div>
        <p className="text-xs text-[#525B6E] mb-4">
          Tap +3 for exact pairs or +1 for group matches — updates the Scorekeeper live.
        </p>

        <div className="space-y-2.5 flex-1">
          {players.map((p) => {
            const color = getMarkerColor(p.colorId);
            const roundPts = awardedThisRound[p.id] || 0;
            return (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EDE7DC]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: color.hex }}
                  />
                  <span className="text-sm font-bold text-[#1F2430] truncate">{p.name}</span>
                  <span className="text-xs font-semibold text-[#525B6E] tabular-nums">
                    ({p.score})
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {roundPts > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#047857] mr-1">
                      <Check className="w-3 h-3" />+{roundPts}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => givePoints(p.id, 1)}
                    className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] transition"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => givePoints(p.id, 3)}
                    className="px-2.5 py-1 rounded-lg text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] transition"
                  >
                    +3
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
