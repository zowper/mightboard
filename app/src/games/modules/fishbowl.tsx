import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Eye,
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
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  GuestSyncCard,
  OptionsDisclosure,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  StageCard,
} from '../../components/GameFlow';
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
  category?: string;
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
  activeSlipCategory?: string | null;
  mySubmittedCount: number;
}

const ROUND_META: Record<
  RoundNumber,
  { title: string; badge: string; rule: string; accent: string; softBg: string; border: string }
> = {
  1: {
    title: 'Round 1: Describe It',
    badge: 'Taboo',
    rule: 'Describe with any words — no saying parts of the slip, rhyming, or spelling.',
    accent: '#BE123C',
    softBg: '#FFF1F2',
    border: '#FECDD3',
  },
  2: {
    title: 'Round 2: Charades',
    badge: 'Charades',
    rule: 'Zero words, zero sounds — act out the exact same slips!',
    accent: '#047857',
    softBg: '#ECFDF5',
    border: '#A7F3D0',
  },
  3: {
    title: 'Round 3: One Word',
    badge: '1 Word',
    rule: 'Say strictly ONE single word per slip.',
    accent: '#6D28D9',
    softBg: '#F5F3FF',
    border: '#DDD6FE',
  },
};

const WIZARD_STEPS = ['Fill Bowl', 'Play Turn', 'Transition'];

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
  soundEnabled,
}) => {
  const sync = useGameSync<FishbowlPublicState, FishbowlPrivateState>(game.id);

  // Master bowl (exact same slips reused across Rounds 1, 2, 3)
  const [masterBowl, setMasterBowl] = useState<BowlSlip[]>([]);
  const [remainingBowl, setRemainingBowl] = useState<BowlSlip[]>([]);
  const [quickFillSize, setQuickFillSize] = useState<20 | 30 | 40>(30);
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

  const addSlipToBowl = useCallback((rawText: string, authorId?: string): 'added' | 'duplicate' | 'empty' => {
    const clean = rawText.trim();
    if (!clean) return 'empty';
    const lower = clean.toLowerCase();
    let isDup = false;
    setMasterBowl((prev) => {
      if (prev.some((s) => s.text.trim().toLowerCase() === lower)) {
        isDup = true;
        return prev;
      }
      return [
        ...prev,
        {
          id: `slip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          text: clean,
          authorId,
        },
      ];
    });
    if (isDup) return 'duplicate';
    playClick(soundRef.current);
    return 'added';
  }, []);

  const buildToppedUpBowl = (current: BowlSlip[], targetCount: number): BowlSlip[] => {
    const existingLower = new Set(current.map((s) => s.text.toLowerCase()));
    const needed = Math.max(0, targetCount - current.length);
    if (needed === 0) return current;
    const curatedPool = shuffleArray(FISHBOWL_PROMPTS).filter(
      (p) => !existingLower.has(p.text.toLowerCase())
    );
    const additions: BowlSlip[] = curatedPool.slice(0, needed).map((p) => ({
      id: `curated-${p.id}-${Date.now()}`,
      text: p.text,
      category: p.category,
    }));
    return [...current, ...additions];
  };

  const startWithBowl = (bowl: BowlSlip[]) => {
    if (bowl.length < 4) return;
    setMasterBowl(bowl);
    setRemainingBowl(shuffleArray(bowl));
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

  const quickStartBowl = (targetCount: number) => {
    const filled = buildToppedUpBowl(masterBowl, targetCount);
    startWithBowl(filled);
  };

  const startTurn = (secondsOverride?: number) => {
    unlockAudio();
    const secs = secondsOverride ?? (carryOverSeconds > 0 ? carryOverSeconds : 60);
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

    const secsLeftNow = timerEndAtMs
      ? Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000))
      : remainingSeconds;
    setTimerEndAtMs(null);

    if (round < 3) {
      const nextRound = (round + 1) as RoundNumber;
      setRound(nextRound);
      setRemainingBowl(shuffleArray(masterBowl));
      setRemainingSeconds(secsLeftNow);
      if (secsLeftNow > 0) {
        setCarryOverSeconds(secsLeftNow);
        setPhase('carryover');
      } else {
        setCarryOverSeconds(0);
        setPhase('turn-over');
      }
    } else {
      setRemainingBowl([]);
      setCarryOverSeconds(0);
      setPhase('finished');
    }
  }, [phase, remainingBowl, round, activeTeam, timerEndAtMs, remainingSeconds, masterBowl]);

  const handleSkip = useCallback(() => {
    if (phase !== 'playing' || remainingBowl.length <= 1) return;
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

  // Host receives Guest actions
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
        activeSlipCategory:
          phase === 'playing' && isGiver && activeSlip ? (activeSlip.category ?? null) : null,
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

  const renderRoundBreakdown = (
    curScores: TeamRoundScores,
    curActiveTeam: TeamId,
    curRound: RoundNumber
  ) => {
    const cTotal = curScores.coral[0] + curScores.coral[1] + curScores.coral[2];
    const bTotal = curScores.cobalt[0] + curScores.cobalt[1] + curScores.cobalt[2];

    return (
      <div className="rounded-xl border border-[#E5DFD3] overflow-hidden">
        <div className="grid grid-cols-5 bg-[#FAF7F2] border-b border-[#E5DFD3] text-[11px] font-extrabold uppercase text-[#525B6E] px-3 py-2 text-center">
          <div className="text-left">Team</div>
          <div className={curRound === 1 ? 'text-[#BE123C]' : ''}>R1</div>
          <div className={curRound === 2 ? 'text-[#047857]' : ''}>R2</div>
          <div className={curRound === 3 ? 'text-[#6D28D9]' : ''}>R3</div>
          <div className="text-[#1F2430]">Tot</div>
        </div>
        <div
          className={`grid grid-cols-5 items-center px-3 py-2 text-center border-b border-[#E5DFD3] text-xs ${
            curActiveTeam === 'coral' ? 'bg-[#FFF1F2]' : 'bg-white'
          }`}
        >
          <div className="text-left font-extrabold text-[#9F1239]">Coral</div>
          <div className="font-bold tabular-nums">{curScores.coral[0]}</div>
          <div className="font-bold tabular-nums">{curScores.coral[1]}</div>
          <div className="font-bold tabular-nums">{curScores.coral[2]}</div>
          <div className="font-extrabold text-[#BE123C] tabular-nums">{cTotal}</div>
        </div>
        <div
          className={`grid grid-cols-5 items-center px-3 py-2 text-center text-xs ${
            curActiveTeam === 'cobalt' ? 'bg-[#EFF6FF]' : 'bg-white'
          }`}
        >
          <div className="text-left font-extrabold text-[#1E40AF]">Cobalt</div>
          <div className="font-bold tabular-nums">{curScores.cobalt[0]}</div>
          <div className="font-bold tabular-nums">{curScores.cobalt[1]}</div>
          <div className="font-bold tabular-nums">{curScores.cobalt[2]}</div>
          <div className="font-extrabold text-[#1D4ED8] tabular-nums">{bTotal}</div>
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
        <GuestSyncCard
          title="Connecting to Fishbowl…"
          message="Waiting for the Host to share the active Fishbowl."
        />
      );
    }

    const rMeta = ROUND_META[pub.round];
    const amGiver = Boolean(priv?.isActiveClueGiver);
    const gCoral = pub.scores.coral[0] + pub.scores.coral[1] + pub.scores.coral[2];
    const gCobalt = pub.scores.cobalt[0] + pub.scores.cobalt[1] + pub.scores.cobalt[2];

    const handleGuestSlipSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const cleaned = guestPromptInput.trim();
      if (!cleaned) return;
      sync.sendAction('add-slip', { text: cleaned });
      setGuestPromptInput('');
      playClick(soundEnabled);
    };

    return (
      <div className="space-y-3">
        {pub.phase !== 'builder' && (
          <CompactScoreStrip
            left={`R${pub.round} · ${pub.remainingBowlCount} Left`}
            items={[
              {
                label: 'Coral',
                value: gCoral,
                dotColor: '#E11D48',
                highlight: pub.activeTeam === 'coral',
              },
              {
                label: 'Cobalt',
                value: gCobalt,
                dotColor: '#2563EB',
                highlight: pub.activeTeam === 'cobalt',
              },
            ]}
          />
        )}

        {pub.phase === 'builder' && (
          <StageCard
            title="Toss Secret Slips Into the Bowl"
            hint={`${pub.totalBowlCount} slips in bowl · You added ${priv?.mySubmittedCount ?? 0}`}
            accentColor={game.accentColor}
            padding="compact"
          >
            <form onSubmit={handleGuestSlipSubmit} className="flex gap-2">
              <input
                type="text"
                value={guestPromptInput}
                onChange={(e) => setGuestPromptInput(e.target.value)}
                placeholder="1–3 word prompt…"
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0E7490]"
              />
              <PrimaryButton
                type="submit"
                tone="teal"
                disabled={!guestPromptInput.trim()}
                icon={<Send className="w-4 h-4" />}
              >
                Toss
              </PrimaryButton>
            </form>
          </StageCard>
        )}

        {pub.phase === 'ready' && (
          <StageCard
            eyebrow={rMeta.title}
            title={`${pub.activeTeam === 'coral' ? 'Team Coral' : 'Team Cobalt'} Is Up`}
            hint={rMeta.rule}
            accentColor={rMeta.accent}
            padding="compact"
          >
            <PrimaryButton
              fullWidth
              tone={amGiver ? 'emerald' : 'cobalt'}
              icon={<Sparkles className="w-4 h-4" />}
              onClick={() => sync.sendAction('claim-clue-giver')}
            >
              {amGiver ? '✓ You Are the Clue-Giver' : 'I’m Giving Clues'}
            </PrimaryButton>
          </StageCard>
        )}

        {pub.phase === 'playing' && (
          <StageCard
            eyebrow={`${rMeta.title} · ${pub.slipsGuessedThisTurn} guessed`}
            accentColor={rMeta.accent}
            padding="compact"
            headerAction={
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-display text-lg font-extrabold tabular-nums ${
                  guestClockSecs <= 10 ? 'bg-[#B91C1C] text-white animate-pulse' : 'bg-[#1F2430] text-white'
                }`}
              >
                <Timer className="w-4 h-4" />
                {guestClockSecs}s
              </span>
            }
          >
            <div className="space-y-3 text-center">
              {pub.lastGuessedText && (
                <p className="text-xs font-extrabold text-[#047857]">
                  ✓ &ldquo;{pub.lastGuessedText}&rdquo; (+1)
                </p>
              )}

              {amGiver && priv?.activeSlipText ? (
                <div className="space-y-3">
                  <div className="whiteboard-frame rounded-2xl p-6 space-y-1.5">
                    {priv.activeSlipCategory && (
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#FAF7F2] text-[#525B6E] border border-[#E5DFD3]">
                        {priv.activeSlipCategory}
                      </span>
                    )}
                    <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] break-words">
                      {priv.activeSlipText}
                    </h2>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <PrimaryButton
                      className="col-span-2"
                      size="lg"
                      tone="emerald"
                      icon={<Check className="w-5 h-5" />}
                      onClick={() => sync.sendAction('got-it')}
                    >
                      GOT IT! (+1)
                    </PrimaryButton>
                    <SecondaryButton
                      size="lg"
                      disabled={pub.remainingBowlCount <= 1}
                      icon={<SkipForward className="w-4 h-4" />}
                      onClick={() => sync.sendAction('skip')}
                    >
                      Skip
                    </SecondaryButton>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-[#FAF7F2] border border-dashed border-[#D3C9B8] p-5 space-y-1">
                  <Eye className="w-6 h-6 text-[#0E7490] mx-auto" />
                  <p className="font-display text-lg font-extrabold text-[#1F2430]">
                    {pub.activeClueGiverName} Is Up — Guess!
                  </p>
                </div>
              )}
            </div>
          </StageCard>
        )}

        {pub.phase === 'carryover' && (
          <StageCard
            eyebrow={`Carry-Over: ${pub.carryOverSeconds}s`}
            title={`Bowl Refilled for ${rMeta.title}`}
            hint={rMeta.rule}
            accentColor="#D97706"
            padding="compact"
          >
            <p className="text-xs font-bold text-[#92400E]">
              {pub.activeTeam === 'coral' ? 'Team Coral' : 'Team Cobalt'} keeps {pub.carryOverSeconds}s!
            </p>
          </StageCard>
        )}

        {pub.phase === 'turn-over' && (
          <StageCard
            title={`Time's Up! (${pub.slipsGuessedThisTurn} Guessed)`}
            hint="Waiting for Host to start the next team."
            padding="compact"
          >
            <span className="text-xs font-bold text-[#525B6E]">
              {pub.remainingBowlCount} slips remaining
            </span>
          </StageCard>
        )}

        {pub.phase === 'finished' && (
          <StageCard title="Fishbowl Complete!" accentColor="#047857" padding="compact">
            {renderRoundBreakdown(pub.scores, pub.activeTeam, pub.round)}
          </StageCard>
        )}
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const rMeta = ROUND_META[round];
  const coralTotal = scores.coral[0] + scores.coral[1] + scores.coral[2];
  const cobaltTotal = scores.cobalt[0] + scores.cobalt[1] + scores.cobalt[2];
  const hostIsClueGiver = !sync.isLiveRoom || sync.me?.id === effectiveClueGiverId;

  const stepIndex =
    phase === 'builder' ? 0 : phase === 'ready' || phase === 'playing' ? 1 : 2;

  const handleHostAddSlip = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customPromptInput.trim();
    if (!clean) return;
    if (masterBowl.some((s) => s.text.trim().toLowerCase() === clean.toLowerCase())) {
      setJustAddedToast('That slip is already in the bowl!');
      return;
    }
    if (addSlipToBowl(clean, sync.me?.id) === 'added') {
      setCustomPromptInput('');
      setJustAddedToast('Added secret slip to bowl!');
    }
  };

  return (
    <div className="space-y-3">
      {/* 3-Step Wizard Bar */}
      <GameStepBar
        steps={WIZARD_STEPS}
        currentStep={stepIndex}
        accentColor={phase === 'builder' ? game.accentColor : rMeta.accent}
        rightSlot={
          phase === 'builder' ? (
            <span className="text-xs font-extrabold text-[#1F2430] tabular-nums">
              {masterBowl.length} Slips
            </span>
          ) : (
            <span className="text-xs font-extrabold text-[#1F2430] tabular-nums">
              R{round} · {remainingBowl.length} Left
            </span>
          )
        }
      />

      {/* ==================== STEP 1: FILL BOWL ==================== */}
      {phase === 'builder' && (
        <div className="space-y-3">
          <OptionsDisclosure
            summary={[
              `${quickFillSize} Slips`,
              masterBowl.length > 0 ? `${masterBowl.length} Added` : 'Empty Bowl',
            ]}
          >
            <ChoicePills
              label="Quick-Start Bowl Size"
              size="sm"
              options={[
                { value: 20 as 20 | 30 | 40, label: '20 Slips' },
                { value: 30 as 20 | 30 | 40, label: '30 Slips' },
                { value: 40 as 20 | 30 | 40, label: '40 Slips' },
              ]}
              value={quickFillSize}
              onChange={(sz) => {
                setQuickFillSize(sz);
                playClick(soundEnabled);
              }}
              accentColor="#6D28D9"
            />
            {masterBowl.length > 0 && (
              <ConfirmButton
                label={`Empty Bowl (${masterBowl.length})`}
                confirmLabel="Confirm Empty?"
                icon={<Trash2 className="w-3.5 h-3.5" />}
                onConfirm={() => {
                  setMasterBowl([]);
                  setJustAddedToast(null);
                  playClick(soundEnabled);
                }}
              />
            )}
          </OptionsDisclosure>

          <StageCard
            title="Fill the Fishbowl"
            hint={
              sync.isLiveRoom
                ? `Quick-start from ${FISHBOWL_PROMPTS.length} curated slips or let guests toss secret slips.`
                : `Same bowl for Describe It → Charades → One Word (${FISHBOWL_PROMPTS.length} curated prompts ready).`
            }
            accentColor={game.accentColor}
          >
            <div className="space-y-4">
              {/* 1-Tap Quick Start Primary CTA right above the fold */}
              {masterBowl.length < 4 ? (
                <PrimaryButton
                  fullWidth
                  size="lg"
                  tone="emerald"
                  icon={<Wand2 className="w-5 h-5" />}
                  onClick={() => quickStartBowl(quickFillSize)}
                >
                  Quick Start ({quickFillSize} Curated Slips)
                </PrimaryButton>
              ) : (
                <div className="space-y-2">
                  <PrimaryButton
                    fullWidth
                    size="lg"
                    tone="emerald"
                    icon={<Play className="w-5 h-5 fill-current" />}
                    onClick={() => startWithBowl(masterBowl)}
                  >
                    Start Round 1 ({masterBowl.length} Slips)
                  </PrimaryButton>
                  {masterBowl.length < quickFillSize && (
                    <SecondaryButton
                      fullWidth
                      size="sm"
                      variant="warm"
                      icon={<Wand2 className="w-3.5 h-3.5" />}
                      onClick={() => quickStartBowl(quickFillSize)}
                    >
                      Top Up to {quickFillSize} &amp; Start
                    </SecondaryButton>
                  )}
                </div>
              )}

              {/* Compact Custom Slip Input */}
              <div className="pt-3 border-t border-[#EDE7DC] space-y-2">
                <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  <span>Add Custom Slip</span>
                  {sync.isLiveRoom && (
                    <span className="inline-flex items-center gap-1 text-[#065F46]">
                      <Radio className="w-3 h-3" /> Live Guests Can Add
                    </span>
                  )}
                </div>
                <form onSubmit={handleHostAddSlip} className="flex gap-2">
                  <input
                    type="text"
                    value={customPromptInput}
                    onChange={(e) => {
                      setCustomPromptInput(e.target.value);
                      setJustAddedToast(null);
                    }}
                    placeholder="e.g. T-Rex, Brain Freeze, Flamingo…"
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0E7490]"
                  />
                  <PrimaryButton
                    type="submit"
                    tone="teal"
                    disabled={!customPromptInput.trim()}
                    icon={<Plus className="w-4 h-4" />}
                  >
                    Add
                  </PrimaryButton>
                </form>
                {justAddedToast && (
                  <p className="text-xs font-bold text-[#047857] flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    {justAddedToast} ({masterBowl.length} in bowl)
                  </p>
                )}
              </div>
            </div>
          </StageCard>
        </div>
      )}

      {/* ==================== STEP 2 & 3: PLAY & TRANSITIONS ==================== */}
      {phase !== 'builder' && (
        <>
          <CompactScoreStrip
            left={`R${round} · ${rMeta.badge}`}
            items={[
              {
                label: 'Coral',
                value: coralTotal,
                dotColor: '#E11D48',
                highlight: activeTeam === 'coral',
              },
              {
                label: 'Cobalt',
                value: cobaltTotal,
                dotColor: '#2563EB',
                highlight: activeTeam === 'cobalt',
              },
              {
                label: 'Left',
                value: remainingBowl.length,
                tone: 'neutral',
              },
            ]}
          />

          {/* Ready State */}
          {phase === 'ready' && (
            <StageCard
              eyebrow={`${activeTeam === 'coral' ? 'Team Coral' : 'Team Cobalt'}'s Turn`}
              title={rMeta.title}
              hint={rMeta.rule}
              accentColor={activeTeam === 'coral' ? '#BE123C' : '#1D4ED8'}
            >
              <div className="space-y-4">
                {sync.isLiveRoom && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-3 py-2 text-xs">
                    <span className="font-extrabold text-[#1F2430]">Clue-Giver Phone:</span>
                    <select
                      value={effectiveClueGiverId ?? ''}
                      onChange={(e) => setActiveClueGiverId(e.target.value)}
                      className="px-2.5 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] font-bold text-xs"
                    >
                      {sync.members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <PrimaryButton
                  fullWidth
                  size="lg"
                  tone="emerald"
                  icon={<Play className="w-5 h-5 fill-current" />}
                  onClick={() => startTurn(60)}
                >
                  START 60s TURN
                </PrimaryButton>
              </div>
            </StageCard>
          )}

          {/* Active Playing State */}
          {phase === 'playing' && (
            <StageCard
              eyebrow={`${activeTeam === 'coral' ? 'Team Coral' : 'Team Cobalt'} · ${slipsGuessedThisTurn} Guessed`}
              accentColor={rMeta.accent}
              padding="compact"
              headerAction={
                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full font-display text-xl font-extrabold tabular-nums ${
                    remainingSeconds <= 10
                      ? 'bg-[#B91C1C] text-white animate-pulse'
                      : 'bg-[#1F2430] text-white'
                  }`}
                >
                  <Timer className="w-4 h-4" />
                  {remainingSeconds}s
                </span>
              }
            >
              <div className="space-y-4 text-center">
                {lastGuessedText && (
                  <p className="text-xs font-extrabold text-[#047857]">
                    ✓ &ldquo;{lastGuessedText}&rdquo; (+1)
                  </p>
                )}

                {hostIsClueGiver && activeSlip ? (
                  <div className="space-y-4">
                    <div className="whiteboard-frame rounded-2xl p-7 sm:p-9 space-y-1.5">
                      <div className="flex items-center justify-center gap-2 flex-wrap">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                          {rMeta.title}
                        </p>
                        {activeSlip.category && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#FAF7F2] text-[#525B6E] border border-[#E5DFD3]">
                            {activeSlip.category}
                          </span>
                        )}
                      </div>
                      <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-[#1F2430] break-words">
                        {activeSlip.text}
                      </h2>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={handleGotIt}
                        className="col-span-2 py-4 px-5 rounded-2xl font-display text-xl sm:text-2xl font-extrabold text-white bg-[#047857] hover:bg-[#065F46] active:scale-[0.98] shadow-sm transition flex items-center justify-center gap-2"
                      >
                        <Check className="w-6 h-6" />
                        GOT IT! (+1)
                      </button>
                      <button
                        type="button"
                        disabled={remainingBowl.length <= 1}
                        onClick={handleSkip}
                        className="py-4 px-3 rounded-2xl font-bold text-sm sm:text-base text-[#1F2430] bg-white border-2 border-[#D3C9B8] hover:bg-[#F5EFE6] disabled:opacity-40 transition flex items-center justify-center gap-1.5"
                      >
                        <SkipForward className="w-5 h-5" />
                        Skip
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#FAF7F2] border border-dashed border-[#D3C9B8] p-6 space-y-1.5">
                    <Eye className="w-7 h-7 text-[#0E7490] mx-auto" />
                    <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
                      {activeClueGiverName} Has the Secret Slip
                    </h3>
                    <p className="text-xs text-[#525B6E]">Hidden so you can guess fairly!</p>
                  </div>
                )}
              </div>
            </StageCard>
          )}

          {/* Carry-Over Round Transition */}
          {phase === 'carryover' && (
            <RoundEndCard
              eyebrow={`Round ${round - 1} Cleared · ${carryOverSeconds}s Left`}
              title={`Bowl Refilled for ${rMeta.title}`}
              detail={`${activeTeam === 'coral' ? 'Team Coral' : 'Team Cobalt'} keeps ${carryOverSeconds}s! ${rMeta.rule}`}
              tone="amber"
              hideHallOfFame
              icon={<Clock className="w-5 h-5" />}
              primaryAction={{
                label: `Continue with ${carryOverSeconds}s Left`,
                onClick: () => startTurn(carryOverSeconds),
                icon: <Play className="w-4 h-4 fill-current" />,
              }}
            />
          )}

          {/* Turn Over */}
          {phase === 'turn-over' && (
            <RoundEndCard
              eyebrow="Time's Up!"
              title={`${activeTeam === 'coral' ? 'Team Coral' : 'Team Cobalt'} Got ${slipsGuessedThisTurn}`}
              detail={`${remainingBowl.length} slip${remainingBowl.length === 1 ? '' : 's'} left in ${rMeta.title}.`}
              tone={activeTeam === 'coral' ? 'cobalt' : 'coral'}
              hideHallOfFame
              primaryAction={{
                label: `Next Turn: ${activeTeam === 'coral' ? 'Team Cobalt' : 'Team Coral'} (60s)`,
                onClick: switchToNextTeam,
              }}
            />
          )}

          {/* Grand Finale */}
          {phase === 'finished' && (
            <RoundEndCard
              eyebrow="All 3 Rounds Complete"
              title={
                coralTotal === cobaltTotal
                  ? "It's a Tie!"
                  : coralTotal > cobaltTotal
                    ? 'Team Coral Wins!'
                    : 'Team Cobalt Wins!'
              }
              detail={`Final: Coral ${coralTotal} — ${cobaltTotal} Cobalt`}
              tone="emerald"
              icon={<Trophy className="w-5 h-5" />}
              primaryAction={{
                label: 'Build a New Fishbowl',
                onClick: resetEntireGame,
                icon: <RotateCcw className="w-4 h-4" />,
              }}
            >
              {players.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-[#525B6E]">Award +3 pts to winners:</p>
                  <div className="flex flex-wrap gap-1.5">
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
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                            done
                              ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                              : 'bg-white text-[#1F2430]'
                          }`}
                          style={done ? undefined : { borderColor: col.borderHex }}
                        >
                          {done ? (
                            <Check className="w-3 h-3 text-[#047857]" />
                          ) : (
                            <span
                              className="w-2 h-2 rounded-full"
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
            </RoundEndCard>
          )}

          {/* Expandable Round Breakdown & Reset */}
          <CollapsiblePanel
            title="Round Breakdown"
            badge={`${coralTotal} – ${cobaltTotal}`}
            icon={<Trophy className="w-4 h-4" />}
          >
            <div className="space-y-3">
              {renderRoundBreakdown(scores, activeTeam, round)}
              <ConfirmButton
                label="Back to Bowl Builder"
                confirmLabel="Confirm Reset?"
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onConfirm={resetEntireGame}
              />
            </div>
          </CollapsiblePanel>
        </>
      )}
    </div>
  );
};

export default FishbowlModule;
