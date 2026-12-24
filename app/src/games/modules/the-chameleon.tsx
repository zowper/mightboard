import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Shuffle,
  Users,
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
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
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

const formatClock = (sec: number) => {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

const TheChameleonModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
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

  // Reusable crisp 4x4 Topic Grid Renderer
  const renderTopicGrid = (
    card: ChameleonTopicCard,
    options: {
      interactiveForFinalGuess?: boolean;
      onGuessCell?: (idx: number) => void;
      secretCell?: number | null;
      wrongGuessCell?: number | null;
      cardBadge?: string;
    } = {}
  ) => {
    const {
      interactiveForFinalGuess = false,
      onGuessCell,
      secretCell = null,
      wrongGuessCell = null,
      cardBadge,
    } = options;

    return (
      <div className="cardstock-card rounded-2xl overflow-hidden">
        <div className="bg-[#ECFDF5] px-5 py-3.5 border-b border-[#A7F3D0] flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
              4×4 Topic Card · {card.vibe}
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] leading-tight">
              {card.topic}
            </h2>
          </div>
          {cardBadge && (
            <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-white text-[#065F46] border border-[#A7F3D0]">
              {cardBadge}
            </span>
          )}
        </div>

        <div className="p-3 sm:p-5 bg-white">
          {/* Column Headers A-D */}
          <div className="grid grid-cols-[28px_1fr_1fr_1fr_1fr] gap-2 mb-2">
            <div />
            {CHAMELEON_COLS.map((col) => (
              <div
                key={col}
                className="text-center text-xs font-extrabold uppercase tracking-widest text-[#065F46] bg-[#ECFDF5] rounded-lg py-1 border border-[#A7F3D0]"
              >
                {col}
              </div>
            ))}
          </div>

          {/* 4 Rows */}
          <div className="space-y-2">
            {CHAMELEON_ROWS.map((rowNum, rIdx) => (
              <div
                key={rowNum}
                className="grid grid-cols-[28px_1fr_1fr_1fr_1fr] gap-2 items-stretch"
              >
                <div className="flex items-center justify-center text-xs font-extrabold text-[#065F46] bg-[#ECFDF5] rounded-lg border border-[#A7F3D0]">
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
                        className="min-h-[60px] sm:min-h-[70px] p-2 rounded-xl border-2 border-[#D3C9B8] bg-[#FAF7F2] hover:bg-[#ECFDF5] hover:border-[#059669] transition flex flex-col items-center justify-center text-center group"
                      >
                        <span className="text-[10px] font-extrabold text-[#6B7280] group-hover:text-[#047857]">
                          {coord}
                        </span>
                        <span className="font-bold text-xs sm:text-sm text-[#1F2430] leading-tight">
                          {word}
                        </span>
                      </button>
                    );
                  }

                  return (
                    <div
                      key={coord}
                      className={`min-h-[60px] sm:min-h-[70px] p-2 rounded-xl border-2 flex flex-col items-center justify-center text-center transition ${
                        isSecret
                          ? 'bg-[#ECFDF5] border-[#059669] ring-2 ring-[#059669]/30'
                          : isWrongGuess
                            ? 'bg-[#FFF1F2] border-[#E11D48]'
                            : 'bg-[#FAF7F2] border-[#E5DFD3]'
                      }`}
                    >
                      <span
                        className={`text-[10px] font-extrabold ${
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
                      <span className="font-bold text-xs sm:text-sm text-[#1F2430] leading-tight">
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
        className={`cardstock-card rounded-2xl p-4 sm:p-5 border-2 ${
          priv.role === 'chameleon'
            ? 'border-[#059669] bg-[#ECFDF5]/60'
            : 'border-[#2563EB] bg-[#EFF6FF]/60'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {priv.role === 'chameleon' ? (
              <ShieldAlert className="w-5 h-5 text-[#047857]" />
            ) : (
              <Target className="w-5 h-5 text-[#1D4ED8]" />
            )}
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#1F2430]">
              Your Private Role (Only Visible on Your Phone)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRoleCardHidden((h) => !h)}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            {roleCardHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {roleCardHidden ? 'Show Secret' : 'Hide Secret'}
          </button>
        </div>

        {!roleCardHidden && (
          <div className="mt-3 pt-3 border-t border-[#E5DFD3]">
            {priv.role === 'chameleon' ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#047857]">
                    YOU ARE THE CHAMELEON!
                  </h3>
                  <p className="text-xs text-[#525B6E] mt-0.5">
                    Topic: <strong>{topic}</strong>. Blend in, listen closely, and deduce the
                    secret word!
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <span className="px-3.5 py-1.5 rounded-xl bg-[#1F2430] text-white font-display text-2xl font-extrabold tracking-wider">
                  {priv.coord}
                </span>
                <div>
                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] leading-tight">
                    {priv.word}
                  </h3>
                  <p className="text-xs text-[#525B6E]">
                    Detective! Give a 1-word clue that proves you know it without tipping off the
                    Chameleon.
                  </p>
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
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Live Table · Room {sync.roomCode}
          </div>
          <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
            Connecting to The Chameleon Table…
          </h3>
        </div>
      );
    }

    const amCaughtChameleon = Boolean(
      pub.stage === 'final-guess' && sync.me && pub.caughtChameleonId === sync.me.id
    );

    return (
      <div className="space-y-5">
        {/* Guest Top Status */}
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3.5 h-3.5" />
              Live Table · Round {pub.round}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
              {pub.playerCount} Players · 1 Chameleon
            </span>
            {pub.stage === 'dealt' && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] tabular-nums">
                <Timer className="w-3.5 h-3.5" />
                {formatClock(guestTimerSecs)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={openScorekeeper}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
          >
            <Trophy className="w-3.5 h-3.5" />
            Scoreboard
          </button>
        </div>

        {/* Private Role Card directly on Guest's phone — ZERO phone passing! */}
        {pub.stage !== 'setup' &&
          (priv ? (
            renderMySecretRoleCard(priv, pub.card.topic)
          ) : (
            <div className="cardstock-card rounded-2xl p-4 bg-[#FAF7F2] text-center text-xs font-bold text-[#525B6E]">
              Spectator Mode — You&apos;re sitting out this round. Enjoy watching the debate!
            </div>
          ))}

        {/* Phase-Specific Guest Banners */}
        {pub.stage === 'setup' && (
          <div className="cardstock-card rounded-2xl p-4 bg-[#FAF7F2] text-center text-sm font-semibold text-[#525B6E]">
            Host is choosing the Topic Card &amp; dealing secret roles directly to everyone&apos;s
            phone…
          </div>
        )}

        {pub.stage === 'dealt' && (
          <div className="cardstock-card rounded-2xl p-4 bg-[#FAF7F2] flex flex-wrap items-center justify-between gap-2 text-xs text-[#525B6E]">
            <span>
              Starting speaker:{' '}
              <strong className="text-[#1F2430]">{pub.startingSpeakerName}</strong> — write your
              1-word clue on your whiteboard!
            </span>
            <span className="font-bold text-[#1F2430] tabular-nums">
              Discussion Timer: {formatClock(guestTimerSecs)}
            </span>
          </div>
        )}

        {pub.stage === 'accusing' && (
          <div className="cardstock-card rounded-2xl p-5 bg-[#FFF1F2] border-2 border-[#E11D48] text-center">
            <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
              Time to Vote! Write Your Suspect&apos;s Name on Your Whiteboard!
            </h3>
            <p className="text-xs text-[#525B6E] mt-1">
              Flip on 3-2-1 — Host will tap the accused player.
            </p>
          </div>
        )}

        {pub.stage === 'final-guess' && (
          <div className="cardstock-card rounded-2xl p-5 bg-[#FFFBEB] border-2 border-[#D97706] text-center">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#B45309] text-white mb-1.5">
              Chameleon Caught!
            </span>
            <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
              {pub.caughtChameleonName} IS THE CHAMELEON!
            </h3>
            <p className="text-sm text-[#525B6E] mt-1">
              {amCaughtChameleon
                ? 'Tap your ONE final guess directly on the 4×4 grid below!'
                : `Waiting for ${pub.caughtChameleonName}'s one final guess at the secret word…`}
            </p>
          </div>
        )}

        {pub.stage === 'resolved' && pub.outcome && pub.revealedSecretCellIndex !== null && (
          <div className="cardstock-card rounded-2xl p-5 bg-[#ECFDF5] border-2 border-[#059669] text-center space-y-2">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#1F2430] text-white">
              {pub.outcome === 'escaped'
                ? 'Chameleon Escaped (+2 pts)!'
                : pub.outcome === 'caught-guessed'
                  ? 'Chameleon Guessed It (+1 pt)!'
                  : 'Detectives Win (+2 pts each)!'}
            </span>
            <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
              Chameleon: {pub.revealedChameleonName} · Secret Word:{' '}
              {getCoordinateLabel(pub.revealedSecretCellIndex)}{' '}
              {pub.card.words[pub.revealedSecretCellIndex]}
            </h3>
          </div>
        )}

        {/* Full 4x4 Topic Grid readable right on Guest's phone */}
        {renderTopicGrid(pub.card, {
          interactiveForFinalGuess: amCaughtChameleon,
          onGuessCell: (cellIdx) => sync.sendAction('final-guess', { cellIdx }),
          secretCell: pub.revealedSecretCellIndex,
          wrongGuessCell: pub.chameleonGuessIdx,
          cardBadge: `Round ${pub.round}`,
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

  const nextRound = () => {
    setRound((r) => r + 1);
    setCardIdx((i) => i + 1);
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

  const cardBadge = `Card ${(cardIdx % cardDeck.length) + 1} / ${cardDeck.length}`;
  const rosterSource = sync.isLiveRoom && sync.members.length > 0 ? sync.members : players;

  return (
    <div className="space-y-5">
      {/* Top Status Bar */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
            Round {round}
          </span>
          {sync.isLiveRoom && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
              <Radio className="w-3 h-3" />
              Live · Zero Phone Passing
            </span>
          )}
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
            {seats.length} Players · 1 Chameleon
          </span>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
            First to 5 pts wins!
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCardIdx((i) => i + 1);
              setStage('setup');
              playClick(soundEnabled);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#059669]" />
            Next Topic Card
          </button>
          <button
            type="button"
            onClick={() => {
              setCardDeck(shuffleCards(CHAMELEON_TOPIC_CARDS));
              setCardIdx(0);
              setStage('setup');
              playChime(soundEnabled);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Shuffle {CHAMELEON_TOPIC_CARDS.length} Cards
          </button>
        </div>
      </div>

      {/* Host's OWN Private Role Card in Live Table mode (strictly fair — Host sees ONLY sync.myPrivate!) */}
      {sync.isLiveRoom &&
        stage !== 'setup' &&
        stage !== 'resolved' &&
        renderMySecretRoleCard(sync.myPrivate, currentCard.topic)}

      {/* STAGE 1: SETUP & TOPIC SELECTION */}
      {stage === 'setup' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            {renderTopicGrid(currentCard, { cardBadge })}
          </div>

          <div className="lg:col-span-5 cardstock-card rounded-2xl p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1F2430] flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#059669]" />
                  Choose Players for This Round
                </h3>
                <p className="text-xs text-[#525B6E] mt-1">
                  {sync.isLiveRoom
                    ? 'Instant Live Table Deal — every connected phone privately receives its own Secret Coordinate or CHAMELEON role simultaneously!'
                    : 'Pass the phone around — everyone sees the Secret Coordinate (e.g. B3) EXCEPT one hidden Chameleon!'}
                </p>
              </div>

              {rosterSource.length >= 3 ? (
                <div className="flex flex-wrap gap-1.5">
                  {rosterSource.map((p) => {
                    const included = !excludedIds.includes(p.id);
                    const c = getMarkerColor(p.colorId);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => togglePlayerSeat(p.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                          included
                            ? 'text-white shadow-sm'
                            : 'bg-white text-[#6B7280] border-[#D3C9B8] line-through opacity-70'
                        }`}
                        style={
                          included
                            ? { backgroundColor: c.buttonBg, borderColor: c.buttonBg }
                            : undefined
                        }
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: included ? '#FFFFFF' : c.hex }}
                        />
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[#525B6E]">
                    {sync.isLiveRoom
                      ? 'Waiting for at least 3 players to join the Live Table (or invite via QR!)'
                      : 'Quick Player Count (or add names in Scorekeeper)'}
                  </label>
                  {!sync.isLiveRoom && (
                    <div className="flex flex-wrap gap-1.5">
                      {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => {
                            setFallbackCount(n);
                            playClick(soundEnabled);
                          }}
                          className={`w-10 h-10 rounded-xl font-bold text-sm border transition ${
                            fallbackCount === n
                              ? 'bg-[#047857] text-white border-[#047857]'
                              : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Topic Library Quick Dropdown */}
              <div className="pt-3 border-t border-[#E5DFD3]">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#525B6E] mb-1.5">
                  Pick Any of {CHAMELEON_TOPIC_CARDS.length} Topic Cards
                </label>
                <select
                  value={currentCard.id}
                  onChange={(e) => {
                    const idx = cardDeck.findIndex((c) => c.id === e.target.value);
                    if (idx >= 0) {
                      setCardIdx(idx);
                      playClick(soundEnabled);
                    }
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#059669]"
                >
                  {cardDeck.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.topic} ({c.vibe})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              {seats.length < 3 && (
                <p className="text-xs font-bold text-[#BE123C]">
                  Select at least 3 players to deal roles.
                </p>
              )}
              <button
                type="button"
                disabled={seats.length < 3}
                onClick={startDeal}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-extrabold text-base text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-50 shadow-md transition"
              >
                <Eye className="w-5 h-5" />
                {sync.isLiveRoom
                  ? `Deal Privately to All ${seats.length} Phones!`
                  : `Deal Secret Roles (${seats.length} Players)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE 2: PASS-THE-PHONE ROLE & SECRET COORDINATE DEALER (Solo Mode Only) */}
      {stage === 'dealing' && seats[dealPointer] && (
        <div className="max-w-2xl mx-auto space-y-4">
          <div className="cardstock-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#065F46]">
              Role Deal · Player {dealPointer + 1} of {seats.length}
            </span>
            <div className="flex items-center gap-1.5">
              {seats.map((s, idx) => (
                <span
                  key={s.id}
                  className={`h-2.5 rounded-full transition-all ${
                    idx < dealPointer
                      ? 'w-5 bg-[#059669]'
                      : idx === dealPointer
                        ? 'w-8 bg-[#1F2430]'
                        : 'w-2.5 bg-[#D3C9B8]'
                  }`}
                />
              ))}
            </div>
          </div>

          <PrivacyCurtain
            mode="tap"
            playerName={seats[dealPointer].name}
            markerColorId={seats[dealPointer].colorId}
            resetKey={`${round}-${dealPointer}`}
            title={`Pass the Device to ${seats[dealPointer].name}`}
            subtitle={`Topic: "${currentCard.topic}" — Tap to secretly check whether you have the Secret Coordinate or if you are the Chameleon!`}
            revealLabel={`Reveal ${seats[dealPointer].name}'s Secret Role`}
            doneLabel={
              dealPointer + 1 < seats.length
                ? `Hide & Pass to ${seats[dealPointer + 1].name}`
                : 'Hide & Show Table Topic Grid'
            }
            onDone={handleSeatDoneViewing}
          >
            {seats[dealPointer].id === chameleonSeatId ? (
              <div className="text-center py-3 space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Secret Mission
                </span>
                <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-[#047857]">
                  YOU ARE THE CHAMELEON!
                </h3>
                <p className="text-sm text-[#525B6E] max-w-md mx-auto">
                  You do <strong>not</strong> know the secret word on{' '}
                  <strong>{currentCard.topic}</strong>. Listen closely to everyone&apos;s clues,
                  give a clever bluff word, and blend in!
                </p>
              </div>
            ) : (
              <div className="text-center py-3 space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                  <Target className="w-3.5 h-3.5" />
                  Detective Secret Coordinate
                </span>
                <div className="flex items-center justify-center gap-3 flex-wrap">
                  <span className="px-4 py-2 rounded-2xl bg-[#1F2430] text-white font-display text-3xl sm:text-4xl font-extrabold tracking-wider">
                    {secretCoord}
                  </span>
                  <span className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                    {secretWord}
                  </span>
                </div>
                <p className="text-sm text-[#525B6E] max-w-md mx-auto">
                  Topic: <strong>{currentCard.topic}</strong>. Give a 1-word clue that proves you
                  know it — without making it obvious to the Chameleon!
                </p>
              </div>
            )}
          </PrivacyCurtain>
        </div>
      )}

      {/* STAGE 3: TABLE TOPIC GRID & DISCUSSION TIMER */}
      {stage === 'table' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8">{renderTopicGrid(currentCard, { cardBadge })}</div>

          <div className="lg:col-span-4 space-y-4">
            <div className="cardstock-card rounded-2xl p-5 space-y-4">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                  Clue &amp; Debate Phase
                </span>
                <h3 className="font-display text-xl font-bold text-[#1F2430]">
                  Give One-Word Clues!
                </h3>
                {seats[startingSpeakerIdx % seats.length] && (
                  <p className="text-xs text-[#525B6E] mt-1">
                    Starting speaker:{' '}
                    <strong className="text-[#1F2430]">
                      {seats[startingSpeakerIdx % seats.length].name}
                    </strong>{' '}
                    (write each clue on your whiteboard so everyone can compare!).
                  </p>
                )}
              </div>

              {/* Inline Discussion Timer (Synced in Live Table!) */}
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 text-center">
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#525B6E] mb-1">
                  <Timer className="w-3.5 h-3.5 text-[#059669]" />
                  Discussion Timer
                </div>
                <div
                  className={`font-display text-4xl font-extrabold tabular-nums ${
                    timerRemaining <= 10 ? 'text-[#BE123C]' : 'text-[#1F2430]'
                  }`}
                >
                  {formatClock(timerRemaining)}
                </div>

                <div className="mt-3 flex items-center justify-center gap-2">
                  {!timerRunning ? (
                    <button
                      type="button"
                      onClick={() => {
                        const secs = timerRemaining === 0 ? timerDuration : timerRemaining;
                        setTimerRemaining(secs);
                        setTimerEndAtMs(Date.now() + secs * 1000);
                        setTimerRunning(true);
                        playChime(soundEnabled);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Start
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setTimerEndAtMs(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs text-white bg-[#B45309] hover:bg-[#92400E] transition"
                    >
                      <Pause className="w-3.5 h-3.5 fill-current" />
                      Pause
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setTimerEndAtMs(null);
                      setTimerRemaining(timerDuration);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl font-bold text-xs text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-center gap-1.5">
                  {[60, 90, 120, 180].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setTimerEndAtMs(null);
                        setTimerDuration(sec);
                        setTimerRemaining(sec);
                        playClick(soundEnabled);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                        timerDuration === sec
                          ? 'bg-[#1F2430] text-white border-[#1F2430]'
                          : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                      }`}
                    >
                      {sec >= 60 ? `${sec / 60}m` : `${sec}s`}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerEndAtMs(null);
                  setStage('accuse');
                  playClick(soundEnabled);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-extrabold text-sm text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-sm transition"
              >
                <Target className="w-4 h-4" />
                Ready to Vote &amp; Accuse!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE 4: VOTE / ACCUSE A SUSPECT */}
      {stage === 'accuse' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7">{renderTopicGrid(currentCard, { cardBadge })}</div>
          <div className="lg:col-span-5 cardstock-card rounded-2xl p-5 space-y-4">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#BE123C]">
                The Accusation
              </span>
              <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                Who Did the Table Vote Out?
              </h3>
              <p className="text-xs text-[#525B6E] mt-1">
                Everyone writes a suspect&apos;s name on their whiteboard and flips on 3-2-1. Tap
                the player who received the most votes!{' '}
                <strong className="text-[#1F2430]">
                  Tie vote? {seats[startingSpeakerIdx % seats.length]?.name ?? 'Starting speaker'}
                  &apos;s vote breaks the tie!
                </strong>
              </p>
            </div>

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
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3.5 h-3.5 rounded-full"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className="font-bold text-sm text-[#1F2430]">{s.name}</span>
                    </div>
                    <span className="text-xs font-extrabold text-[#BE123C]">Accuse →</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setStage('table')}
              className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
            >
              ← Back to Discussion
            </button>
          </div>
        </div>
      )}

      {/* STAGE 5: CHAMELEON CAUGHT -> FINAL GUESS ON THE 4x4 GRID! */}
      {stage === 'final-guess' && (
        <div className="space-y-4">
          <div className="cardstock-card rounded-2xl p-5 bg-[#FFFBEB] border-2 border-[#D97706] text-center">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#B45309] text-white mb-2">
              Chameleon Caught!
            </span>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
              {chameleonSeat?.name} IS THE CHAMELEON!
            </h3>
            <p className="text-sm text-[#525B6E] mt-1">
              One last shot at glory: <strong>{chameleonSeat?.name}</strong>, tap the word below
              (or on your own phone!) that you think is the Secret Word!
            </p>
          </div>

          {renderTopicGrid(currentCard, {
            interactiveForFinalGuess: true,
            onGuessCell: handleChameleonFinalGuess,
            cardBadge,
          })}
        </div>
      )}

      {/* STAGE 6: RESOLVED & SCORE AWARD */}
      {stage === 'resolved' && outcome && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7">
            {renderTopicGrid(currentCard, {
              secretCell: secretCellIndex,
              wrongGuessCell: chameleonGuessIdx,
              cardBadge,
            })}
          </div>

          <div className="lg:col-span-5 cardstock-card rounded-2xl p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div
                className={`rounded-2xl p-5 border-2 text-center ${
                  outcome === 'caught-missed'
                    ? 'bg-[#EFF6FF] border-[#2563EB]'
                    : 'bg-[#ECFDF5] border-[#059669]'
                }`}
              >
                <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#1F2430] text-white mb-2">
                  {outcome === 'escaped'
                    ? 'Chameleon Escaped!'
                    : outcome === 'caught-guessed'
                      ? 'Chameleon Stole the Round!'
                      : 'Detectives Win!'}
                </span>
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                  {outcome === 'escaped' && (
                    <>
                      {seats.find((s) => s.id === accusedSeatId)?.name} was innocent —{' '}
                      {chameleonSeat?.name} was the Chameleon!
                    </>
                  )}
                  {outcome === 'caught-guessed' && (
                    <>{chameleonSeat?.name} nailed the Secret Word!</>
                  )}
                  {outcome === 'caught-missed' && (
                    <>
                      {chameleonSeat?.name} guessed{' '}
                      {chameleonGuessIdx !== null ? currentCard.words[chameleonGuessIdx] : 'wrong'}!
                    </>
                  )}
                </h3>

                <div className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#E5DFD3]">
                  <span className="text-xs font-bold uppercase text-[#525B6E]">Secret Word:</span>
                  <span className="px-2 py-0.5 rounded bg-[#1F2430] text-white text-xs font-extrabold">
                    {secretCoord}
                  </span>
                  <span className="font-display font-extrabold text-base text-[#047857]">
                    {secretWord}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold uppercase tracking-wider text-[#525B6E]">
                    Round {round} Payout
                  </span>
                  <button
                    type="button"
                    onClick={openScorekeeper}
                    className="inline-flex items-center gap-1 font-bold text-[#1D4ED8] hover:underline"
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    Scoreboard
                  </button>
                </div>
                {outcome === 'escaped' && (
                  <p className="text-sm font-bold text-[#1F2430]">
                    {chameleonSeat?.name} (Chameleon):{' '}
                    <span className="text-[#047857]">+2 points</span>
                  </p>
                )}
                {outcome === 'caught-guessed' && (
                  <p className="text-sm font-bold text-[#1F2430]">
                    {chameleonSeat?.name} (Chameleon):{' '}
                    <span className="text-[#047857]">+1 point</span>
                  </p>
                )}
                {outcome === 'caught-missed' && (
                  <p className="text-sm font-bold text-[#1F2430]">
                    Every Detective:{' '}
                    <span className="text-[#1D4ED8]">+2 points each!</span>
                  </p>
                )}
              </div>

              {rosterSource.length >= 3 &&
                (!scoresCommitted ? (
                  <button
                    type="button"
                    onClick={commitOutcomePoints}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                  >
                    <Check className="w-4 h-4" />
                    Award Points to Scorekeeper
                  </button>
                ) : (
                  <div className="space-y-2">
                    <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3 text-xs font-bold text-[#065F46] flex items-center gap-2">
                      <Check className="w-4 h-4" />
                      Points recorded! First to 5 points wins!
                    </div>
                    {players.some((p) => p.score >= 5) && (
                      <div className="rounded-xl bg-[#FFFBEB] border-2 border-[#D97706] px-4 py-3 text-xs font-extrabold text-[#92400E] flex items-center gap-2">
                        <Trophy className="w-4 h-4 text-[#B45309] shrink-0" />
                        <span>
                          Winner at 5+ pts:{' '}
                          {players
                            .filter((p) => p.score >= 5)
                            .sort((a, b) => b.score - a.score)
                            .map((p) => `${p.name} (${p.score})`)
                            .join(', ')}
                          !
                        </span>
                      </div>
                    )}
                  </div>
                ))}
            </div>

            <button
              type="button"
              onClick={nextRound}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
            >
              Next Round &amp; New Topic Card
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default TheChameleonModule;
