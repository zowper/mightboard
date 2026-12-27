import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Shuffle,
  Eye,
  EyeOff,
  Timer,
  Play,
  Pause,
  RotateCcw,
  Trophy,
  Check,
  Sparkles,
  ArrowRight,
  Target,
  ShieldAlert,
  Radio,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import {
  ChoicePills,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  OptionsDisclosure,
  PassPhoneCard,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  ShowTableButton,
  StageCard,
} from '../../components/GameFlow';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import {
  CHAMELEON_COLS,
  CHAMELEON_ROWS,
  CHAMELEON_TOPIC_CARDS,
  getCoordinateLabel,
  type ChameleonTopicCard,
} from '../data/the-chameleon';

interface DealSeat {
  id: string;
  name: string;
  colorId: MarkerColorId;
  isScorekeeperPlayer: boolean;
}

type Stage = 'setup' | 'dealing' | 'table' | 'accuse' | 'final-guess' | 'resolved';

interface SyncedDiscussionClock {
  running: boolean;
  endAtMs: number | null;
  remainingSeconds: number;
  totalSeconds: number;
}

interface ChameleonPublicState {
  round: number;
  card: ChameleonTopicCard;
  stage: 'setup' | 'dealt' | 'accusing' | 'final-guess' | 'resolved';
  playerCount: number;
  startingSpeakerName: string;
  discussionTimer: SyncedDiscussionClock;
  accusedName: string | null;
  /** ONLY set once Chameleon is caught and taking their final guess (or resolved) */
  caughtChameleonId: string | null;
  caughtChameleonName: string | null;
  /** STRICTLY null until stage === 'resolved'! */
  revealedSecretCellIndex: number | null;
  revealedChameleonName: string | null;
  chameleonGuessIdx: number | null;
  outcome: 'escaped' | 'caught-guessed' | 'caught-missed' | null;
}

interface ChameleonPrivateState {
  role: 'detective' | 'chameleon';
  coord?: string;
  word?: string;
}

