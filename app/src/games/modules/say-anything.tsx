import type React from 'react';
import { useMemo, useState } from 'react';
import {
  Shuffle,
  Lock,
  Sparkles,
  Trophy,
  Check,
  Timer,
  ArrowRight,
  Heart,
  Crown,
  Eye,
  Coins,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { getMarkerColor } from '../../utils/colors';
import { playChime, playClick } from '../../utils/audio';
import {
  SAY_ANYTHING_PROMPTS,
  SAY_ANYTHING_VIBES,
  type SayAnythingPrompt,
  type SayAnythingVibe,
} from '../data/say-anything';

interface AnswerSlot {
  slotNumber: number;
  id: string;
  label: string;
  colorId: MarkerColorId;
  playerId: string | null;
}

function shufflePrompts<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const SLOT_COLORS: MarkerColorId[] = [
  'coral',
  'cobalt',
  'emerald',
  'marigold',
  'plum',
  'teal',
  'crimson',
  'indigo',
  'cyan',
  'lime',
  'magenta',
];

const SayAnythingModule: React.FC<GameCompanionProps> = ({
  players,
  awardPoints,
  openScorekeeper,
  openTimer,
  soundEnabled,
}) => {
  const [vibeFilter, setVibeFilter] = useState<'all' | SayAnythingVibe>('all');
  const [deck, setDeck] = useState<SayAnythingPrompt[]>(() =>
    shufflePrompts(SAY_ANYTHING_PROMPTS)
  );
  const [deckIdx, setDeckIdx] = useState(0);
  const [round, setRound] = useState(1);
  const [judgeIndex, setJudgeIndex] = useState(0);
  const [fallbackSlotCount, setFallbackSlotCount] = useState(5);

  // Select-O-Matic secret state
  const [curtainKey, setCurtainKey] = useState(0);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [pickNote, setPickNote] = useState('');
  const [pickLocked, setPickLocked] = useState(false);
  const [pickRevealed, setPickRevealed] = useState(false);

  // Betting chips on winning answer (0, 1, or 2 per non-Judge player)
  const [winningChips, setWinningChips] = useState<Record<string, 0 | 1 | 2>>({});
  const [roundScored, setRoundScored] = useState(false);

  const filteredDeck = useMemo(() => {
    if (vibeFilter === 'all') return deck;
    const subset = deck.filter((p) => p.vibe === vibeFilter);
    return subset.length > 0 ? subset : deck;
  }, [deck, vibeFilter]);

  const currentPrompt = filteredDeck[deckIdx % filteredDeck.length];
  const vibeMeta =
    SAY_ANYTHING_VIBES.find((v) => v.id === currentPrompt.vibe) ?? SAY_ANYTHING_VIBES[0];

  const judgePlayer = players.length > 0 ? players[judgeIndex % players.length] : null;
  const nonJudgePlayers = useMemo(
    () => (judgePlayer ? players.filter((p) => p.id !== judgePlayer.id) : players),
    [players, judgePlayer]
  );

  const slots: AnswerSlot[] = useMemo(() => {
    if (nonJudgePlayers.length >= 2) {
      return nonJudgePlayers.map((p, idx) => ({
        slotNumber: idx + 1,
        id: p.id,
        label: p.name,
        colorId: p.colorId,
        playerId: p.id,
      }));
    }
    return Array.from({ length: fallbackSlotCount }, (_, idx) => ({
      slotNumber: idx + 1,
      id: `slot-${idx + 1}`,
      label: `Answer #${idx + 1}`,
      colorId: SLOT_COLORS[idx % SLOT_COLORS.length],
      playerId: null,
    }));
  }, [nonJudgePlayers, fallbackSlotCount]);

  const chosenSlot = slots.find((s) => s.id === selectedSlotId) ?? null;

  const totalWinningChips = useMemo(
    () => Object.values(winningChips).reduce<number>((sum, n) => sum + n, 0),
    [winningChips]
  );
  const judgeBonus = Math.min(3, totalWinningChips);

  const resetRoundPick = () => {
    setSelectedSlotId(null);
    setPickNote('');
    setPickLocked(false);
    setPickRevealed(false);
    setWinningChips({});
    setRoundScored(false);
    setCurtainKey((k) => k + 1);
  };

  const nextPrompt = (advanceJudge = false) => {
    setDeckIdx((i) => i + 1);
    setRound((r) => r + 1);
    if (advanceJudge && players.length > 0) {
      setJudgeIndex((j) => (j + 1) % players.length);
    }
    resetRoundPick();
    playClick(soundEnabled);
  };

  const reshuffleDeck = () => {
    setDeck(shufflePrompts(SAY_ANYTHING_PROMPTS));
    setDeckIdx(0);
    resetRoundPick();
    playChime(soundEnabled);
  };

  const handleLockPick = () => {
    if (!selectedSlotId) return;
    setPickLocked(true);
    setPickRevealed(false);
    playChime(soundEnabled);
  };

  const handleRevealPick = () => {
    setPickRevealed(true);
    playChime(soundEnabled);
  };

  const setPlayerChips = (playerId: string, chips: 0 | 1 | 2) => {
    setWinningChips((prev) => ({ ...prev, [playerId]: chips }));
    playClick(soundEnabled);
  };

  const commitRoundScores = () => {
    if (roundScored || !chosenSlot) return;

    // +1 to Winning Author
    if (chosenSlot.playerId) {
      awardPoints(chosenSlot.playerId, 1, `Say Anything R${round}: Judge's Favorite`);
    }

    // +1 per winning chip placed by each non-Judge player
    nonJudgePlayers.forEach((p) => {
      const chips = winningChips[p.id] || 0;
      if (chips > 0) {
        awardPoints(
          p.id,
          chips,
          `Say Anything R${round}: ${chips} Winning Bet${chips > 1 ? 's' : ''}`
        );
      }
    });

    // +1 per winning chip for Judge, capped at 3 pts!
    if (judgePlayer && judgeBonus > 0) {
      awardPoints(judgePlayer.id, judgeBonus, `Say Anything R${round}: Judge Bonus (max 3)`);
    }

    setRoundScored(true);
    playChime(soundEnabled);
  };

  return (
    <div className="space-y-5">
      {/* Top Bar & Vibe Filters */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFF7ED] text-[#9A3412] border border-[#FED7AA]">
              Round {round}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
              Prompt {(deckIdx % filteredDeck.length) + 1} / {filteredDeck.length}
            </span>
            {judgePlayer && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                <Crown className="w-3.5 h-3.5" />
                Judge: {judgePlayer.name}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openTimer(45, true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Timer className="w-3.5 h-3.5 text-[#EA580C]" />
              45s Write Timer
            </button>
            <button
              type="button"
              onClick={reshuffleDeck}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle {SAY_ANYTHING_PROMPTS.length}
            </button>
          </div>
        </div>

        {/* Vibe Pills */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setVibeFilter('all');
              setDeckIdx(0);
              resetRoundPick();
              playClick(soundEnabled);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              vibeFilter === 'all'
                ? 'bg-[#1F2430] text-white border-[#1F2430]'
                : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
            }`}
          >
            All Prompts ({SAY_ANYTHING_PROMPTS.length})
          </button>
          {SAY_ANYTHING_VIBES.map((v) => {
            const active = vibeFilter === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setVibeFilter(v.id);
                  setDeckIdx(0);
                  resetRoundPick();
                  playClick(soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  active
                    ? 'bg-[#EA580C] text-white border-[#EA580C]'
                    : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                }`}
              >
                {v.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Prompt Card + Secret Select-O-Matic */}
        <div className="lg:col-span-7 space-y-5">
          {/* Giant Judge Prompt */}
          <div className="cardstock-card rounded-2xl p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2 mb-4">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                style={{
                  backgroundColor: vibeMeta.softBg,
                  color: vibeMeta.softText,
                  borderColor: vibeMeta.border,
                }}
              >
                <Heart className="w-3.5 h-3.5" />
                {vibeMeta.label}
              </span>
              <button
                type="button"
                onClick={() => nextPrompt(false)}
                className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
              >
                Skip Question
              </button>
            </div>

            <div className="whiteboard-frame rounded-2xl p-6 sm:p-9 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-[#6B7280] mb-3">
                {judgePlayer ? `${judgePlayer.name} asks the table:` : 'Judge reads aloud:'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] leading-snug">
                &ldquo;{currentPrompt.text}&rdquo;
              </h2>
            </div>

            <p className="mt-4 text-xs text-[#525B6E] text-center">
              Everyone else writes 1 answer on their whiteboard and sets it face-up in the center
              (no duplicate answers!).
            </p>
          </div>

          {/* Secret Select-O-Matic Stage */}
          {!pickLocked ? (
            <PrivacyCurtain
              mode="tap"
              playerName={judgePlayer?.name ?? 'Judge'}
              markerColorId={judgePlayer?.colorId ?? 'coral'}
              resetKey={curtainKey}
              title={
                judgePlayer
                  ? `Select-O-Matic: Hand to ${judgePlayer.name}`
                  : 'Select-O-Matic: Judge Eyes Only'
              }
              subtitle="After reading every whiteboard aloud, open this screen to secretly lock in your #1 favorite answer!"
              revealLabel="Open Secret Select-O-Matic"
              doneLabel={selectedSlotId ? 'Lock Secret Pick & Hide Screen' : 'Close Without Locking'}
              onDone={() => {
                if (selectedSlotId) handleLockPick();
              }}
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                    Tap Your Single Favorite Whiteboard
                  </p>
                  {nonJudgePlayers.length < 2 && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-[#525B6E]">Slots:</span>
                      <select
                        value={fallbackSlotCount}
                        onChange={(e) => setFallbackSlotCount(Number(e.target.value))}
                        className="px-2 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
                      >
                        {[3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => (
                          <option key={n} value={n}>
                            1–{n}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {slots.map((slot) => {
                    const active = selectedSlotId === slot.id;
                    const color = getMarkerColor(slot.colorId);
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => {
                          setSelectedSlotId(slot.id);
                          playClick(soundEnabled);
                        }}
                        className={`p-3 rounded-xl border-2 text-left transition flex items-center gap-2.5 ${
                          active
                            ? 'text-white shadow-sm'
                            : 'bg-[#FAF7F2] border-[#E5DFD3] text-[#1F2430] hover:bg-white'
                        }`}
                        style={
                          active
                            ? { backgroundColor: color.buttonBg, borderColor: color.buttonBg }
                            : undefined
                        }
                      >
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 ${
                            active
                              ? 'bg-white/20 text-white'
                              : 'bg-white text-[#1F2430] border border-[#D3C9B8]'
                          }`}
                        >
                          #{slot.slotNumber}
                        </span>
                        <span className="font-bold text-sm truncate">{slot.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mb-1">
                    Optional Short Answer Label (shown on reveal)
                  </label>
                  <input
                    type="text"
                    value={pickNote}
                    onChange={(e) => setPickNote(e.target.value)}
                    placeholder="e.g. Teleporting to the fridge..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                  />
                </div>
              </div>
            </PrivacyCurtain>
          ) : !pickRevealed ? (
            /* Locked Mystery Banner While Players Place 2 Bets */
            <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center border-2 border-[#EA580C] space-y-4">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center">
                <Lock className="w-7 h-7" />
              </div>
              <div>
                <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EA580C] text-white mb-2">
                  Select-O-Matic Locked!
                </span>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                  Place Your 2 Betting Chips!
                </h3>
                <p className="text-sm text-[#525B6E] max-w-md mx-auto mt-1">
                  Every player (except {judgePlayer?.name ?? 'the Judge'}) places{' '}
                  <strong>2 tokens</strong> on the whiteboard(s) they think the Judge picked — stack
                  both on one answer or split them across two!
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleRevealPick}
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-extrabold text-base text-white bg-[#047857] hover:bg-[#065F46] shadow-md transition"
                >
                  <Eye className="w-5 h-5" />
                  Reveal Judge&apos;s Pick!
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPickLocked(false);
                    setCurtainKey((k) => k + 1);
                  }}
                  className="px-4 py-3.5 rounded-xl font-bold text-xs text-[#525B6E] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                >
                  Change Pick
                </button>
              </div>
            </div>
          ) : (
            /* Revealed Favorite Celebration */
            <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center border-2 border-[#059669] bg-[#ECFDF5]/60 space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#047857] text-white">
                <Sparkles className="w-3.5 h-3.5" />
                {judgePlayer ? `${judgePlayer.name}'s Favorite Answer!` : "Judge's Favorite!"}
              </span>
              <div className="flex items-center justify-center gap-3 flex-wrap pt-1">
                <span className="px-3.5 py-1.5 rounded-xl bg-[#1F2430] text-white font-display text-2xl font-extrabold">
                  #{chosenSlot?.slotNumber}
                </span>
                <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                  {chosenSlot?.label}
                </h3>
              </div>
              {pickNote.trim() && (
                <p className="text-base font-bold text-[#065F46] italic">
                  &ldquo;{pickNote.trim()}&rdquo;
                </p>
              )}
              <p className="text-xs font-semibold text-[#525B6E] pt-1">
                Now tap how many winning betting chips each player placed on this answer →
              </p>
            </div>
          )}
        </div>

        {/* Right Sidebar: Judge Picker + Interactive Betting Tally & Scorer */}
        <div className="lg:col-span-5 cardstock-card rounded-2xl p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#1F2430]">
                Judge &amp; Betting Scorer
              </h3>
              <button
                type="button"
                onClick={openScorekeeper}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
              >
                <Trophy className="w-3.5 h-3.5" />
                Scoreboard
              </button>
            </div>

            {/* Judge Selector */}
            {players.length > 0 && (
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
                  Round {round} Judge
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {players.map((p, idx) => {
                    const active = idx === judgeIndex % players.length;
                    const c = getMarkerColor(p.colorId);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setJudgeIndex(idx);
                          resetRoundPick();
                          playClick(soundEnabled);
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                          active
                            ? 'text-white'
                            : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                        }`}
                        style={
                          active
                            ? { backgroundColor: c.buttonBg, borderColor: c.buttonBg }
                            : undefined
                        }
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: active ? '#FFFFFF' : c.hex }}
                        />
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Official Rules Mini Box */}
            <div className="rounded-xl bg-[#FFF7ED] border border-[#FED7AA] p-3 text-xs text-[#7C2D12] space-y-1">
              <p className="font-extrabold uppercase tracking-wider text-[11px] text-[#9A3412]">
                Say Anything Scoring
              </p>
              <p>• <strong>+1 pt</strong> — Author of the Judge&apos;s favorite answer</p>
              <p>• <strong>+1 pt per chip</strong> — Each winning bet placed on that answer (0–2)</p>
              <p>• <strong>Judge Bonus</strong> — +1 pt per chip on their favorite (<strong>max 3 pts</strong>)</p>
            </div>

            {/* Betting Chip Tally (after reveal) */}
            {players.length === 0 ? (
              <p className="text-xs text-[#525B6E]">
                Add players in the Scorekeeper drawer to track Judge rotations and auto-award
                winning bets + capped Judge bonuses!
              </p>
            ) : !pickRevealed ? (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 text-xs text-[#525B6E] text-center">
                <Coins className="w-6 h-6 text-[#D97706] mx-auto mb-1.5" />
                Lock and reveal the Judge&apos;s secret pick to tally winning chips &amp; award
                points automatically!
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  How Many Winning Chips Did Each Player Bet?
                </p>

                {nonJudgePlayers.map((p) => {
                  const chips = winningChips[p.id] || 0;
                  const isAuthor = chosenSlot?.playerId === p.id;
                  const color = getMarkerColor(p.colorId);
                  return (
                    <div
                      key={p.id}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                        isAuthor
                          ? 'bg-[#ECFDF5] border-[#059669]'
                          : 'bg-[#FAF7F2] border-[#E5DFD3]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: color.hex }}
                          />
                          <span className="text-sm font-bold text-[#1F2430] truncate">
                            {p.name}
                          </span>
                        </div>
                        {isAuthor && (
                          <span className="text-[10px] font-extrabold text-[#065F46] uppercase">
                            ★ Favorite Author (+1)
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {([0, 1, 2] as const).map((val) => (
                          <button
                            key={val}
                            type="button"
                            disabled={roundScored}
                            onClick={() => setPlayerChips(p.id, val)}
                            className={`w-9 h-8 rounded-lg text-xs font-extrabold border transition ${
                              chips === val
                                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                            }`}
                          >
                            {val === 0 ? '0' : `+${val}`}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}

                {judgePlayer && (
                  <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-[#92400E]">
                      Judge Bonus ({judgePlayer.name}, max 3)
                    </span>
                    <span className="font-extrabold text-sm text-[#B45309]">+{judgeBonus} pts</span>
                  </div>
                )}

                {!roundScored ? (
                  <button
                    type="button"
                    onClick={commitRoundScores}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                  >
                    <Check className="w-4 h-4" />
                    Award Round Points to Scorekeeper
                  </button>
                ) : (
                  <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3 text-xs font-bold text-[#065F46] flex items-center gap-2">
                    <Check className="w-4 h-4" />
                    Round {round} points added to the Scorekeeper!
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#E5DFD3]">
            <button
              type="button"
              onClick={() => nextPrompt(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] shadow-sm transition"
            >
              Next Round &amp; Rotate Judge
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SayAnythingModule;
