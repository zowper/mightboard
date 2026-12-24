import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  SkipForward,
  CheckCircle2,
  XCircle,
  Eye,
  Trophy,
  RotateCcw,
  Sparkles,
  Clock,
  Play,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { TimerWidget } from '../../components/TimerWidget';
import {
  ALL_PICTIONARY_PROMPTS,
  PICTIONARY_CATEGORIES,
  PICTIONARY_CATEGORY_MAP,
  PICTIONARY_PROMPTS_BY_CATEGORY,
  type PictionaryCategoryId,
  type PictionaryPrompt,
} from '../data/pictionary';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';

function shuffle<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const TRACK_SQUARES: { index: number; label: string; category: PictionaryCategoryId }[] = [
  { index: 0, label: 'Start', category: 'AP' },
  { index: 1, label: 'P', category: 'P' },
  { index: 2, label: 'O', category: 'O' },
  { index: 3, label: 'A', category: 'A' },
  { index: 4, label: 'D', category: 'D' },
  { index: 5, label: 'AP', category: 'AP' },
  { index: 6, label: 'P', category: 'P' },
  { index: 7, label: 'O', category: 'O' },
  { index: 8, label: 'A', category: 'A' },
  { index: 9, label: 'D', category: 'D' },
  { index: 10, label: 'AP', category: 'AP' },
  { index: 11, label: 'Finish', category: 'AP' },
];

