import type React from 'react';
import { useMemo, useState } from 'react';
import {
  Shuffle,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Sparkles,
  Trophy,
  Check,
  Timer,
  ArrowRight,
  ListChecks,
  BookOpen,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { getMarkerColor } from '../../utils/colors';
import { playChime, playClick } from '../../utils/audio';
import {
  BALDERDASH_CATEGORIES,
  BALDERDASH_ITEMS,
  type BalderdashCategory,
  type BalderdashItem,
} from '../data/balderdash';

interface BluffEntry {
  id: string;
  authorId: string | null;
  authorName: string;
  text: string;
  isTruth?: boolean;
}

function shuffleItems<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const BalderdashModule: React.FC<GameCompanionProps> = ({
  players,
  awardPoints,
  openScorekeeper,
  openTimer,
  soundEnabled,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | BalderdashCategory>('all');
  const [deck, setDeck] = useState<BalderdashItem[]>(() => shuffleItems(BALDERDASH_ITEMS));
  const [deckIndex, setDeckIndex] = useState(0);
  const [round, setRound] = useState(1);
  const [dasherIndex, setDasherIndex] = useState(0);
  const [curtainKey, setCurtainKey] = useState(0);

  // Digital Bluff Mixer state
  const [showMixer, setShowMixer] = useState(true);
  const [bluffs, setBluffs] = useState<BluffEntry[]>([]);
  const [selectedAuthorId, setSelectedAuthorId] = useState<string>('');
  const [customAuthorName, setCustomAuthorName] = useState('');
  const [bluffInput, setBluffInput] = useState('');
  const [mixedOrder, setMixedOrder] = useState<BluffEntry[] | null>(null);
  const [truthRevealed, setTruthRevealed] = useState(false);

  // Quick round score tracking
  const [roundAwarded, setRoundAwarded] = useState<Record<string, number>>({});

  const filteredDeck = useMemo(() => {
    if (categoryFilter === 'all') return deck;
    const subset = deck.filter((item) => item.category === categoryFilter);
    return subset.length > 0 ? subset : deck;
  }, [deck, categoryFilter]);

  const currentItem = filteredDeck[deckIndex % filteredDeck.length];
  const categoryMeta =
    BALDERDASH_CATEGORIES.find((c) => c.id === currentItem.category) ??
    BALDERDASH_CATEGORIES[0];

  const dasher = players.length > 0 ? players[dasherIndex % players.length] : null;
  const nonDashers = useMemo(
    () => (dasher ? players.filter((p) => p.id !== dasher.id) : players),
    [players, dasher]
  );

  const resetRoundUI = () => {
    setBluffs([]);
    setBluffInput('');
    setCustomAuthorName('');
    setSelectedAuthorId('');
    setMixedOrder(null);
    setTruthRevealed(false);
    setRoundAwarded({});
    setCurtainKey((k) => k + 1);
  };

  const nextPrompt = (advanceDasher = false) => {
    setDeckIndex((i) => i + 1);
    setRound((r) => r + 1);
    if (advanceDasher && players.length > 0) {
      setDasherIndex((d) => (d + 1) % players.length);
    }
    resetRoundUI();
    playClick(soundEnabled);
  };

  const reshuffleDeck = () => {
    setDeck(shuffleItems(BALDERDASH_ITEMS));
    setDeckIndex(0);
    resetRoundUI();
    playChime(soundEnabled);
  };

  const addBluff = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = bluffInput.trim();
    if (!cleaned) return;

    const matchedPlayer = nonDashers.find((p) => p.id === selectedAuthorId);
    const authorName =
      matchedPlayer?.name ||
      customAuthorName.trim() ||
      `Player ${bluffs.length + 1}`;

    setBluffs((prev) => [
      ...prev,
      {
        id: `bluff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        authorId: matchedPlayer?.id ?? null,
        authorName,
        text: cleaned,
      },
    ]);
    setBluffInput('');
    setCustomAuthorName('');
    setSelectedAuthorId('');
    setMixedOrder(null);
    setTruthRevealed(false);
    playClick(soundEnabled);
  };

  const removeBluff = (id: string) => {
    setBluffs((prev) => prev.filter((b) => b.id !== id));
    setMixedOrder(null);
  };

  const mixWithTruth = () => {
    const truthEntry: BluffEntry = {
      id: 'real-truth',
      authorId: null,
      authorName: 'THE REAL TRUTH',
      text: currentItem.realAnswer,
      isTruth: true,
    };
    setMixedOrder(shuffleItems([...bluffs, truthEntry]));
    setTruthRevealed(false);
    playChime(soundEnabled);
  };

  const givePoints = (playerId: string, delta: number, label: string) => {
    awardPoints(playerId, delta, `Balderdash R${round}: ${label}`);
    setRoundAwarded((prev) => ({
      ...prev,
      [playerId]: (prev[playerId] || 0) + delta,
    }));
    playClick(soundEnabled);
  };

  return (
    <div className="space-y-5">
      {/* Category Selector & Controls */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
              Round {round}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
              Card {(deckIndex % filteredDeck.length) + 1} / {filteredDeck.length}
            </span>
            {dasher && (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                Dasher: {dasher.name}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openTimer(60, true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Timer className="w-3.5 h-3.5 text-[#D97706]" />
              60s Bluff Timer
            </button>
            <button
              type="button"
              onClick={reshuffleDeck}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle All {BALDERDASH_ITEMS.length}
            </button>
          </div>
        </div>

        {/* 5 Classic Categories */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('all');
              setDeckIndex(0);
              resetRoundUI();
              playClick(soundEnabled);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              categoryFilter === 'all'
                ? 'bg-[#1F2430] text-white border-[#1F2430]'
                : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
            }`}
          >
            All Categories ({BALDERDASH_ITEMS.length})
          </button>
          {BALDERDASH_CATEGORIES.map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat.id);
                  setDeckIndex(0);
                  resetRoundUI();
                  playClick(soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  active
                    ? 'text-white shadow-sm'
                    : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                }`}
                style={
                  active
                    ? { backgroundColor: cat.color, borderColor: cat.color }
                    : undefined
                }
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Prompt + Dasher Privacy Curtain */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-5">
          {/* Public Table Prompt Card */}
          <div className="cardstock-card rounded-2xl p-6 sm:p-7">
            <div className="flex items-center justify-between gap-2 mb-4">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                style={{
                  backgroundColor: categoryMeta.softBg,
                  color: categoryMeta.softText,
                  borderColor: categoryMeta.border,
                }}
              >
                <BookOpen className="w-3.5 h-3.5" />
                {categoryMeta.label}
              </span>
              <button
                type="button"
                onClick={() => nextPrompt(false)}
                className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
              >
                Skip Card
              </button>
            </div>

            <div className="whiteboard-frame rounded-2xl p-6 sm:p-8 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-[#6B7280] mb-2">
                {categoryMeta.promptLead}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] tracking-tight break-words">
                {currentItem.prompt}
              </h2>
              {currentItem.sublabel && (
                <p className="mt-2 text-sm font-semibold text-[#525B6E]">
                  {currentItem.sublabel}
                </p>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#525B6E]">
              <span>
                Everyone else invents a believable fake answer — then votes on whiteboards!
              </span>
              {truthRevealed && (
                <span className="inline-flex items-center gap-1 font-bold text-[#047857]">
                  <Check className="w-3.5 h-3.5" /> Truth Revealed
                </span>
              )}
            </div>
          </div>

          {/* Dasher Private Real Answer */}
          <PrivacyCurtain
            mode="hold"
            playerName={dasher?.name ?? 'Dasher'}
            markerColorId={dasher?.colorId ?? 'marigold'}
            resetKey={curtainKey}
            title="Dasher's Secret Real Answer"
            subtitle="Press and hold to privately verify the real truth (or check if a player accidentally guessed it!)."
            revealLabel="Hold to Peek at Real Answer"
          >
            <div className="space-y-2 text-center py-2">
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                Official Real Answer
              </span>
              <p className="font-display text-lg sm:text-xl font-bold text-[#1F2430] leading-snug">
                {currentItem.realAnswer}
              </p>
            </div>
          </PrivacyCurtain>

          {/* Optional Digital Bluff Mixer */}
          <div className="cardstock-card rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <ListChecks className="w-5 h-5 text-[#D97706]" />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#1F2430] leading-tight">
                    Digital Bluff Mixer (Optional)
                  </h3>
                  <p className="text-xs text-[#525B6E]">
                    Enter player bluffs so the app shuffles the Real Answer in anonymously!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMixer((s) => !s)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                {showMixer ? 'Hide Mixer' : 'Open Mixer'}
              </button>
            </div>

            {showMixer && (
              <div className="space-y-4">
                {!mixedOrder ? (
                  <>
                    <form onSubmit={addBluff} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        {nonDashers.length > 0 ? (
                          <div className="sm:col-span-4">
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mb-1">
                              Bluff Author
                            </label>
                            <select
                              value={selectedAuthorId}
                              onChange={(e) => setSelectedAuthorId(e.target.value)}
                              className="w-full px-3 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                            >
                              <option value="">Select player...</option>
                              {nonDashers.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <div className="sm:col-span-4">
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mb-1">
                              Author Name
                            </label>
                            <input
                              type="text"
                              value={customAuthorName}
                              onChange={(e) => setCustomAuthorName(e.target.value)}
                              placeholder={`Player ${bluffs.length + 1}`}
                              className="w-full px-3 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                            />
                          </div>
                        )}

                        <div className="sm:col-span-8">
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mb-1">
                            Fake Answer / Bluff
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={bluffInput}
                              onChange={(e) => setBluffInput(e.target.value)}
                              placeholder="Type a convincing fake answer..."
                              className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                            />
                            <button
                              type="submit"
                              className="inline-flex items-center gap-1 px-4 py-2.5 rounded-xl font-bold text-sm text-white bg-[#B45309] hover:bg-[#92400E] transition shrink-0"
                            >
                              <Plus className="w-4 h-4" />
                              Add
                            </button>
                          </div>
                        </div>
                      </div>
                    </form>

                    {/* Submitted Bluffs Queue */}
                    {bluffs.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-[#525B6E]">
                          Collected Bluffs ({bluffs.length}) — kept hidden once mixed:
                        </p>
                        <div className="space-y-1.5">
                          {bluffs.map((b) => (
                            <div
                              key={b.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] text-sm"
                            >
                              <div className="min-w-0">
                                <span className="font-bold text-[#1F2430]">{b.authorName}:</span>{' '}
                                <span className="text-[#525B6E]">{b.text}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeBluff(b.id)}
                                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#BE123C] hover:bg-white transition shrink-0"
                                aria-label="Remove bluff"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={mixWithTruth}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
                      >
                        <Shuffle className="w-4 h-4" />
                        {bluffs.length > 0
                          ? `Mix ${bluffs.length} Bluffs + Real Truth`
                          : 'Present Real Answer Solo'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTruthRevealed((v) => !v);
                          playClick(soundEnabled);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                      >
                        {truthRevealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        {truthRevealed ? 'Hide Public Truth' : 'Just Reveal Real Truth'}
                      </button>
                    </div>

                    {truthRevealed && (
                      <div className="rounded-xl bg-[#ECFDF5] border-2 border-[#059669] p-4">
                        <p className="text-xs font-extrabold uppercase tracking-wider text-[#065F46] mb-1">
                          The Real Truth!
                        </p>
                        <p className="text-base font-bold text-[#1F2430]">
                          {currentItem.realAnswer}
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  /* Randomized Read-Aloud Presenter */
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#525B6E]">
                        Read Aloud in Order (Uniform Font — Zero Giveaways!)
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setMixedOrder(null);
                          setTruthRevealed(false);
                        }}
                        className="text-xs font-bold text-[#1D4ED8] hover:underline"
                      >
                        Edit Bluffs
                      </button>
                    </div>

                    <div className="space-y-2">
                      {mixedOrder.map((entry, i) => {
                        const highlightTruth = truthRevealed && entry.isTruth;
                        return (
                          <div
                            key={entry.id}
                            className={`p-3.5 rounded-xl border-2 transition ${
                              highlightTruth
                                ? 'bg-[#ECFDF5] border-[#059669]'
                                : 'bg-white border-[#E5DFD3]'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <span
                                className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm font-extrabold shrink-0 ${
                                  highlightTruth
                                    ? 'bg-[#047857] text-white'
                                    : 'bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]'
                                }`}
                              >
                                {i + 1}
                              </span>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm sm:text-base font-semibold text-[#1F2430] leading-snug">
                                  {entry.text}
                                </p>
                                {truthRevealed && (
                                  <p
                                    className={`mt-1 text-xs font-extrabold uppercase tracking-wider ${
                                      entry.isTruth ? 'text-[#065F46]' : 'text-[#7C3AED]'
                                    }`}
                                  >
                                    {entry.isTruth
                                      ? '★ REAL OFFICIAL ANSWER'
                                      : `Bluff by ${entry.authorName}`}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setTruthRevealed((v) => !v);
                          playChime(soundEnabled);
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                      >
                        <Sparkles className="w-4 h-4" />
                        {truthRevealed ? 'Hide Truth & Authors' : 'Reveal Truth & Authors!'}
                      </button>
                      <button
                        type="button"
                        onClick={mixWithTruth}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl font-bold text-xs text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                        Re-Shuffle
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar: Dasher Selector + Balderdash Scoring Helper */}
        <div className="lg:col-span-5 space-y-5">
          {/* Scoring Guide & Interactive Scorer */}
          <div className="cardstock-card rounded-2xl p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  Round {round} Scoring Helper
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

              {/* Official Scoring Guide */}
              <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3 text-xs text-[#78350F] space-y-1 mb-4">
                <p className="font-extrabold text-[#92400E] uppercase tracking-wider text-[11px]">
                  Balderdash Scoring Guide
                </p>
                <p>
                  • <strong>+2 pts</strong> — Fooled a player into voting for your bluff (tap per
                  vote!)
                </p>
                <p>
                  • <strong>+2 pts</strong> — Correctly guessed the real truth
                </p>
                <p>
                  • <strong>+3 pts</strong> — Dasher bonus if <em>nobody</em> guessed the real truth
                </p>
                <p>
                  • <strong>+3 pts</strong> — Bonus if a player wrote the actual real answer
                </p>
              </div>

              {/* Dasher Rotation Picker */}
              {players.length > 0 && (
                <div className="mb-4">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
                    Current Dasher
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {players.map((p, idx) => {
                      const active = idx === dasherIndex % players.length;
                      const c = getMarkerColor(p.colorId);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setDasherIndex(idx);
                            setCurtainKey((k) => k + 1);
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

              {/* Per-Player Quick Award Buttons */}
              {players.length === 0 ? (
                <p className="text-xs text-[#525B6E]">
                  Open the Scorekeeper to add players and tap instant +2 / +3 Balderdash payouts!
                </p>
              ) : (
                <div className="space-y-2">
                  {players.map((p) => {
                    const isDasher = dasher?.id === p.id;
                    const color = getMarkerColor(p.colorId);
                    const earned = roundAwarded[p.id] || 0;
                    return (
                      <div
                        key={p.id}
                        className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                          isDasher
                            ? 'bg-[#EFF6FF] border-[#BFDBFE]'
                            : 'bg-[#FAF7F2] border-[#E5DFD3]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: color.hex }}
                          />
                          <span className="text-sm font-bold text-[#1F2430] truncate">
                            {p.name}
                          </span>
                          {isDasher && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-[#1D4ED8] text-white">
                              DASHER
                            </span>
                          )}
                          <span className="text-xs font-semibold text-[#525B6E] tabular-nums">
                            ({p.score})
                          </span>
                          {earned > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[#047857]">
                              <Check className="w-3 h-3" />+{earned}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {isDasher ? (
                            <button
                              type="button"
                              onClick={() => givePoints(p.id, 3, 'Stumped Table')}
                              className="px-2.5 py-1 rounded-lg text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition"
                            >
                              +3 Stumped All
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => givePoints(p.id, 2, 'Fooled a Player')}
                                className="px-2 py-1 rounded-lg text-xs font-bold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] transition"
                                title="Fooled another player (+2)"
                              >
                                +2 Fooled
                              </button>
                              <button
                                type="button"
                                onClick={() => givePoints(p.id, 2, 'Guessed Truth')}
                                className="px-2 py-1 rounded-lg text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] transition"
                                title="Guessed the real answer (+2)"
                              >
                                +2 Truth
                              </button>
                              <button
                                type="button"
                                onClick={() => givePoints(p.id, 3, 'Wrote Real Answer')}
                                className="px-2 py-1 rounded-lg text-xs font-bold text-white bg-[#B45309] hover:bg-[#92400E] transition"
                                title="Actually wrote the real answer (+3)"
                              >
                                +3
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#E5DFD3]">
              <button
                type="button"
                onClick={() => nextPrompt(true)}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] shadow-sm transition"
              >
                Next Round &amp; Rotate Dasher
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BalderdashModule;
