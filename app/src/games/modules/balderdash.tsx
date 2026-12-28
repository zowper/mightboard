import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Eye,
  Hand,
  ListChecks,
  Lock,
  Plus,
  RotateCcw,
  Send,
  Shuffle,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
  ConfirmButton,
  GameStepBar,
  GuestSyncCard,
  InlineTip,
  OptionsDisclosure,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  StageCard,
} from '../../components/GameFlow';
import { useGameSync } from '../../hooks/useGameSync';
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

interface PublicBluffOption {
  id: string;
  text: string;
  /** STRICTLY omitted until phase === 'revealed' */
  authorName?: string;
  isTruth?: boolean;
}

interface BalderdashPublicState {
  round: number;
  category: BalderdashCategory;
  prompt: string;
  sublabel?: string;
  dasherId: string | null;
  dasherName: string;
  phase: 'writing' | 'reading' | 'revealed';
  submittedMemberIds: string[];
  bluffCount: number;
  presentedOptions: PublicBluffOption[] | null;
  /** STRICTLY null until phase === 'revealed' */
  revealedRealAnswer: string | null;
  /** STRICTLY null until phase === 'revealed' */
  revealedFunNote: string | null;
}

interface BalderdashPrivateState {
  isDasher: boolean;
  /** ONLY sent to the Dasher! */
  realAnswer: string | null;
  mySubmittedBluff: string | null;
}

function shuffleItems<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const WIZARD_STEPS = ['Write Bluffs', 'Read & Vote', 'Reveal & Score'];

const BalderdashModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<BalderdashPublicState, BalderdashPrivateState>(game.id);

  const [categoryFilter, setCategoryFilter] = useState<'all' | BalderdashCategory>('all');
  const [deck, setDeck] = useState<BalderdashItem[]>(() => shuffleItems(BALDERDASH_ITEMS));
  const [deckIndex, setDeckIndex] = useState(0);
  const [round, setRound] = useState(1);
  const [dasherIndex, setDasherIndex] = useState(0);
  const [curtainKey, setCurtainKey] = useState(0);

  // Digital Bluff Mixer state
  const [bluffs, setBluffs] = useState<BluffEntry[]>([]);
  const [selectedAuthorId, setSelectedAuthorId] = useState<string>('');
  const [customAuthorName, setCustomAuthorName] = useState('');
  const [bluffInput, setBluffInput] = useState('');
  const [mixedOrder, setMixedOrder] = useState<BluffEntry[] | null>(null);
  const [truthRevealed, setTruthRevealed] = useState(false);

  // Guest local bluff submission input
  const [guestBluffDraft, setGuestBluffDraft] = useState('');
  const [guestSentNotice, setGuestSentNotice] = useState(false);

  // Quick round score tracking & inline Dasher hold-to-peek state
  const [roundAwarded, setRoundAwarded] = useState<Record<string, number>>({});
  const [dasherPeeking, setDasherPeeking] = useState(false);
  const [matchFinished, setMatchFinished] = useState(false);

  useEffect(() => {
    setDasherPeeking(false);
  }, [curtainKey]);

  useEffect(() => {
    if (!dasherPeeking) return;
    const lock = () => setDasherPeeking(false);
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        setDasherPeeking(false);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') setDasherPeeking(false);
    };
    window.addEventListener('pointerup', lock, true);
    window.addEventListener('pointercancel', lock, true);
    window.addEventListener('mouseup', lock, true);
    window.addEventListener('touchend', lock, true);
    window.addEventListener('touchcancel', lock, true);
    window.addEventListener('blur', lock);
    window.addEventListener('keyup', onKeyUp, true);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerup', lock, true);
      window.removeEventListener('pointercancel', lock, true);
      window.removeEventListener('mouseup', lock, true);
      window.removeEventListener('touchend', lock, true);
      window.removeEventListener('touchcancel', lock, true);
      window.removeEventListener('blur', lock);
      window.removeEventListener('keyup', onKeyUp, true);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [dasherPeeking]);

  const filteredDeck = useMemo(() => {
    if (categoryFilter === 'all') return deck;
    const subset = deck.filter((item) => item.category === categoryFilter);
    return subset.length > 0 ? subset : deck;
  }, [deck, categoryFilter]);

  const currentItem = filteredDeck[deckIndex % filteredDeck.length];
  const categoryMeta =
    BALDERDASH_CATEGORIES.find((c) => c.id === currentItem.category) ??
    BALDERDASH_CATEGORIES[0];

  const activeRoster = useMemo(() => {
    if (sync.isLiveRoom && sync.members.length > 0) {
      return sync.members.map((m) => ({
        id: m.id,
        name: m.name,
        colorId: m.colorId,
        score: players.find((p) => p.id === m.id)?.score ?? 0,
      }));
    }
    return players.map((p) => ({
      id: p.id,
      name: p.name,
      colorId: p.colorId,
      score: p.score,
    }));
  }, [sync.isLiveRoom, sync.members, players]);

  const dasher =
    activeRoster.length > 0 ? activeRoster[dasherIndex % activeRoster.length] : null;
  const nonDashers = useMemo(
    () => (dasher ? activeRoster.filter((p) => p.id !== dasher.id) : activeRoster),
    [activeRoster, dasher]
  );

  const resetRoundUI = () => {
    setBluffs([]);
    setBluffInput('');
    setCustomAuthorName('');
    setSelectedAuthorId('');
    setMixedOrder(null);
    setTruthRevealed(false);
    setDasherPeeking(false);
    setRoundAwarded({});
    setCurtainKey((k) => k + 1);
  };

  const nextPrompt = (advanceDasher = false) => {
    setDeckIndex((i) => i + 1);
    setRound((r) => r + 1);
    setMatchFinished(false);
    if (advanceDasher && activeRoster.length > 0) {
      setDasherIndex((d) => (d + 1) % activeRoster.length);
    }
    resetRoundUI();
    playClick(soundEnabled);
  };

  const resetMatch = () => {
    setDeck(shuffleItems(BALDERDASH_ITEMS));
    setDeckIndex(0);
    setRound(1);
    setDasherIndex(0);
    setMatchFinished(false);
    resetRoundUI();
    playChime(soundEnabled);
  };

  const reshuffleDeck = () => {
    setDeck(shuffleItems(BALDERDASH_ITEMS));
    setDeckIndex(0);
    resetRoundUI();
    playChime(soundEnabled);
  };

  const mixWithTruth = () => {
    if (bluffs.length === 0) return;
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

  // Host receives Guest bluff submissions & Guest Dasher actions
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (type === 'submit-bluff') {
        const text = ((payload as { text?: string } | undefined)?.text ?? '').trim();
        if (!text) return;
        setBluffs((prev) => {
          const withoutPrev = prev.filter((b) => b.authorId !== from.id);
          return [
            ...withoutPrev,
            {
              id: `bluff-${from.id}-${Date.now()}`,
              authorId: from.id,
              authorName: from.name,
              text,
            },
          ];
        });
        setMixedOrder(null);
        setTruthRevealed(false);
        playClick(soundEnabled);
      } else if (type === 'mix-bluffs' && from.id === dasher?.id) {
        mixWithTruth();
      } else if (type === 'reveal-truth' && from.id === dasher?.id) {
        setTruthRevealed(true);
        playChime(soundEnabled);
      }
    });
  });

  // Reset Guest local draft on new round
  const guestRoundKey = sync.publicState
    ? `${sync.publicState.round}-${sync.publicState.prompt}`
    : '';
  useEffect(() => {
    if (!sync.isGuest) return;
    setGuestBluffDraft('');
    setGuestSentNotice(false);
  }, [sync.isGuest, guestRoundKey]);

  // Host publishes Live Table state with STRICT ZERO-LEAK PRIVACY!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const currentPhase: 'writing' | 'reading' | 'revealed' = truthRevealed
      ? 'revealed'
      : mixedOrder
        ? 'reading'
        : 'writing';

    const presentedOptions: PublicBluffOption[] | null = mixedOrder
      ? mixedOrder.map((entry) =>
          truthRevealed
            ? {
                id: entry.id,
                text: entry.text,
                authorName: entry.authorName,
                isTruth: Boolean(entry.isTruth),
              }
            : {
                id: entry.id,
                text: entry.text,
              }
        )
      : null;

    const submittedMemberIds = bluffs
      .map((b) => b.authorId)
      .filter((id): id is string => Boolean(id));

    const publicState: BalderdashPublicState = {
      round,
      category: currentItem.category,
      prompt: currentItem.prompt,
      sublabel: currentItem.sublabel,
      dasherId: dasher?.id ?? null,
      dasherName: dasher?.name ?? 'Dasher',
      phase: currentPhase,
      submittedMemberIds,
      bluffCount: bluffs.length,
      presentedOptions,
      revealedRealAnswer: truthRevealed ? currentItem.realAnswer : null,
      revealedFunNote: truthRevealed ? (currentItem.funNote ?? null) : null,
    };

    const privateByMemberId: Record<string, BalderdashPrivateState> = {};
    sync.members.forEach((m) => {
      const isDasher = Boolean(dasher && m.id === dasher.id);
      const myBluff = bluffs.find((b) => b.authorId === m.id)?.text ?? null;
      privateByMemberId[m.id] = {
        isDasher,
        realAnswer: isDasher ? currentItem.realAnswer : null,
        mySubmittedBluff: myBluff,
      };
    });

    sync.publishState(publicState, privateByMemberId);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    round,
    currentItem,
    dasher?.id,
    dasher?.name,
    bluffs,
    mixedOrder,
    truthRevealed,
  ]);

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    const pub = sync.publicState;
    const priv = sync.myPrivate;

    if (!pub) {
      return <GuestSyncCard title="Syncing Balderdash…" />;
    }

    const catMeta =
      BALDERDASH_CATEGORIES.find((c) => c.id === pub.category) ?? BALDERDASH_CATEGORIES[0];
    const amDasher = Boolean(priv?.isDasher || (sync.me && pub.dasherId === sync.me.id));
    const guestStep = pub.phase === 'revealed' ? 2 : pub.phase === 'reading' ? 1 : 0;

    const handleGuestSubmitBluff = (e: React.FormEvent) => {
      e.preventDefault();
      const cleaned = guestBluffDraft.trim();
      if (!cleaned) return;
      sync.sendAction('submit-bluff', { text: cleaned });
      setGuestSentNotice(true);
      playClick(soundEnabled);
    };

    return (
      <div className="space-y-3">
        <GameStepBar
          steps={WIZARD_STEPS}
          currentStep={guestStep}
          accentColor={game.accentColor}
          rightSlot={
            <span className="text-xs font-bold text-[#525B6E]">
              Rd {pub.round} · {amDasher ? 'You (Dasher)' : pub.dasherName}
            </span>
          }
        />

        {/* Public Prompt */}
        <StageCard
          accentColor={catMeta.buttonBg}
          headerAction={
            <span className="text-xs font-bold text-[#525B6E]">
              {pub.bluffCount}/{Math.max(1, sync.members.length - 1)} bluffs
            </span>
          }
          eyebrow={catMeta.label}
        >
          <div className="whiteboard-frame rounded-xl p-5 text-center">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#6B7280] mb-1">
              {catMeta.promptLead}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] tracking-tight break-words">
              {pub.prompt}
            </h2>
            {pub.sublabel && (
              <p className="mt-1.5 text-sm font-semibold text-[#525B6E]">{pub.sublabel}</p>
            )}
          </div>
        </StageCard>

        {/* Guest Dasher Private Answer & Controls */}
        {amDasher && priv?.realAnswer && (
          <StageCard
            eyebrow="Dasher Eyes Only"
            title="Real Answer"
            hint="Dasher reads the prompt & bluffs aloud."
            accentColor="#D97706"
            footer={
              pub.phase === 'writing' ? (
                pub.bluffCount > 0 ? (
                  <PrimaryButton
                    fullWidth
                    tone="cobalt"
                    icon={<Shuffle className="w-4 h-4" />}
                    onClick={() => sync.sendAction('mix-bluffs')}
                  >
                    Mix {pub.bluffCount} Bluff{pub.bluffCount === 1 ? '' : 's'} + Real Truth
                  </PrimaryButton>
                ) : (
                  <div className="w-full space-y-2">
                    <PrimaryButton
                      fullWidth
                      tone="emerald"
                      icon={<Eye className="w-4 h-4" />}
                      onClick={() => sync.sendAction('reveal-truth')}
                    >
                      Reveal Real Answer (Whiteboard Mode)
                    </PrimaryButton>
                    <SecondaryButton
                      fullWidth
                      size="sm"
                      disabled
                      icon={<Shuffle className="w-3.5 h-3.5" />}
                    >
                      Mix &amp; Read Aloud (Waiting for 1+ Bluff)
                    </SecondaryButton>
                  </div>
                )
              ) : pub.phase === 'reading' ? (
                <PrimaryButton
                  fullWidth
                  tone="emerald"
                  icon={<Sparkles className="w-4 h-4" />}
                  onClick={() => sync.sendAction('reveal-truth')}
                >
                  Reveal Truth &amp; Authors
                </PrimaryButton>
              ) : undefined
            }
          >
            <p className="font-display text-lg font-bold text-[#1F2430] leading-snug">
              {priv.realAnswer}
            </p>
          </StageCard>
        )}

        {/* Non-Dasher Guest Bluff Input */}
        {!amDasher && pub.phase === 'writing' && (
          <StageCard title="Submit Your Fake Bluff">
            <form onSubmit={handleGuestSubmitBluff} className="space-y-2.5">
              <textarea
                rows={2}
                value={guestBluffDraft}
                onChange={(e) => {
                  setGuestBluffDraft(e.target.value);
                  setGuestSentNotice(false);
                }}
                placeholder="Write a believable fake answer…"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#D97706]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                {priv?.mySubmittedBluff ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#047857]">
                    <Check className="w-4 h-4" />
                    Sent: &ldquo;{priv.mySubmittedBluff}&rdquo;
                  </span>
                ) : guestSentNotice ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#047857]">
                    <Check className="w-4 h-4" />
                    Sent to Host
                  </span>
                ) : (
                  <span />
                )}
                <PrimaryButton
                  type="submit"
                  tone="amber"
                  size="sm"
                  disabled={!guestBluffDraft.trim()}
                  icon={<Send className="w-3.5 h-3.5" />}
                >
                  {priv?.mySubmittedBluff ? 'Update Bluff' : 'Send Bluff'}
                </PrimaryButton>
              </div>
            </form>
          </StageCard>
        )}

        {/* Shuffled Read-Aloud List */}
        {pub.presentedOptions && (
          <StageCard
            title={pub.phase === 'revealed' ? 'Truth & Authors Revealed' : 'Vote on Your Whiteboard'}
          >
            <div className="space-y-2">
              {pub.presentedOptions.map((opt, idx) => {
                const isTruth = pub.phase === 'revealed' && opt.isTruth;
                return (
                  <div
                    key={opt.id}
                    className={`p-3 rounded-xl border-2 ${
                      isTruth ? 'bg-[#ECFDF5] border-[#059669]' : 'bg-white border-[#E5DFD3]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm font-extrabold shrink-0 ${
                          isTruth
                            ? 'bg-[#047857] text-white'
                            : 'bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-[#1F2430] leading-snug break-words">
                          {opt.text}
                        </p>
                        {pub.phase === 'revealed' && opt.authorName && (
                          <p
                            className={`mt-1 text-xs font-extrabold uppercase tracking-wider ${
                              isTruth ? 'text-[#065F46]' : 'text-[#7C3AED]'
                            }`}
                          >
                            {isTruth ? '★ REAL ANSWER' : `Bluff by ${opt.authorName}`}
                          </p>
                        )}
                        {isTruth && pub.revealedFunNote && (
                          <p className="mt-1.5 text-xs font-medium text-[#065F46] leading-snug break-words">
                            {pub.revealedFunNote}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </StageCard>
        )}

        {pub.phase === 'revealed' && !pub.presentedOptions && pub.revealedRealAnswer && (
          <StageCard eyebrow="Real Answer" accentColor="#059669">
            <p className="font-display text-lg font-bold text-[#1F2430] break-words">
              {pub.revealedRealAnswer}
            </p>
            {pub.revealedFunNote && (
              <p className="mt-2 text-xs font-medium text-[#065F46] leading-snug break-words">
                {pub.revealedFunNote}
              </p>
            )}
          </StageCard>
        )}
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const addBluff = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = bluffInput.trim();
    if (!cleaned) return;

    const hostIsNotDasher =
      sync.isLiveRoom && Boolean(sync.me && dasher && dasher.id !== sync.me.id);

    const matchedPlayer = hostIsNotDasher
      ? activeRoster.find((p) => p.id === sync.me?.id)
      : nonDashers.find((p) => p.id === selectedAuthorId);

    const authorName =
      matchedPlayer?.name || customAuthorName.trim() || `Player ${bluffs.length + 1}`;

    setBluffs((prev) => {
      const filtered = matchedPlayer
        ? prev.filter((b) => b.authorId !== matchedPlayer.id)
        : prev;
      return [
        ...filtered,
        {
          id: `bluff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          authorId: matchedPlayer?.id ?? null,
          authorName,
          text: cleaned,
        },
      ];
    });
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

  const givePoints = (playerId: string, delta: number, label: string) => {
    awardPoints(playerId, delta, `Balderdash R${round}: ${label}`);
    setRoundAwarded((prev) => ({
      ...prev,
      [playerId]: (prev[playerId] || 0) + delta,
    }));
    playClick(soundEnabled);
  };

  const hostIsDasher =
    !sync.isLiveRoom || Boolean(sync.me && dasher && dasher.id === sync.me.id);
  const currentPhase: 'writing' | 'reading' | 'revealed' = truthRevealed
    ? 'revealed'
    : mixedOrder
      ? 'reading'
      : 'writing';
  const stepIndex = currentPhase === 'revealed' ? 2 : currentPhase === 'reading' ? 1 : 0;

  return (
    <div className="space-y-3">
      {/* 3-Step Wizard Header */}
      <GameStepBar
        steps={WIZARD_STEPS}
        currentStep={stepIndex}
        accentColor={game.accentColor}
        onBack={
          stepIndex === 1
            ? () => {
                setMixedOrder(null);
                setTruthRevealed(false);
              }
            : stepIndex === 2
              ? () => setTruthRevealed(false)
              : undefined
        }
        rightSlot={
          <span className="text-xs font-bold text-[#525B6E] tabular-nums">
            Rd {round} · {(deckIndex % filteredDeck.length) + 1}/{filteredDeck.length}
          </span>
        }
      />

      {/* Options Disclosure: Categories, Shuffle, Dasher Picker */}
      <OptionsDisclosure
        summary={[
          categoryFilter === 'all' ? 'All Categories' : categoryMeta.label,
          dasher ? `Dasher: ${dasher.name}` : '',
        ]}
      >
        <ChoicePills
          label="Category"
          value={categoryFilter}
          onChange={(next) => {
            setCategoryFilter(next);
            setDeckIndex(0);
            resetRoundUI();
            playClick(soundEnabled);
          }}
          accentColor={game.accentColor}
          size="sm"
          options={[
            { value: 'all', label: `All (${BALDERDASH_ITEMS.length})` },
            ...BALDERDASH_CATEGORIES.map((c) => ({
              value: c.id,
              label: `${c.label} (${BALDERDASH_ITEMS.filter((item) => item.category === c.id).length})`,
            })),
          ]}
        />

        {activeRoster.length > 0 && (
          <ChoicePills
            label="Current Dasher"
            value={dasher?.id ?? ''}
            onChange={(id) => {
              const idx = activeRoster.findIndex((p) => p.id === id);
              if (idx >= 0) {
                setDasherIndex(idx);
                setCurtainKey((k) => k + 1);
                playClick(soundEnabled);
              }
            }}
            accentColor={game.accentColor}
            size="sm"
            options={activeRoster.map((p) => ({ value: p.id, label: p.name }))}
          />
        )}

        <div>
          <ConfirmButton
            label={`Shuffle & Reset Deck (${BALDERDASH_ITEMS.length})`}
            confirmLabel="Confirm Deck Reset?"
            icon={<Shuffle className="w-3.5 h-3.5" />}
            onConfirm={reshuffleDeck}
          />
        </div>
      </OptionsDisclosure>

      {/* STEP 1: Prompt & Write Bluffs */}
      {currentPhase === 'writing' && (
        <>
          <StageCard
            accentColor={categoryMeta.buttonBg}
            padding="compact"
            eyebrow={
              <span className="inline-flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5" />
                {categoryMeta.label}
              </span>
            }
            headerAction={
              <SecondaryButton
                size="sm"
                variant="ghost"
                onClick={() => nextPrompt(false)}
              >
                Skip
              </SecondaryButton>
            }
            footer={
              bluffs.length > 0 ? (
                <div className="w-full space-y-2">
                  <PrimaryButton
                    tone="cobalt"
                    fullWidth
                    icon={<Shuffle className="w-4 h-4" />}
                    onClick={mixWithTruth}
                  >
                    Mix {bluffs.length} Bluff{bluffs.length === 1 ? '' : 's'} &amp; Read Aloud
                  </PrimaryButton>
                  {hostIsDasher ? (
                    <SecondaryButton
                      fullWidth
                      size="sm"
                      variant="outline"
                      icon={<Eye className="w-3.5 h-3.5" />}
                      onClick={() => {
                        setTruthRevealed(true);
                        playClick(soundEnabled);
                      }}
                    >
                      Reveal Real Answer (Whiteboard Mode)
                    </SecondaryButton>
                  ) : (
                    <ConfirmButton
                      fullWidth
                      size="sm"
                      label="Host Override: Reveal Answer"
                      confirmLabel="Confirm Reveal Real Answer"
                      icon={<Eye className="w-3.5 h-3.5" />}
                      onConfirm={() => {
                        setTruthRevealed(true);
                        playClick(soundEnabled);
                      }}
                    />
                  )}
                </div>
              ) : (
                <div className="w-full space-y-2">
                  {hostIsDasher ? (
                    <PrimaryButton
                      fullWidth
                      tone="emerald"
                      icon={<Eye className="w-4 h-4" />}
                      onClick={() => {
                        setTruthRevealed(true);
                        playClick(soundEnabled);
                      }}
                    >
                      Reveal Real Answer (Whiteboard)
                    </PrimaryButton>
                  ) : (
                    <ConfirmButton
                      fullWidth
                      size="md"
                      label="Host Override: Reveal Real Answer"
                      confirmLabel="Confirm Reveal Real Answer"
                      icon={<Eye className="w-4 h-4" />}
                      onConfirm={() => {
                        setTruthRevealed(true);
                        playClick(soundEnabled);
                      }}
                    />
                  )}
                  <SecondaryButton
                    fullWidth
                    size="sm"
                    variant="outline"
                    disabled
                    icon={<Shuffle className="w-3.5 h-3.5" />}
                  >
                    Mix &amp; Read Aloud (Add 1+ Bluff Below)
                  </SecondaryButton>
                </div>
              )
            }
          >
            <div className="whiteboard-frame rounded-xl p-3.5 sm:p-5 text-center">
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#6B7280] mb-1">
                {categoryMeta.promptLead}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#1F2430] tracking-tight break-words">
                {currentItem.prompt}
              </h2>
              {currentItem.sublabel && (
                <p className="mt-1 text-xs sm:text-sm font-semibold text-[#525B6E]">
                  {currentItem.sublabel}
                </p>
              )}
            </div>
          </StageCard>

          {/* Compact Dasher Hold-to-Peek (Fits cleanly above 844px on 390px mobile) */}
          {hostIsDasher ? (
            <div className="cardstock-card rounded-2xl overflow-hidden">
              <div
                className="h-1 w-full"
                style={{ backgroundColor: getMarkerColor(dasher?.colorId ?? 'marigold').hex }}
                aria-hidden="true"
              />
              <div className="p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-xs font-extrabold text-[#1F2430]">
                    Dasher: {dasher?.name ?? 'Dasher'}
                  </span>
                  <span className="text-[11px] font-semibold text-[#525B6E]">
                    Dasher reads the prompt &amp; bluffs aloud
                  </span>
                </div>

                {!dasherPeeking ? (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      setDasherPeeking(true);
                    }}
                    onPointerUp={() => setDasherPeeking(false)}
                    onPointerCancel={() => setDasherPeeking(false)}
                    onKeyDown={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault();
                        setDasherPeeking(true);
                      }
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                    className="w-full select-none touch-none inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-xl font-bold text-sm text-white shadow-xs transition active:scale-[0.985]"
                    style={{
                      backgroundColor: getMarkerColor(dasher?.colorId ?? 'marigold').buttonBg,
                    }}
                  >
                    <Hand className="w-4 h-4 shrink-0" />
                    <span>Hold to Peek Real Answer</span>
                  </button>
                ) : (
                  <div
                    className="rounded-xl border-2 border-[#059669] bg-[#ECFDF5] p-3 text-center space-y-1 select-none"
                    onPointerUp={() => setDasherPeeking(false)}
                    onPointerLeave={() => setDasherPeeking(false)}
                  >
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#047857] text-white">
                      Official Real Answer
                    </span>
                    <p className="font-display text-base font-bold text-[#1F2430] leading-snug">
                      {currentItem.realAnswer}
                    </p>
                    <p className="text-[11px] font-semibold text-[#525B6E]">
                      Release anywhere to lock
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <InlineTip tone="info" icon={<Lock className="w-4 h-4" />}>
              Dasher ({dasher?.name}) reads the prompt &amp; bluffs aloud — real answer sent privately to their phone.
            </InlineTip>
          )}

          {/* Collapsible Digital Bluff Mixer (auto-expanded in Live Room) */}
          <CollapsiblePanel
            title="Add Digital Bluffs"
            badge={bluffs.length > 0 ? `${bluffs.length}` : undefined}
            icon={<ListChecks className="w-4 h-4" />}
            defaultOpen={sync.isLiveRoom}
          >
            <div className="space-y-3">
              <form onSubmit={addBluff} className="space-y-2.5">
                {!hostIsDasher && sync.me ? (
                  <div className="text-xs font-bold text-[#525B6E]">
                    Submitting as <span className="text-[#1F2430]">{sync.me.name}</span>
                  </div>
                ) : nonDashers.length > 0 ? (
                  <select
                    value={selectedAuthorId}
                    onChange={(e) => setSelectedAuthorId(e.target.value)}
                    aria-label="Bluff Author"
                    className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                  >
                    <option value="">Select player…</option>
                    {nonDashers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={customAuthorName}
                    onChange={(e) => setCustomAuthorName(e.target.value)}
                    placeholder={`Author name (Player ${bluffs.length + 1})`}
                    className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                  />
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={bluffInput}
                    onChange={(e) => setBluffInput(e.target.value)}
                    placeholder="Type a convincing fake answer…"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                  />
                  <PrimaryButton type="submit" tone="amber" size="sm" icon={<Plus className="w-4 h-4" />}>
                    Add
                  </PrimaryButton>
                </div>
              </form>

              {bluffs.length > 0 && (
                <div className="space-y-1.5">
                  {bluffs.map((b) => {
                    const hideBluffText =
                      !sync.isLiveRoom ||
                      (!hostIsDasher && Boolean(sync.me) && b.authorId !== sync.me?.id);
                    return (
                      <div
                        key={b.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] text-sm"
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-bold text-[#1F2430]">{b.authorName}:</span>{' '}
                          <span className="text-[#525B6E]">
                            {hideBluffText ? 'Submitted ✓' : b.text}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeBluff(b.id)}
                          className="p-1 rounded-lg text-[#6B7280] hover:text-[#BE123C] transition shrink-0"
                          aria-label="Remove bluff"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </CollapsiblePanel>
        </>
      )}

      {/* STEP 2: Read Aloud & Vote */}
      {currentPhase === 'reading' && mixedOrder && (
        <StageCard
          eyebrow={currentItem.prompt}
          title="Read Aloud & Vote"
          accentColor={categoryMeta.buttonBg}
          headerAction={
            <SecondaryButton
              size="sm"
              variant="ghost"
              icon={<Shuffle className="w-3.5 h-3.5" />}
              onClick={mixWithTruth}
            >
              Re-Shuffle
            </SecondaryButton>
          }
          footer={
            <PrimaryButton
              fullWidth
              tone="emerald"
              size="lg"
              icon={<Sparkles className="w-5 h-5" />}
              onClick={() => {
                setTruthRevealed(true);
                playChime(soundEnabled);
              }}
            >
              Reveal Truth &amp; Authors
            </PrimaryButton>
          }
        >
          <div className="space-y-2">
            {mixedOrder.map((entry, i) => (
              <div
                key={entry.id}
                className="p-3.5 rounded-xl border-2 bg-white border-[#E5DFD3] flex items-start gap-3"
              >
                <span className="w-7 h-7 rounded-lg flex items-center justify-center text-sm font-extrabold shrink-0 bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]">
                  {i + 1}
                </span>
                <p className="text-sm sm:text-base font-semibold text-[#1F2430] leading-snug flex-1 min-w-0 break-words">
                  {entry.text}
                </p>
              </div>
            ))}
          </div>
        </StageCard>
      )}

      {/* STEP 3: Reveal & Score */}
      {currentPhase === 'revealed' && (() => {
        const twentyPtWinners = activeRoster
          .filter((p) => p.score >= 20)
          .sort((a, b) => b.score - a.score);
        const sortedLeaders = [...activeRoster].sort((a, b) => b.score - a.score);
        const topLeader = sortedLeaders[0];
        const showMatchComplete = twentyPtWinners.length > 0 || matchFinished;

        return (
          <>
            {showMatchComplete && (
              <RoundEndCard
                eyebrow={
                  twentyPtWinners.length > 0
                    ? '20-Point Match Complete'
                    : `Match Complete · ${round} Round${round === 1 ? '' : 's'}`
                }
                title={
                  twentyPtWinners.length > 0
                    ? `${twentyPtWinners.map((p) => p.name).join(' & ')} Wins Balderdash!`
                    : topLeader && topLeader.score > 0
                      ? `${topLeader.name} Leads with ${topLeader.score} pts!`
                      : 'Balderdash Match Complete!'
                }
                detail={
                  sortedLeaders.some((p) => p.score > 0)
                    ? sortedLeaders
                        .slice(0, 3)
                        .map((p) => `${p.name}: ${p.score} pts`)
                        .join(' · ')
                    : `Wrapped after ${round} round${round === 1 ? '' : 's'}.`
                }
                tone="emerald"
                icon={<Trophy className="w-5 h-5" />}
                primaryAction={{
                  label: 'Play New Match',
                  onClick: resetMatch,
                  icon: <RotateCcw className="w-4 h-4" />,
                }}
                secondaryAction={{
                  label: 'Keep Playing',
                  onClick: () => nextPrompt(true),
                  icon: <ArrowRight className="w-4 h-4" />,
                }}
              />
            )}

            <StageCard
              eyebrow={currentItem.prompt}
              title="Truth Revealed & Score"
              accentColor="#059669"
              footer={
                <div className="w-full flex flex-wrap items-center gap-2">
                  <PrimaryButton
                    tone="ink"
                    size="lg"
                    className="flex-1"
                    trailingIcon={<ArrowRight className="w-4 h-4" />}
                    onClick={() => nextPrompt(true)}
                  >
                    Next Round &amp; Rotate Dasher
                  </PrimaryButton>
                  {!showMatchComplete && (
                    <SecondaryButton
                      size="lg"
                      variant="warm"
                      icon={<Trophy className="w-4 h-4 text-[#B45309]" />}
                      onClick={() => {
                        setMatchFinished(true);
                        playChime(soundEnabled);
                      }}
                    >
                      Finish Match
                    </SecondaryButton>
                  )}
                </div>
              }
            >
            <div className="space-y-4">
              {mixedOrder ? (
                <div className="space-y-2">
                  {mixedOrder.map((entry, i) => (
                    <div
                      key={entry.id}
                      className={`p-3 rounded-xl border-2 flex items-start gap-2.5 ${
                        entry.isTruth
                          ? 'bg-[#ECFDF5] border-[#059669]'
                          : 'bg-[#FAF7F2] border-[#E5DFD3]'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm font-extrabold shrink-0 ${
                          entry.isTruth
                            ? 'bg-[#047857] text-white'
                            : 'bg-white text-[#1F2430] border border-[#D3C9B8]'
                        }`}
                      >
                        {i + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-[#1F2430] leading-snug break-words">
                          {entry.text}
                        </p>
                        <p
                          className={`mt-0.5 text-[11px] font-extrabold uppercase tracking-wider ${
                            entry.isTruth ? 'text-[#065F46]' : 'text-[#6D28D9]'
                          }`}
                        >
                          {entry.isTruth ? '★ REAL ANSWER' : `Bluff by ${entry.authorName}`}
                        </p>
                        {entry.isTruth && currentItem.funNote && (
                          <p className="mt-1.5 text-xs font-medium text-[#065F46] leading-snug break-words">
                            {currentItem.funNote}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl bg-[#ECFDF5] border-2 border-[#059669] p-4 text-center">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46] mb-1">
                    Official Real Answer
                  </p>
                  <p className="font-display text-lg font-bold text-[#1F2430] break-words">
                    {currentItem.realAnswer}
                  </p>
                  {currentItem.funNote && (
                    <p className="mt-2 text-xs font-medium text-[#065F46] leading-snug break-words">
                      {currentItem.funNote}
                    </p>
                  )}
                </div>
              )}

              {activeRoster.some((p) => p.score >= 20) && (
                <InlineTip tone="success" icon={<Trophy className="w-4 h-4" />}>
                  <strong>20-Point Winner:</strong>{' '}
                  {activeRoster
                    .filter((p) => p.score >= 20)
                    .sort((a, b) => b.score - a.score)
                    .map((p) => `${p.name} (${p.score})`)
                    .join(', ')}
                </InlineTip>
              )}

              {/* Per-Player Quick Awards */}
              {activeRoster.length === 0 ? (
                <div className="text-center py-2">
                  <SecondaryButton size="sm" onClick={openScorekeeper}>
                    Add Players to Track Scores
                  </SecondaryButton>
                </div>
              ) : (
                <div className="space-y-2">
                  {activeRoster.map((p) => {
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
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: color.hex }}
                          />
                          <span className="text-sm font-bold text-[#1F2430] truncate">
                            {p.name}
                          </span>
                          <span className="text-xs font-semibold text-[#525B6E] tabular-nums">
                            ({p.score})
                          </span>
                          {earned > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#047857]">
                              +{earned}
                              <button
                                type="button"
                                onClick={() => givePoints(p.id, -1, 'Score Correction')}
                                className="px-1 py-0.5 rounded bg-white border border-[#D3C9B8] text-[10px] font-extrabold text-[#525B6E] hover:text-[#BE123C]"
                                title="Subtract 1 point"
                              >
                                −1
                              </button>
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {isDasher ? (
                            <button
                              type="button"
                              onClick={() => givePoints(p.id, 3, 'Stumped Table')}
                              className="min-h-[36px] px-3 py-2 rounded-lg text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition"
                            >
                              +3 Stumped All
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => givePoints(p.id, 1, 'Fooled a Player')}
                                className="min-h-[36px] px-2.5 py-2 rounded-lg text-xs font-bold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] transition"
                              >
                                +1 Fooled
                              </button>
                              <button
                                type="button"
                                onClick={() => givePoints(p.id, 2, 'Guessed Truth')}
                                className="min-h-[36px] px-2.5 py-2 rounded-lg text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] transition"
                              >
                                +2 Truth
                              </button>
                              <button
                                type="button"
                                onClick={() => givePoints(p.id, 3, 'Wrote Real Answer')}
                                className="min-h-[36px] px-2.5 py-2 rounded-lg text-xs font-bold text-white bg-[#B45309] hover:bg-[#92400E] transition"
                              >
                                +3 Exact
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
          </StageCard>

          <CollapsiblePanel title="Scoring Key (First to 20)">
            <div className="text-xs text-[#374151] space-y-1">
              <p>
                • <strong>+1 pt</strong> — Fooled a player into voting for your bluff (per vote)
              </p>
              <p>
                • <strong>+2 pts</strong> — Guessed the real truth
              </p>
              <p>
                • <strong>+3 pts</strong> — Dasher bonus if nobody guessed the truth
              </p>
              <p>
                • <strong>+3 pts</strong> — Wrote the real answer yourself
              </p>
            </div>
          </CollapsiblePanel>
        </>
        );
      })()}
    </div>
  );
};

export default BalderdashModule;
