import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Dices,
  Eye,
  EyeOff,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import { getMarkerColor, MARKER_COLORS } from '../../utils/colors';
import {
  TELESTRATIONS_DECK_META,
  TELESTRATIONS_PROMPTS,
  type TelestrationsDeckId,
  type TelestrationsPrompt,
} from '../data/telestrations';

type PlayStyle = 'die-card' | 'circle-dealer';
type CirclePhase = 'setup' | 'dealing' | 'relay' | 'reveal';

interface CirclePlayer {
  id: string;
  name: string;
  colorId: MarkerColorId;
  linkedPlayerId?: string;
  secretPrompt: string;
  finalGuess: string;
  revealed: boolean;
}

interface RelayStep {
  stepNumber: number;
  kind: 'draw' | 'guess';
  title: string;
  instruction: string;
  passAfter: boolean;
}

function shufflePrompts(list: TelestrationsPrompt[]): TelestrationsPrompt[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildCircleSteps(playerCount: number): RelayStep[] {
  const isEven = playerCount % 2 === 0;
  const steps: RelayStep[] = [];
  // Official Telestrations synchronization:
  // Even (4,6,8,10,12): Draw -> Pass Left -> Guess -> Pass Left -> ... -> Final Guess (N steps)
  // Odd (5,7,9,11): Pass Prompt Left first -> Draw -> Pass Left -> Guess -> ... -> Final Guess (N-1 passes, returning home!)
  if (isEven) {
    for (let i = 0; i < playerCount; i++) {
      const isDraw = i % 2 === 0;
      const isLast = i === playerCount - 1;
      steps.push({
        stepNumber: i + 1,
        kind: isDraw ? 'draw' : 'guess',
        title: isDraw ? 'SKETCH IT! (60s)' : 'GUESS THE DRAWING!',
        instruction: isDraw
          ? i === 0
            ? 'Secretly draw your starting word on your whiteboard (no letters or numbers!).'
            : 'Read the guess you received, erase the words, and sketch THAT phrase!'
          : isLast
            ? 'Write your final guess for the drawing in front of you — then return every board to its owner!'
            : 'Look at the drawing you received, write what you think it is, and erase the drawing!',
        passAfter: !isLast,
      });
    }
  } else {
    // Odd player count: owner writes word & passes left first, then N-1 alternating Draw/Guess steps bring it back
    const totalTurns = Math.max(3, playerCount - 1);
    for (let i = 0; i < totalTurns; i++) {
      const isDraw = i % 2 === 0;
      const isLast = i === totalTurns - 1;
      steps.push({
        stepNumber: i + 1,
        kind: isDraw ? 'draw' : 'guess',
        title: isDraw ? 'SKETCH IT! (60s)' : 'GUESS THE DRAWING!',
        instruction: isDraw
          ? i === 0
            ? 'Odd group! First pass your starting word 1 seat LEFT, then sketch the word you received!'
            : 'Read the guess you received, erase it, and sketch THAT phrase!'
          : isLast
            ? 'Write your final guess on the whiteboard — then pass LEFT once more to return it home!'
            : 'Look at the sketch you received, write your guess, and erase the sketch!',
        passAfter: true,
      });
    }
  }
  return steps;
}

function buildInitialCircle(players: GameCompanionProps['players']): CirclePlayer[] {
  if (players.length >= 4) {
    return players.slice(0, 12).map((p) => ({
      id: p.id,
      name: p.name,
      colorId: p.colorId,
      linkedPlayerId: p.id,
      secretPrompt: '',
      finalGuess: '',
      revealed: false,
    }));
  }
  const base: CirclePlayer[] = players.map((p) => ({
    id: p.id,
    name: p.name,
    colorId: p.colorId,
    linkedPlayerId: p.id,
    secretPrompt: '',
    finalGuess: '',
    revealed: false,
  }));
  const used = new Set(base.map((b) => b.colorId));
  let idx = base.length;
  while (base.length < 6) {
    const col =
      MARKER_COLORS.find((c) => !used.has(c.id)) ??
      MARKER_COLORS[idx % MARKER_COLORS.length];
    used.add(col.id);
    base.push({
      id: `tel-local-${idx + 1}`,
      name: `Player ${idx + 1}`,
      colorId: col.id,
      secretPrompt: '',
      finalGuess: '',
      revealed: false,
    });
    idx++;
  }
  return base;
}

const TelestrationsCompanion: React.FC<GameCompanionProps> = ({
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const [selectedDecks, setSelectedDecks] = useState<TelestrationsDeckId[]>([
    'classic',
    'action',
    'pop',
    'holiday',
  ]);
  const [playStyle, setPlayStyle] = useState<PlayStyle>('circle-dealer');

  // Prompt deck queue (no repeats until exhausted)
  const activePool = useMemo(() => {
    const decks = selectedDecks.length > 0 ? selectedDecks : (['classic'] as TelestrationsDeckId[]);
    return TELESTRATIONS_PROMPTS.filter((p) => decks.includes(p.deck));
  }, [selectedDecks]);

  const [promptQueue, setPromptQueue] = useState<TelestrationsPrompt[]>(() =>
    shufflePrompts(TELESTRATIONS_PROMPTS)
  );
  const [queueCursor, setQueueCursor] = useState(0);

  // Mode A: Classic 6-Word Card + 1–6 Die Roller
  const [dieValue, setDieValue] = useState<number | null>(null);
  const [isRolling, setIsRolling] = useState(false);
  const [cardWords, setCardWords] = useState<TelestrationsPrompt[]>(() =>
    shufflePrompts(TELESTRATIONS_PROMPTS).slice(0, 6)
  );

  // Mode B: Pass-the-Phone Circle Dealer (4–12 players)
  const [circlePlayers, setCirclePlayers] = useState<CirclePlayer[]>(() =>
    buildInitialCircle(players)
  );
  const [newName, setNewName] = useState('');
  const [circlePhase, setCirclePhase] = useState<CirclePhase>('setup');
  const [dealIdx, setDealIdx] = useState(0);
  const [relayStepIdx, setRelayStepIdx] = useState(0);
  const [roundNumber, setRoundNumber] = useState(1);

  // Built-in 60-second Draw Timer
  const [drawSec, setDrawSec] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setDrawSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setTimerFinished(true);
          playBuzzer(soundEnabled);
          return 0;
        }
        const next = prev - 1;
        if (next <= 5) playTick(true, soundEnabled);
        else if (next <= 10) playTick(false, soundEnabled);
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, soundEnabled]);

  const resetDrawTimer = (autoStart = false) => {
    setDrawSec(60);
    setTimerFinished(false);
    setTimerRunning(autoStart);
    if (autoStart) playChime(soundEnabled);
  };

  const toggleDeck = (deckId: TelestrationsDeckId) => {
    setSelectedDecks((prev) => {
      const exists = prev.includes(deckId);
      if (exists && prev.length === 1) return prev; // Keep at least 1 deck active
      const next = exists ? prev.filter((d) => d !== deckId) : [...prev, deckId];
      const nextPool = TELESTRATIONS_PROMPTS.filter((p) => next.includes(p.deck));
      const shuffled = shufflePrompts(nextPool);
      setPromptQueue(shuffled);
      setQueueCursor(6);
      setCardWords(shuffled.slice(0, 6));
      setDieValue(null);
      return next;
    });
    playClick(soundEnabled);
  };

  const pullPrompts = (count: number): TelestrationsPrompt[] => {
    let queue = promptQueue;
    let cursor = queueCursor;
    const picked: TelestrationsPrompt[] = [];

    for (let i = 0; i < count; i++) {
      if (cursor >= queue.length) {
        queue = shufflePrompts(activePool);
        cursor = 0;
      }
      picked.push(queue[cursor]);
      cursor++;
    }
    setPromptQueue(queue);
    setQueueCursor(cursor);
    return picked;
  };

  const dealNewSixWordCard = () => {
    setCardWords(pullPrompts(6));
    setDieValue(null);
    playClick(soundEnabled);
  };

  const rollSixSidedDie = () => {
    if (isRolling) return;
    setIsRolling(true);
    playTick(false, soundEnabled);
    let ticks = 0;
    const interval = window.setInterval(() => {
      setDieValue(Math.floor(Math.random() * 6) + 1);
      ticks++;
      if (ticks >= 7) {
        window.clearInterval(interval);
        const finalVal = Math.floor(Math.random() * 6) + 1;
        setDieValue(finalVal);
        setIsRolling(false);
        playChime(soundEnabled);
      }
    }, 65);
  };

  const addCirclePlayer = () => {
    const trimmed = newName.trim();
    if (!trimmed || circlePlayers.length >= 12) return;
    const used = new Set(circlePlayers.map((p) => p.colorId));
    const col =
      MARKER_COLORS.find((c) => !used.has(c.id)) ??
      MARKER_COLORS[circlePlayers.length % MARKER_COLORS.length];
    setCirclePlayers((prev) => [
      ...prev,
      {
        id: `tel-p-${Date.now()}`,
        name: trimmed,
        colorId: col.id,
        secretPrompt: '',
        finalGuess: '',
        revealed: false,
      },
    ]);
    setNewName('');
    playClick(soundEnabled);
  };

  const removeCirclePlayer = (id: string) => {
    if (circlePlayers.length <= 4) return;
    setCirclePlayers((prev) => prev.filter((p) => p.id !== id));
    playClick(soundEnabled);
  };

  const startCircleDeal = () => {
    const dealt = pullPrompts(circlePlayers.length);
    setCirclePlayers((prev) =>
      prev.map((p, idx) => ({
        ...p,
        secretPrompt: dealt[idx]?.text ?? 'Banana Split',
        finalGuess: '',
        revealed: false,
      }))
    );
    setDealIdx(0);
    setRelayStepIdx(0);
    resetDrawTimer(false);
    setCirclePhase('dealing');
    playChime(soundEnabled);
  };

  const rerollCurrentPlayerPrompt = () => {
    const [fresh] = pullPrompts(1);
    if (!fresh) return;
    setCirclePlayers((prev) =>
      prev.map((p, idx) => (idx === dealIdx ? { ...p, secretPrompt: fresh.text } : p))
    );
    playClick(soundEnabled);
  };

  const relaySteps = useMemo(() => buildCircleSteps(circlePlayers.length), [circlePlayers.length]);
  const currentStep = relaySteps[relayStepIdx];

  const handleNextRelayStep = () => {
    resetDrawTimer(false);
    if (relayStepIdx + 1 < relaySteps.length) {
      setRelayStepIdx((i) => i + 1);
      playChime(soundEnabled);
    } else {
      setCirclePhase('reveal');
      playChime(soundEnabled);
    }
  };

  const toggleRevealChain = (id: string) => {
    setCirclePlayers((prev) =>
      prev.map((p) => (p.id === id ? { ...p, revealed: !p.revealed } : p))
    );
    playChime(soundEnabled);
  };

  const revealAllChains = () => {
    setCirclePlayers((prev) => prev.map((p) => ({ ...p, revealed: true })));
    playChime(soundEnabled);
  };

  const awardFriendlyPoint = (player: CirclePlayer, badgeLabel: string) => {
    if (player.linkedPlayerId) {
      awardPoints(player.linkedPlayerId, 1, `Telestrations Rd ${roundNumber}: ${badgeLabel}`);
    }
    playChime(soundEnabled);
  };

  const startNewRound = () => {
    setRoundNumber((r) => r + 1);
    setCirclePhase('setup');
    resetDrawTimer(false);
    playClick(soundEnabled);
  };

  return (
    <div className="space-y-5">
      {/* Top Deck & Mode Bar */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
            <button
              type="button"
              onClick={() => {
                setPlayStyle('circle-dealer');
                playClick(soundEnabled);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                playStyle === 'circle-dealer'
                  ? 'bg-[#EA580C] text-white shadow-sm'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              Pass-the-Phone Circle (4–12)
            </button>
            <button
              type="button"
              onClick={() => {
                setPlayStyle('die-card');
                playClick(soundEnabled);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                playStyle === 'die-card'
                  ? 'bg-[#EA580C] text-white shadow-sm'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              1–6 Die &amp; 6-Word Card
            </button>
          </div>

          <span className="text-xs font-extrabold text-[#525B6E]">
            {activePool.length} Prompts Active
          </span>
        </div>

        {/* 4 Selectable Prompt Decks */}
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
            Active Prompt Decks (Mix &amp; Match!)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(Object.keys(TELESTRATIONS_DECK_META) as TelestrationsDeckId[]).map((deckId) => {
              const meta = TELESTRATIONS_DECK_META[deckId];
              const active = selectedDecks.includes(deckId);
              const count = TELESTRATIONS_PROMPTS.filter((p) => p.deck === deckId).length;
              return (
                <button
                  key={deckId}
                  type="button"
                  onClick={() => toggleDeck(deckId)}
                  className={`p-2.5 rounded-xl border-2 text-left transition ${
                    active ? 'shadow-sm' : 'bg-[#FAF7F2] border-[#E5DFD3] opacity-65 hover:opacity-100'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: meta.badgeBg,
                          borderColor: meta.borderHex,
                          color: meta.badgeText,
                        }
                      : undefined
                  }
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-extrabold">{meta.label}</span>
                    <span className="text-[10px] font-bold opacity-80">{count}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Inline 60-Second Sketch Timer Strip (Always handy for both modes!) */}
      <div className="cardstock-card rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`px-3.5 py-1.5 rounded-xl font-display text-2xl font-extrabold tabular-nums border-2 ${
              timerFinished || drawSec <= 10
                ? 'bg-[#FEF2F2] text-[#BE123C] border-[#FDA4AF]'
                : 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]'
            }`}
          >
            0:{drawSec.toString().padStart(2, '0')}
          </div>
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#1F2430]">
              60-Second Sketch Timer
            </div>
            <div className="text-xs text-[#525B6E]">
              {timerFinished
                ? 'Markers DOWN! Pass whiteboards LEFT!'
                : timerRunning
                  ? 'Sketch fast — no letters or numbers!'
                  : 'Press Start when everyone’s ready to draw'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!timerRunning ? (
            <button
              type="button"
              onClick={() => {
                if (drawSec <= 0) setDrawSec(60);
                setTimerFinished(false);
                setTimerRunning(true);
                playChime(soundEnabled);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-extrabold text-xs text-white bg-[#C2410C] hover:bg-[#9A3412] transition"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {drawSec < 60 && drawSec > 0 ? 'Resume' : 'Start 60s'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setTimerRunning(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-extrabold text-xs text-white bg-[#B45309] hover:bg-[#92400E] transition"
            >
              <Pause className="w-3.5 h-3.5 fill-current" />
              Pause
            </button>
          )}
          <button
            type="button"
            onClick={() => resetDrawTimer(false)}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl font-bold text-xs text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            60s
          </button>
        </div>
      </div>

      {/* === MODE A: CLASSIC 6-WORD CARD & 1-6 DIE ROLLER === */}
      {playStyle === 'die-card' && (
        <div className="cardstock-card rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#C2410C]">
                Classic Telestrations Word Card
              </span>
              <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                Roll the 1–6 Die to Lock Your Secret Word
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={rollSixSidedDie}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-sm text-white bg-[#C2410C] hover:bg-[#9A3412] shadow-sm transition"
              >
                <Dices className={`w-5 h-5 ${isRolling ? 'animate-wobble' : ''}`} />
                {dieValue ? `Rolled #${dieValue} — Re-Roll` : 'Roll 1–6 Die'}
              </button>
              <button
                type="button"
                onClick={dealNewSixWordCard}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                <RefreshCw className="w-4 h-4" />
                New Card
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {cardWords.map((item, idx) => {
              const num = idx + 1;
              const isPicked = dieValue === num;
              const deckMeta = TELESTRATIONS_DECK_META[item.deck];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setDieValue(num);
                    playClick(soundEnabled);
                  }}
                  className={`flex items-center gap-3 p-4 rounded-2xl border-2 text-left transition ${
                    isPicked
                      ? 'bg-[#FFF7ED] border-[#EA580C] shadow-md scale-[1.01]'
                      : 'bg-white border-[#E5DFD3] hover:bg-[#FAF7F2]'
                  }`}
                >
                  <span
                    className={`w-10 h-10 rounded-xl font-display text-xl font-extrabold flex items-center justify-center shrink-0 ${
                      isPicked
                        ? 'bg-[#EA580C] text-white'
                        : 'bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]'
                    }`}
                  >
                    {num}
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-lg font-extrabold text-[#1F2430] leading-tight">
                      {item.text}
                    </div>
                    <span
                      className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold"
                      style={{
                        backgroundColor: deckMeta.badgeBg,
                        color: deckMeta.badgeText,
                      }}
                    >
                      {deckMeta.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* === MODE B: PASS-THE-PHONE CIRCLE DEALER & SYNCHRONIZED RELAY === */}
      {playStyle === 'circle-dealer' && (
        <>
          {/* STEP 1: CIRCLE SETUP */}
          {circlePhase === 'setup' && (
            <div className="cardstock-card rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#C2410C]">
                    Round {roundNumber} • {circlePlayers.length} Whiteboards in the Circle
                  </span>
                  <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
                    Seat Order Around the Table (Clockwise)
                  </h3>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#FFF7ED] text-[#9A3412] border border-[#FDBA74]">
                  {circlePlayers.length % 2 === 0
                    ? 'Even Group → Draw First!'
                    : 'Odd Group → Pass Word Left First!'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {circlePlayers.map((p, idx) => {
                  const col = getMarkerColor(p.colorId);
                  return (
                    <div
                      key={p.id}
                      className="flex items-center gap-2 p-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3]"
                    >
                      <span
                        className="w-6 h-6 rounded-lg text-[11px] font-extrabold text-white flex items-center justify-center shrink-0"
                        style={{ backgroundColor: col.buttonBg }}
                      >
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={p.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCirclePlayers((prev) =>
                            prev.map((item) => (item.id === p.id ? { ...item, name: val } : item))
                          );
                        }}
                        aria-label={`Seat ${idx + 1} player name`}
                        className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                      />
                      {circlePlayers.length > 4 && (
                        <button
                          type="button"
                          onClick={() => removeCirclePlayer(p.id)}
                          className="p-1 rounded-lg text-[#64748B] hover:text-[#BE123C] hover:bg-white"
                          title="Remove seat"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {circlePlayers.length < 12 && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') addCirclePlayer();
                    }}
                    placeholder="Add player around the circle (up to 12 whiteboards)…"
                    className="flex-1 px-3.5 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                  />
                  <button
                    type="button"
                    onClick={addCirclePlayer}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs text-white bg-[#1F2430] hover:bg-[#11151D] transition"
                  >
                    <Plus className="w-4 h-4" />
                    Add
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={startCircleDeal}
                className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl font-extrabold text-base text-white bg-[#C2410C] hover:bg-[#9A3412] shadow-md transition"
              >
                <Sparkles className="w-5 h-5" />
                Deal Private Secret Prompts to All {circlePlayers.length} Players
              </button>
            </div>
          )}

          {/* STEP 2: PASS-THE-PHONE PRIVATE WORD DEALER */}
          {circlePhase === 'dealing' && circlePlayers[dealIdx] && (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1 text-xs font-extrabold text-[#525B6E]">
                <span>
                  Prompt {dealIdx + 1} of {circlePlayers.length}
                </span>
                <span>App remembers every secret word for the Grand Reveal!</span>
              </div>

              <PrivacyCurtain
                mode="tap"
                playerName={circlePlayers[dealIdx].name}
                markerColorId={circlePlayers[dealIdx].colorId}
                title={`Pass Phone to ${circlePlayers[dealIdx].name}`}
                subtitle="Tap below to view your secret Telestrations prompt privately. Don’t say it aloud!"
                revealLabel={`Reveal ${circlePlayers[dealIdx].name}’s Secret Word`}
                doneLabel={
                  dealIdx + 1 < circlePlayers.length
                    ? `Hide & Pass to ${circlePlayers[dealIdx + 1].name}`
                    : 'Hide & Start Drawing Relay!'
                }
                onDone={() => {
                  playClick(soundEnabled);
                  if (dealIdx + 1 < circlePlayers.length) {
                    setDealIdx((i) => i + 1);
                  } else {
                    setCirclePhase('relay');
                    playChime(soundEnabled);
                  }
                }}
                resetKey={`tel-deal-${roundNumber}-${dealIdx}`}
              >
                <div className="text-center py-3 space-y-3">
                  <span className="text-xs font-extrabold uppercase tracking-widest text-[#C2410C]">
                    Your Secret Starting Prompt
                  </span>
                  <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                    {circlePlayers[dealIdx].secretPrompt}
                  </div>
                  <p className="text-xs text-[#525B6E]">
                    {circlePlayers.length % 2 === 0
                      ? 'Memorize it — you’ll sketch this on your whiteboard right away!'
                      : 'Odd group! Write this word secretly on your whiteboard so you can pass it LEFT first!'}
                  </p>
                  <button
                    type="button"
                    onClick={rerollCurrentPlayerPrompt}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#FAF7F2] border border-[#D3C9B8] text-[#1F2430] hover:bg-[#EAE1D3]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Swap Prompt
                  </button>
                </div>
              </PrivacyCurtain>
            </div>
          )}

          {/* STEP 3: SYNCHRONIZED DRAW -> PASS LEFT -> GUESS TRACKER */}
          {circlePhase === 'relay' && currentStep && (
            <div className="cardstock-card rounded-3xl overflow-hidden">
              <div
                className={`px-5 py-4 text-center border-b ${
                  currentStep.kind === 'draw'
                    ? 'bg-[#FFF7ED] border-[#FDBA74]'
                    : 'bg-[#EFF6FF] border-[#BFDBFE]'
                }`}
              >
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${
                    currentStep.kind === 'draw'
                      ? 'bg-[#EA580C] text-white'
                      : 'bg-[#1D4ED8] text-white'
                  }`}
                >
                  {currentStep.kind === 'draw' ? (
                    <Pencil className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                  Step {currentStep.stepNumber} of {relaySteps.length}
                </span>
                <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] mt-2">
                  {currentStep.title}
                </h3>
                <p className="text-sm sm:text-base font-medium text-[#525B6E] mt-1.5 max-w-xl mx-auto">
                  {currentStep.instruction}
                </p>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                {/* Visual Pass-Left Synchronizer Banner */}
                <div className="rounded-2xl bg-[#FAF7F2] border-2 border-dashed border-[#D3C9B8] p-4 flex flex-wrap items-center justify-center gap-3 text-center">
                  <div className="inline-flex items-center gap-2 font-extrabold text-sm text-[#1F2430]">
                    <span className="px-2.5 py-1 rounded-lg bg-[#FFF7ED] text-[#C2410C] border border-[#FDBA74]">
                      1. {currentStep.kind === 'draw' ? 'Sketch (60s)' : 'Write Guess'}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#525B6E]" />
                    <span className="px-2.5 py-1 rounded-lg bg-white text-[#1F2430] border border-[#D3C9B8]">
                      2. Flip Face-Down
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#525B6E]" />
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                      <ArrowLeft className="w-3.5 h-3.5" />
                      3. Pass LEFT Together!
                    </span>
                  </div>
                </div>

                {/* Progress Step Pills */}
                <div className="flex flex-wrap justify-center gap-1.5">
                  {relaySteps.map((s, idx) => (
                    <button
                      key={s.stepNumber}
                      type="button"
                      onClick={() => {
                        setRelayStepIdx(idx);
                        resetDrawTimer(false);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                        idx === relayStepIdx
                          ? s.kind === 'draw'
                            ? 'bg-[#EA580C] text-white border-[#EA580C]'
                            : 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                          : idx < relayStepIdx
                            ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                            : 'bg-white text-[#525B6E] border-[#E5DFD3]'
                      }`}
                    >
                      {s.stepNumber}. {s.kind === 'draw' ? 'Draw' : 'Guess'}
                    </button>
                  ))}
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {currentStep.kind === 'draw' && !timerRunning && (
                    <button
                      type="button"
                      onClick={() => resetDrawTimer(true)}
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl font-extrabold text-sm text-white bg-[#C2410C] hover:bg-[#9A3412] shadow-sm transition"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Start 60s Draw Timer
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleNextRelayStep}
                    className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl font-extrabold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] shadow-md transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {relayStepIdx + 1 < relaySteps.length
                      ? `Everyone Passed Left → Next: ${relaySteps[relayStepIdx + 1].kind === 'draw' ? 'DRAW' : 'GUESS'}`
                      : 'All Boards Home → GRAND REVEAL!'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: GRAND REVEAL GALLERY & FRIENDLY SCORING */}
          {circlePhase === 'reveal' && (
            <div className="cardstock-card rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] mb-1">
                    <Trophy className="w-3.5 h-3.5" />
                    Grand Reveal — Round {roundNumber}
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                    Compare Original Prompt vs. Final Whiteboard!
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={revealAllChains}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs text-white bg-[#C2410C] hover:bg-[#9A3412] transition"
                  >
                    <Eye className="w-4 h-4" />
                    Reveal All Words
                  </button>
                  <button
                    type="button"
                    onClick={openScorekeeper}
                    className="px-3.5 py-2 rounded-xl font-bold text-xs text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    Scorekeeper
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {circlePlayers.map((p) => {
                  const col = getMarkerColor(p.colorId);
                  return (
                    <div
                      key={p.id}
                      className="rounded-2xl border-2 bg-white p-4 space-y-3"
                      style={{ borderColor: p.revealed ? col.hex : '#E5DFD3' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3.5 h-3.5 rounded-full"
                            style={{ backgroundColor: col.hex }}
                          />
                          <span className="font-extrabold text-sm text-[#1F2430]">
                            {p.name}’s Chain
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleRevealChain(p.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#FAF7F2] border border-[#D3C9B8] text-[#1F2430] hover:bg-[#EAE1D3]"
                        >
                          {p.revealed ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" /> Hide
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" /> Reveal Start Word
                            </>
                          )}
                        </button>
                      </div>

                      <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 text-center">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                          Original Secret Prompt
                        </div>
                        <div className="font-display text-xl font-extrabold text-[#1F2430] mt-0.5">
                          {p.revealed ? p.secretPrompt : '• • • Tap Reveal • • •'}
                        </div>
                      </div>

                      {p.revealed && (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={p.finalGuess}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCirclePlayers((prev) =>
                                prev.map((item) =>
                                  item.id === p.id ? { ...item, finalGuess: val } : item
                                )
                              );
                            }}
                            placeholder="Optional: log what it mutated into…"
                            className="w-full px-3 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                          />
                          {p.linkedPlayerId && (
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => awardFriendlyPoint(p, 'Favorite Sketch')}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#FFF7ED] text-[#9A3412] border border-[#FDBA74] hover:bg-[#FFEDD5]"
                              >
                                +1 Fav Sketch
                              </button>
                              <button
                                type="button"
                                onClick={() => awardFriendlyPoint(p, 'Favorite Guess')}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] hover:bg-[#DBEAFE]"
                              >
                                +1 Fav Guess
                              </button>
                              <button
                                type="button"
                                onClick={() => awardFriendlyPoint(p, 'Exact Match!')}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] hover:bg-[#D1FAE5]"
                              >
                                +1 Exact Match
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={startNewRound}
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl font-extrabold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
                >
                  <Users className="w-4 h-4" />
                  Play Round {roundNumber + 1} (Fresh Prompts!)
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default TelestrationsCompanion;