function useSyncedSeconds(clock: SyncedDiscussionClock | null | undefined): number {
  const [secs, setSecs] = useState<number>(clock?.remainingSeconds ?? 0);
  useEffect(() => {
    if (!clock) {
      setSecs(0);
      return;
    }
    if (!clock.running || !clock.endAtMs) {
      setSecs(clock.remainingSeconds);
      return;
    }
    const tick = () => {
      setSecs(Math.max(0, Math.ceil((clock.endAtMs! - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [clock?.running, clock?.endAtMs, clock?.remainingSeconds]);
  return secs;
}

function shuffleCards<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const FALLBACK_COLORS: MarkerColorId[] = [
  'emerald',
  'cobalt',
  'coral',
  'marigold',
  'plum',
  'teal',
  'crimson',
  'indigo',
  'cyan',
  'lime',
];

const PLAYER_COUNT_OPTIONS = [3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({
  value: n,
  label: String(n),
}));

const TIMER_PRESETS = [
  { value: 60, label: '1m' },
  { value: 90, label: '1.5m' },
  { value: 120, label: '2m' },
  { value: 180, label: '3m' },
];

const formatClock = (sec: number) => {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

const formatDurationShort = (sec: number) => {
  if (sec === 90) return '1.5m';
  return sec >= 60 ? `${sec / 60}m` : `${sec}s`;
};

const TheChameleonModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  soundEnabled,
}) => {
  const sync = useGameSync<ChameleonPublicState, ChameleonPrivateState>(game.id);

  const [cardDeck, setCardDeck] = useState<ChameleonTopicCard[]>(() =>
    shuffleCards(CHAMELEON_TOPIC_CARDS)
  );
  const [cardIdx, setCardIdx] = useState(0);
  const [round, setRound] = useState(1);

  // Participating player toggles (or fallback count when scorekeeper has < 3 players)
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [fallbackCount, setFallbackCount] = useState(5);

  const seats: DealSeat[] = useMemo(() => {
    if (sync.isLiveRoom && sync.members.length > 0) {
      return sync.members
        .filter((m) => !excludedIds.includes(m.id))
        .map((m) => ({
          id: m.id,
          name: m.name,
          colorId: m.colorId,
          isScorekeeperPlayer: true,
        }));
    }
    const activePlayers = players.filter((p) => !excludedIds.includes(p.id));
    if (players.length >= 3) {
      return activePlayers.map((p) => ({
        id: p.id,
        name: p.name,
        colorId: p.colorId,
        isScorekeeperPlayer: true,
      }));
    }
    return Array.from({ length: fallbackCount }, (_, idx) => ({
      id: `seat-${idx + 1}`,
      name: players[idx]?.name ?? `Player ${idx + 1}`,
      colorId: players[idx]?.colorId ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
      isScorekeeperPlayer: Boolean(players[idx]),
    }));
  }, [sync.isLiveRoom, sync.members, players, excludedIds, fallbackCount]);

  // Active deal state
  const [stage, setStage] = useState<Stage>('setup');
  const [chameleonSeatId, setChameleonSeatId] = useState<string>('');
  const [secretCellIndex, setSecretCellIndex] = useState<number>(0);
  const [dealPointer, setDealPointer] = useState(0);
  const [startingSpeakerIdx, setStartingSpeakerIdx] = useState(0);
  const [roleCardHidden, setRoleCardHidden] = useState(false);

  // Discussion Timer
  const [timerDuration, setTimerDuration] = useState(120);
  const [timerRemaining, setTimerRemaining] = useState(120);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerEndAtMs, setTimerEndAtMs] = useState<number | null>(null);

  // Resolution state
  const [accusedSeatId, setAccusedSeatId] = useState<string | null>(null);
  const [chameleonGuessIdx, setChameleonGuessIdx] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<
    'escaped' | 'caught-guessed' | 'caught-missed' | null
  >(null);
  const [scoresCommitted, setScoresCommitted] = useState(false);

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const lastTickSecRef = useRef<number | null>(null);

  const currentCard = cardDeck[cardIdx % cardDeck.length];
  const secretCoord = getCoordinateLabel(secretCellIndex);
  const secretWord = currentCard.words[secretCellIndex];
  const chameleonSeat = seats.find((s) => s.id === chameleonSeatId) ?? null;

  // Drift-free discussion timer synced to timerEndAtMs (Host / Solo authoritative)
  useEffect(() => {
    if (sync.isGuest) return;
    if (stage !== 'table' || !timerRunning || !timerEndAtMs) {
      lastTickSecRef.current = null;
      return;
    }
    const tick = () => {
      const next = Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000));
      setTimerRemaining(next);
      if (lastTickSecRef.current !== null && next < lastTickSecRef.current) {
        if (next === 0) {
          setTimerRunning(false);
          setTimerEndAtMs(null);
          playBuzzer(soundRef.current);
        } else if (next <= 5) {
          playTick(true, soundRef.current);
        } else if (next <= 10) {
          playTick(false, soundRef.current);
        }
      }
      lastTickSecRef.current = next;
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [sync.isGuest, stage, timerRunning, timerEndAtMs]);

  const handleChameleonFinalGuess = (cellIdx: number) => {
    setChameleonGuessIdx(cellIdx);
    if (cellIdx === secretCellIndex) {
      setOutcome('caught-guessed');
      playChime(soundEnabled);
    } else {
      setOutcome('caught-missed');
      playChime(soundEnabled);
    }
    setStage('resolved');
  };

  // Host listens for caught Guest Chameleon tapping their final guess right on their own phone!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (type === 'final-guess' && stage === 'final-guess' && from.id === chameleonSeatId) {
        const cellIdx = (payload as { cellIdx?: number } | undefined)?.cellIdx;
        if (typeof cellIdx === 'number' && cellIdx >= 0 && cellIdx < 16) {
          handleChameleonFinalGuess(cellIdx);
        }
      }
    });
  });

  // Host publishes Live Table state with STRICT ZERO-LEAK PRIVACY!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const mappedStage: ChameleonPublicState['stage'] =
      stage === 'setup'
        ? 'setup'
        : stage === 'dealing' || stage === 'table'
          ? 'dealt'
          : stage === 'accuse'
            ? 'accusing'
            : stage === 'final-guess'
              ? 'final-guess'
              : 'resolved';

    const startingSpeakerName =
      seats.length > 0 ? seats[startingSpeakerIdx % seats.length].name : 'Player 1';
    const accusedName =
      accusedSeatId ? seats.find((s) => s.id === accusedSeatId)?.name ?? null : null;

    const publicState: ChameleonPublicState = {
      round,
      card: currentCard,
      stage: mappedStage,
      playerCount: seats.length,
      startingSpeakerName,
      discussionTimer: {
        running: stage === 'table' && timerRunning,
        endAtMs: stage === 'table' && timerRunning ? timerEndAtMs : null,
        remainingSeconds: timerRemaining,
        totalSeconds: timerDuration,
      },
      accusedName,
      caughtChameleonId: stage === 'final-guess' || stage === 'resolved' ? chameleonSeatId : null,
      caughtChameleonName:
        stage === 'final-guess' || stage === 'resolved' ? chameleonSeat?.name ?? null : null,
      // STRICTLY null until resolved!
      revealedSecretCellIndex: stage === 'resolved' ? secretCellIndex : null,
      revealedChameleonName: stage === 'resolved' ? chameleonSeat?.name ?? null : null,
      chameleonGuessIdx: stage === 'resolved' ? chameleonGuessIdx : null,
      outcome: stage === 'resolved' ? outcome : null,
    };

    const privateByMemberId: Record<string, ChameleonPrivateState | null> = {};
    sync.members.forEach((m) => {
      const isPlaying = seats.some((s) => s.id === m.id);
      if (stage === 'setup' || !chameleonSeatId || !isPlaying) {
        privateByMemberId[m.id] = null;
      } else if (m.id === chameleonSeatId) {
        privateByMemberId[m.id] = { role: 'chameleon' };
      } else {
        privateByMemberId[m.id] = {
          role: 'detective',
          coord: secretCoord,
          word: secretWord,
        };
      }
    });

    sync.publishState(publicState, privateByMemberId);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    round,
    currentCard,
    stage,
    seats,
    startingSpeakerIdx,
    timerRunning,
    timerEndAtMs,
    timerRemaining,
    timerDuration,
    accusedSeatId,
    chameleonSeatId,
    chameleonSeat?.name,
    secretCellIndex,
    secretCoord,
    secretWord,
    chameleonGuessIdx,
    outcome,
  ]);

  const guestTimerSecs = useSyncedSeconds(sync.publicState?.discussionTimer);

  // Auto-unhide Guest's private role card when a new round is dealt
  const guestDealKey = sync.publicState
    ? `${sync.publicState.round}-${sync.publicState.stage}`
    : '';
  useEffect(() => {
    if (!sync.isGuest) return;
    if (sync.publicState?.stage === 'dealt') {
      setRoleCardHidden(false);
    }
  }, [sync.isGuest, guestDealKey, sync.publicState?.stage]);

  // Reusable crisp 4x4 Topic Grid Renderer (mobile-overflow safe at 390px)
  const renderTopicGrid = (
    card: ChameleonTopicCard,
    options: {
      interactiveForFinalGuess?: boolean;
      onGuessCell?: (idx: number) => void;
      secretCell?: number | null;
      wrongGuessCell?: number | null;
      cardBadge?: string;
      showTableButton?: boolean;
    } = {}
  ) => {
    const {
      interactiveForFinalGuess = false,
      onGuessCell,
      secretCell = null,
      wrongGuessCell = null,
      cardBadge,
      showTableButton = false,
    } = options;

    return (
      <div className="cardstock-card rounded-2xl overflow-hidden">
        <div className="bg-[#ECFDF5] px-3.5 sm:px-4 py-3 border-b border-[#A7F3D0] flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#065F46]">
              4×4 Topic · {card.vibe}
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1F2430] leading-tight">
              {card.topic}
            </h2>
          </div>
          {(cardBadge || showTableButton) && (
            <div className="flex items-center gap-1.5 shrink-0">
              {cardBadge && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-white text-[#065F46] border border-[#A7F3D0]">
                  {cardBadge}
                </span>
              )}
              {showTableButton && (
                <ShowTableButton
                  title={`The Chameleon · ${card.topic}`}
                  subtitle="4×4 Topic Grid — Give one-word clues!"
                  accentColor="#059669"
                >
                  {renderTopicGrid(card, {
                    cardBadge,
                    secretCell,
                    wrongGuessCell,
                  })}
                </ShowTableButton>
              )}
            </div>
          )}
        </div>

        <div lang="en" className="p-1.5 sm:p-4 bg-white">
          {/* Column Headers A-D */}
          <div className="grid grid-cols-[16px_repeat(4,minmax(0,1fr))] sm:grid-cols-[24px_repeat(4,minmax(0,1fr))] gap-1 sm:gap-1.5 mb-1 sm:mb-1.5">
            <div />
            {CHAMELEON_COLS.map((col) => (
              <div
                key={col}
                className="text-center text-[10px] sm:text-[11px] font-extrabold uppercase text-[#065F46] bg-[#ECFDF5] rounded-md py-0.5 sm:py-1 border border-[#A7F3D0]"
              >
                {col}
              </div>
            ))}
          </div>

          {/* 4 Rows */}
          <div className="space-y-1 sm:space-y-1.5">
            {CHAMELEON_ROWS.map((rowNum, rIdx) => (
              <div
                key={rowNum}
                className="grid grid-cols-[16px_repeat(4,minmax(0,1fr))] sm:grid-cols-[24px_repeat(4,minmax(0,1fr))] gap-1 sm:gap-1.5 items-stretch"
              >
                <div className="flex items-center justify-center text-[10px] sm:text-[11px] font-extrabold text-[#065F46] bg-[#ECFDF5] rounded-md border border-[#A7F3D0]">
                  {rowNum}
                </div>
                {CHAMELEON_COLS.map((colLetter, cIdx) => {
                  const idx = rIdx * 4 + cIdx;
                  const word = card.words[idx];
                  const coord = `${colLetter}${rowNum}`;
                  const isSecret = secretCell !== null && idx === secretCell;
                  const isWrongGuess =
                    wrongGuessCell !== null &&
                    wrongGuessCell === idx &&
                    idx !== secretCell;

                  if (interactiveForFinalGuess && onGuessCell) {
                    return (
                      <button
                        key={coord}
                        type="button"
                        onClick={() => onGuessCell(idx)}
                        className="min-h-[54px] sm:min-h-[66px] px-0.5 py-1.5 sm:p-2 rounded-lg sm:rounded-xl border sm:border-2 border-[#D3C9B8] bg-[#FAF7F2] hover:bg-[#ECFDF5] hover:border-[#059669] transition flex flex-col items-center justify-center text-center group min-w-0"
                      >
                        <span className="text-[9px] sm:text-[10px] font-extrabold text-[#6B7280] group-hover:text-[#047857]">
                          {coord}
                        </span>
                        <span className="font-bold text-[10px] sm:text-sm tracking-tight sm:tracking-normal text-[#1F2430] leading-tight sm:leading-snug break-words hyphens-auto w-full">
                          {word}
                        </span>
                      </button>
                    );
                  }

                  return (
                    <div
                      key={coord}
                      className={`min-h-[54px] sm:min-h-[66px] px-0.5 py-1.5 sm:p-2 rounded-lg sm:rounded-xl border sm:border-2 flex flex-col items-center justify-center text-center transition min-w-0 ${
                        isSecret
                          ? 'bg-[#ECFDF5] border-[#059669] ring-2 ring-[#059669]/30'
                          : isWrongGuess
                            ? 'bg-[#FFF1F2] border-[#E11D48]'
                            : 'bg-[#FAF7F2] border-[#E5DFD3]'
                      }`}
                    >
                      <span
                        className={`text-[9px] sm:text-[10px] font-extrabold ${
                          isSecret
                            ? 'text-[#047857]'
                            : isWrongGuess
                              ? 'text-[#BE123C]'
                              : 'text-[#6B7280]'
                        }`}
                      >
                        {coord}
                        {isSecret ? ' ★' : ''}
                      </span>
                      <span className="font-bold text-[10px] sm:text-sm tracking-tight sm:tracking-normal text-[#1F2430] leading-tight sm:leading-snug break-words hyphens-auto w-full">
                        {word}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  // Private Role Banner for Live Table (used by BOTH Host and Guests so everyone plays fairly!)
  const renderMySecretRoleCard = (priv: ChameleonPrivateState | null, topic: string) => {
    if (!priv) return null;
    return (
      <div
        className={`cardstock-card rounded-2xl p-3.5 sm:p-4 border-2 ${
          priv.role === 'chameleon'
            ? 'border-[#059669] bg-[#ECFDF5]/60'
            : 'border-[#2563EB] bg-[#EFF6FF]/60'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {priv.role === 'chameleon' ? (
              <ShieldAlert className="w-4 h-4 text-[#047857]" />
            ) : (
              <Target className="w-4 h-4 text-[#1D4ED8]" />
            )}
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#1F2430]">
              Your Secret Role
            </span>
          </div>
          <SecondaryButton
            size="sm"
            onClick={() => setRoleCardHidden((h) => !h)}
            icon={roleCardHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          >
            {roleCardHidden ? 'Show' : 'Hide'}
          </SecondaryButton>
        </div>

        {!roleCardHidden && (
          <div className="mt-2.5 pt-2.5 border-t border-[#E5DFD3]">
            {priv.role === 'chameleon' ? (
              <div>
                <h3 className="font-display text-2xl font-extrabold text-[#047857]">
                  YOU ARE THE CHAMELEON
                </h3>
                <p className="text-xs text-[#525B6E] mt-0.5">
                  Topic: <strong>{topic}</strong>. Blend in and deduce the secret word.
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-3 py-1 rounded-xl bg-[#1F2430] text-white font-display text-xl font-extrabold tracking-wider">
                  {priv.coord}
                </span>
                <div>
                  <h3 className="font-display text-2xl font-extrabold text-[#1F2430] leading-tight">
                    {priv.word}
                  </h3>
                  <p className="text-xs text-[#525B6E]">Give a subtle 1-word clue.</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    const pub = sync.publicState;
    const priv = sync.myPrivate;

    if (!pub) {
      return (
        <StageCard>
          <div className="py-4 text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              Room {sync.roomCode}
            </span>
            <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
              Connecting to The Chameleon…
            </h3>
          </div>
        </StageCard>
      );
    }

    const amCaughtChameleon = Boolean(
      pub.stage === 'final-guess' && sync.me && pub.caughtChameleonId === sync.me.id
    );

    return (
      <div className="space-y-3">
        <CompactScoreStrip
          left={`Round ${pub.round}`}
          items={[
            { label: 'Players', value: pub.playerCount, tone: 'emerald' },
            ...(pub.stage === 'dealt'
              ? [{ label: 'Timer', value: formatClock(guestTimerSecs), tone: 'cobalt' as const }]
              : []),
          ]}
        />

        {pub.stage !== 'setup' &&
          (priv ? (
            renderMySecretRoleCard(priv, pub.card.topic)
          ) : (
            <div className="cardstock-card rounded-xl p-3 bg-[#FAF7F2] text-center text-xs font-bold text-[#525B6E]">
              Sitting out this round.
            </div>
          ))}

        {pub.stage === 'setup' && (
          <StageCard
            title={`Topic: ${pub.card.topic}`}
            hint="Waiting for Host to deal secret roles."
          >
            <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              {pub.card.vibe}
            </span>
          </StageCard>
        )}

        {pub.stage === 'dealt' && (
          <div className="cardstock-card rounded-xl px-3.5 py-2.5 bg-[#FAF7F2] flex flex-wrap items-center justify-between gap-2 text-xs text-[#525B6E]">
            <span>
              Starts: <strong className="text-[#1F2430]">{pub.startingSpeakerName}</strong>
            </span>
            <span className="font-extrabold text-[#1F2430] tabular-nums">
              {formatClock(guestTimerSecs)}
            </span>
          </div>
        )}

        {pub.stage === 'accusing' && (
          <StageCard
            accentColor="#E11D48"
            title="Time to Vote!"
            hint="Write your suspect and flip on 3-2-1."
          >
            <div />
          </StageCard>
        )}

        {pub.stage === 'final-guess' && (
          <StageCard
            accentColor="#D97706"
            eyebrow="Chameleon Caught"
            title={`${pub.caughtChameleonName} is the Chameleon!`}
            hint={
              amCaughtChameleon
                ? 'Tap your ONE final guess on the grid below!'
                : `Waiting for ${pub.caughtChameleonName}'s final guess…`
            }
          >
            <div />
          </StageCard>
        )}

        {pub.stage === 'resolved' && pub.outcome && pub.revealedSecretCellIndex !== null && (
          <StageCard
            accentColor="#059669"
            eyebrow={
              pub.outcome === 'escaped'
                ? 'Chameleon Escaped (+2)'
                : pub.outcome === 'caught-guessed'
                  ? 'Chameleon Guessed It (+1)'
                  : 'Detectives Win (+2 each)'
            }
            title={`Chameleon: ${pub.revealedChameleonName}`}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-bold">
              <span className="text-[#525B6E]">Secret:</span>
              <span className="px-2 py-0.5 rounded bg-[#1F2430] text-white font-extrabold">
                {getCoordinateLabel(pub.revealedSecretCellIndex)}
              </span>
              <span className="font-display font-extrabold text-[#047857] text-sm">
                {pub.card.words[pub.revealedSecretCellIndex]}
              </span>
            </div>
          </StageCard>
        )}

        {pub.stage !== 'setup' &&
          renderTopicGrid(pub.card, {
            interactiveForFinalGuess: amCaughtChameleon,
            onGuessCell: (cellIdx) => sync.sendAction('final-guess', { cellIdx }),
            secretCell: pub.revealedSecretCellIndex,
            wrongGuessCell: pub.chameleonGuessIdx,
            cardBadge: `Rd ${pub.round}`,
            showTableButton: pub.stage === 'dealt',
          })}
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const togglePlayerSeat = (playerId: string) => {
    setExcludedIds((prev) =>
      prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId]
    );
    playClick(soundEnabled);
  };

  const startDeal = () => {
    if (seats.length < 3) return;
    const randomChameleon = seats[Math.floor(Math.random() * seats.length)];
    const randomCell = Math.floor(Math.random() * 16);
    setChameleonSeatId(randomChameleon.id);
    setSecretCellIndex(randomCell);
    setDealPointer(0);
    setAccusedSeatId(null);
    setChameleonGuessIdx(null);
    setOutcome(null);
    setScoresCommitted(false);
    setTimerRunning(false);
    setTimerEndAtMs(null);
    setTimerRemaining(timerDuration);
    setRoleCardHidden(false);
    // In Live Table mode: ZERO phone passing — jump straight to 'table' while every phone receives its own secret!
    setStage(sync.isLiveRoom ? 'table' : 'dealing');
    playChime(soundEnabled);
  };

  const handleSeatDoneViewing = () => {
    if (dealPointer + 1 < seats.length) {
      setDealPointer((i) => i + 1);
      playClick(soundEnabled);
    } else {
      setStage('table');
      playChime(soundEnabled);
    }
  };

  const handleAccuseSeat = (seatId: string) => {
    setAccusedSeatId(seatId);
    setTimerRunning(false);
    setTimerEndAtMs(null);
    if (seatId === chameleonSeatId) {
      setStage('final-guess');
      playChime(soundEnabled);
    } else {
      setOutcome('escaped');
      setStage('resolved');
      playBuzzer(soundEnabled);
    }
  };

  const commitOutcomePoints = () => {
    if (scoresCommitted || !outcome) return;
    if (outcome === 'escaped' && chameleonSeat?.isScorekeeperPlayer) {
      awardPoints(chameleonSeat.id, 2, `Chameleon R${round} Escaped`);
    } else if (outcome === 'caught-guessed' && chameleonSeat?.isScorekeeperPlayer) {
      awardPoints(chameleonSeat.id, 1, `Chameleon R${round} Guessed Secret Word`);
    } else if (outcome === 'caught-missed') {
      seats.forEach((s) => {
        if (s.id !== chameleonSeatId && s.isScorekeeperPlayer) {
          awardPoints(s.id, 2, `Chameleon R${round} Detectives Won`);
        }
      });
    }
    setScoresCommitted(true);
    playChime(soundEnabled);
  };

  const advanceTopicCard = () => {
    if (cardIdx + 1 >= cardDeck.length) {
      setCardDeck(shuffleCards(CHAMELEON_TOPIC_CARDS));
      setCardIdx(0);
    } else {
      setCardIdx((i) => i + 1);
    }
  };

  const nextRound = () => {
    setRound((r) => r + 1);
    advanceTopicCard();
    setStartingSpeakerIdx((s) => (seats.length > 0 ? (s + 1) % seats.length : 0));
    setStage('setup');
    setAccusedSeatId(null);
    setChameleonGuessIdx(null);
    setOutcome(null);
    setScoresCommitted(false);
    setTimerRunning(false);
    setTimerEndAtMs(null);
    playClick(soundEnabled);
  };

  const cardBadge = `Card ${(cardIdx % cardDeck.length) + 1}/${cardDeck.length}`;
  const rosterSource = sync.isLiveRoom && sync.members.length > 0 ? sync.members : players;
  const wizardStep =
    stage === 'setup' ? 0 : stage === 'dealing' ? 1 : stage === 'table' ? 2 : 3;

  return (
    <div className="space-y-3">
      {/* Compact Status Strip */}
      <CompactScoreStrip
        left={`Round ${round}`}
        items={[
          { label: 'Players', value: seats.length, tone: 'emerald' },
          ...(sync.isLiveRoom
            ? [{ label: 'Live', value: 'Private Phones', tone: 'cobalt' as const }]
            : []),
        ]}
      />

      {/* 4-Step Wizard Bar */}
      <GameStepBar
        steps={['Setup', 'Deal Roles', 'Clue & Debate', 'Vote']}
        currentStep={wizardStep}
        accentColor={game.accentColor}
        onBack={
          stage === 'accuse'
            ? () => setStage('table')
            : stage === 'dealing'
              ? () => setStage('setup')
              : undefined
        }
      />

      {/* Host's OWN Private Role Card in Live Table mode */}
      {sync.isLiveRoom &&
        stage !== 'setup' &&
        stage !== 'resolved' &&
        renderMySecretRoleCard(sync.myPrivate, currentCard.topic)}

      {/* STEP 1: FOCUSED SETUP (No 4x4 grid spoiler pre-deal!) */}
      {stage === 'setup' && (
        <StageCard
          accentColor="#059669"
          eyebrow={`Topic · ${currentCard.vibe}`}
          title={currentCard.topic}
          headerAction={
            <SecondaryButton
              size="sm"
              onClick={() => {
                advanceTopicCard();
                playClick(soundEnabled);
              }}
              icon={<Sparkles className="w-3.5 h-3.5 text-[#059669]" />}
            >
              Next Topic
            </SecondaryButton>
          }
        >
          <div className="space-y-4">
            {rosterSource.length >= 3 ? (
              <div className="flex flex-wrap gap-1.5">
                {seats.map((s) => {
                  const c = getMarkerColor(s.colorId);
                  return (
                    <span
                      key={s.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]"
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: c.hex }}
                      />
                      {s.name}
                    </span>
                  );
                })}
              </div>
            ) : !sync.isLiveRoom ? (
              <ChoicePills
                label="Players"
                options={PLAYER_COUNT_OPTIONS}
                value={fallbackCount}
                onChange={(n) => {
                  setFallbackCount(n);
                  playClick(soundEnabled);
                }}
                accentColor="#047857"
                size="sm"
              />
            ) : (
              <p className="text-xs font-bold text-[#BE123C]">
                Need at least 3 players in the Live Table to deal roles.
              </p>
            )}

            {seats.length < 3 && !sync.isLiveRoom && (
              <p className="text-xs font-bold text-[#BE123C]">
                Enable at least 3 players in Options to deal roles.
              </p>
            )}

            <PrimaryButton
              fullWidth
              size="lg"
              tone="emerald"
              disabled={seats.length < 3}
              onClick={startDeal}
              icon={<Eye className="w-5 h-5" />}
            >
              {sync.isLiveRoom
                ? `Deal Privately to ${seats.length} Phones`
                : `Deal Secret Roles (${seats.length} Players)`}
            </PrimaryButton>
          </div>
        </StageCard>
      )}

      {/* STEP 2: PASS-THE-PHONE ROLE DEALER (Solo Mode Only) */}
      {stage === 'dealing' && seats[dealPointer] && (
        <PassPhoneCard
          mode="tap"
          playerName={seats[dealPointer].name}
          stepBadge={`Player ${dealPointer + 1} of ${seats.length}`}
          markerColorId={seats[dealPointer].colorId}
          resetKey={`${round}-${dealPointer}`}
          hint={`Topic: ${currentCard.topic}`}
          revealLabel={`Reveal ${seats[dealPointer].name}'s Role`}
          doneLabel={
            dealPointer + 1 < seats.length
              ? `Hide & Pass to ${seats[dealPointer + 1].name}`
              : 'Hide & Show Topic Grid'
          }
          onDone={handleSeatDoneViewing}
        >
          {seats[dealPointer].id === chameleonSeatId ? (
            <div className="text-center py-2 space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                <ShieldAlert className="w-3.5 h-3.5" />
                Secret Mission
              </span>
              <h3 className="font-display text-3xl font-extrabold text-[#047857]">
                YOU ARE THE CHAMELEON!
              </h3>
              <p className="text-xs text-[#525B6E]">
                Topic: <strong>{currentCard.topic}</strong> — blend in and deduce the word.
              </p>
            </div>
          ) : (
            <div className="text-center py-2 space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                <Target className="w-3.5 h-3.5" />
                Secret Word
              </span>
              <div className="flex items-center justify-center gap-2.5 flex-wrap">
                <span className="px-3.5 py-1.5 rounded-xl bg-[#1F2430] text-white font-display text-2xl sm:text-3xl font-extrabold tracking-wider">
                  {secretCoord}
                </span>
                <span className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                  {secretWord}
                </span>
              </div>
              <p className="text-xs text-[#525B6E]">Give a 1-word clue without tipping off the Chameleon.</p>
            </div>
          )}
        </PassPhoneCard>
      )}

      {/* STEP 3: TABLE TOPIC GRID & DISCUSSION TIMER */}
      {stage === 'table' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8">
            {renderTopicGrid(currentCard, { cardBadge, showTableButton: true })}
          </div>

          <div className="lg:col-span-4">
            <StageCard
              padding="compact"
              eyebrow="Clue & Debate"
              title="Give One-Word Clues"
              hint={
                seats[startingSpeakerIdx % seats.length]
                  ? `Starts with ${seats[startingSpeakerIdx % seats.length].name}`
                  : undefined
              }
            >
              <div className="space-y-3">
                {/* Compact Discussion Timer */}
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Timer className="w-4 h-4 text-[#059669] shrink-0" />
                    <span
                      className={`font-display text-2xl font-extrabold tabular-nums ${
                        timerRemaining <= 10 ? 'text-[#BE123C]' : 'text-[#1F2430]'
                      }`}
                    >
                      {formatClock(timerRemaining)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {!timerRunning ? (
                      <PrimaryButton
                        size="sm"
                        tone="cobalt"
                        onClick={() => {
                          const secs = timerRemaining === 0 ? timerDuration : timerRemaining;
                          setTimerRemaining(secs);
                          setTimerEndAtMs(Date.now() + secs * 1000);
                          setTimerRunning(true);
                          playChime(soundEnabled);
                        }}
                        icon={<Play className="w-3.5 h-3.5 fill-current" />}
                      >
                        Start
                      </PrimaryButton>
                    ) : (
                      <PrimaryButton
                        size="sm"
                        tone="amber"
                        onClick={() => {
                          setTimerRunning(false);
                          setTimerEndAtMs(null);
                        }}
                        icon={<Pause className="w-3.5 h-3.5 fill-current" />}
                      >
                        Pause
                      </PrimaryButton>
                    )}
                    <SecondaryButton
                      size="sm"
                      onClick={() => {
                        setTimerRunning(false);
                        setTimerEndAtMs(null);
                        setTimerRemaining(timerDuration);
                      }}
                      aria-label="Reset timer"
                      icon={<RotateCcw className="w-3.5 h-3.5" />}
                    >
                      Reset
                    </SecondaryButton>
                  </div>
                </div>

                <PrimaryButton
                  fullWidth
                  tone="coral"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerEndAtMs(null);
                    setStage('accuse');
                    playClick(soundEnabled);
                  }}
                  icon={<Target className="w-4 h-4" />}
                >
                  Vote &amp; Accuse
                </PrimaryButton>
              </div>
            </StageCard>
          </div>
        </div>
      )}

      {/* STEP 4a: VOTE / ACCUSE A SUSPECT */}
      {stage === 'accuse' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 lg:order-2">
            <StageCard
              accentColor="#BE123C"
              eyebrow="The Accusation"
              title="Tap the Voted Suspect"
              hint={`Tie-breaker: ${seats[startingSpeakerIdx % seats.length]?.name ?? 'Starter'}`}
            >
              <div className="space-y-2">
                {seats.map((s) => {
                  const c = getMarkerColor(s.colorId);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleAccuseSeat(s.id)}
                      className="w-full flex items-center justify-between gap-2 p-3 rounded-xl bg-white border-2 border-[#E5DFD3] hover:border-[#BE123C] hover:bg-[#FFF1F2] transition text-left"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span className="font-bold text-sm text-[#1F2430] truncate">{s.name}</span>
                      </div>
                      <span className="text-xs font-extrabold text-[#BE123C] shrink-0">
                        Accuse →
                      </span>
                    </button>
                  );
                })}
              </div>
            </StageCard>
          </div>

          <div className="lg:col-span-7 lg:order-1">
            {renderTopicGrid(currentCard, { cardBadge })}
          </div>
        </div>
      )}

      {/* STEP 4b: CHAMELEON CAUGHT -> FINAL GUESS ON THE 4x4 GRID */}
      {stage === 'final-guess' && (
        <div className="space-y-3">
          <StageCard
            accentColor="#D97706"
            eyebrow="Chameleon Caught!"
            title={`${chameleonSeat?.name} gets one final guess`}
            hint="Tap the suspected Secret Word on the 4×4 grid below."
            padding="compact"
          >
            <div />
          </StageCard>

          {renderTopicGrid(currentCard, {
            interactiveForFinalGuess: true,
            onGuessCell: handleChameleonFinalGuess,
            cardBadge,
          })}
        </div>
      )}

      {/* STEP 4c: RESOLVED & SCORE AWARD */}
      {stage === 'resolved' && outcome && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 lg:order-2">
            <RoundEndCard
              hideHallOfFame
              eyebrow={
                outcome === 'escaped'
                  ? 'Chameleon Escaped (+2 pts)'
                  : outcome === 'caught-guessed'
                    ? 'Chameleon Guessed It (+1 pt)'
                    : 'Detectives Win (+2 pts each)'
              }
              title={
                outcome === 'escaped'
                  ? `${chameleonSeat?.name} was the Chameleon!`
                  : outcome === 'caught-guessed'
                    ? `${chameleonSeat?.name} nailed ${secretWord}!`
                    : `${chameleonSeat?.name} missed!`
              }
              detail={
                outcome === 'escaped'
                  ? `${seats.find((s) => s.id === accusedSeatId)?.name} was innocent.`
                  : outcome === 'caught-missed'
                    ? `Guessed ${chameleonGuessIdx !== null ? currentCard.words[chameleonGuessIdx] : 'wrong'}.`
                    : undefined
              }
              tone={outcome === 'caught-missed' ? 'cobalt' : 'emerald'}
              primaryAction={{
                label: 'Next Round & Topic',
                onClick: nextRound,
                icon: <ArrowRight className="w-4 h-4" />,
                tone: 'cobalt',
              }}
            >
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3]">
                  <span className="text-xs font-bold uppercase text-[#525B6E]">Secret:</span>
                  <span className="px-2 py-0.5 rounded bg-[#1F2430] text-white text-xs font-extrabold">
                    {secretCoord}
                  </span>
                  <span className="font-display font-extrabold text-sm text-[#047857]">
                    {secretWord}
                  </span>
                </div>

                {rosterSource.length >= 3 &&
                  (!scoresCommitted ? (
                    <PrimaryButton
                      fullWidth
                      size="sm"
                      tone="emerald"
                      onClick={commitOutcomePoints}
                      icon={<Check className="w-4 h-4" />}
                    >
                      Award Round Points
                    </PrimaryButton>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-2 text-xs font-bold text-[#065F46] flex items-center gap-1.5">
                        <Check className="w-4 h-4 shrink-0" />
                        Points recorded!
                      </div>
                      {players.some((p) => p.score >= 5) && (
                        <div className="rounded-xl bg-[#FFFBEB] border border-[#D97706] px-3 py-2 text-xs font-extrabold text-[#92400E] flex items-center gap-1.5">
                          <Trophy className="w-4 h-4 text-[#B45309] shrink-0" />
                          <span>
                            5+ pts:{' '}
                            {players
                              .filter((p) => p.score >= 5)
                              .sort((a, b) => b.score - a.score)
                              .map((p) => `${p.name} (${p.score})`)
                              .join(', ')}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            </RoundEndCard>
          </div>

          <div className="lg:col-span-7 lg:order-1">
            {renderTopicGrid(currentCard, {
              secretCell: secretCellIndex,
              wrongGuessCell: chameleonGuessIdx,
              cardBadge,
            })}
          </div>
        </div>
      )}

      {/* COLLAPSED OPTIONS DISCLOSURE */}
      <OptionsDisclosure
        label="Options"
        summary={[`${CHAMELEON_TOPIC_CARDS.length} Topics`, `${formatDurationShort(timerDuration)} Timer`]}
      >
        <div>
          <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
            Topic Card
          </label>
          <select
            value={currentCard.id}
            onChange={(e) => {
              const idx = cardDeck.findIndex((c) => c.id === e.target.value);
              if (idx >= 0) {
                setCardIdx(idx);
                setStage('setup');
                playClick(soundEnabled);
              }
            }}
            className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#059669]"
          >
            {cardDeck.map((c) => (
              <option key={c.id} value={c.id}>
                {c.topic} ({c.vibe})
              </option>
            ))}
          </select>
        </div>

        <ChoicePills
          label="Discussion Timer"
          options={TIMER_PRESETS}
          value={timerDuration}
          onChange={(sec) => {
            setTimerRunning(false);
            setTimerEndAtMs(null);
            setTimerDuration(sec);
            setTimerRemaining(sec);
            playClick(soundEnabled);
          }}
          size="sm"
        />

        {rosterSource.length >= 3 && (
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
              Players (Tap to Sit Out)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {rosterSource.map((p) => {
                const included = !excludedIds.includes(p.id);
                const c = getMarkerColor(p.colorId);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => togglePlayerSeat(p.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                      included
                        ? 'text-white'
                        : 'bg-white text-[#6B7280] border-[#D3C9B8] line-through opacity-75'
                    }`}
                    style={
                      included
                        ? { backgroundColor: c.buttonBg, borderColor: c.buttonBg }
                        : undefined
                    }
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: included ? '#FFFFFF' : c.hex }}
                    />
                    {p.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          <SecondaryButton
            size="sm"
            onClick={() => {
              setCardDeck(shuffleCards(CHAMELEON_TOPIC_CARDS));
              setCardIdx(0);
              setStage('setup');
              playChime(soundEnabled);
            }}
            icon={<Shuffle className="w-3.5 h-3.5" />}
          >
            Shuffle Deck
          </SecondaryButton>
          <ConfirmButton
            label="Reset Game"
            confirmLabel="Confirm Reset?"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onConfirm={() => {
              setRound(1);
              setCardDeck(shuffleCards(CHAMELEON_TOPIC_CARDS));
              setCardIdx(0);
              setStartingSpeakerIdx(0);
              setExcludedIds([]);
              setStage('setup');
              setAccusedSeatId(null);
              setChameleonGuessIdx(null);
              setOutcome(null);
              setScoresCommitted(false);
              setTimerRunning(false);
              setTimerEndAtMs(null);
              setTimerRemaining(timerDuration);
              playChime(soundEnabled);
            }}
          />
        </div>
      </OptionsDisclosure>
    </div>
  );
};

export default TheChameleonModule;
