import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookmarkCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  Info,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Undo2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  InlineTip,
  OptionsDisclosure,
  PassPhoneCard,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  StageCard,
} from '../../components/GameFlow';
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
const WIZARD_STEPS = ['Pick 1–5', 'Secret Word', 'Score Guess'];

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
  const [soloStep, setSoloStep] = useState<0 | 1 | 2>(0); // 0=Pick 1-5, 1=Reveal Word, 2=Score
  const [curtainMode, setCurtainMode] = useState<'tap' | 'hold'>('tap');
  const [hideLiveClueCard, setHideLiveClueCard] = useState(false);
  const [showStep3Word, setShowStep3Word] = useState(false);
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
    if (
      sync.isLiveRoom &&
      sync.isHost &&
      effectiveLiveGuesser &&
      effectiveLiveGuesser.id !== guesserMemberId
    ) {
      setGuesserMemberId(effectiveLiveGuesser.id);
    }
  }, [sync.isLiveRoom, sync.isHost, effectiveLiveGuesser, guesserMemberId]);

  // Host listens for Guest picking 1-5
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

  // Host publishes strictly isolated publicState + privateByMemberId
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

  // Unified display values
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
    setSoloStep(0);
    setShowStep3Word(false);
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
    setSoloStep(0);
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
    setSoloStep(0);
    setShowStep3Word(false);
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
    setSoloStep(0);
    setShowStep3Word(false);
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
    } else {
      setSoloStep(1);
    }
    playClick(soundEnabled);
  };

  const myLivePrivate = sync.myPrivate;
  const amLiveGuesser = sync.isLiveRoom && myLivePrivate?.role === 'guesser';
  const cardNumber = Math.min(DECK_SIZE, DECK_SIZE - viewCardsRemaining + 1);
  const currentStepIdx = sync.isLiveRoom
    ? viewPhase === 'picking'
      ? 0
      : viewPhase === 'writing'
        ? 1
        : 2
    : soloStep;

  return (
    <div className="space-y-3">
      {/* Compact Score Strip */}
      <CompactScoreStrip
        left={`Card ${cardNumber}/${DECK_SIZE}`}
        items={[
          { label: 'Score', value: `${viewScore}/${DECK_SIZE}`, tone: 'emerald' },
          ...(displayGuesserName
            ? [
                {
                  label: 'Guesser',
                  value: displayGuesserName,
                  dotColor: displayGuesserColorId
                    ? getMarkerColor(displayGuesserColorId).hex
                    : undefined,
                },
              ]
            : []),
          ...(viewPassed > 0
            ? [{ label: 'Pass', value: viewPassed, tone: 'amber' as const }]
            : []),
          ...(viewWrong > 0
            ? [{ label: 'Wrong', value: viewWrong, tone: 'coral' as const }]
            : []),
          ...(viewBurned > 0
            ? [{ label: 'Burned', value: viewBurned, tone: 'coral' as const }]
            : []),
        ]}
      />

      {/* 3-Step Card Wizard Bar */}
      {!viewGameFinished && (
        <GameStepBar
          steps={WIZARD_STEPS}
          currentStep={currentStepIdx}
          onBack={
            !sync.isLiveRoom && soloStep > 0
              ? () => {
                  setSoloStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2) : 0));
                  playClick(soundEnabled);
                }
              : undefined
          }
          accentColor={game.accentColor}
        />
      )}

      {/* Options Disclosure (Host/Solo) */}
      {!sync.isGuest && (
        <OptionsDisclosure
          summary={[
            sync.isLiveRoom ? `Live (${sync.members.length})` : curtainMode === 'tap' ? 'Tap Curtain' : 'Hold Curtain',
            'Clue Rules',
            'New Deck',
          ]}
        >
          {!sync.isLiveRoom && (
            <ChoicePills
              label="Reveal Mode"
              size="sm"
              options={[
                { value: 'tap' as 'tap' | 'hold', label: 'Tap Curtain' },
                { value: 'hold' as 'tap' | 'hold', label: 'Hold to Peek' },
              ]}
              value={curtainMode}
              onChange={(m) => {
                setCurtainMode(m);
                playClick(soundEnabled);
              }}
              accentColor="#D97706"
            />
          )}

          {sync.isLiveRoom && sync.isHost && (
            <label className="flex items-center justify-between gap-2 text-xs font-bold text-[#1F2430]">
              <span>Active Guesser:</span>
              <select
                value={effectiveLiveGuesser?.id ?? ''}
                onChange={(e) => {
                  setGuesserMemberId(e.target.value);
                  setPhase('picking');
                  playClick(soundEnabled);
                }}
                className="px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-extrabold"
              >
                {sync.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} {m.isHost ? '(Host)' : ''}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="flex flex-wrap gap-2">
            {!sync.isLiveRoom && players.length > 1 && (
              <SecondaryButton
                size="sm"
                icon={<UserCheck className="w-3.5 h-3.5" />}
                onClick={() => {
                  setGuesserIndex((g) => (g + 1) % players.length);
                  playClick(soundEnabled);
                }}
              >
                Switch Guesser
              </SecondaryButton>
            )}
            <SecondaryButton size="sm" onClick={swapCurrentCard}>
              Skip Card
            </SecondaryButton>
            {undoStack.length > 0 && (
              <SecondaryButton
                size="sm"
                icon={<Undo2 className="w-3.5 h-3.5" />}
                onClick={undoLastRound}
              >
                Undo
              </SecondaryButton>
            )}
            <ConfirmButton
              label="New 13-Card Deck"
              confirmLabel="Confirm New Deck?"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onConfirm={startFreshDeck}
            />
          </div>

          <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-2.5 text-[11px] text-[#1F2430] space-y-1">
            <p>
              <strong>✓ Valid:</strong> 1 word, compound, proper noun, number (007), acronym (FBI), symbol ($).
            </p>
            <p className="text-[#9F1239]">
              <strong>✕ Cancel:</strong> Duplicates, word families (Prince/Princess), plurals, translations. All cancelled → Pass (0).
            </p>
          </div>
        </OptionsDisclosure>
      )}

      {/* ==================== DECK COMPLETE ==================== */}
      {viewGameFinished ? (
        <RoundEndCard
          eyebrow={`13-Card Deck Complete · ${viewScore}/${DECK_SIZE}`}
          title={rank.title}
          detail={rank.subtitle}
          tone={viewScore >= 9 ? 'emerald' : 'amber'}
          hideHallOfFame
          icon={<Award className="w-5 h-5" />}
          primaryAction={
            !sync.isGuest
              ? {
                  label: 'Deal Fresh 13-Card Deck',
                  onClick: startFreshDeck,
                  icon: <Sparkles className="w-4 h-4" />,
                }
              : undefined
          }
          secondaryAction={
            !sync.isGuest
              ? {
                  label: savedToLeaderboard ? 'Saved' : 'Save Score',
                  onClick: handleSaveToLeaderboard,
                  icon: <BookmarkCheck className="w-4 h-4" />,
                  disabled: savedToLeaderboard,
                }
              : undefined
          }
          waitingMessage={
            sync.isGuest ? 'Waiting for Host to deal a fresh 13-card deck…' : undefined
          }
        />
      ) : (
        <>
          {isSmallGroupVariant && (
            <InlineTip tone="warm" icon={<Info className="w-3.5 h-3.5" />}>
              3–4 Player Rule: each clue-giver writes 2 clues.
            </InlineTip>
          )}

          {/* ==================== STEP 1: PICK NUMBER 1–5 ==================== */}
          {currentStepIdx === 0 && (
            <StageCard
              title={
                amLiveGuesser
                  ? 'Pick a Number (1–5)'
                  : `${displayGuesserName ?? 'Guesser'} Picks a Number (1–5)`
              }
              hint={
                amLiveGuesser
                  ? 'Locks your hidden Mystery Word while Clue-Givers write 1 secret word on their whiteboard.'
                  : 'Clue-Givers write 1 secret word on their whiteboard — duplicate clues cancel.'
              }
              accentColor={game.accentColor}
            >
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((num) => {
                  const canTap =
                    !sync.isGuest || amLiveGuesser || myLivePrivate?.role === 'clue-giver';
                  return (
                    <button
                      key={num}
                      type="button"
                      disabled={!canTap}
                      onClick={() => handlePickNumber(num)}
                      className="py-4 rounded-xl font-display text-2xl font-extrabold border-2 bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FFFBEB] hover:border-[#D97706] active:scale-[0.97] transition disabled:opacity-50"
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
            </StageCard>
          )}

          {/* ==================== STEP 2: REVEAL SECRET WORD ==================== */}
          {currentStepIdx === 1 && (
            sync.isLiveRoom ? (
              <div className="space-y-3">
                {amLiveGuesser ? (
                  <StageCard
                    eyebrow={`Mystery Word #${viewSelectedNum}`}
                    title="You Are the Guesser!"
                    hint="Wait while Clue-Givers write & cancel duplicate clues."
                    accentColor="#2563EB"
                  >
                    <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-4 text-center">
                      <ShieldAlert className="w-7 h-7 text-[#1D4ED8] mx-auto mb-1" />
                      <p className="text-xs font-bold text-[#1E40AF]">
                        Mystery word hidden on your screen.
                      </p>
                    </div>
                  </StageCard>
                ) : myLivePrivate?.role === 'clue-giver' ? (
                  <StageCard
                    eyebrow={`Clue-Giver View · Word #${myLivePrivate.selectedNum}`}
                    accentColor="#D97706"
                    headerAction={
                      <SecondaryButton
                        size="sm"
                        icon={hideLiveClueCard ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        onClick={() => setHideLiveClueCard((v) => !v)}
                      >
                        {hideLiveClueCard ? 'Show' : 'Hide'}
                      </SecondaryButton>
                    }
                  >
                    {hideLiveClueCard ? (
                      <div className="rounded-xl border border-dashed border-[#D3C9B8] bg-[#FAF7F2] py-6 text-center">
                        <PrimaryButton
                          size="sm"
                          tone="amber"
                          onClick={() => setHideLiveClueCard(false)}
                        >
                          Show Mystery Word
                        </PrimaryButton>
                      </div>
                    ) : (
                      <div className="text-center py-2 space-y-3">
                        <div className="font-display text-3xl sm:text-5xl font-extrabold text-[#1F2430] tracking-tight break-words">
                          {myLivePrivate.chosenWord}
                        </div>
                        <button
                          type="button"
                          onClick={() => handlePickNumber((myLivePrivate.selectedNum % 5) + 1)}
                          className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
                        >
                          Unknown word? Swap to #{(myLivePrivate.selectedNum % 5) + 1}
                        </button>
                      </div>
                    )}
                  </StageCard>
                ) : null}

                {!sync.isGuest && (
                  <PrimaryButton
                    fullWidth
                    size="lg"
                    tone="amber"
                    icon={<Eye className="w-4 h-4" />}
                    onClick={() => {
                      setPhase('revealed');
                      playClick(soundEnabled);
                    }}
                  >
                    Reveal Word &amp; Score Guess
                  </PrimaryButton>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <PassPhoneCard
                  mode={curtainMode}
                  markerColorId="marigold"
                  playerName="Clue-Givers"
                  stepBadge={`Word #${selectedNum}`}
                  title={`Mystery Word #${selectedNum}`}
                  hint="Make sure the Guesser is NOT looking."
                  revealLabel={`Reveal Mystery Word #${selectedNum}`}
                  doneLabel="Hide Word & Score Guess"
                  onDone={() => {
                    setSoloStep(2);
                    playClick(soundEnabled);
                  }}
                  resetKey={`${cardCursor}-${selectedNum}`}
                >
                  <div className="text-center py-2 space-y-3">
                    <div className="font-display text-3xl sm:text-5xl font-extrabold text-[#1F2430] tracking-tight break-words">
                      {activeWord}
                    </div>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => {
                        setSelectedNum((n) => (n % 5) + 1);
                        playClick(soundEnabled);
                      }}
                      className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
                    >
                      Swap Word (#{(selectedNum % 5) + 1})
                    </button>
                  </div>
                </PassPhoneCard>

                {curtainMode === 'hold' && (
                  <PrimaryButton
                    fullWidth
                    size="lg"
                    tone="ink"
                    onClick={() => {
                      setSoloStep(2);
                      playClick(soundEnabled);
                    }}
                  >
                    Clues Ready — Score Guess
                  </PrimaryButton>
                )}
              </div>
            )
          )}

          {/* ==================== STEP 3: SCORE GUESS ==================== */}
          {currentStepIdx === 2 && (
            <StageCard
              eyebrow={`Card #${cardNumber} · Word #${viewSelectedNum}`}
              title={
                sync.isLiveRoom && viewRevealedWord
                  ? viewRevealedWord
                  : !sync.isLiveRoom && showStep3Word
                    ? activeWord
                    : 'Record the Guesser’s Result'
              }
              accentColor="#059669"
              headerAction={
                !sync.isLiveRoom ? (
                  <SecondaryButton
                    size="sm"
                    icon={showStep3Word ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    onClick={() => {
                      setShowStep3Word((v) => !v);
                      playClick(soundEnabled);
                    }}
                  >
                    {showStep3Word ? 'Hide Word' : 'Reveal Word'}
                  </SecondaryButton>
                ) : undefined
              }
            >
              {!sync.isGuest ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <PrimaryButton
                    fullWidth
                    size="lg"
                    tone="emerald"
                    icon={<CheckCircle2 className="w-4 h-4" />}
                    onClick={() => resolveRound('won')}
                  >
                    Correct (+1)
                  </PrimaryButton>
                  <SecondaryButton
                    fullWidth
                    size="lg"
                    icon={<SkipForward className="w-4 h-4 text-[#B45309]" />}
                    onClick={() => resolveRound('passed')}
                  >
                    Pass (0)
                  </SecondaryButton>
                  <PrimaryButton
                    fullWidth
                    size="lg"
                    tone="coral"
                    icon={<XCircle className="w-4 h-4" />}
                    onClick={() => resolveRound('wrong')}
                  >
                    {cardsRemaining === 1 ? 'Wrong (-1)' : 'Wrong (Burn)'}
                  </PrimaryButton>
                </div>
              ) : (
                <p className="text-xs font-semibold text-[#525B6E]">
                  Waiting for Host to record the guess result…
                </p>
              )}
            </StageCard>
          )}
        </>
      )}

      {/* Collapsible Deck Progress (13-Slot Bar + Words Played Log) */}
      <CollapsiblePanel
        title="Deck Progress"
        badge={`${viewScore}/${DECK_SIZE}`}
        icon={<Flame className="w-4 h-4" />}
      >
        <div className="space-y-3">
          <div
            className="grid gap-1"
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
                slotClass = 'bg-[#FFFBEB] border-[#D97706] text-[#92400E]';
              }
              return (
                <div
                  key={`slot-${idx + 1}`}
                  className={`h-7 rounded-md border flex items-center justify-center text-[10px] font-extrabold tabular-nums ${slotClass}`}
                >
                  {symbol}
                </div>
              );
            })}
          </div>

          {viewHistory.length > 0 && (
            <div className="space-y-1.5">
              {viewHistory.map((entry) => (
                <div
                  key={`hist-${entry.roundNumber}`}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                >
                  <span className="font-bold text-[#1F2430] truncate">
                    {entry.word}
                    {entry.guesserName && (
                      <span className="font-normal text-[#525B6E] ml-1">({entry.guesserName})</span>
                    )}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${
                      entry.outcome === 'won'
                        ? 'bg-[#ECFDF5] text-[#065F46]'
                        : entry.outcome === 'passed'
                          ? 'bg-[#FFFBEB] text-[#92400E]'
                          : 'bg-[#FFF1F2] text-[#9F1239]'
                    }`}
                  >
                    {entry.outcome === 'won'
                      ? '+1'
                      : entry.outcome === 'passed'
                        ? 'Pass'
                        : 'Wrong'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </CollapsiblePanel>
    </div>
  );
};

export default JustOneCompanion;
