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
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { TimerWidget } from '../../components/TimerWidget';
import {
  SCATTERGORIES_DIE_LETTERS,
  SCATTERGORIES_LISTS,
} from '../data/scattergories';
import { getMarkerColor } from '../../utils/colors';
import { playChime, playClick, playTick } from '../../utils/audio';

const ScattergoriesCompanion: React.FC<GameCompanionProps> = ({
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  // Official 20-sided Letter Die State
  const [currentLetter, setCurrentLetter] = useState<string>('S');
  const [usedLetters, setUsedLetters] = useState<string[]>(['S']);
  const [rolling, setRolling] = useState(false);
  const [avoidRepeats, setAvoidRepeats] = useState(true);
  const rollIntervalRef = useRef<number | null>(null);

  // 18 Category Lists State
  const [listIndex, setListIndex] = useState(0); // 0..17 (Lists 1..18)
  const [roundNumber, setRoundNumber] = useState<1 | 2 | 3>(1);

  // Embedded Timer Preset (3:00 Classic, 2:30 Fast, 2:00 Blitz)
  const [timerPresetSeconds, setTimerPresetSeconds] = useState<number>(180);
  const [timerMountKey, setTimerMountKey] = useState<number>(0);

  // Interactive Checkbox Tally per Round (12 categories)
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

  const currentList = SCATTERGORIES_LISTS[listIndex];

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
          available.length === 0 ? [finalLetter] : prev.includes(finalLetter) ? prev : [...prev, finalLetter]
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
    setTimerPresetSeconds(seconds);
    setTimerMountKey((k) => k + 1);
    playClick(soundEnabled);
  };

  return (
    <div className="space-y-5">
      {/* Top Pinned Hero: Giant 20-Sided Official Letter Die + Round & History */}
      <div className="cardstock-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-5">
          {/* Giant Animated 20-Sided Letter Die */}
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

          {/* Used Letters History Strip */}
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

      {/* Main Split: Left = 18 Category Lists + Interactive Checkbox Tally | Right = 2m/3m TimerWidget & Scorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT: Category List Card (Readable Across the Table!) */}
        <div className="lg:col-span-7 cardstock-card rounded-2xl p-5 sm:p-6 flex flex-col">
          {/* List Selector Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-[#E5DFD3]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setListIndex((i) => (i - 1 + SCATTERGORIES_LISTS.length) % SCATTERGORIES_LISTS.length);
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

          {/* Table-Readable 1–12 Numbered Category List with Interactive Checkboxes */}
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

        {/* RIGHT: Embedded 2-min / 3-min TimerWidget + Round Score Awarder */}
        <div className="lg:col-span-5 space-y-5">
          {/* Quick 3:00 / 2:30 / 2:00 Speed Mode Switcher */}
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

          <TimerWidget
            key={timerMountKey}
            initialSeconds={timerPresetSeconds}
            soundEnabled={soundEnabled}
            compact={false}
            label={`Round ${roundNumber} Scattergories Clock`}
          />

          {/* Interactive Round Tally -> Scorekeeper Integration */}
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
