import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookmarkCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  Info,
  Radio,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Undo2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { useLeaderboard } from '../../context/LeaderboardContext';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick } from '../../utils/audio';
import {
  JUST_ONE_CARDS,
  getJustOneRank,
  type JustOneCard,
} from '../data/just-one';

const DECK_SIZE = 13;

type CardOutcome = 'won' | 'passed' | 'wrong';
type LivePhase = 'picking' | 'writing' | 'revealed';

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
  guesserMemberId: string;
  selectedNum: number;
  phase: LivePhase;
  history: RoundLogEntry[];
  slots: Array<'won' | 'passed' | 'wrong' | 'burned' | 'upcoming'>;
}

interface JustOnePublicState {
  score: number;
  cardsRemaining: number;
  passedCount: number;
  wrongCount: number;
  burnedCount: number;
  selectedNum: number;
  phase: LivePhase;
  guesserMemberId: string | null;
  guesserName: string | null;
  slots: Array<'won' | 'passed' | 'wrong' | 'burned' | 'upcoming'>;
  history: RoundLogEntry[];
  /** STRICTLY null until phase === 'revealed' — zero leak to Guesser! */
  revealedWord: string | null;
  gameFinished: boolean;
  cardNumber: number;
  memberCount: number;
}

type JustOnePrivateState =
  | {
      role: 'guesser';
      selectedNum: number;
    }
  | {
      role: 'clue-giver';
      selectedNum: number;
      words: [string, string, string, string, string];
      chosenWord: string;
    };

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
  game,
  players,
  soundEnabled,
}) => {
  const sync = useGameSync<JustOnePublicState, JustOnePrivateState>(game.id);
  const { addEntry } = useLeaderboard();

  const [masterDeck, setMasterDeck] = useState<JustOneCard[]>(() =>
    shuffleArray(JUST_ONE_CARDS)
  );
  const [cardCursor, setCardCursor] = useState(0);
  const [selectedNum, setSelectedNum] = useState<number>(1);
  const [guesserIndex, setGuesserIndex] = useState(0);
  const [guesserMemberId, setGuesserMemberId] = useState<string>('');
  const [phase, setPhase] = useState<LivePhase>('picking');
  const [curtainMode, setCurtainMode] = useState<'tap' | 'hold'>('tap');
  const [hideLiveClueCard, setHideLiveClueCard] = useState(false);
  const [showClueRules, setShowClueRules] = useState(false);
  const [savedToLeaderboard, setSavedToLeaderboard] = useState(false);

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
  const hostGameFinished = cardsRemaining <= 0;

  // Keep valid guesserMemberId in Live Table mode
  const effectiveLiveGuesser = useMemo(() => {
    if (!sync.isLiveRoom || sync.members.length === 0) return null;
    const found = sync.members.find((m) => m.id === guesserMemberId);
    return found ?? sync.members[0];
  }, [sync.isLiveRoom, sync.members, guesserMemberId]);

  useEffect(() => {
    if (sync.isLiveRoom && sync.isHost && effectiveLiveGuesser && effectiveLiveGuesser.id !== guesserMemberId) {
      setGuesserMemberId(effectiveLiveGuesser.id);
    }
  }, [sync.isLiveRoom, sync.isHost, effectiveLiveGuesser, guesserMemberId]);

  // Host: Listen for Guest Guesser picking 1-5 (or Clue-Giver tapping alternate number)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((_from, type, payload) => {
      if (type === 'pick-number') {
        const num = (payload as { num?: number })?.num;
        if (typeof num === 'number' && num >= 1 && num <= 5) {
          setSelectedNum(num);
          setPhase((p) => (p === 'picking' ? 'writing' : p));
          playClick(soundEnabled);
        }
      }
    });
  }, [sync.isLiveRoom, sync.isHost, sync.onAction, soundEnabled]);

  // Host: Publish strictly isolated publicState + privateByMemberId
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    const activeGuesserId = effectiveLiveGuesser?.id ?? null;

    const publicState: JustOnePublicState = {
      score,
      cardsRemaining,
      passedCount,
      wrongCount,
      burnedCount,
      selectedNum,
      phase,
      guesserMemberId: activeGuesserId,
      guesserName: effectiveLiveGuesser?.name ?? null,
      slots,
      history,
      // STRICT ZERO-LEAK: Never include the mystery word in publicState until revealed!
      revealedWord: phase === 'revealed' ? activeWord : null,
      gameFinished: hostGameFinished,
      cardNumber: Math.min(DECK_SIZE, DECK_SIZE - cardsRemaining + 1),
      memberCount: sync.members.length,
    };

    const privateMap: Record<string, JustOnePrivateState | null> = {};
    sync.members.forEach((m) => {
      if (hostGameFinished) {
        privateMap[m.id] = null;
      } else if (m.id === activeGuesserId) {
        privateMap[m.id] = {
          role: 'guesser',
          selectedNum,
        };
      } else {
        privateMap[m.id] = {
          role: 'clue-giver',
          selectedNum,
          words: currentCard.words,
          chosenWord: activeWord,
        };
      }
    });

    sync.publishState(publicState, privateMap);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    effectiveLiveGuesser,
    score,
    cardsRemaining,
    passedCount,
    wrongCount,
    burnedCount,
    selectedNum,
    phase,
    slots,
    history,
    activeWord,
    currentCard.words,
    hostGameFinished,
  ]);

  // Unified display values (Guest reads publicState; Host/Solo reads local state)
  const viewScore = sync.isGuest ? sync.publicState?.score ?? 0 : score;
  const viewCardsRemaining = sync.isGuest
    ? sync.publicState?.cardsRemaining ?? DECK_SIZE
    : cardsRemaining;
  const viewPassed = sync.isGuest ? sync.publicState?.passedCount ?? 0 : passedCount;
  const viewWrong = sync.isGuest ? sync.publicState?.wrongCount ?? 0 : wrongCount;
  const viewBurned = sync.isGuest ? sync.publicState?.burnedCount ?? 0 : burnedCount;
  const viewSelectedNum = sync.isGuest ? sync.publicState?.selectedNum ?? 1 : selectedNum;
  const viewPhase: LivePhase = sync.isGuest ? sync.publicState?.phase ?? 'picking' : phase;
  const viewSlots = sync.isGuest
    ? sync.publicState?.slots ?? createInitialSlots()
    : slots;
  const viewHistory = sync.isGuest ? sync.publicState?.history ?? [] : history;
  const viewGameFinished = sync.isGuest
    ? sync.publicState?.gameFinished ?? false
    : hostGameFinished;
  const viewRevealedWord = sync.isGuest
    ? sync.publicState?.revealedWord ?? null
    : phase === 'revealed'
      ? activeWord
      : null;

  const activeSoloGuesser =
    players.length > 0 ? players[guesserIndex % players.length] : null;
  const displayGuesserName = sync.isLiveRoom
    ? sync.isGuest
      ? sync.publicState?.guesserName ?? 'Guesser'
      : effectiveLiveGuesser?.name ?? 'Guesser'
    : activeSoloGuesser?.name ?? null;
  const displayGuesserColorId = sync.isLiveRoom
    ? sync.members.find(
        (m) =>
          m.id ===
          (sync.isGuest ? sync.publicState?.guesserMemberId : effectiveLiveGuesser?.id)
      )?.colorId
    : activeSoloGuesser?.colorId;

  const effectivePlayerCount = sync.isLiveRoom
    ? sync.isGuest
      ? sync.publicState?.memberCount ?? sync.members.length
      : sync.members.length
    : players.length;
  const isSmallGroupVariant = effectivePlayerCount >= 3 && effectivePlayerCount <= 4;

  const rank = useMemo(() => getJustOneRank(viewScore), [viewScore]);

  const currentSlotIndex = useMemo(
    () => viewSlots.findIndex((s) => s === 'upcoming'),
    [viewSlots]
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
        guesserMemberId: effectiveLiveGuesser?.id ?? guesserMemberId,
        selectedNum,
        phase,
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

  const rotateLiveGuesser = () => {
    if (!sync.isLiveRoom || sync.members.length === 0) return;
    const currIdx = sync.members.findIndex((m) => m.id === effectiveLiveGuesser?.id);
    const nextMember = sync.members[(currIdx + 1) % sync.members.length];
    if (nextMember) setGuesserMemberId(nextMember.id);
  };

  const resolveRound = (outcome: CardOutcome) => {
    if (hostGameFinished) return;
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
      nextWrong += 1;
      if (firstOpen !== -1) nextSlots[firstOpen] = 'wrong';

      if (nextRemaining >= 2) {
        nextRemaining -= 2;
        nextBurned += 1;
        burnedExtraCard = true;
        const lastOpen = nextSlots.lastIndexOf('upcoming');
        if (lastOpen !== -1) nextSlots[lastOpen] = 'burned';
      } else {
        nextRemaining = 0;
        if (nextScore > 0) {
          nextScore -= 1;
          nextBurned += 1;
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
    setPhase('picking');
    setHistory((prev) => [
      {
        roundNumber: prev.length + 1,
        word: activeWord,
        selectedNumber: selectedNum,
        outcome,
        burnedExtraCard,
        lostWonCardPenalty,
        guesserName: displayGuesserName ?? undefined,
      },
      ...prev,
    ]);

    setCardCursor((c) => advanceCursor(c));
    if (sync.isLiveRoom && sync.members.length > 0) {
      rotateLiveGuesser();
    } else if (players.length > 0) {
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
    setGuesserMemberId(prev.guesserMemberId);
    setSelectedNum(prev.selectedNum);
    setPhase(prev.phase);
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
    setPhase('picking');
    setSavedToLeaderboard(false);
    setCardCursor((c) => advanceCursor(c));
    playChime(soundEnabled);
  };

  const handleSaveToLeaderboard = () => {
    if (savedToLeaderboard) return;
    addEntry({
      gameId: game.id,
      date: new Date().toISOString().slice(0, 10),
      players: players.map((p) => ({
        name: p.name,
        score: viewScore,
        isWinner: viewScore >= 9,
      })),
      teamOrGroupScore: viewScore,
      denominator: DECK_SIZE,
      details: {
        cardsPlayed: DECK_SIZE,
        cluesCancelled: 0,
      },
      comment: `Scored ${viewScore}/${DECK_SIZE} — ${rank.title}`,
    });
    setSavedToLeaderboard(true);
    playChime(soundEnabled);
  };

  const swapCurrentCard = () => {
    setCardCursor((c) => advanceCursor(c));
    setPhase('picking');
    playClick(soundEnabled);
  };

  const handlePickNumber = (num: number) => {
    if (sync.isGuest) {
      sync.sendAction('pick-number', { num });
      playClick(soundEnabled);
      return;
    }
    setSelectedNum(num);
    if (sync.isLiveRoom) {
      setPhase((p) => (p === 'picking' ? 'writing' : p));
    }
    playClick(soundEnabled);
  };

  const myLivePrivate = sync.myPrivate;
  const amLiveGuesser = sync.isLiveRoom && myLivePrivate?.role === 'guesser';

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
                  {viewScore}
                  <span className="text-base font-semibold text-[#525B6E]"> / {DECK_SIZE}</span>
                </div>
              </div>

              <div className="h-9 w-px bg-[#E5DFD3]" />

              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Deck Left
                </span>
                <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums leading-none mt-0.5">
                  {viewCardsRemaining}
                </div>
              </div>

              <div className="h-9 w-px bg-[#E5DFD3] hidden sm:block" />

              <div className="flex items-center gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] tabular-nums">
                  Skipped: {viewPassed}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3] tabular-nums">
                  Wrong: {viewWrong}
                </span>
                {viewBurned > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] tabular-nums">
                    <Flame className="w-3 h-3" />
                    Burned: {viewBurned}
                  </span>
                )}
              </div>
            </div>

            {!sync.isGuest && (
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
            )}
          </div>

          {/* Visual 13-Card Slot Bar */}
          <div
            className="grid gap-1 sm:gap-1.5"
            style={{ gridTemplateColumns: 'repeat(13, minmax(0, 1fr))' }}
            aria-label="13-card co-op progress bar"
          >
            {viewSlots.map((slot, idx) => {
              const isCurrent = !viewGameFinished && idx === currentSlotIndex;
              let slotClass = 'bg-[#FAF7F2] border-[#D3C9B8] text-[#525B6E]';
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

          {/* Active Guesser Selector & 3-4 Player Rule Reminder */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            {sync.isLiveRoom && sync.isHost ? (
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-bold text-[#1F2430]">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{
                      backgroundColor: getMarkerColor(displayGuesserColorId).hex,
                    }}
                  />
                  <span>Active Guesser:</span>
                  <select
                    value={effectiveLiveGuesser?.id ?? ''}
                    onChange={(e) => {
                      setGuesserMemberId(e.target.value);
                      setPhase('picking');
                      playClick(soundEnabled);
                    }}
                    className="px-2 py-0.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-extrabold focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                  >
                    {sync.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} {m.isHost ? '(Host)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                  <Radio className="w-3 h-3 animate-pulse" />
                  Private Words Sent ({sync.members.length})
                </span>
              </div>
            ) : displayGuesserName ? (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3]">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{
                    backgroundColor: getMarkerColor(displayGuesserColorId).hex,
                  }}
                />
                <span className="text-xs font-bold text-[#1F2430]">
                  Active Guesser: <span className="text-[#B45309]">{displayGuesserName}</span>
                </span>
                {!sync.isLiveRoom && players.length > 0 && (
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
                )}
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

            <button
              type="button"
              onClick={() => setShowClueRules((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] hover:bg-[#FEF3C7] transition"
            >
              <Info className="w-3.5 h-3.5" />
              {showClueRules ? 'Hide Clue Rules' : 'Valid / Cancel Rules'}
            </button>
          </div>

          {showClueRules && (
            <div className="mt-3 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 text-xs text-[#1F2430] grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <span>✓ Valid: 1 word, compound (merry-go-round), proper noun (Sherlock), number (007), acronym (FBI), symbol ($)</span>
              <span className="text-[#BE123C] font-semibold">✕ Invalid: translations, same word family (Princess/Prince), made-up words, homophones</span>
              <span className="sm:col-span-2 text-[#525B6E]">
                <strong>Cancel duplicates:</strong> Identical words, same word family (Japan/Japanese), singular/plural (Horse/Horses), or misspellings. If ALL clues cancel, discard the card (tap Pass — no extra card burned!).
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Main Stage: Finished Rating OR Active Card Play */}
      {viewGameFinished ? (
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

          {!sync.isGuest && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleSaveToLeaderboard}
                disabled={savedToLeaderboard}
                className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl font-bold text-sm transition ${
                  savedToLeaderboard
                    ? 'bg-white text-[#065F46] border border-[#A7F3D0] cursor-default'
                    : 'bg-[#047857] hover:bg-[#065F46] text-white shadow-sm'
                }`}
              >
                <BookmarkCheck className="w-4 h-4" />
                {savedToLeaderboard ? 'Saved to Leaderboard' : 'Save to Leaderboard'}
              </button>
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
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Step 1: Pick Number 1-5 (Interactive for Host, Solo, OR Live Guesser!) */}
          <div className="cardstock-card rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                Step 1:{' '}
                {amLiveGuesser
                  ? 'Tap a number (1–5) to lock your Mystery Word!'
                  : `${displayGuesserName ?? 'Guesser'} picks a number (1–5)`}
              </p>
              {!sync.isGuest && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={swapCurrentCard}
                    className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
                  >
                    Skip to Different Card
                  </button>
                  {!sync.isLiveRoom && (
                    <button
                      type="button"
                      onClick={() => setCurtainMode((m) => (m === 'tap' ? 'hold' : 'tap'))}
                      className="text-xs font-bold text-[#B45309] hover:underline"
                    >
                      Curtain: {curtainMode === 'tap' ? 'Tap' : 'Hold'}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((num) => {
                const active = viewSelectedNum === num;
                const canTap = !sync.isGuest || amLiveGuesser || myLivePrivate?.role === 'clue-giver';
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={!canTap}
                    onClick={() => handlePickNumber(num)}
                    className={`py-3 rounded-xl font-display text-xl font-extrabold border-2 transition disabled:opacity-60 ${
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

          {/* Step 2: LIVE TABLE Private Role Screen vs SOLO PrivacyCurtain */}
          {sync.isLiveRoom ? (
            <div className="cardstock-card rounded-2xl overflow-hidden">
              <div
                className="h-2 w-full"
                style={{
                  backgroundColor:
                    viewPhase === 'revealed'
                      ? '#059669'
                      : amLiveGuesser
                        ? '#2563EB'
                        : '#D97706',
                }}
              />
              <div className="p-6 text-center">
                {viewPhase === 'revealed' && viewRevealedWord ? (
                  <div className="py-4">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-widest bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                      Mystery Word #{viewSelectedNum} Revealed
                    </span>
                    <div className="font-display text-4xl sm:text-6xl font-extrabold text-[#1F2430] tracking-tight mt-3">
                      {viewRevealedWord}
                    </div>
                  </div>
                ) : amLiveGuesser ? (
                  /* GUESSER'S PHONE (even if Host is Guesser!): ZERO mystery word shown! */
                  <div className="rounded-2xl border-2 border-dashed border-[#BFDBFE] bg-[#EFF6FF] px-6 py-10">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#1D4ED8] text-white mb-3">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Your Role This Round
                    </span>
                    <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                      YOU ARE THE GUESSER!
                    </h3>
                    <p className="text-sm font-semibold text-[#1E40AF] mt-2 max-w-md mx-auto">
                      Pick a number 1–5 above (currently <strong>#{viewSelectedNum}</strong>) and wait while Clue-Givers write &amp; cancel duplicate clues on their whiteboards!
                    </p>
                  </div>
                ) : myLivePrivate?.role === 'clue-giver' ? (
                  /* CLUE-GIVER'S PHONE: Instantly displays Mystery Word with zero phone passing! */
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                        Clue-Giver View • Word #{myLivePrivate.selectedNum}
                      </span>
                      <button
                        type="button"
                        onClick={() => setHideLiveClueCard((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#525B6E] hover:text-[#1F2430]"
                      >
                        {hideLiveClueCard ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                        {hideLiveClueCard ? 'Show Word' : 'Hide Word'}
                      </button>
                    </div>

                    {hideLiveClueCard ? (
                      <div className="rounded-xl border-2 border-dashed border-[#D3C9B8] bg-[#FAF7F2] py-8 px-4">
                        <p className="text-sm font-bold text-[#1F2430] mb-3">
                          Mystery Word shielded from nearby eyes
                        </p>
                        <button
                          type="button"
                          onClick={() => setHideLiveClueCard(false)}
                          className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#B45309] hover:bg-[#92400E] transition"
                        >
                          Show Mystery Word
                        </button>
                      </div>
                    ) : (
                      <>
                        {viewPhase === 'picking' ? (
                          <div className="mb-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-4 py-3 text-center">
                            <p className="text-xs font-extrabold uppercase tracking-wider text-[#92400E]">
                              Waiting for {displayGuesserName ?? 'the Guesser'} to pick a number (1–5)…
                            </p>
                            <p className="text-xs text-[#525B6E] mt-0.5">
                              Once they call a number (or tap 1–5 above), that Mystery Word locks in!
                            </p>
                          </div>
                        ) : (
                          <>
                            <p className="text-xs font-bold uppercase tracking-widest text-[#525B6E]">
                              Write 1 unique clue for {displayGuesserName ?? 'the Guesser'}
                            </p>
                            <div className="font-display text-4xl sm:text-6xl font-extrabold text-[#1F2430] tracking-tight mt-2 mb-5">
                              {myLivePrivate.chosenWord}
                            </div>
                          </>
                        )}

                        <div className="max-w-md mx-auto rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 text-left">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mb-2 text-center">
                            Full 5-Word Card (tap another if unknown)
                          </p>
                          <div className="space-y-1">
                            {myLivePrivate.words.map((word, idx) => {
                              const num = idx + 1;
                              const isPicked = viewPhase !== 'picking' && num === myLivePrivate.selectedNum;
                              return (
                                <button
                                  key={`live-w-${num}`}
                                  type="button"
                                  onClick={() => handlePickNumber(num)}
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
                      </>
                    )}
                  </div>
                ) : (
                  <div className="py-8">
                    <p className="font-display text-xl font-bold text-[#1F2430]">
                      Syncing your role from Host…
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* SOLO MODE: Classic Pass-the-Phone PrivacyCurtain */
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
          )}

          {/* Step 3: Resolve Guess (Host / Solo controls) */}
          {!sync.isGuest && (
            <div className="cardstock-card rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Step 3: Record the Guesser&apos;s Result
                </p>
                {sync.isLiveRoom && phase !== 'revealed' && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhase('revealed');
                      playClick(soundEnabled);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#1F2430] bg-[#FAF7F2] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Reveal Word to All Phones
                  </button>
                )}
              </div>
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
                  Pass / All Cancelled (0)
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
          )}
        </div>
      )}

      {/* Round History Log */}
      {viewHistory.length > 0 && (
        <div className="cardstock-card rounded-2xl p-5">
          <h4 className="font-display text-base font-bold text-[#1F2430] mb-3">
            Words Played This Deck ({viewHistory.length})
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {viewHistory.map((entry) => (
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
