import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  Radio,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { useGameSync } from '../../hooks/useGameSync';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import { getMarkerColor } from '../../utils/colors';
import {
  WAVELENGTH_CARDS,
  type SpectrumCard,
  type WavelengthDeckId,
} from '../data/wavelength';

type GameModeType = 'competitive' | 'coop';
type DeckFilter = 'all' | WavelengthDeckId;
type RoundPhase = 'psychic-ready' | 'psychic-peeking' | 'team-guessing' | 'revealed';
type RivalPick = 'left' | 'right' | null;

interface WavelengthPublicState {
  mode: GameModeType;
  roundNumber: number;
  phase: RoundPhase;
  card: { left: string; right: string; deck: WavelengthDeckId };
  clueText: string;
  needleAngle: number;
  shutterOpen: boolean;
  /** Strictly null until shutterOpen (phase === 'revealed')! */
  targetAngle: number | null;
  rivalPick: RivalPick;
  teamNames: [string, string];
  teamScores: [number, number];
  activeTeam: 0 | 1;
  catchUpTriggered: boolean;
  coopScore: number;
  coopCardsLeft: number;
  coopBonusCardEarned: boolean;
  psychicMemberId: string | null;
  psychicName: string | null;
}

interface WavelengthPrivateState {
  isPsychic: boolean;
  targetAngle?: number;
}

const CX = 200;
const CY = 208;
const OUTER_R = 172;
const INNER_R = 38;

function degToRad(deg: number): number {
  return ((deg - 90) * Math.PI) / 180;
}

