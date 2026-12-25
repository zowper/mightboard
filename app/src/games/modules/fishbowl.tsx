import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Eye,
  Fish,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Send,
  SkipForward,
  Sparkles,
  Timer,
  Trash2,
  Trophy,
  Wand2,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick, unlockAudio } from '../../utils/audio';
import { FISHBOWL_PROMPTS } from '../data/fishbowl';

type TeamId = 'coral' | 'cobalt';
type RoundNumber = 1 | 2 | 3;
type FishbowlPhase = 'builder' | 'ready' | 'playing' | 'carryover' | 'turn-over' | 'finished';

interface BowlSlip {
  id: string;
  text: string;
  authorId?: string;
}

interface TeamRoundScores {
  coral: [number, number, number];
  cobalt: [number, number, number];
}

interface SyncedClock {
  running: boolean;
  endAtMs: number | null;
  remainingSeconds: number;
}

interface FishbowlPublicState {
  phase: FishbowlPhase;
  round: RoundNumber;
  totalBowlCount: number;
  remainingBowlCount: number;
  activeTeam: TeamId;
  activeClueGiverId: string | null;
  activeClueGiverName: string;
  scores: TeamRoundScores;
  clock: SyncedClock;
  carryOverSeconds: number;
  lastGuessedText: string | null;
  slipsGuessedThisTurn: number;
}

interface FishbowlPrivateState {
  isActiveClueGiver: boolean;
  /** STRICT ZERO-LEAK: ONLY sent to the active Clue-Giver while playing! */
  activeSlipText: string | null;
  mySubmittedCount: number;
}

const ROUND_META: Record<
  RoundNumber,
  { title: string; badge: string; rule: string; accent: string; softBg: string; border: string }
> = {
  1: {
    title: 'Round 1: Describe It',
    badge: 'Taboo Style',
    rule: 'Use any words to describe the slip — no saying any part of the prompt, rhyming, or spelling!',
    accent: '#BE123C',
    softBg: '#FFF1F2',
    border: '#FECDD3',
  },
  2: {
    title: 'Round 2: Charades',
    badge: 'Acting Only!',
    rule: 'Zero words, zero sounds! Act out the exact same slips from Round 1 using only gestures & faces!',
    accent: '#047857',
    softBg: '#ECFDF5',
    border: '#A7F3D0',
  },
  3: {
    title: 'Round 3: One Word Only!',
    badge: 'Single Word!',
    rule: 'Say strictly ONE single word per slip! Lean on the hilarious inside jokes from Rounds 1 & 2!',
    accent: '#6D28D9',
    softBg: '#F5F3FF',
    border: '#DDD6FE',
  },
};

function shuffleArray<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function useSyncedSeconds(clock: SyncedClock | null | undefined): number {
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
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [clock?.running, clock?.endAtMs, clock?.remainingSeconds]);
  return secs;
}

const FishbowlModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<FishbowlPublicState, FishbowlPrivateState>(game.id);

  // Master bowl (EXACT SAME slips reused across Round 1, Round 2, and Round 3!)
  const [masterBowl, setMasterBowl] = useState<BowlSlip[]>([]);
  const [remainingBowl, setRemainingBowl] = useState<BowlSlip[]>([]);
  const [phase, setPhase] = useState<FishbowlPhase>('builder');
  const [round, setRound] = useState<RoundNumber>(1);
  const [activeTeam, setActiveTeam] = useState<TeamId>('coral');
  const [scores, setScores] = useState<TeamRoundScores>({
    coral: [0, 0, 0],
    cobalt: [0, 0, 0],
  });

  // Timer & Carry-Over Seconds
  const [remainingSeconds, setRemainingSeconds] = useState(60);
  const [carryOverSeconds, setCarryOverSeconds] = useState(0);
  const [timerEndAtMs, setTimerEndAtMs] = useState<number | null>(null);
  const [lastGuessedText, setLastGuessedText] = useState<string | null>(null);
  const [slipsGuessedThisTurn, setSlipsGuessedThisTurn] = useState(0);
  const [awardedPlayerIds, setAwardedPlayerIds] = useState<string[]>([]);

  // Bowl Builder input
  const [customPromptInput, setCustomPromptInput] = useState('');
  const [guestPromptInput, setGuestPromptInput] = useState('');
  const [justAddedToast, setJustAddedToast] = useState<string | null>(null);

  // Live Table Clue-Giver seat
  const [activeClueGiverId, setActiveClueGiverId] = useState<string | null>(null);

  const soundRef = useRef(soundEnabled);
  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);
  const lastTickSecRef = useRef<number | null>(null);

  const activeSlip = remainingBowl[0] ?? null;

  // Authoritative 60s (or carry-over) timer
  useEffect(() => {
    if (sync.isGuest) return;
    if (phase !== 'playing' || !timerEndAtMs) {
      lastTickSecRef.current = null;
      return;
    }
    const tick = () => {
      const next = Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000));
      setRemainingSeconds(next);
      if (lastTickSecRef.current !== null && next < lastTickSecRef.current) {
        if (next === 0) {
          setTimerEndAtMs(null);
          setCarryOverSeconds(0);
          setPhase('turn-over');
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
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [sync.isGuest, phase, timerEndAtMs]);

  const effectiveClueGiverId = useMemo(() => {
    if (!sync.isLiveRoom) return null;
    if (activeClueGiverId && sync.members.some((m) => m.id === activeClueGiverId)) {
      return activeClueGiverId;
    }
    return sync.me?.id ?? null;
  }, [sync.isLiveRoom, sync.members, sync.me?.id, activeClueGiverId]);

  const activeClueGiverName =
    sync.members.find((m) => m.id === effectiveClueGiverId)?.name ??
    (activeTeam === 'coral' ? 'Team Coral Player' : 'Team Cobalt Player');

  const addSlipToBowl = useCallback(
    (rawText: string, authorId?: string) => {
      const clean = rawText.trim();
      if (!clean) return false;
      setMasterBowl((prev) => [
        ...prev,
        {
          id: `slip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          text: clean,
          authorId,
        },
      ]);
      playClick(soundRef.current);
      return true;
    },
    []
  );

  const autoFillBowlTo = (targetCount: number) => {
    setMasterBowl((prev) => {
      const existingLower = new Set(prev.map((s) => s.text.toLowerCase()));
      const needed = Math.max(0, targetCount - prev.length);
      if (needed === 0) return prev;
      const curatedPool = shuffleArray(FISHBOWL_PROMPTS).filter(
        (p) => !existingLower.has(p.text.toLowerCase())
      );
      const additions: BowlSlip[] = curatedPool.slice(0, needed).map((p) => ({
        id: `curated-${p.id}-${Date.now()}`,
        text: p.text,
      }));
      return [...prev, ...additions];
    });
    setJustAddedToast(`Bowl topped up to ${targetCount} slips!`);
    playChime(soundEnabled);
  };

  const sealBowlAndStartRound1 = () => {
    if (masterBowl.length < 4) return;
    setRemainingBowl(shuffleArray(masterBowl));
    setRound(1);
    setActiveTeam('coral');
    setScores({ coral: [0, 0, 0], cobalt: [0, 0, 0] });
    setRemainingSeconds(60);
    setCarryOverSeconds(0);
    setTimerEndAtMs(null);
    setLastGuessedText(null);
    setSlipsGuessedThisTurn(0);
    setAwardedPlayerIds([]);
    setPhase('ready');
    playChime(soundEnabled);
  };

  const startTurn = (secondsOverride?: number) => {
    unlockAudio();
    const secs = secondsOverride ?? (carryOverSeconds > 0 ? carryOverSeconds : 60);
    // Shuffle remaining slips at start of turn so order stays surprising
    setRemainingBowl((prev) => shuffleArray(prev));
    setRemainingSeconds(secs);
    setTimerEndAtMs(Date.now() + secs * 1000);
    setSlipsGuessedThisTurn(0);
    setLastGuessedText(null);
    setPhase('playing');
    playClick(soundEnabled);
  };

  const handleGotIt = useCallback(() => {
    if (phase !== 'playing' || remainingBowl.length === 0) return;

    const guessed = remainingBowl[0];
    const rest = remainingBowl.slice(1);
    const roundIdx = round - 1;

    setScores((prev) => {
      const nextCoral: [number, number, number] = [...prev.coral];
      const nextCobalt: [number, number, number] = [...prev.cobalt];
      if (activeTeam === 'coral') {
        nextCoral[roundIdx] += 1;
      } else {
        nextCobalt[roundIdx] += 1;
      }
      return { coral: nextCoral, cobalt: nextCobalt };
    });

    setLastGuessedText(guessed.text);
    setSlipsGuessedThisTurn((c) => c + 1);
    playChime(soundRef.current);

    if (rest.length > 0) {
      setRemainingBowl(rest);
      return;
    }

    // LAST SLIP OF THE ROUND GUESSED!
    const secsLeftNow = timerEndAtMs
      ? Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000))
      : remainingSeconds;
    setTimerEndAtMs(null);

    if (round < 3) {
      // Refill & reshuffle the EXACT SAME masterBowl for the next round!
      const nextRound = (round + 1) as RoundNumber;
      setRound(nextRound);
      setRemainingBowl(shuffleArray(masterBowl));
      setRemainingSeconds(secsLeftNow);
      if (secsLeftNow > 0) {
        // Authentic Carry-Over Seconds: active team keeps remaining seconds into the next round!
        setCarryOverSeconds(secsLeftNow);
        setPhase('carryover');
      } else {
        // 0s left right as they got the last slip -> switch team with fresh 60s
        setCarryOverSeconds(0);
        setPhase('turn-over');
      }
    } else {
      // Round 3 cleared -> Grand Finale!
      setRemainingBowl([]);
      setCarryOverSeconds(0);
      setPhase('finished');
    }
  }, [phase, remainingBowl, round, activeTeam, timerEndAtMs, remainingSeconds, masterBowl]);

  const handleSkip = useCallback(() => {
    if (phase !== 'playing' || remainingBowl.length <= 1) return;
    // Put skipped slip back into the remaining bowl at a random non-front slot!
    const [skipped, ...others] = remainingBowl;
    const insertAt = Math.max(1, Math.floor(Math.random() * (others.length + 1)));
    const nextBowl = [...others.slice(0, insertAt), skipped, ...others.slice(insertAt)];
    setRemainingBowl(nextBowl);
    playClick(soundRef.current);
  }, [phase, remainingBowl]);

  const switchToNextTeam = () => {
    setActiveTeam((t) => (t === 'coral' ? 'cobalt' : 'coral'));
    setCarryOverSeconds(0);
    setRemainingSeconds(60);
    setTimerEndAtMs(null);
    setLastGuessedText(null);
    setPhase('ready');
    playClick(soundEnabled);
  };

  const resetEntireGame = () => {
    setMasterBowl([]);
    setRemainingBowl([]);
    setPhase('builder');
    setRound(1);
    setActiveTeam('coral');
    setScores({ coral: [0, 0, 0], cobalt: [0, 0, 0] });
    setRemainingSeconds(60);
    setCarryOverSeconds(0);
    setTimerEndAtMs(null);
    setLastGuessedText(null);
    setAwardedPlayerIds([]);
    setJustAddedToast(null);
    playClick(soundEnabled);
  };

  // Host receives Guest actions (Bowl Builder slip submission, Claim Clue-Giver, Got It, Skip)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (type === 'add-slip' && phase === 'builder') {
        const text = (payload as { text?: string } | undefined)?.text ?? '';
        addSlipToBowl(text, from.id);
      } else if (type === 'claim-clue-giver') {
        setActiveClueGiverId(from.id);
        playClick(soundEnabled);
      } else if (type === 'got-it') {
        if (phase === 'playing' && from.id === effectiveClueGiverId) {
          handleGotIt();
        }
      } else if (type === 'skip') {
        if (phase === 'playing' && from.id === effectiveClueGiverId) {
          handleSkip();
        }
      }
    });
  });

  // Host publishes Live Table State with STRICT ZERO-LEAK PRIVACY
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const publicState: FishbowlPublicState = {
      phase,
      round,
      totalBowlCount: masterBowl.length,
      remainingBowlCount: remainingBowl.length,
      activeTeam,
      activeClueGiverId: effectiveClueGiverId,
      activeClueGiverName,
      scores,
      clock: {
        running: phase === 'playing' && timerEndAtMs !== null,
        endAtMs: phase === 'playing' ? timerEndAtMs : null,
        remainingSeconds,
      },
      carryOverSeconds,
      lastGuessedText,
      slipsGuessedThisTurn,
    };

    const privateByMemberId: Record<string, FishbowlPrivateState> = {};
    sync.members.forEach((m) => {
      const isGiver = m.id === effectiveClueGiverId;
      const myCount = masterBowl.filter((s) => s.authorId === m.id).length;
      privateByMemberId[m.id] = {
        isActiveClueGiver: isGiver,
        activeSlipText: phase === 'playing' && isGiver && activeSlip ? activeSlip.text : null,
        mySubmittedCount: myCount,
      };
    });

    sync.publishState(publicState, privateByMemberId);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    phase,
    round,
    masterBowl,
    remainingBowl.length,
    activeTeam,
    effectiveClueGiverId,
    activeClueGiverName,
    scores,
    timerEndAtMs,
    remainingSeconds,
    carryOverSeconds,
    lastGuessedText,
    slipsGuessedThisTurn,
    activeSlip,
  ]);

  const guestClockSecs = useSyncedSeconds(sync.publicState?.clock);

  const renderScoreboardTable = (curScores: TeamRoundScores, curActiveTeam: TeamId, curRound: RoundNumber) => {
    const coralTotal = curScores.coral[0] + curScores.coral[1] + curScores.coral[2];
    const cobaltTotal = curScores.cobalt[0] + curScores.cobalt[1] + curScores.cobalt[2];

    return (
      <div className="cardstock-card rounded-2xl overflow-hidden">
        <div className="grid grid-cols-5 bg-[#FAF7F2] border-b border-[#E5DFD3] text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] px-4 py-2.5 text-center">
          <div className="text-left">Team</div>
          <div className={curRound === 1 ? 'text-[#BE123C]' : ''}>R1</div>
          <div className={curRound === 2 ? 'text-[#047857]' : ''}>R2</div>
          <div className={curRound === 3 ? 'text-[#6D28D9]' : ''}>R3</div>
          <div className="text-[#1F2430]">Total</div>
        </div>

        {/* Team Coral */}
        <div
          className={`grid grid-cols-5 items-center px-4 py-3 text-center border-b border-[#E5DFD3] transition ${
            curActiveTeam === 'coral' ? 'bg-[#FFF1F2]' : 'bg-white'
          }`}
        >
          <div className="text-left flex items-center gap-2 font-extrabold text-sm text-[#9F1239]">
            <span className="w-3 h-3 rounded-full bg-[#E11D48] shrink-0" />
            <span>Team Coral</span>
          </div>
          <div className="font-bold text-sm text-[#1F2430] tabular-nums">{curScores.coral[0]}</div>
          <div className="font-bold text-sm text-[#1F2430] tabular-nums">{curScores.coral[1]}</div>
          <div className="font-bold text-sm text-[#1F2430] tabular-nums">{curScores.coral[2]}</div>
          <div className="font-display text-2xl font-extrabold text-[#BE123C] tabular-nums">
            {coralTotal}
          </div>
        </div>

        {/* Team Cobalt */}
        <div
          className={`grid grid-cols-5 items-center px-4 py-3 text-center transition ${
            curActiveTeam === 'cobalt' ? 'bg-[#EFF6FF]' : 'bg-white'
          }`}
        >
          <div className="text-left flex items-center gap-2 font-extrabold text-sm text-[#1E40AF]">
            <span className="w-3 h-3 rounded-full bg-[#2563EB] shrink-0" />
            <span>Team Cobalt</span>
          </div>
          <div className="font-bold text-sm text-[#1F2430] tabular-nums">{curScores.cobalt[0]}</div>
          <div className="font-bold text-sm text-[#1F2430] tabular-nums">{curScores.cobalt[1]}</div>
          <div className="font-bold text-sm text-[#1F2430] tabular-nums">{curScores.cobalt[2]}</div>
          <div className="font-display text-2xl font-extrabold text-[#1D4ED8] tabular-nums">
            {cobaltTotal}
          </div>
        </div>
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFEFF] text-[#155E75] border border-[#A5F3FC]">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Live Table · Room {sync.roomCode}
          </div>
          <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
            Connecting to the Fishbowl…
          </h3>
        </div>
      );
    }

    const rMeta = ROUND_META[pub.round];
    const amGiver = Boolean(priv?.isActiveClueGiver);

    const handleGuestSlipSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const cleaned = guestPromptInput.trim();
      if (!cleaned) return;
      sync.sendAction('add-slip', { text: cleaned });
      setGuestPromptInput('');
      playClick(soundEnabled);
    };

    return (
      <div className="space-y-5">
        {pub.phase !== 'builder' && renderScoreboardTable(pub.scores, pub.activeTeam, pub.round)}

        {/* Guest Bowl Builder */}
        {pub.phase === 'builder' && (
          <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFEFF] text-[#155E75] border border-[#A5F3FC]">
                <Fish className="w-3.5 h-3.5" />
                Bowl Builder · {pub.totalBowlCount} Slips in Bowl
              </span>
              <span className="text-xs font-bold text-[#047857]">
                You added: {priv?.mySubmittedCount ?? 0}
              </span>
            </div>

            <div>
              <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                Toss Secret Slips Into the Fishbowl!
              </h3>
              <p className="text-xs text-[#525B6E] mt-1">
                Add funny people, characters, animals, objects, or moments (1–3 words work best for
                all 3 rounds!). Nobody sees your slips until they&apos;re drawn!
              </p>
            </div>

            <form onSubmit={handleGuestSlipSubmit} className="flex flex-wrap gap-2">
              <input
                type="text"
                value={guestPromptInput}
                onChange={(e) => setGuestPromptInput(e.target.value)}
                placeholder="e.g. T-Rex Making a Bed, Soggy Waffle..."
                className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0E7490]"
              />
              <button
                type="submit"
                disabled={!guestPromptInput.trim()}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#0E7490] hover:bg-[#155E75] disabled:opacity-50 shadow-sm transition"
              >
                <Send className="w-4 h-4" />
                Toss Into Bowl
              </button>
            </form>
          </div>
        )}

        {/* Guest Active Rounds */}
        {pub.phase !== 'builder' && (
          <div className="cardstock-card rounded-2xl p-5 sm:p-6 text-center space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                style={{
                  backgroundColor: rMeta.softBg,
                  color: rMeta.accent,
                  borderColor: rMeta.border,
                }}
              >
                {rMeta.title} · {rMeta.badge}
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
                {pub.remainingBowlCount} / {pub.totalBowlCount} Slips Left
              </span>
            </div>

            {pub.phase === 'ready' && (
              <div className="py-4 space-y-3">
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                  {pub.activeTeam === 'coral' ? 'Team Coral' : 'Team Cobalt'} Is Up!
                </h3>
                <p className="text-xs text-[#525B6E] max-w-md mx-auto">{rMeta.rule}</p>
                <button
                  type="button"
                  onClick={() => sync.sendAction('claim-clue-giver')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                    amGiver
                      ? 'bg-[#047857] text-white'
                      : 'bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  {amGiver ? 'You Are the Clue-Giver!' : 'Tap Here If You Are Giving Clues'}
                </button>
              </div>
            )}

            {pub.phase === 'playing' && (
              <div className="space-y-4">
                <div className="flex items-center justify-center gap-3">
                  <span
                    className={`inline-flex items-center gap-2 px-5 py-2 rounded-full font-display text-2xl font-extrabold tabular-nums ${
                      guestClockSecs <= 10
                        ? 'bg-[#B91C1C] text-white animate-pulse'
                        : 'bg-[#1F2430] text-white'
                    }`}
                  >
                    <Timer className="w-5 h-5" />
                    {guestClockSecs}s
                  </span>
                </div>

                {pub.lastGuessedText && (
                  <p className="text-xs font-extrabold text-[#047857]">
                    Just Guessed: &ldquo;{pub.lastGuessedText}&rdquo; (+1!)
                  </p>
                )}

                {amGiver && priv?.activeSlipText ? (
                  <div className="space-y-4">
                    <div className="whiteboard-frame rounded-2xl p-7">
                      <p className="text-xs font-bold uppercase tracking-widest text-[#6B7280] mb-1">
                        {rMeta.badge} — Your Secret Slip
                      </p>
                      <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] break-words">
                        {priv.activeSlipText}
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <button
                        type="button"
                        onClick={() => sync.sendAction('got-it')}
                        className="sm:col-span-2 py-4 px-6 rounded-2xl font-display text-xl font-extrabold text-white bg-[#047857] hover:bg-[#065F46] active:scale-[0.98] shadow-md transition flex items-center justify-center gap-2"
                      >
                        <Check className="w-6 h-6" />
                        GOT IT! (+1)
                      </button>
                      <button
                        type="button"
                        disabled={pub.remainingBowlCount <= 1}
                        onClick={() => sync.sendAction('skip')}
                        className="py-4 px-5 rounded-2xl font-bold text-base text-[#1F2430] bg-white border-2 border-[#D3C9B8] hover:bg-[#F5EFE6] disabled:opacity-40 transition flex items-center justify-center gap-2"
                      >
                        <SkipForward className="w-5 h-5" />
                        Put Back
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#FAF7F2] border-2 border-dashed border-[#D3C9B8] p-6 space-y-2">
                    <Eye className="w-8 h-8 text-[#0E7490] mx-auto" />
                    <h4 className="font-display text-xl font-extrabold text-[#1F2430]">
                      {pub.activeClueGiverName} Is Up — Shout Out Guesses!
                    </h4>
                    <p className="text-xs text-[#525B6E]">
                      Slips guessed this turn: <strong>{pub.slipsGuessedThisTurn}</strong>
                    </p>
                  </div>
                )}
              </div>
            )}

            {pub.phase === 'carryover' && (
              <div className="rounded-2xl bg-[#FFFBEB] border-2 border-[#D97706] p-6 space-y-2">
                <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase bg-[#B45309] text-white">
                  Bowl Cleared! Carry-Over Time: {pub.carryOverSeconds}s!
                </span>
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                  Moving Into {rMeta.title}!
                </h3>
                <p className="text-xs text-[#525B6E]">
                  Exact same {pub.totalBowlCount} slips are back in the bowl —{' '}
                  <strong>{pub.activeTeam === 'coral' ? 'Team Coral' : 'Team Cobalt'}</strong> keeps
                  their remaining <strong>{pub.carryOverSeconds}s</strong>!
                </p>
              </div>
            )}

            {pub.phase === 'turn-over' && (
              <div className="py-4 space-y-2">
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                  Time&apos;s Up! ({pub.slipsGuessedThisTurn} Guessed)
                </h3>
                <p className="text-xs text-[#525B6E]">Waiting for Host to pass to the next team…</p>
              </div>
            )}

            {pub.phase === 'finished' && (
              <div className="rounded-2xl bg-[#ECFDF5] border-2 border-[#047857] p-6 space-y-2">
                <Trophy className="w-10 h-10 text-[#B45309] mx-auto" />
                <h3 className="font-display text-3xl font-extrabold text-[#1F2430]">
                  Fishbowl Complete!
                </h3>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const rMeta = ROUND_META[round];
  const coralTotal = scores.coral[0] + scores.coral[1] + scores.coral[2];
  const cobaltTotal = scores.cobalt[0] + scores.cobalt[1] + scores.cobalt[2];
  const hostIsClueGiver = !sync.isLiveRoom || sync.me?.id === effectiveClueGiverId;

  const handleHostAddSlip = (e: React.FormEvent) => {
    e.preventDefault();
    if (addSlipToBowl(customPromptInput, sync.me?.id)) {
      setCustomPromptInput('');
      setJustAddedToast('Secret slip tossed into the Fishbowl!');
    }
  };

  return (
    <div className="space-y-5">
      {/* Phase 1: Bowl Builder */}
      {phase === 'builder' && (
        <div className="space-y-5">
          <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFEFF] text-[#155E75] border border-[#A5F3FC]">
                  <Fish className="w-3.5 h-3.5" />
                  Phase 1 · Bowl Builder
                </span>
                {sync.isLiveRoom && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                    <Radio className="w-3 h-3" />
                    Guests Can Toss Slips From Their Phones!
                  </span>
                )}
              </div>

              <span className="px-3.5 py-1 rounded-full text-xs font-extrabold bg-[#1F2430] text-white tabular-nums">
                {masterBowl.length} Slip{masterBowl.length === 1 ? '' : 's'} in Bowl
              </span>
            </div>

            <div className="space-y-1">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                Fill the Fishbowl for All 3 Rounds
              </h2>
              <p className="text-sm text-[#525B6E]">
                Add your own family inside jokes (kept completely secret!), or 1-tap auto-fill with
                curated actable prompts. You&apos;ll reuse the <strong>exact same bowl</strong> for
                Describe It → Charades → One Word!
              </p>
            </div>

            {/* Custom Slip Input */}
            <form onSubmit={handleHostAddSlip} className="flex flex-wrap gap-2">
              <input
                type="text"
                value={customPromptInput}
                onChange={(e) => {
                  setCustomPromptInput(e.target.value);
                  setJustAddedToast(null);
                }}
                placeholder="Type a secret prompt (e.g. T-Rex, Brain Freeze, Flamingo)..."
                className="flex-1 min-w-[220px] px-4 py-3 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0E7490]"
              />
              <button
                type="submit"
                disabled={!customPromptInput.trim()}
                className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl text-sm font-extrabold text-white bg-[#0E7490] hover:bg-[#155E75] disabled:opacity-50 shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                Toss Into Bowl
              </button>
            </form>

            {justAddedToast && (
              <p className="text-xs font-bold text-[#047857] flex items-center gap-1.5">
                <Check className="w-4 h-4" />
                {justAddedToast}
              </p>
            )}

            {/* 1-Tap Auto-Fill Curated Bowl */}
            <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                <Wand2 className="w-4 h-4 text-[#6D28D9]" />
                1-Tap Auto-Fill Curated Bowl ({FISHBOWL_PROMPTS.length} Prompts Available)
              </div>
              <div className="flex flex-wrap gap-2">
                {[20, 30, 40].map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => autoFillBowlTo(size)}
                    className="px-4 py-2 rounded-xl text-xs font-extrabold text-white bg-[#6D28D9] hover:bg-[#5B21B6] shadow-sm transition"
                  >
                    Auto-Fill to {size} Slips
                  </button>
                ))}
                {masterBowl.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMasterBowl([]);
                      setJustAddedToast(null);
                      playClick(soundEnabled);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#B91C1C] bg-white border border-[#FECACA] hover:bg-[#FEF2F2] transition ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Empty Bowl
                  </button>
                )}
              </div>
            </div>

            {/* Start Round 1 Button */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#525B6E]">
                {masterBowl.length < 4
                  ? `Add at least ${4 - masterBowl.length} more slip${4 - masterBowl.length === 1 ? '' : 's'} (or tap Auto-Fill above) to start!`
                  : `Ready to play 3 escalating rounds with ${masterBowl.length} slips!`}
              </p>
              <button
                type="button"
                disabled={masterBowl.length < 4}
                onClick={sealBowlAndStartRound1}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl font-display text-lg font-extrabold text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-45 shadow-md transition"
              >
                <Play className="w-5 h-5 fill-current" />
                Seal Bowl &amp; Start Round 1
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Phase 2: 3 Escalating Rounds */}
      {phase !== 'builder' && (
        <>
          {/* Team Coral vs Team Cobalt R1/R2/R3 + Total Scoreboard */}
          {renderScoreboardTable(scores, activeTeam, round)}

          {/* Round Stepper & Live Clue-Giver Picker */}
          <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {([1, 2, 3] as RoundNumber[]).map((r) => {
                  const meta = ROUND_META[r];
                  const active = round === r;
                  return (
                    <span
                      key={r}
                      className="px-3 py-1 rounded-xl text-xs font-extrabold border"
                      style={
                        active
                          ? { backgroundColor: meta.accent, color: '#FFFFFF', borderColor: meta.accent }
                          : { backgroundColor: '#FAF7F2', color: '#6B7280', borderColor: '#E5DFD3' }
                      }
                    >
                      R{r}: {meta.badge}
                    </span>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#ECFEFF] text-[#155E75] border border-[#A5F3FC] tabular-nums">
                  {remainingBowl.length} / {masterBowl.length} Slips Left
                </span>
                <button
                  type="button"
                  onClick={openScorekeeper}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  Scoreboard
                </button>
              </div>
            </div>

            {sync.isLiveRoom && phase !== 'finished' && (
              <div className="pt-2 border-t border-[#E5DFD3] flex flex-wrap items-center gap-2 text-xs">
                <span className="font-extrabold text-[#1F2430]">Active Clue-Giver Phone:</span>
                <select
                  value={effectiveClueGiverId ?? ''}
                  onChange={(e) => setActiveClueGiverId(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] font-bold text-xs"
                >
                  {sync.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Ready State */}
          {phase === 'ready' && (
            <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center space-y-5">
              <div className="flex flex-wrap justify-center gap-2">
                <span
                  className="px-3.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider text-white"
                  style={{ backgroundColor: activeTeam === 'coral' ? '#BE123C' : '#1D4ED8' }}
                >
                  {activeTeam === 'coral' ? 'Team Coral' : 'Team Cobalt'}&apos;s Turn
                </span>
                <span
                  className="px-3.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                  style={{
                    backgroundColor: rMeta.softBg,
                    color: rMeta.accent,
                    borderColor: rMeta.border,
                  }}
                >
                  {rMeta.title}
                </span>
              </div>

              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                {rMeta.title} ({rMeta.badge})
              </h2>
              <p className="text-sm text-[#525B6E] max-w-md mx-auto">{rMeta.rule}</p>

              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => startTurn(60)}
                  className="inline-flex items-center gap-2.5 px-8 py-4 rounded-2xl font-display text-xl font-extrabold text-white bg-[#047857] hover:bg-[#065F46] active:scale-[0.98] shadow-md transition"
                >
                  <Play className="w-6 h-6 fill-current" />
                  START 60s TURN
                </button>
              </div>
            </div>
          )}

          {/* Active Playing State */}
          {phase === 'playing' && (
            <div className="cardstock-card rounded-2xl p-6 sm:p-7 text-center space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="px-3 py-1 rounded-full text-xs font-extrabold uppercase text-white"
                  style={{ backgroundColor: activeTeam === 'coral' ? '#BE123C' : '#1D4ED8' }}
                >
                  {activeTeam === 'coral' ? 'Team Coral' : 'Team Cobalt'} · {rMeta.badge}
                </span>

                <span
                  className={`inline-flex items-center gap-2 px-5 py-1.5 rounded-full font-display text-2xl font-extrabold tabular-nums ${
                    remainingSeconds <= 10
                      ? 'bg-[#B91C1C] text-white animate-pulse'
                      : 'bg-[#1F2430] text-white'
                  }`}
                >
                  <Timer className="w-5 h-5" />
                  {remainingSeconds}s
                </span>

                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#525B6E] border border-[#E5DFD3]">
                  Turn Guesses: {slipsGuessedThisTurn}
                </span>
              </div>

              {lastGuessedText && (
                <p className="text-xs font-extrabold text-[#047857]">
                  Just Guessed: &ldquo;{lastGuessedText}&rdquo; (+1!)
                </p>
              )}

              {hostIsClueGiver && activeSlip ? (
                <div className="space-y-5">
                  <div className="whiteboard-frame rounded-2xl p-8 sm:p-10">
                    <p className="text-xs font-extrabold uppercase tracking-widest text-[#6B7280] mb-2">
                      {rMeta.title}
                    </p>
                    <h2 className="font-display text-4xl sm:text-5xl font-extrabold text-[#1F2430] tracking-tight break-words">
                      {activeSlip.text}
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={handleGotIt}
                      className="sm:col-span-2 py-5 px-6 rounded-2xl font-display text-2xl font-extrabold text-white bg-[#047857] hover:bg-[#065F46] active:scale-[0.98] shadow-md transition flex items-center justify-center gap-2.5"
                    >
                      <Check className="w-7 h-7" />
                      GOT IT! (+1)
                    </button>
                    <button
                      type="button"
                      disabled={remainingBowl.length <= 1}
                      onClick={handleSkip}
                      className="py-5 px-5 rounded-2xl font-bold text-lg text-[#1F2430] bg-white border-2 border-[#D3C9B8] hover:bg-[#F5EFE6] disabled:opacity-40 transition flex items-center justify-center gap-2"
                    >
                      <SkipForward className="w-6 h-6" />
                      Put Back
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#FAF7F2] border-2 border-dashed border-[#D3C9B8] p-8 space-y-2">
                  <Eye className="w-9 h-9 text-[#0E7490] mx-auto" />
                  <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                    {activeClueGiverName} Has the Secret Slip!
                  </h3>
                  <p className="text-xs text-[#525B6E]">
                    The slip is hidden on your screen so you can guess fairly!
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Round Complete with Carry-Over Seconds! */}
          {phase === 'carryover' && (
            <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center space-y-5 border-2 border-[#D97706] bg-[#FFFBEB]/60">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#B45309] text-white">
                <Clock className="w-4 h-4" />
                Round {round - 1} Cleared · {carryOverSeconds}s Carry-Over Time!
              </div>

              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                Bowl Refilled for {rMeta.title}!
              </h2>

              <p className="text-sm text-[#525B6E] max-w-lg mx-auto">
                All <strong>{masterBowl.length}</strong> slips are back in the Fishbowl!{' '}
                <strong>{activeTeam === 'coral' ? 'Team Coral' : 'Team Cobalt'}</strong> keeps their
                remaining <strong>{carryOverSeconds} seconds</strong> to jump right into{' '}
                <strong>{rMeta.badge}</strong>!
              </p>

              <p className="text-xs font-bold text-[#1F2430] bg-white border border-[#E5DFD3] rounded-xl p-3 max-w-md mx-auto">
                {rMeta.rule}
              </p>

              <button
                type="button"
                onClick={() => startTurn(carryOverSeconds)}
                className="inline-flex items-center gap-2.5 px-8 py-4 rounded-2xl font-display text-xl font-extrabold text-white bg-[#B45309] hover:bg-[#92400E] shadow-md transition"
              >
                <Play className="w-6 h-6 fill-current" />
                Continue with {carryOverSeconds}s Left in Round {round}!
              </button>
            </div>
          )}

          {/* Turn Over State */}
          {phase === 'turn-over' && (
            <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center space-y-5">
              <span className="inline-block px-3.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
                Time&apos;s Up!
              </span>
              <h3 className="font-display text-3xl font-extrabold text-[#1F2430]">
                {activeTeam === 'coral' ? 'Team Coral' : 'Team Cobalt'} Got {slipsGuessedThisTurn}{' '}
                Slip{slipsGuessedThisTurn === 1 ? '' : 's'}!
              </h3>
              <p className="text-sm text-[#525B6E]">
                {remainingBowl.length} slip{remainingBowl.length === 1 ? '' : 's'} left in{' '}
                <strong>{rMeta.title}</strong>. Pass the Fishbowl to{' '}
                <strong>{activeTeam === 'coral' ? 'Team Cobalt' : 'Team Coral'}</strong>!
              </p>
              <button
                type="button"
                onClick={switchToNextTeam}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl font-display text-lg font-extrabold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-md transition"
              >
                Next Turn: {activeTeam === 'coral' ? 'Team Cobalt' : 'Team Coral'} (60s)
              </button>
            </div>
          )}

          {/* Grand Finale */}
          {phase === 'finished' && (
            <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center space-y-4 border-2 border-[#047857] bg-[#ECFDF5]/40">
              <Trophy className="w-11 h-11 text-[#B45309] mx-auto" />
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                {coralTotal === cobaltTotal
                  ? "It's an Epic Tie!"
                  : coralTotal > cobaltTotal
                    ? 'Team Coral Wins Fishbowl!'
                    : 'Team Cobalt Wins Fishbowl!'}
              </h2>
              <p className="text-sm font-bold text-[#525B6E]">
                Grand Total: Team Coral {coralTotal} — {cobaltTotal} Team Cobalt across all 3
                rounds!
              </p>

              {players.length > 0 && (
                <div className="pt-2 space-y-2">
                  <p className="text-xs font-bold text-[#525B6E]">
                    Tap winning players to award +3 pts in Scorekeeper:
                  </p>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {players.map((p) => {
                      const col = getMarkerColor(p.colorId);
                      const done = awardedPlayerIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={done}
                          onClick={() => {
                            awardPoints(p.id, 3, 'Fishbowl Grand Champion');
                            setAwardedPlayerIds((prev) => [...prev, p.id]);
                            playClick(soundEnabled);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                            done
                              ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                              : 'bg-white text-[#1F2430] hover:bg-[#FAF7F2]'
                          }`}
                          style={done ? undefined : { borderColor: col.borderHex }}
                        >
                          {done ? (
                            <Check className="w-3.5 h-3.5 text-[#047857]" />
                          ) : (
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: col.hex }}
                            />
                          )}
                          {done ? `${p.name} (+3)` : `+3 ${p.name}`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={resetEntireGame}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white bg-[#0E7490] hover:bg-[#155E75] shadow-sm transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  Build a New Fishbowl
                </button>
                <button
                  type="button"
                  onClick={openScorekeeper}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl text-sm font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                >
                  <Trophy className="w-4 h-4 text-[#B45309]" />
                  Scoreboard
                </button>
              </div>
            </div>
          )}

          {/* Subtle Reset Link */}
          {phase !== 'finished' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={resetEntireGame}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#525B6E] hover:text-[#1F2430]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Back to Bowl Builder
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default FishbowlModule;