const PictionaryCompanion: React.FC<GameCompanionProps> = ({
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  // Per-category shuffled decks so prompts never repeat
  const [decks, setDecks] = useState<Record<PictionaryCategoryId, PictionaryPrompt[]>>(() => ({
    P: shuffle(PICTIONARY_PROMPTS_BY_CATEGORY.P),
    O: shuffle(PICTIONARY_PROMPTS_BY_CATEGORY.O),
    A: shuffle(PICTIONARY_PROMPTS_BY_CATEGORY.A),
    D: shuffle(PICTIONARY_PROMPTS_BY_CATEGORY.D),
    AP: shuffle(PICTIONARY_PROMPTS_BY_CATEGORY.AP),
  }));
  const [cursors, setCursors] = useState<Record<PictionaryCategoryId, number>>({
    P: 0,
    O: 0,
    A: 0,
    D: 0,
    AP: 1,
  });

  const [selectedCategory, setSelectedCategory] = useState<PictionaryCategoryId>('AP');
  const [currentPrompt, setCurrentPrompt] = useState<PictionaryPrompt>(() => decks.AP[0]);
  const [peekMode, setPeekMode] = useState<'hold' | 'tap'>('hold');
  const [curtainKey, setCurtainKey] = useState(0);
  const [revealedToTable, setRevealedToTable] = useState(false);

  // 5-second Preview Countdown
  const [previewSecs, setPreviewSecs] = useState<number | null>(null);
  const previewTimerRef = useRef<number | null>(null);

  // Category/Die Roller
  const [dieValue, setDieValue] = useState<number>(6);
  const [rollingDie, setRollingDie] = useState(false);
  const rollIntervalRef = useRef<number | null>(null);

  // Score & Round Tracking
  const [roundCount, setRoundCount] = useState(1);
  const [gotItStreak, setGotItStreak] = useState(0);
  const [recentResults, setRecentResults] = useState<
    { word: string; category: PictionaryCategoryId; hit: boolean }[]
  >([]);
  const [selectedAwardPlayerId, setSelectedAwardPlayerId] = useState<string>(
    () => players[0]?.id ?? ''
  );

  // Lightweight 2-Team Board Track (Sun vs. Cobalt)
  const [teamPositions, setTeamPositions] = useState<{ teamA: number; teamB: number }>({
    teamA: 0,
    teamB: 0,
  });

  useEffect(() => {
    if (players.length > 0 && !players.some((p) => p.id === selectedAwardPlayerId)) {
      setSelectedAwardPlayerId(players[0].id);
    }
  }, [players, selectedAwardPlayerId]);

  useEffect(() => {
    return () => {
      if (previewTimerRef.current !== null) window.clearInterval(previewTimerRef.current);
      if (rollIntervalRef.current !== null) window.clearInterval(rollIntervalRef.current);
    };
  }, []);

  const drawPromptFromCategory = (cat: PictionaryCategoryId) => {
    const catDeck = decks[cat];
    let idx = cursors[cat];

    if (idx >= catDeck.length) {
      const reshuffled = shuffle(PICTIONARY_PROMPTS_BY_CATEGORY[cat]);
      setDecks((prev) => ({ ...prev, [cat]: reshuffled }));
      setCursors((prev) => ({ ...prev, [cat]: 1 }));
      setCurrentPrompt(reshuffled[0]);
    } else {
      setCurrentPrompt(catDeck[idx]);
      setCursors((prev) => ({ ...prev, [cat]: idx + 1 }));
    }

    setSelectedCategory(cat);
    setRevealedToTable(false);
    setCurtainKey((k) => k + 1);
    playClick(soundEnabled);
  };

  const rollRandomCategoryAndDie = () => {
    if (rollingDie) return;
    setRollingDie(true);
    let ticks = 0;

    rollIntervalRef.current = window.setInterval(() => {
      ticks += 1;
      const randDie = Math.floor(Math.random() * 6) + 1;
      setDieValue(randDie);
      playTick(false, soundEnabled);

      if (ticks >= 9) {
        if (rollIntervalRef.current !== null) {
          window.clearInterval(rollIntervalRef.current);
          rollIntervalRef.current = null;
        }
        setRollingDie(false);
        const cats: PictionaryCategoryId[] = ['P', 'O', 'A', 'D', 'AP'];
        const picked = cats[Math.floor(Math.random() * cats.length)];
        drawPromptFromCategory(picked);
        playChime(soundEnabled);
      }
    }, 65);
  };

  const startFiveSecondPreview = () => {
    if (previewTimerRef.current !== null) {
      window.clearInterval(previewTimerRef.current);
    }
    setPreviewSecs(5);
    playTick(false, soundEnabled);

    previewTimerRef.current = window.setInterval(() => {
      setPreviewSecs((prev) => {
        if (prev === null || prev <= 1) {
          if (previewTimerRef.current !== null) {
            window.clearInterval(previewTimerRef.current);
            previewTimerRef.current = null;
          }
          playChime(soundEnabled);
          return null;
        }
        playTick(prev <= 2, soundEnabled);
        return prev - 1;
      });
    }, 1000);
  };

  const handleGotIt = () => {
    setRecentResults((prev) => [
      { word: currentPrompt.word, category: currentPrompt.category, hit: true },
      ...prev.slice(0, 7),
    ]);
    setGotItStreak((s) => s + 1);
    setRoundCount((r) => r + 1);

    if (selectedAwardPlayerId) {
      awardPoints(
        selectedAwardPlayerId,
        1,
        `Pictionary (${currentPrompt.category}: ${currentPrompt.word})`
      );
    }
    playChime(soundEnabled);
    drawPromptFromCategory(selectedCategory);
  };

  const handleMissed = () => {
    setRecentResults((prev) => [
      { word: currentPrompt.word, category: currentPrompt.category, hit: false },
      ...prev.slice(0, 7),
    ]);
    setGotItStreak(0);
    setRoundCount((r) => r + 1);
    playBuzzer(soundEnabled);
    setRevealedToTable(true);
  };

  const advanceTeamOnTrack = (team: 'teamA' | 'teamB', steps: number) => {
    setTeamPositions((prev) => {
      const nextPos = Math.min(TRACK_SQUARES.length - 1, Math.max(0, prev[team] + steps));
      const square = TRACK_SQUARES[nextPos];
      if (square) {
        drawPromptFromCategory(square.category);
      }
      return { ...prev, [team]: nextPos };
    });
    playChime(soundEnabled);
  };

  const catMeta = PICTIONARY_CATEGORY_MAP[currentPrompt.category];
  const totalUsed = useMemo(
    () => Object.values(cursors).reduce((sum, n) => sum + n, 0),
    [cursors]
  );

  return (
    <div className="space-y-5">
      {/* Category Selector & Random Roll Bar */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1F2430]">
              Choose Category or Roll Random
            </h2>
            <p className="text-xs text-[#525B6E]">
              {ALL_PICTIONARY_PROMPTS.length} curated drawing prompts ({totalUsed} drawn so far •
              Round {roundCount})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={rollRandomCategoryAndDie}
              disabled={rollingDie}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D] shadow-xs transition ${
                rollingDie ? 'animate-wobble' : ''
              }`}
            >
              <Dices className="w-4 h-4" />
              Roll Die ({dieValue}) &amp; Category
            </button>
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Trophy className="w-3.5 h-3.5 text-[#D97706]" />
              Scores
            </button>
          </div>
        </div>

        {/* 5 Color-Coded Category Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {PICTIONARY_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => drawPromptFromCategory(cat.id)}
                className="rounded-xl px-3 py-2.5 text-left border-2 transition"
                style={{
                  backgroundColor: active ? cat.buttonBg : cat.softBg,
                  color: active ? '#FFFFFF' : cat.softText,
                  borderColor: active ? cat.buttonBg : cat.borderHex,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-base font-extrabold">{cat.shortLabel}</span>
                  <span className="text-[10px] font-bold opacity-85">
                    {PICTIONARY_PROMPTS_BY_CATEGORY[cat.id].length}
                  </span>
                </div>
                <div className="text-[11px] font-bold truncate mt-0.5">{cat.name}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Left = Picturist PrivacyCurtain & Action Controls | Right = 60s TimerWidget */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-5">
          {/* Picturist Private Word Peek */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border"
                  style={{
                    backgroundColor: catMeta.softBg,
                    color: catMeta.softText,
                    borderColor: catMeta.borderHex,
                  }}
                >
                  {catMeta.shortLabel} • {catMeta.name}
                </span>
                {currentPrompt.allPlayTriangle && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                    <Play className="w-3 h-3 fill-current" />
                    ALL PLAY!
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPeekMode((m) => (m === 'hold' ? 'tap' : 'hold'))}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                >
                  Mode: {peekMode === 'hold' ? 'Hold to Peek' : 'Tap to Reveal'}
                </button>
                <button
                  type="button"
                  onClick={startFiveSecondPreview}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#FFF7ED] text-[#9A3412] border border-[#FED7AA] hover:bg-[#FFEDD5]"
                >
                  <Clock className="w-3.5 h-3.5" />
                  {previewSecs !== null ? `Preview: ${previewSecs}s` : '5s Preview'}
                </button>
              </div>
            </div>

            {revealedToTable ? (
              <div className="cardstock-card rounded-2xl p-6 text-center border-2 border-[#D3C9B8]">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-1">
                  Revealed Prompt ({catMeta.name})
                </p>
                <div className="font-display text-4xl font-extrabold text-[#1F2430] py-3">
                  {currentPrompt.word}
                </div>
                <button
                  type="button"
                  onClick={() => drawPromptFromCategory(selectedCategory)}
                  className="mt-3 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF]"
                >
                  <SkipForward className="w-4 h-4" />
                  Draw Next Prompt
                </button>
              </div>
            ) : (
              <PrivacyCurtain
                mode={peekMode}
                markerColorId={
                  currentPrompt.category === 'P'
                    ? 'marigold'
                    : currentPrompt.category === 'O'
                      ? 'cobalt'
                      : currentPrompt.category === 'D'
                        ? 'emerald'
                        : 'coral'
                }
                title="Picturist Eyes Only"
                subtitle="Remember: NO letters, NO numbers, NO talking, and NO gestures!"
                revealLabel={
                  peekMode === 'hold' ? 'Hold to Peek at Drawing Prompt' : 'Tap to Reveal Prompt'
                }
                doneLabel="Hide Prompt & Start Sketching"
                resetKey={curtainKey}
              >
                <div className="text-center py-3">
                  <span
                    className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider mb-3 border"
                    style={{
                      backgroundColor: catMeta.softBg,
                      color: catMeta.softText,
                      borderColor: catMeta.borderHex,
                    }}
                  >
                    {catMeta.name}
                    {currentPrompt.allPlayTriangle ? ' • ▶ ALL PLAY' : ''}
                  </span>
                  <div className="font-display text-4xl sm:text-5xl font-extrabold text-[#1F2430] tracking-tight">
                    {currentPrompt.word}
                  </div>
                </div>
              </PrivacyCurtain>
            )}
          </div>

          {/* Got It / Skip / Missed Controls + Quick AwardPoints */}
          <div className="cardstock-card rounded-2xl p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handleGotIt}
                className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-xs transition"
              >
                <CheckCircle2 className="w-5 h-5" />
                Got It! (+1 pt)
              </button>
              <button
                type="button"
                onClick={() => drawPromptFromCategory(selectedCategory)}
                className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-bold text-sm text-[#1F2430] bg-white border-2 border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                <SkipForward className="w-4 h-4" />
                Skip / New Word
              </button>
              <button
                type="button"
                onClick={handleMissed}
                className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-xs transition"
              >
                <XCircle className="w-5 h-5" />
                Missed / Reveal
              </button>
            </div>

            {/* Player Point Award Bar */}
            {players.length > 0 && (
              <div className="pt-3 border-t border-[#E5DFD3] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                    Award &ldquo;Got It!&rdquo; Point To:
                  </p>
                  {gotItStreak >= 2 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                      <Sparkles className="w-3 h-3" />
                      {gotItStreak}× Streak!
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {players.map((p) => {
                    const color = getMarkerColor(p.colorId);
                    const isSelected = p.id === selectedAwardPlayerId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedAwardPlayerId(p.id);
                          playClick(soundEnabled);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition ${
                          isSelected
                            ? 'bg-[#1F2430] text-white border-[#1F2430]'
                            : 'bg-white text-[#1F2430] border-[#E5DFD3] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: color.hex }}
                        />
                        {p.name} ({p.score})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Reveal to Table link */}
            {!revealedToTable && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setRevealedToTable(true)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#525B6E] hover:text-[#1F2430]"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Reveal word to whole table
                </button>
              </div>
            )}
          </div>

          {/* Virtual Mini Pictionary Board Track */}
          <div className="cardstock-card rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#1F2430]">
                  Mini Pictionary Track (Optional)
                </h3>
                <p className="text-xs text-[#525B6E]">
                  Advance by your die roll ({dieValue}) after guessing right!
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => advanceTeamOnTrack('teamA', dieValue)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-[#C2410C] hover:bg-[#9A3412]"
                >
                  Team A +{dieValue}
                </button>
                <button
                  type="button"
                  onClick={() => advanceTeamOnTrack('teamB', dieValue)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF]"
                >
                  Team B +{dieValue}
                </button>
                <button
                  type="button"
                  onClick={() => setTeamPositions({ teamA: 0, teamB: 0 })}
                  className="p-1.5 rounded-lg bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  title="Reset track"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
              {TRACK_SQUARES.map((sq) => {
                const sqCat = PICTIONARY_CATEGORY_MAP[sq.category];
                const hasA = teamPositions.teamA === sq.index;
                const hasB = teamPositions.teamB === sq.index;
                return (
                  <div
                    key={sq.index}
                    className="rounded-lg p-1.5 text-center border flex flex-col items-center justify-between min-h-[54px]"
                    style={{
                      backgroundColor: sqCat.softBg,
                      borderColor: sqCat.borderHex,
                      color: sqCat.softText,
                    }}
                  >
                    <span className="text-[10px] font-extrabold leading-tight">{sq.label}</span>
                    <div className="flex items-center gap-1 mt-1">
                      {hasA && (
                        <span
                          className="w-4 h-4 rounded-full bg-[#EA580C] text-white text-[9px] font-extrabold flex items-center justify-center shadow-xs"
                          title="Team A"
                        >
                          A
                        </span>
                      )}
                      {hasB && (
                        <span
                          className="w-4 h-4 rounded-full bg-[#2563EB] text-white text-[9px] font-extrabold flex items-center justify-center shadow-xs"
                          title="Team B"
                        >
                          B
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT: Embedded 60-Second TimerWidget + Recent Sketches */}
        <div className="lg:col-span-5 space-y-5">
          <TimerWidget
            initialSeconds={60}
            soundEnabled={soundEnabled}
            compact={false}
            label="60-Second Pictionary Timer"
          />

          {recentResults.length > 0 && (
            <div className="cardstock-card rounded-2xl p-5">
              <h3 className="font-display text-base font-bold text-[#1F2430] mb-2.5">
                Recent Rounds
              </h3>
              <div className="space-y-1.5">
                {recentResults.map((item, idx) => {
                  const meta = PICTIONARY_CATEGORY_MAP[item.category];
                  return (
                    <div
                      key={`${item.word}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] font-extrabold"
                          style={{
                            backgroundColor: meta.softBg,
                            color: meta.softText,
                            border: `1px solid ${meta.borderHex}`,
                          }}
                        >
                          {meta.shortLabel}
                        </span>
                        <span className="font-bold text-[#1F2430] truncate">{item.word}</span>
                      </div>
                      <span
                        className={`shrink-0 font-extrabold ${
                          item.hit ? 'text-[#047857]' : 'text-[#BE123C]'
                        }`}
                      >
                        {item.hit ? '✓ Guessed' : '✗ Missed'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PictionaryCompanion;