function polarToXY(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const rad = degToRad(deg);
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeAnnularWedge(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  rawStartDeg: number,
  rawEndDeg: number
): string | null {
  const startDeg = Math.max(-90, Math.min(90, rawStartDeg));
  const endDeg = Math.max(-90, Math.min(90, rawEndDeg));
  if (endDeg <= startDeg + 0.1) return null;

  const p1 = polarToXY(cx, cy, rOuter, startDeg);
  const p2 = polarToXY(cx, cy, rOuter, endDeg);
  const p3 = polarToXY(cx, cy, rInner, endDeg);
  const p4 = polarToXY(cx, cy, rInner, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function randomTargetAngle(): number {
  // Keep target inside [-72, +72] so full 2-3-4-3-2 wedges stay rich & readable
  return Math.round((Math.random() * 144 - 72) * 2) / 2;
}

function calculateWedgeScore(needleDeg: number, targetDeg: number): {
  points: 0 | 2 | 3 | 4;
  label: string;
  tierColor: string;
} {
  const diff = Math.abs(needleDeg - targetDeg);
  // Official rule: on a borderline, always award the higher wedge
  if (diff <= 4.5) {
    return { points: 4, label: 'BULLSEYE!', tierColor: '#0F766E' };
  }
  if (diff <= 13.5) {
    return { points: 3, label: 'LOCKED IN!', tierColor: '#C2410C' };
  }
  if (diff <= 22.5) {
    return { points: 2, label: 'ON THE EDGE!', tierColor: '#B45309' };
  }
  return { points: 0, label: 'MISSED THE TARGET', tierColor: '#475569' };
}

function getCoopRank(score: number): { title: string; subtitle: string } {
  if (score >= 25) return { title: 'Mind Blown! 🤯', subtitle: '25+ points! Pure Wavelength legends — off the charts!' };
  if (score >= 22) return { title: 'Galaxy Brain!', subtitle: 'Totally tuned-in mastery — unstoppable!' };
  if (score >= 19) return { title: 'You’re on the Same… Wavelength!', subtitle: 'You can practically finish each other’s sentences.' };
  if (score >= 16) return { title: 'You Won!', subtitle: 'Strong signal and awesome teamwork!' };
  if (score >= 13) return { title: 'SO CLOSE!', subtitle: 'Just one wedge away from victory!' };
  if (score >= 10) return { title: 'Not Bad! Not Great, But Not Bad', subtitle: 'Good rhythm — lock in one more bullseye next time!' };
  if (score >= 7) return { title: 'Blow Into the Bottom of the Device', subtitle: 'Signal’s getting clearer — keep dialing!' };
  if (score >= 4) return { title: 'Try Turning It Off and Back On Again', subtitle: 'A few static spikes — recalibrate and try again!' };
  return { title: 'Are You Sure It’s Plugged In?', subtitle: 'Recalibrate those radio antennas and try again!' };
}

function shuffleCards(cards: SpectrumCard[]): SpectrumCard[] {
  const arr = [...cards];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildWedges(targetAngle: number) {
  return [
    {
      key: 'l2',
      start: targetAngle - 22.5,
      end: targetAngle - 13.5,
      fill: '#F59E0B',
      text: '2',
      textFill: '#1F2430',
    },
    {
      key: 'l3',
      start: targetAngle - 13.5,
      end: targetAngle - 4.5,
      fill: '#EA580C',
      text: '3',
      textFill: '#FFFFFF',
    },
    {
      key: 'c4',
      start: targetAngle - 4.5,
      end: targetAngle + 4.5,
      fill: '#0D9488',
      text: '4',
      textFill: '#FFFFFF',
    },
    {
      key: 'r3',
      start: targetAngle + 4.5,
      end: targetAngle + 13.5,
      fill: '#EA580C',
      text: '3',
      textFill: '#FFFFFF',
    },
    {
      key: 'r2',
      start: targetAngle + 13.5,
      end: targetAngle + 22.5,
      fill: '#F59E0B',
      text: '2',
      textFill: '#1F2430',
    },
  ];
}

const WavelengthCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<WavelengthPublicState, WavelengthPrivateState>(game.id);

  const [mode, setMode] = useState<GameModeType>('competitive');
  const [deckFilter, setDeckFilter] = useState<DeckFilter>('all');

  // Shuffled non-repeating deck state
  const [deckQueue, setDeckQueue] = useState<SpectrumCard[]>(() => shuffleCards(WAVELENGTH_CARDS));
  const [deckIdx, setDeckIdx] = useState(0);

  // Dial & Round state (Host/Solo authoritative)
  const [phase, setPhase] = useState<RoundPhase>('psychic-ready');
  const [targetAngle, setTargetAngle] = useState<number>(() => randomTargetAngle());
  const [spinOffset, setSpinOffset] = useState<number>(0);
  const [needleAngle, setNeedleAngle] = useState<number>(0);
  const [clueText, setClueText] = useState<string>('');
  const [rivalPick, setRivalPick] = useState<RivalPick>(null);
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Live Table: Broadcaster selection + local peek state for Broadcaster phone
  const [psychicMemberId, setPsychicMemberId] = useState<string | null>(null);
  const [localPsychicPeeking, setLocalPsychicPeeking] = useState<boolean>(false);
  const [soloHoldPeeking, setSoloHoldPeeking] = useState<boolean>(false);
  const [soloHasPeeked, setSoloHasPeeked] = useState<boolean>(false);
  const [guestClueDraft, setGuestClueDraft] = useState<string>('');
  const [guestLocalNeedle, setGuestLocalNeedle] = useState<number | null>(null);
  const lastGuestSendRef = useRef<number>(0);

  // Competitive scoring (Official: Team 1 starts at 0, Team 2 starts at 1, first to 10)
  const [teamNames, setTeamNames] = useState<[string, string]>(['Left Brain', 'Right Brain']);
  const [teamScores, setTeamScores] = useState<[number, number]>([0, 1]);
  const [activeTeam, setActiveTeam] = useState<0 | 1>(0);
  const [catchUpTriggered, setCatchUpTriggered] = useState<boolean>(false);

  // Co-op mode state (7-card deck, bullseye = 3 pts + 1 bonus card!)
  const [coopScore, setCoopScore] = useState<number>(0);
  const [coopCardsLeft, setCoopCardsLeft] = useState<number>(7);
  const [coopBonusCardEarned, setCoopBonusCardEarned] = useState<boolean>(false);

  // Track whether this revealed round's points were synced to party players
  const [syncedPlayerIds, setSyncedPlayerIds] = useState<string[]>([]);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const prevGuestRevealedRef = useRef<boolean>(false);

  const filteredPool = useMemo(() => {
    if (deckFilter === 'all') return WAVELENGTH_CARDS;
    return WAVELENGTH_CARDS.filter((c) => c.deck === deckFilter);
  }, [deckFilter]);

  const currentCard = deckQueue[deckIdx % deckQueue.length] ?? filteredPool[0];

  // Ensure a valid Psychic is selected when Hosting a Live Table
  const effectivePsychicId = useMemo(() => {
    if (!sync.isLiveRoom || !sync.isHost || sync.members.length === 0) return null;
    if (psychicMemberId && sync.members.some((m) => m.id === psychicMemberId)) {
      return psychicMemberId;
    }
    return sync.members[0].id;
  }, [sync.isLiveRoom, sync.isHost, sync.members, psychicMemberId]);

  const effectivePsychicMember = useMemo(
    () => sync.members.find((m) => m.id === effectivePsychicId) ?? null,
    [sync.members, effectivePsychicId]
  );

  // Host publishes live state & strictly isolated Psychic secret target!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    const isPubliclyRevealed = phase === 'revealed';
    const publicPayload: WavelengthPublicState = {
      mode,
      roundNumber,
      phase,
      card: { left: currentCard.left, right: currentCard.right, deck: currentCard.deck },
      clueText,
      needleAngle,
      shutterOpen: isPubliclyRevealed,
      // STRICT ZERO-LEAK: targetAngle is ONLY included in publicState once shutterOpen === true!
      targetAngle: isPubliclyRevealed ? targetAngle : null,
      rivalPick,
      teamNames,
      teamScores,
      activeTeam,
      catchUpTriggered,
      coopScore,
      coopCardsLeft,
      coopBonusCardEarned,
      psychicMemberId: effectivePsychicId,
      psychicName: effectivePsychicMember?.name ?? null,
    };

    const privateMap: Record<string, WavelengthPrivateState | null> = {};
    sync.members.forEach((m) => {
      if (m.id === effectivePsychicId) {
        privateMap[m.id] = { isPsychic: true, targetAngle };
      } else {
        privateMap[m.id] = { isPsychic: false };
      }
    });

    sync.publishState(publicPayload, privateMap);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    mode,
    roundNumber,
    phase,
    currentCard.left,
    currentCard.right,
    currentCard.deck,
    clueText,
    needleAngle,
    targetAngle,
    rivalPick,
    teamNames,
    teamScores,
    activeTeam,
    catchUpTriggered,
    coopScore,
    coopCardsLeft,
    coopBonusCardEarned,
    effectivePsychicId,
    effectivePsychicMember?.name,
  ]);

  // Reset local peek toggle when round changes
  const viewRoundNumber = sync.isGuest ? (sync.publicState?.roundNumber ?? 1) : roundNumber;
  useEffect(() => {
    setLocalPsychicPeeking(false);
    setGuestClueDraft('');
    setGuestLocalNeedle(null);
  }, [viewRoundNumber, effectivePsychicId]);

  // Guest audio fanfare when shutter opens simultaneously!
  useEffect(() => {
    if (!sync.isGuest) return;
    const isNowRevealed = Boolean(sync.publicState?.shutterOpen);
    if (isNowRevealed && !prevGuestRevealedRef.current && sync.publicState?.targetAngle != null) {
      const res = calculateWedgeScore(sync.publicState.needleAngle, sync.publicState.targetAngle);
      if (res.points === 4) {
        playChime(soundEnabled);
        window.setTimeout(() => playChime(soundEnabled), 240);
      } else if (res.points > 0) {
        playChime(soundEnabled);
      } else {
        playBuzzer(soundEnabled);
      }
    }
    prevGuestRevealedRef.current = isNowRevealed;
  }, [sync.isGuest, sync.publicState?.shutterOpen, sync.publicState?.needleAngle, sync.publicState?.targetAngle, soundEnabled]);

  // Host listens to Guest actions (needle drag/nudge, rival call, Guest Psychic lock-clue/respin)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      const data = (payload ?? {}) as Record<string, unknown>;
      if (type === 'set-needle' && phase === 'team-guessing') {
        if (from.id === effectivePsychicId) return; // Psychic can't move the needle!
        const raw = Number(data.angle);
        if (Number.isFinite(raw)) {
          const clamped = Math.max(-88, Math.min(88, Math.round(raw * 2) / 2));
          setNeedleAngle(clamped);
        }
      } else if (type === 'set-rival-pick' && phase === 'team-guessing') {
        if (from.id === effectivePsychicId) return;
        const pick = data.pick === 'left' || data.pick === 'right' ? data.pick : null;
        setRivalPick((prev) => (prev === pick ? null : pick));
      } else if (type === 'psychic-respin' && from.id === effectivePsychicId && phase !== 'revealed') {
        setTargetAngle(randomTargetAngle());
        setSpinOffset((prev) => prev + 360);
      } else if (
        type === 'psychic-flip-card' &&
        from.id === effectivePsychicId &&
        (phase === 'psychic-ready' || phase === 'psychic-peeking')
      ) {
        setDeckQueue((prev) =>
          prev.map((card, i) =>
            i === deckIdx % prev.length ? { ...card, left: card.right, right: card.left } : card
          )
        );
        playClick(soundEnabled);
      } else if (
        type === 'psychic-skip-card' &&
        from.id === effectivePsychicId &&
        (phase === 'psychic-ready' || phase === 'psychic-peeking')
      ) {
        if (deckIdx + 1 >= deckQueue.length) {
          setDeckQueue(shuffleCards(filteredPool));
          setDeckIdx(0);
        } else {
          setDeckIdx((prev) => prev + 1);
        }
        playClick(soundEnabled);
      } else if (
        type === 'psychic-start-guessing' &&
        from.id === effectivePsychicId &&
        (phase === 'psychic-ready' || phase === 'psychic-peeking')
      ) {
        if (typeof data.clueText === 'string') {
          setClueText(data.clueText);
        }
        setNeedleAngle(0);
        setRivalPick(null);
        setPhase('team-guessing');
        playClick(soundEnabled);
      }
    });
  }, [sync, phase, effectivePsychicId, soundEnabled, deckIdx, deckQueue.length, filteredPool]);

  // Clear local optimistic needle once host catches up or dragging ends
  useEffect(() => {
    if (!isDragging && sync.isGuest) {
      setGuestLocalNeedle(null);
    }
  }, [sync.publicState?.needleAngle, isDragging, sync.isGuest]);

  const handleDeckChange = (nextFilter: DeckFilter) => {
    setDeckFilter(nextFilter);
    const pool =
      nextFilter === 'all'
        ? WAVELENGTH_CARDS
        : WAVELENGTH_CARDS.filter((c) => c.deck === nextFilter);
    setDeckQueue(shuffleCards(pool));
    setDeckIdx(0);
    playClick(soundEnabled);
  };

  const drawNextCard = useCallback(() => {
    if (deckIdx + 1 >= deckQueue.length) {
      setDeckQueue(shuffleCards(filteredPool));
      setDeckIdx(0);
    } else {
      setDeckIdx((prev) => prev + 1);
    }
    playClick(soundEnabled);
  }, [deckIdx, deckQueue.length, filteredPool, soundEnabled]);

  const flipCardSides = () => {
    setDeckQueue((prev) =>
      prev.map((card, i) =>
        i === deckIdx % prev.length ? { ...card, left: card.right, right: card.left } : card
      )
    );
    playClick(soundEnabled);
  };

  const spinAndPeek = () => {
    const nextAngle = randomTargetAngle();
    setTargetAngle(nextAngle);
    setSpinOffset((prev) => prev + 360);
    if (sync.isLiveRoom && sync.isHost) {
      setLocalPsychicPeeking(true);
    }
    setSoloHasPeeked(true);
    setPhase('psychic-peeking');
    playTick(false, soundEnabled);
    window.setTimeout(() => playChime(soundEnabled), 160);
  };

  const respinTarget = () => {
    const nextAngle = randomTargetAngle();
    setTargetAngle(nextAngle);
    setSpinOffset((prev) => prev + 360);
    playTick(false, soundEnabled);
  };

  const lockShutterForGuessing = () => {
    setNeedleAngle(0);
    setRivalPick(null);
    setLocalPsychicPeeking(false);
    setSoloHoldPeeking(false);
    setPhase('team-guessing');
    playClick(soundEnabled);
  };

  const playBullseyeFanfare = useCallback(() => {
    if (!soundEnabled) return;
    playChime(true);
    window.setTimeout(() => playChime(true), 240);
  }, [soundEnabled]);

  const openShutterReveal = () => {
    const wedgeRes = calculateWedgeScore(needleAngle, targetAngle);
    setPhase('revealed');
    setLocalPsychicPeeking(false);
    setSyncedPlayerIds([]);
    setCatchUpTriggered(false);
    setCoopBonusCardEarned(false);

    if (wedgeRes.points === 4) {
      playBullseyeFanfare();
    } else if (wedgeRes.points > 0) {
      playChime(soundEnabled);
    } else {
      playBuzzer(soundEnabled);
    }

    if (mode === 'competitive') {
      const rivalTeam: 0 | 1 = activeTeam === 0 ? 1 : 0;
      const actualSide: 'left' | 'right' | 'center' =
        targetAngle < needleAngle ? 'left' : targetAngle > needleAngle ? 'right' : 'center';
      const rivalGetsPoint =
        wedgeRes.points < 4 && rivalPick !== null && rivalPick === actualSide;

      const nextScores: [number, number] = [teamScores[0], teamScores[1]];
      nextScores[activeTeam] += wedgeRes.points;
      if (rivalGetsPoint) {
        nextScores[rivalTeam] += 1;
      }
      const triggeredCatchUp =
        wedgeRes.points === 4 &&
        nextScores[activeTeam] < nextScores[rivalTeam] &&
        nextScores[rivalTeam] < 10;

      setTeamScores(nextScores);
      setCatchUpTriggered(triggeredCatchUp);
    } else {
      const coopPts = wedgeRes.points === 4 ? 3 : wedgeRes.points;
      const earnedBonus = wedgeRes.points === 4;
      setCoopScore((s) => s + coopPts);
      setCoopBonusCardEarned(earnedBonus);
      setCoopCardsLeft((c) => Math.max(0, c - 1 + (earnedBonus ? 1 : 0)));
    }
  };

  const startNextRound = () => {
    if (mode === 'competitive' && !catchUpTriggered) {
      setActiveTeam((t) => (t === 0 ? 1 : 0));
    }
    if (sync.isLiveRoom && sync.isHost && sync.members.length > 1) {
      const curIdx = sync.members.findIndex((m) => m.id === effectivePsychicId);
      const nextMember = sync.members[(curIdx + 1) % sync.members.length];
      setPsychicMemberId(nextMember.id);
    }
    setRoundNumber((r) => r + 1);
    drawNextCard();
    setTargetAngle(randomTargetAngle());
    setNeedleAngle(0);
    setClueText('');
    setRivalPick(null);
    setCatchUpTriggered(false);
    setCoopBonusCardEarned(false);
    setLocalPsychicPeeking(false);
    setSoloHoldPeeking(false);
    setSoloHasPeeked(false);
    setSyncedPlayerIds([]);
    setPhase('psychic-ready');
  };

  const resetFullGame = (nextMode: GameModeType = mode) => {
    setMode(nextMode);
    setTeamScores([0, 1]);
    setActiveTeam(0);
    setCoopScore(0);
    setCoopCardsLeft(7);
    setRoundNumber(1);
    setCatchUpTriggered(false);
    setCoopBonusCardEarned(false);
    setClueText('');
    setRivalPick(null);
    setNeedleAngle(0);
    setTargetAngle(randomTargetAngle());
    setLocalPsychicPeeking(false);
    setSoloHoldPeeking(false);
    setSoloHasPeeked(false);
    setSyncedPlayerIds([]);
    setPhase('psychic-ready');
    setDeckQueue(shuffleCards(filteredPool));
    setDeckIdx(0);
    playClick(soundEnabled);
  };

  // === Unified View Model (works identically in Solo, Host Live, and Guest Live!) ===
  const ps = sync.isGuest ? sync.publicState : null;
  const viewMode = sync.isGuest ? (ps?.mode ?? 'competitive') : mode;
  const viewPhase: RoundPhase = sync.isGuest ? (ps?.phase ?? 'psychic-ready') : phase;
  const viewCard = sync.isGuest
    ? (ps?.card ?? { left: 'Cold', right: 'Hot', deck: 'classic' as WavelengthDeckId })
    : currentCard;
  const viewClueText = sync.isGuest ? (ps?.clueText ?? '') : clueText;
  const viewNeedleAngle = sync.isGuest
    ? (guestLocalNeedle ?? ps?.needleAngle ?? 0)
    : needleAngle;
  const viewRivalPick = sync.isGuest ? (ps?.rivalPick ?? null) : rivalPick;
  const viewTeamNames = sync.isGuest ? (ps?.teamNames ?? ['Left Brain', 'Right Brain']) : teamNames;
  const viewTeamScores = sync.isGuest ? (ps?.teamScores ?? [0, 1]) : teamScores;
  const viewActiveTeam = sync.isGuest ? (ps?.activeTeam ?? 0) : activeTeam;
  const viewCatchUp = sync.isGuest ? Boolean(ps?.catchUpTriggered) : catchUpTriggered;
  const viewCoopScore = sync.isGuest ? (ps?.coopScore ?? 0) : coopScore;
  const viewCoopCardsLeft = sync.isGuest ? (ps?.coopCardsLeft ?? 7) : coopCardsLeft;
  const viewCoopBonus = sync.isGuest ? Boolean(ps?.coopBonusCardEarned) : coopBonusCardEarned;
  const viewPsychicName = sync.isGuest
    ? (ps?.psychicName ?? null)
    : (effectivePsychicMember?.name ?? null);

  // Strict Zero-Leak Target Resolution:
  // - Solo mode (!sync.isLiveRoom): identical to original (peeking or revealed shows targetAngle)
  // - Live Room (Host OR Guest): ONLY show target wedges if:
  //   (a) publicState is revealed (`viewPhase === 'revealed'`), OR
  //   (b) THIS phone is the Psychic (`sync.myPrivate?.isPsychic === true`) AND locally peeking!
  const amIPsychicInLiveRoom = sync.isLiveRoom && Boolean(sync.myPrivate?.isPsychic);
  const myPrivateTargetAngle =
    sync.isLiveRoom && sync.myPrivate?.isPsychic && typeof sync.myPrivate.targetAngle === 'number'
      ? sync.myPrivate.targetAngle
      : null;

  const canDisplayWedges = !sync.isLiveRoom
    ? phase === 'psychic-peeking' || phase === 'revealed' || (phase === 'psychic-ready' && soloHoldPeeking)
    : viewPhase === 'revealed' || (amIPsychicInLiveRoom && localPsychicPeeking);

  const displayTargetAngle: number | null = !sync.isLiveRoom
    ? targetAngle
    : viewPhase === 'revealed'
      ? sync.isGuest
        ? (ps?.targetAngle ?? null)
        : targetAngle
      : amIPsychicInLiveRoom && localPsychicPeeking
        ? myPrivateTargetAngle
        : null;

  const shutterOpen = canDisplayWedges && displayTargetAngle !== null;

  const canDragNeedle =
    viewPhase === 'team-guessing' && (!sync.isLiveRoom || !amIPsychicInLiveRoom);

  const emitNeedleUpdate = useCallback(
    (clamped: number) => {
      if (sync.isGuest) {
        setGuestLocalNeedle(clamped);
        const now = Date.now();
        if (now - lastGuestSendRef.current >= 45) {
          lastGuestSendRef.current = now;
          sync.sendAction('set-needle', { angle: clamped });
        }
      } else {
        setNeedleAngle(clamped);
      }
    },
    [sync]
  );

  // Pointer drag interaction for the SVG red dial needle
  const updateNeedleFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      if (!canDragNeedle || !svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      const svgX = ((clientX - rect.left) / rect.width) * 400;
      const svgY = ((clientY - rect.top) / rect.height) * 245;
      const dx = svgX - CX;
      const dy = svgY - CY;

      let deg: number;
      if (dy > 8) {
        deg = dx < 0 ? -88 : 88;
      } else {
        deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
      }
      const clamped = Math.max(-88, Math.min(88, Math.round(deg * 2) / 2));
      emitNeedleUpdate(clamped);
    },
    [canDragNeedle, emitNeedleUpdate]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!canDragNeedle) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateNeedleFromPointer(e.clientX, e.clientY);
    playClick(soundEnabled);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging || !canDragNeedle) return;
    updateNeedleFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (sync.isGuest && guestLocalNeedle !== null) {
      sync.sendAction('set-needle', { angle: guestLocalNeedle });
    }
    setIsDragging(false);
  };

  const nudgeNeedle = (delta: number) => {
    if (!canDragNeedle) return;
    const clamped = Math.max(-88, Math.min(88, Math.round((viewNeedleAngle + delta) * 2) / 2));
    if (sync.isGuest) {
      setGuestLocalNeedle(clamped);
      sync.sendAction('set-needle', { angle: clamped });
    } else {
      setNeedleAngle(clamped);
    }
    playClick(soundEnabled);
  };

  const handleDialKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (!canDragNeedle) return;
    const step = e.shiftKey ? 5 : 1;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      nudgeNeedle(-step);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      nudgeNeedle(step);
    } else if (e.key === 'Home') {
      e.preventDefault();
      emitNeedleUpdate(-88);
      playClick(soundEnabled);
    } else if (e.key === 'End') {
      e.preventDefault();
      emitNeedleUpdate(88);
      playClick(soundEnabled);
    }
  };

  const revealResult =
    displayTargetAngle !== null
      ? calculateWedgeScore(viewNeedleAngle, displayTargetAngle)
      : { points: 0 as const, label: 'MISSED THE TARGET', tierColor: '#475569' };

  const awardedRoundPoints =
    viewMode === 'coop' && revealResult.points === 4 ? 3 : revealResult.points;

  const actualSide: 'left' | 'right' | 'center' =
    displayTargetAngle !== null
      ? displayTargetAngle < viewNeedleAngle
        ? 'left'
        : displayTargetAngle > viewNeedleAngle
          ? 'right'
          : 'center'
      : 'center';

  const rivalWonBonus =
    viewMode === 'competitive' &&
    viewPhase === 'revealed' &&
    revealResult.points < 4 &&
    viewRivalPick !== null &&
    viewRivalPick === actualSide;

  const competitiveWinner =
    viewMode === 'competitive' && (viewTeamScores[0] >= 10 || viewTeamScores[1] >= 10)
      ? viewTeamScores[0] === viewTeamScores[1]
        ? 'tie'
        : viewTeamScores[0] > viewTeamScores[1]
          ? 0
          : 1
      : null;

  const coopFinished = viewMode === 'coop' && viewPhase === 'revealed' && viewCoopCardsLeft <= 0;

  const wedges = useMemo(
    () => (displayTargetAngle !== null ? buildWedges(displayTargetAngle) : []),
    [displayTargetAngle]
  );

  const tickMarks = useMemo(() => {
    const ticks: { deg: number; major: boolean }[] = [];
    for (let d = -85; d <= 85; d += 5) {
      ticks.push({ deg: d, major: d % 15 === 0 });
    }
    return ticks;
  }, []);

  const handleAwardPlayer = (playerId: string, pts: number) => {
    if (pts <= 0 || syncedPlayerIds.includes(playerId)) return;
    awardPoints(playerId, pts, `Wavelength Rd ${roundNumber} (${currentCard.left} ↔ ${currentCard.right})`);
    setSyncedPlayerIds((prev) => [...prev, playerId]);
    playChime(soundEnabled);
  };

  if (sync.isGuest && !ps) {
    return (
      <div className="cardstock-card rounded-3xl p-8 text-center space-y-2">
        <Radio className="w-8 h-8 text-[#0D9488] mx-auto animate-pulse" />
        <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
          Syncing Wavelength Dial…
        </h3>
        <p className="text-sm text-[#525B6E]">
          Connected to Live Table <span className="font-mono font-bold">{sync.roomCode}</span>. Waiting for Host’s dial state!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Live Table Psychic Assignment Bar (Host chooses Psychic; Guests see who is Psychic!) */}
      {sync.isLiveRoom && (
        <div className="cardstock-card rounded-2xl p-4 bg-[#F0FDFA] border-[#99F6E4]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0F766E]">
              <Radio className="w-4 h-4" />
              Live Multi-Phone Wavelength • Room {sync.roomCode}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-white text-[#115E59] border border-[#99F6E4]">
              Broadcaster: {viewPsychicName ?? 'Selecting…'}
              {amIPsychicInLiveRoom ? ' (YOU!)' : ''}
            </span>
          </div>

          {sync.isHost ? (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#115E59]">
                Tap who is the <strong>Broadcaster</strong> this round — ONLY their phone receives the secret target wedge!
              </p>
              <div className="flex flex-wrap gap-1.5">
                {sync.members.map((m) => {
                  const col = getMarkerColor(m.colorId);
                  const isSelected = m.id === effectivePsychicId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={phase === 'team-guessing' || phase === 'revealed'}
                      onClick={() => {
                        setPsychicMemberId(m.id);
                        setLocalPsychicPeeking(false);
                        playClick(soundEnabled);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition disabled:opacity-60 disabled:cursor-not-allowed ${
                        isSelected
                          ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-sm'
                          : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/70"
                        style={{ backgroundColor: col.hex }}
                      />
                      {m.name}
                      {m.id === sync.me?.id ? ' (You)' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="text-xs font-semibold text-[#115E59]">
              {amIPsychicInLiveRoom
                ? 'You are the Broadcaster! Peek privately at your target below without showing anyone else, then give your clue.'
                : viewPhase === 'team-guessing'
                  ? 'You can drag or fine-tune the red needle right from your phone — it syncs live with the whole table!'
                  : `Waiting for ${viewPsychicName ?? 'the Broadcaster'} to peek and give a clue…`}
            </p>
          )}
        </div>
      )}

      {/* Top Mode + Scoreboard Strip */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5">
        {sync.isHost && (
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
              <button
                type="button"
                onClick={() => resetFullGame('competitive')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  viewMode === 'competitive'
                    ? 'bg-[#0F766E] text-white shadow-sm'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                2-Team Race (to 10)
              </button>
              <button
                type="button"
                onClick={() => resetFullGame('coop')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  viewMode === 'coop'
                    ? 'bg-[#0F766E] text-white shadow-sm'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                Co-op (7 Cards)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${WAVELENGTH_CARDS.length})` },
                  { id: 'classic', label: 'Classic' },
                  { id: 'spicy', label: 'Spicy & Weird' },
                ] as { id: DeckFilter; label: string }[]
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleDeckChange(d.id)}
                  className={`px-2.5 py-1 rounded-full text-xs font-bold border transition ${
                    deckFilter === d.id
                      ? 'bg-[#1F2430] text-white border-[#1F2430]'
                      : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Competitive Scoreboard OR Co-op Status */}
        {viewMode === 'competitive' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {([0, 1] as const).map((idx) => {
              const isActive = viewActiveTeam === idx;
              const score = viewTeamScores[idx];
              const pct = Math.min(100, (score / 10) * 100);
              const accent = idx === 0 ? '#1D4ED8' : '#BE123C';
              const softBg = idx === 0 ? '#EFF6FF' : '#FFF1F2';
              const borderHex = idx === 0 ? '#93C5FD' : '#FDA4AF';
              return (
                <div
                  key={idx}
                  className="rounded-xl p-3.5 border-2 transition"
                  style={{
                    backgroundColor: isActive ? softBg : '#FAF7F2',
                    borderColor: isActive ? accent : '#E5DFD3',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {sync.isHost ? (
                        <input
                          type="text"
                          value={teamNames[idx]}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTeamNames((prev) =>
                              idx === 0 ? [val, prev[1]] : [prev[0], val]
                            );
                          }}
                          aria-label={`Team ${idx + 1} name`}
                          className="w-32 sm:w-36 px-2 py-0.5 rounded-md border bg-white text-[#1F2430] text-sm font-extrabold focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                          style={{ borderColor: borderHex }}
                        />
                      ) : (
                        <span className="text-sm font-extrabold text-[#1F2430] truncate">
                          {viewTeamNames[idx]}
                        </span>
                      )}
                      {isActive && (
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider text-white"
                          style={{ backgroundColor: accent }}
                        >
                          Broadcaster
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {sync.isHost && (
                        <button
                          type="button"
                          onClick={() =>
                            setTeamScores((prev) =>
                              idx === 0
                                ? [Math.max(0, prev[0] - 1), prev[1]]
                                : [prev[0], Math.max(0, prev[1] - 1)]
                            )
                          }
                          className="w-6 h-6 rounded-md bg-white border border-[#D3C9B8] text-[#1F2430] font-bold text-xs hover:bg-[#F5EFE6]"
                          title="Subtract 1 point"
                        >
                          −
                        </button>
                      )}
                      <span className="font-display text-2xl font-extrabold text-[#1F2430] tabular-nums w-8 text-center">
                        {score}
                      </span>
                      {sync.isHost && (
                        <button
                          type="button"
                          onClick={() =>
                            setTeamScores((prev) =>
                              idx === 0 ? [prev[0] + 1, prev[1]] : [prev[0], prev[1] + 1]
                            )
                          }
                          className="w-6 h-6 rounded-md bg-white border border-[#D3C9B8] text-[#1F2430] font-bold text-xs hover:bg-[#F5EFE6]"
                          title="Add 1 point"
                        >
                          +
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-white border border-[#E5DFD3] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: accent }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl bg-[#F0FDFA] border border-[#99F6E4] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#115E59]">
                Co-op Score
              </div>
              <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {viewCoopScore}
              </div>
            </div>
            <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#92400E]">
                Cards Left
              </div>
              <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {viewCoopCardsLeft}
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Target Goal
              </div>
              <div className="font-display text-xl font-extrabold text-[#0F766E] mt-1">
                16+ Win
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Victory Banner if game won */}
      {competitiveWinner !== null && (
        <div className="rounded-2xl bg-[#ECFDF5] border-2 border-[#059669] p-5 text-center shadow-sm">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#065F46] mb-1">
            <Trophy className="w-4 h-4" />
            {competitiveWinner === 'tie' ? 'Sudden Death Tie!' : 'Wavelength Champions!'}
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
            {competitiveWinner === 'tie'
              ? `Tied at ${viewTeamScores[0]}–${viewTeamScores[1]}! Play a Sudden-Death Round!`
              : `${viewTeamNames[competitiveWinner]} Wins ${viewTeamScores[0]}–${viewTeamScores[1]}!`}
          </h3>
          {sync.isHost && (
            <button
              type="button"
              onClick={() => resetFullGame('competitive')}
              className="mt-3 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] transition"
            >
              <RefreshCw className="w-4 h-4" />
              Play New Match
            </button>
          )}
        </div>
      )}

      {coopFinished && (
        <div className="rounded-2xl bg-[#F0FDFA] border-2 border-[#0D9488] p-5 text-center shadow-sm">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#115E59] mb-1">
            <Trophy className="w-4 h-4" />
            Co-op Deck Complete • Final Score: {viewCoopScore}
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
            {getCoopRank(viewCoopScore).title}
          </h3>
          <p className="text-sm text-[#525B6E] mt-1">{getCoopRank(viewCoopScore).subtitle}</p>
          {sync.isHost && (
            <button
              type="button"
              onClick={() => resetFullGame('coop')}
              className="mt-3 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#0F766E] hover:bg-[#115E59] transition"
            >
              <RefreshCw className="w-4 h-4" />
              Start Fresh 7-Card Co-op
            </button>
          )}
        </div>
      )}

      {/* HERO SHOWSTOPPER: Interactive Semicircular SVG Spectrum Dial */}
      <div className="cardstock-card rounded-3xl overflow-hidden">
        {/* Card Header Bar */}
        <div className="px-5 py-3.5 bg-[#FAF7F2] border-b border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#F0FDFA] text-[#115E59] border border-[#99F6E4]">
              Round {viewRoundNumber}
            </span>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-white text-[#525B6E] border border-[#E5DFD3]">
              {viewCard.deck === 'spicy' ? 'Spicy & Weird' : 'Classic'}
            </span>
          </div>

          {(sync.isHost || amIPsychicInLiveRoom) &&
            (viewPhase === 'psychic-ready' || viewPhase === 'psychic-peeking') && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (sync.isGuest) {
                      sync.sendAction('psychic-flip-card');
                      playClick(soundEnabled);
                    } else {
                      flipCardSides();
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] transition"
                  title="Swap left and right poles"
                >
                  ⇄ Flip Poles
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (sync.isGuest) {
                      sync.sendAction('psychic-skip-card');
                      playClick(soundEnabled);
                    } else {
                      drawNextCard();
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Skip Card
                </button>
              </div>
            )}
        </div>

        <div className="p-4 sm:p-6">
          {/* Phase Alert Banner for Psychic Privacy */}
          {shutterOpen && viewPhase !== 'revealed' && (
            <div className="mb-4 rounded-xl bg-[#FFF1F2] border-2 border-[#E11D48] px-4 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#9F1239]">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                BROADCASTER EYES ONLY! Memorize the target wedge, then close the shutter!
              </div>
              <button
                type="button"
                onClick={() => {
                  if (sync.isGuest) {
                    sync.sendAction('psychic-respin');
                    playTick(false, soundEnabled);
                  } else {
                    respinTarget();
                  }
                }}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white border border-[#FDA4AF] text-[#9F1239] hover:bg-[#FFE4E6] transition"
              >
                <RotateCw className="w-3.5 h-3.5" />
                Re-Spin
              </button>
            </div>
          )}

          {/* Spectrum Pole Card */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="rounded-2xl bg-[#EFF6FF] border-2 border-[#93C5FD] p-3.5 sm:p-4 text-center flex flex-col justify-center min-h-[78px]">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#1E40AF]">
                ◀ Left Pole
              </span>
              <div className="font-display text-lg sm:text-2xl font-extrabold text-[#1F2430] leading-tight mt-0.5">
                {viewCard.left}
              </div>
            </div>
            <div className="rounded-2xl bg-[#FFF1F2] border-2 border-[#FDA4AF] p-3.5 sm:p-4 text-center flex flex-col justify-center min-h-[78px]">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#9F1239]">
                Right Pole ▶
              </span>
              <div className="font-display text-lg sm:text-2xl font-extrabold text-[#1F2430] leading-tight mt-0.5">
                {viewCard.right}
              </div>
            </div>
          </div>

          {/* Optional Psychic Clue Banner / Input */}
          {viewPhase === 'team-guessing' && sync.isHost && (
            <div className="mb-4 max-w-md mx-auto">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1 text-center">
                Broadcaster’s Clue (Optional Display)
              </label>
              <input
                type="text"
                value={clueText}
                onChange={(e) => setClueText(e.target.value)}
                placeholder="Type the Broadcaster’s spoken clue so everyone sees it…"
                className="w-full px-3.5 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-center font-bold text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
              />
            </div>
          )}
          {((viewPhase === 'revealed' && viewClueText.trim()) ||
            (sync.isGuest && viewPhase === 'team-guessing' && viewClueText.trim())) && (
            <div className="mb-3 text-center">
              <span className="inline-block px-4 py-1.5 rounded-full bg-[#FAF7F2] border border-[#D3C9B8] text-sm font-extrabold text-[#1F2430]">
                Clue: “{viewClueText.trim()}”
              </span>
            </div>
          )}

          {/* SVG SEMICIRCULAR SPECTRUM DIAL */}
          <div className="relative max-w-[540px] mx-auto select-none">
            <svg
              ref={svgRef}
              viewBox="0 0 400 245"
              tabIndex={canDragNeedle ? 0 : -1}
              className={`w-full h-auto drop-shadow-sm focus:outline-none focus-visible:ring-4 focus-visible:ring-[#0D9488]/40 rounded-2xl ${
                canDragNeedle ? 'cursor-grab active:cursor-grabbing touch-none' : ''
              }`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleDialKeyDown}
              role={canDragNeedle ? 'slider' : 'img'}
              aria-label="Wavelength interactive spectrum dial"
              aria-valuemin={canDragNeedle ? -88 : undefined}
              aria-valuemax={canDragNeedle ? 88 : undefined}
              aria-valuenow={canDragNeedle ? viewNeedleAngle : undefined}
            >
              <defs>
                <clipPath id="wl-aperture-clip">
                  <path d={`M ${CX - OUTER_R} ${CY} A ${OUTER_R} ${OUTER_R} 0 0 1 ${CX + OUTER_R} ${CY} Z`} />
                </clipPath>
                <linearGradient id="wl-shutter-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#0F766E" />
                  <stop offset="100%" stopColor="#134E4A" />
                </linearGradient>
                <linearGradient id="wl-housing-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#262C3A" />
                  <stop offset="100%" stopColor="#171B24" />
                </linearGradient>
                <radialGradient id="wl-cream-face" cx="50%" cy="85%" r="80%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="100%" stopColor="#F6EFE3" />
                </radialGradient>
              </defs>

              {/* Outer Tactile Housing Rim */}
              <path
                d={`M ${CX - (OUTER_R + 14)} ${CY + 8}
                   A ${OUTER_R + 14} ${OUTER_R + 14} 0 0 1 ${CX + (OUTER_R + 14)} ${CY + 8}
                   L ${CX + (OUTER_R + 14)} ${CY + 24}
                   Q ${CX + (OUTER_R + 14)} ${CY + 34} ${CX + (OUTER_R + 4)} ${CY + 34}
                   L ${CX - (OUTER_R + 4)} ${CY + 34}
                   Q ${CX - (OUTER_R + 14)} ${CY + 34} ${CX - (OUTER_R + 14)} ${CY + 24}
                   Z`}
                fill="url(#wl-housing-grad)"
              />

              {/* Subtle Decorative Brass Trim Arc */}
              <path
                d={`M ${CX - (OUTER_R + 5)} ${CY} A ${OUTER_R + 5} ${OUTER_R + 5} 0 0 1 ${CX + (OUTER_R + 5)} ${CY}`}
                fill="none"
                stroke="#E5DFD3"
                strokeWidth="3"
                strokeOpacity="0.35"
              />

              {/* Aperture Contents (Clipped strictly to top semicircle) */}
              <g clipPath="url(#wl-aperture-clip)">
                {/* Ivory Recessed Wheel Backing */}
                <circle cx={CX} cy={CY} r={OUTER_R} fill="url(#wl-cream-face)" />

                {/* Subtle Concentric Guide Arcs */}
                <circle
                  cx={CX}
                  cy={CY}
                  r={125}
                  fill="none"
                  stroke="#E5DFD3"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <circle
                  cx={CX}
                  cy={CY}
                  r={80}
                  fill="none"
                  stroke="#E5DFD3"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />

                {/* TARGET WEDGES WHEEL (2 - 3 - 4 - 3 - 2) — ONLY rendered when authorized! */}
                {wedges.length > 0 && (
                  <g
                    style={{
                      transformOrigin: `${CX}px ${CY}px`,
                      transform: `rotate(${spinOffset}deg)`,
                      transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    {wedges.map((w) => {
                      const d = describeAnnularWedge(CX, CY, INNER_R, OUTER_R, w.start, w.end);
                      if (!d) return null;
                      const midDeg = (Math.max(-90, w.start) + Math.min(90, w.end)) / 2;
                      const labelPos = polarToXY(CX, CY, OUTER_R - 22, midDeg);
                      return (
                        <g key={w.key}>
                          <path d={d} fill={w.fill} stroke="#FFFFFF" strokeWidth="1.2" />
                          <text
                            x={labelPos.x}
                            y={labelPos.y}
                            fill={w.textFill}
                            fontSize="14"
                            fontWeight="900"
                            textAnchor="middle"
                            dominantBaseline="central"
                            transform={`rotate(${midDeg}, ${labelPos.x}, ${labelPos.y})`}
                          >
                            {w.text}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                )}

                {/* Degree Tick Marks around outer rim */}
                {tickMarks.map(({ deg, major }) => {
                  const pOuter = polarToXY(CX, CY, OUTER_R, deg);
                  const pInner = polarToXY(CX, CY, OUTER_R - (major ? 10 : 5), deg);
                  return (
                    <line
                      key={deg}
                      x1={pOuter.x}
                      y1={pOuter.y}
                      x2={pInner.x}
                      y2={pInner.y}
                      stroke="#1F2430"
                      strokeOpacity={major ? 0.35 : 0.18}
                      strokeWidth={major ? 1.6 : 1}
                    />
                  );
                })}

                {/* MECHANICAL ANIMATED SHUTTER CURTAIN */}
                <g
                  style={{
                    transformOrigin: `${CX}px ${CY}px`,
                    transform: `rotate(${shutterOpen ? 185 : 0}deg)`,
                    transition: 'transform 700ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  <path
                    d={`M ${CX - OUTER_R - 2} ${CY + 2} A ${OUTER_R + 2} ${OUTER_R + 2} 0 0 1 ${CX + OUTER_R + 2} ${CY + 2} Z`}
                    fill="url(#wl-shutter-grad)"
                  />
                  {[68, 102, 136].map((r) => (
                    <path
                      key={r}
                      d={`M ${CX - r} ${CY} A ${r} ${r} 0 0 1 ${CX + r} ${CY}`}
                      fill="none"
                      stroke="#5EEAD4"
                      strokeOpacity="0.22"
                      strokeWidth="2"
                    />
                  ))}
                  <text
                    x={CX}
                    y={CY - 88}
                    fill="#CCFBF1"
                    fontSize="13"
                    fontWeight="800"
                    letterSpacing="2.4"
                    textAnchor="middle"
                  >
                    {viewPhase === 'psychic-ready' || viewPhase === 'psychic-peeking'
                      ? 'SHUTTER LOCKED'
                      : 'TARGET HIDDEN'}
                  </text>
                  <text
                    x={CX}
                    y={CY - 68}
                    fill="#99F6E4"
                    fontSize="10"
                    fontWeight="600"
                    textAnchor="middle"
                  >
                    {viewPhase === 'team-guessing'
                      ? 'Drag the red needle into position'
                      : sync.isLiveRoom && !amIPsychicInLiveRoom
                        ? `${viewPsychicName ?? 'Broadcaster'} is peeking on their phone`
                        : 'Broadcaster taps Spin & Peek below'}
                  </text>
                </g>
              </g>

              {/* Baseline Horizon Shelf */}
              <line
                x1={CX - OUTER_R - 6}
                y1={CY}
                x2={CX + OUTER_R + 6}
                y2={CY}
                stroke="#1F2430"
                strokeWidth="4"
                strokeLinecap="round"
              />

              {/* TACTILE RED DIAL NEEDLE */}
              {(viewPhase === 'team-guessing' || viewPhase === 'revealed') && (
                <g
                  style={{
                    transformOrigin: `${CX}px ${CY}px`,
                    transform: `rotate(${viewNeedleAngle}deg)`,
                    transition: isDragging ? 'none' : 'transform 120ms ease-out',
                  }}
                >
                  <polygon
                    points={`${CX - 5},${CY} ${CX + 5},${CY} ${CX + 1.5},${CY - (OUTER_R - 6)} ${CX - 1.5},${CY - (OUTER_R - 6)}`}
                    fill="#000000"
                    fillOpacity="0.22"
                    transform="translate(2, 2)"
                  />
                  <polygon
                    points={`${CX - 5.5},${CY} ${CX + 5.5},${CY} ${CX + 1.8},${CY - (OUTER_R - 4)} ${CX - 1.8},${CY - (OUTER_R - 4)}`}
                    fill="#E11D48"
                    stroke="#881337"
                    strokeWidth="1"
                  />
                  <circle
                    cx={CX}
                    cy={CY - (OUTER_R - 14)}
                    r={canDragNeedle ? 9 : 6}
                    fill="#E11D48"
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                  {canDragNeedle && (
                    <circle
                      cx={CX}
                      cy={CY - (OUTER_R - 14)}
                      r={14}
                      fill="#E11D48"
                      fillOpacity="0.18"
                    />
                  )}
                </g>
              )}

              {/* Center Mechanical Hub Knob */}
              <circle cx={CX} cy={CY} r={24} fill="#E11D48" stroke="#FFFFFF" strokeWidth="3.5" />
              <circle cx={CX} cy={CY} r={10} fill="#9F1239" />

              {/* Left / Right micro labels on base */}
              <text
                x={CX - OUTER_R + 12}
                y={CY + 22}
                fill="#E5DFD3"
                fontSize="10"
                fontWeight="800"
                letterSpacing="1.5"
                textAnchor="start"
              >
                ◀ LEFT
              </text>
              <text
                x={CX + OUTER_R - 12}
                y={CY + 22}
                fill="#E5DFD3"
                fontSize="10"
                fontWeight="800"
                letterSpacing="1.5"
                textAnchor="end"
              >
                RIGHT ▶
              </text>
            </svg>
          </div>

          {/* LIVE ROOM PSYCHIC PRIVATE CONTROLS (Works whether Psychic is Host OR Guest!) */}
          {sync.isLiveRoom && amIPsychicInLiveRoom && viewPhase !== 'revealed' && (
            <div className="mt-4 max-w-lg mx-auto rounded-2xl bg-[#FFF1F2] border-2 border-[#FDA4AF] p-4 space-y-3 text-center">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#9F1239]">
                Your Private Broadcaster Controls (Hidden from Everyone Else)
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLocalPsychicPeeking((p) => !p);
                    playClick(soundEnabled);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-sm text-white bg-[#0F766E] hover:bg-[#115E59] shadow-sm transition"
                >
                  {localPsychicPeeking ? (
                    <>
                      <EyeOff className="w-4 h-4" /> Hide My Target Wedge
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4" /> Peek My Secret Target
                    </>
                  )}
                </button>

                {viewPhase !== 'team-guessing' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (sync.isGuest) {
                        sync.sendAction('psychic-respin');
                      } else {
                        respinTarget();
                      }
                      playTick(false, soundEnabled);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs bg-white border border-[#FDA4AF] text-[#9F1239] hover:bg-[#FFE4E6]"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    Spin New Target
                  </button>
                )}
              </div>

              {viewPhase !== 'team-guessing' && (
                <div className="pt-2 border-t border-[#FECDD3] space-y-2">
                  <input
                    type="text"
                    value={sync.isHost ? clueText : guestClueDraft}
                    onChange={(e) =>
                      sync.isHost ? setClueText(e.target.value) : setGuestClueDraft(e.target.value)
                    }
                    placeholder="Optional: type your spoken clue…"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-center text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setLocalPsychicPeeking(false);
                      if (sync.isGuest) {
                        sync.sendAction('psychic-start-guessing', { clueText: guestClueDraft });
                      } else {
                        lockShutterForGuessing();
                      }
                      playChime(soundEnabled);
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] transition"
                  >
                    <EyeOff className="w-4 h-4" />
                    Lock Clue &amp; Let Team Dial In!
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Fine-Tune Controls during Team Guessing (Hidden from Live Psychic so they keep a straight face!) */}
          {viewPhase === 'team-guessing' && canDragNeedle && (
            <div className="mt-3 max-w-lg mx-auto space-y-4">
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                    Fine-Tune Red Dial
                  </span>
                  <span className="text-xs font-bold text-[#1F2430]">
                    Drag dial above or nudge below
                  </span>
                </div>

                <input
                  type="range"
                  min={-88}
                  max={88}
                  step={0.5}
                  value={viewNeedleAngle}
                  onChange={(e) => emitNeedleUpdate(Number(e.target.value))}
                  aria-label="Fine tune dial needle"
                  className="w-full accent-[#E11D48] cursor-pointer mb-3"
                />

                <div className="grid grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => nudgeNeedle(-4)}
                    className="inline-flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-bold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6]"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Left
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeNeedle(-1)}
                    className="py-2 rounded-lg text-xs font-bold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6]"
                  >
                    −1°
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeNeedle(1)}
                    className="py-2 rounded-lg text-xs font-bold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6]"
                  >
                    +1°
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeNeedle(4)}
                    className="inline-flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-bold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6]"
                  >
                    Right
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Rival Team Left/Right Bonus Picker (Competitive Mode Only) */}
              {viewMode === 'competitive' && (
                <div className="rounded-2xl bg-white border-2 border-[#E5DFD3] p-4">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2.5 text-center">
                    {viewTeamNames[viewActiveTeam === 0 ? 1 : 0]} Bonus Call (+1 pt if right &amp; no bullseye)
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (sync.isGuest) {
                          sync.sendAction('set-rival-pick', { pick: 'left' });
                        } else {
                          setRivalPick((prev) => (prev === 'left' ? null : 'left'));
                        }
                        playClick(soundEnabled);
                      }}
                      className={`py-3 px-4 rounded-xl font-extrabold text-sm border-2 transition ${
                        viewRivalPick === 'left'
                          ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-sm'
                          : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8] hover:bg-[#EFF6FF]'
                      }`}
                    >
                      ◀ Target is LEFT
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (sync.isGuest) {
                          sync.sendAction('set-rival-pick', { pick: 'right' });
                        } else {
                          setRivalPick((prev) => (prev === 'right' ? null : 'right'));
                        }
                        playClick(soundEnabled);
                      }}
                      className={`py-3 px-4 rounded-xl font-extrabold text-sm border-2 transition ${
                        viewRivalPick === 'right'
                          ? 'bg-[#BE123C] text-white border-[#BE123C] shadow-sm'
                          : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8] hover:bg-[#FFF1F2]'
                      }`}
                    >
                      Target is RIGHT ▶
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Primary Action Bar per Phase (Solo OR Host controls) */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {!sync.isLiveRoom && phase === 'psychic-ready' && (
              <div className="w-full max-w-lg rounded-2xl border-2 border-dashed border-[#0F766E]/45 bg-[#F0FDFA] p-4 sm:p-5 text-center space-y-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-white text-[#0F766E] border border-[#99F6E4]">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Broadcaster Privacy Curtain •{' '}
                  {viewMode === 'competitive'
                    ? `${viewTeamNames[viewActiveTeam]}’s Broadcaster`
                    : 'Active Broadcaster'}
                </div>
                <p className="text-xs sm:text-sm font-semibold text-[#115E59]">
                  Make sure teammates aren’t looking! Hold to peek safely (releases to close), or tap to open the shutter.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      setSoloHoldPeeking(true);
                      setSoloHasPeeked(true);
                      playTick(false, soundEnabled);
                    }}
                    onPointerUp={() => setSoloHoldPeeking(false)}
                    onPointerLeave={() => setSoloHoldPeeking(false)}
                    onPointerCancel={() => setSoloHoldPeeking(false)}
                    onContextMenu={(e) => e.preventDefault()}
                    className="select-none touch-none inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm text-white bg-[#0F766E] hover:bg-[#115E59] shadow-md transition active:scale-[0.98]"
                  >
                    <Eye className="w-4 h-4" />
                    Hold to Peek Target
                  </button>

                  <button
                    type="button"
                    onClick={spinAndPeek}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm text-[#1F2430] bg-white border-2 border-[#0F766E] hover:bg-[#CCFBF1]/40 shadow-sm transition active:scale-[0.98]"
                  >
                    <RotateCw className="w-4 h-4 text-[#0F766E]" />
                    Spin &amp; Open Shutter (Broadcaster Only)
                  </button>
                </div>

                {soloHasPeeked && (
                  <div className="pt-2 border-t border-[#99F6E4]">
                    <button
                      type="button"
                      onClick={lockShutterForGuessing}
                      className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-extrabold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] shadow-sm transition"
                    >
                      <EyeOff className="w-4 h-4" />
                      Target Memorized → Start Team Dialing!
                    </button>
                  </div>
                )}

                <details className="text-left pt-1">
                  <summary className="cursor-pointer text-[11px] font-extrabold text-[#0F766E] text-center hover:underline">
                    Clue-Giving Quick Rules (5 Official Rules)
                  </summary>
                  <ul className="mt-2 rounded-xl bg-white border border-[#CCFBF1] p-3 text-xs text-[#1F2430] space-y-1">
                    <li>• <strong>Single thought:</strong> Don’t combine two clues with “and/but/while”.</li>
                    <li>• <strong>Real thing:</strong> Don’t invent something just for this round (fictional things are fine).</li>
                    <li>• <strong>On topic &amp; no synonyms:</strong> Never use words or word-families from the card.</li>
                    <li>• <strong>No numbers or ratios:</strong> Proper titles like <em>Three’s Company</em> are OK.</li>
                    <li>• <strong>Keep a straight face:</strong> After giving your clue, say nothing until the reveal!</li>
                  </ul>
                </details>
              </div>
            )}

            {!sync.isLiveRoom && phase === 'psychic-peeking' && (
              <div className="flex flex-col items-center gap-2.5 w-full max-w-md">
                <button
                  type="button"
                  onClick={lockShutterForGuessing}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl font-extrabold text-base text-white bg-[#1F2430] hover:bg-[#11151D] shadow-md transition active:scale-[0.98]"
                >
                  <EyeOff className="w-5 h-5" />
                  Close Shutter &amp; Give Clue
                </button>
                <p className="text-xs font-semibold text-[#525B6E] text-center">
                  Tap above to lock the shutter before turning the screen to your teammates!
                </p>
              </div>
            )}

            {/* In Live Room, if Host is NOT the Psychic and still in psychic-ready, Host can manually start guessing once Guest Psychic speaks clue */}
            {sync.isLiveRoom &&
              sync.isHost &&
              !amIPsychicInLiveRoom &&
              (phase === 'psychic-ready' || phase === 'psychic-peeking') && (
                <button
                  type="button"
                  onClick={lockShutterForGuessing}
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl font-extrabold text-base text-white bg-[#1F2430] hover:bg-[#11151D] shadow-md transition active:scale-[0.98]"
                >
                  <Sparkles className="w-5 h-5" />
                  {viewPsychicName} Gave Clue → Start Team Dialing!
                </button>
              )}

            {sync.isHost && phase === 'team-guessing' && (
              <button
                type="button"
                onClick={openShutterReveal}
                className="inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl font-extrabold text-base text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-md transition active:scale-[0.98]"
              >
                <Sparkles className="w-5 h-5" />
                OPEN SCREEN &amp; SCORE!
              </button>
            )}
          </div>

          {/* Dramatic Reveal Result Panel */}
          {viewPhase === 'revealed' && (
            <div className="mt-5 space-y-4">
              <div
                className="rounded-2xl border-2 p-5 text-center"
                style={{
                  backgroundColor:
                    revealResult.points === 4
                      ? '#F0FDFA'
                      : revealResult.points > 0
                        ? '#FFFBEB'
                        : '#F8FAFC',
                  borderColor: revealResult.tierColor,
                }}
              >
                <div
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider text-white mb-2"
                  style={{ backgroundColor: revealResult.tierColor }}
                >
                  {revealResult.points === 4 ? (
                    <Flame className="w-3.5 h-3.5" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {revealResult.label}
                </div>

                <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                  {viewMode === 'competitive'
                    ? `${viewTeamNames[viewActiveTeam]} +${revealResult.points} pts`
                    : `Team +${revealResult.points === 4 ? 3 : revealResult.points} pts`}
                </div>

                {/* Bonus / Catch-Up Details */}
                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
                  {viewMode === 'competitive' && viewRivalPick !== null && (
                    <span
                      className={`px-3 py-1 rounded-full border ${
                        rivalWonBonus
                          ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                          : 'bg-white text-[#525B6E] border-[#E5DFD3]'
                      }`}
                    >
                      {rivalWonBonus
                        ? `${viewTeamNames[viewActiveTeam === 0 ? 1 : 0]} nailed ${viewRivalPick.toUpperCase()}! +1 pt`
                        : revealResult.points === 4
                          ? '4-pt Bullseye blocks Left/Right bonus!'
                          : `${viewTeamNames[viewActiveTeam === 0 ? 1 : 0]} guessed ${viewRivalPick.toUpperCase()} (0 pts)`}
                    </span>
                  )}

                  {viewCatchUp && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]">
                      <Zap className="w-3.5 h-3.5" />
                      CATCH-UP RULE! Still behind after a 4 — {viewTeamNames[viewActiveTeam]} goes AGAIN!
                    </span>
                  )}

                  {viewCoopBonus && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#10B981]">
                      <Sparkles className="w-3.5 h-3.5" />
                      BULLSEYE BONUS! +1 Extra Card added to the Co-op Deck!
                    </span>
                  )}
                </div>

                {sync.isHost && !coopFinished && (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    {competitiveWinner !== null && competitiveWinner !== 'tie' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => resetFullGame('competitive')}
                          className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                        >
                          <Trophy className="w-4 h-4" />
                          Play New Match
                        </button>
                        <button
                          type="button"
                          onClick={startNextRound}
                          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-xs text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                        >
                          Continue Overtime Round
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={startNextRound}
                        className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-extrabold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
                      >
                        <RefreshCw className="w-4 h-4" />
                        {competitiveWinner === 'tie'
                          ? 'Start Sudden-Death Round!'
                          : viewCatchUp
                            ? `Bonus Turn (${viewTeamNames[viewActiveTeam]})`
                            : 'Next Round & New Spectrum'}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Optional Sync to Party Scorekeeper (Host/Solo) */}
              {sync.isHost && players.length > 0 && awardedRoundPoints > 0 && (
                <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-4">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                      <Users className="w-3.5 h-3.5 text-[#0D9488]" />
                      Sync +{awardedRoundPoints} pts to Party Players
                    </span>
                    <button
                      type="button"
                      onClick={openScorekeeper}
                      className="text-xs font-bold text-[#1D4ED8] hover:underline"
                    >
                      Open Scorekeeper
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {players.map((p) => {
                      const col = getMarkerColor(p.colorId);
                      const awarded = syncedPlayerIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={awarded}
                          onClick={() => handleAwardPlayer(p.id, awardedRoundPoints)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition disabled:opacity-65"
                          style={{
                            backgroundColor: awarded ? '#ECFDF5' : '#FFFFFF',
                            borderColor: awarded ? '#10B981' : col.borderHex,
                            color: awarded ? '#065F46' : '#1F2430',
                          }}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: col.hex }}
                          />
                          {p.name} {awarded ? '✓' : `+${awardedRoundPoints}`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WavelengthCompanion;
