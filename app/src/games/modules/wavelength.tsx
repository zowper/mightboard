import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  Hand,
  Radio,
  RefreshCw,
  RotateCw,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  ChoicePills,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  OptionsDisclosure,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  ShowTableButton,
  StageCard,
} from '../../components/GameFlow';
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
  return Math.round((Math.random() * 144 - 72) * 2) / 2;
}

function calculateWedgeScore(needleDeg: number, targetDeg: number): {
  points: 0 | 2 | 3 | 4;
  label: string;
  tierColor: string;
} {
  const diff = Math.abs(needleDeg - targetDeg);
  if (diff <= 4.5) {
    return { points: 4, label: 'BULLSEYE!', tierColor: '#0F766E' };
  }
  if (diff <= 13.5) {
    return { points: 3, label: 'LOCKED IN!', tierColor: '#C2410C' };
  }
  if (diff <= 22.5) {
    return { points: 2, label: 'ON THE EDGE!', tierColor: '#B45309' };
  }
  return { points: 0, label: 'MISSED', tierColor: '#475569' };
}

function getCoopRank(score: number): { title: string; subtitle: string } {
  if (score >= 25) return { title: 'Mind Blown! 🤯', subtitle: '25+ points — pure Wavelength legends!' };
  if (score >= 22) return { title: 'Galaxy Brain!', subtitle: 'Unstoppable tuned-in mastery!' };
  if (score >= 19) return { title: 'Same Wavelength!', subtitle: 'Finishing each other’s sentences.' };
  if (score >= 16) return { title: 'You Won!', subtitle: 'Strong signal and awesome teamwork!' };
  if (score >= 13) return { title: 'SO CLOSE!', subtitle: 'Just one wedge away from victory!' };
  if (score >= 10) return { title: 'Not Bad!', subtitle: 'Lock in one more bullseye next time!' };
  if (score >= 7) return { title: 'Signal Clearing', subtitle: 'Keep dialing!' };
  if (score >= 4) return { title: 'Static Spikes', subtitle: 'Recalibrate and try again!' };
  return { title: 'Is It Plugged In?', subtitle: 'Recalibrate those antennas!' };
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
    { key: 'l2', start: targetAngle - 22.5, end: targetAngle - 13.5, fill: '#F59E0B', text: '2', textFill: '#1F2430' },
    { key: 'l3', start: targetAngle - 13.5, end: targetAngle - 4.5, fill: '#EA580C', text: '3', textFill: '#FFFFFF' },
    { key: 'c4', start: targetAngle - 4.5, end: targetAngle + 4.5, fill: '#0D9488', text: '4', textFill: '#FFFFFF' },
    { key: 'r3', start: targetAngle + 4.5, end: targetAngle + 13.5, fill: '#EA580C', text: '3', textFill: '#FFFFFF' },
    { key: 'r2', start: targetAngle + 13.5, end: targetAngle + 22.5, fill: '#F59E0B', text: '2', textFill: '#1F2430' },
  ];
}

const MODE_OPTIONS: { value: GameModeType; label: string }[] = [
  { value: 'competitive', label: '2-Team (to 10)' },
  { value: 'coop', label: 'Co-op (7 Cards)' },
];

const CLASSIC_COUNT = WAVELENGTH_CARDS.filter((c) => c.deck === 'classic').length;
const SPICY_COUNT = WAVELENGTH_CARDS.filter((c) => c.deck === 'spicy').length;

const DECK_OPTIONS: { value: DeckFilter; label: string }[] = [
  { value: 'all', label: `All (${WAVELENGTH_CARDS.length})` },
  { value: 'classic', label: `Classic (${CLASSIC_COUNT})` },
  { value: 'spicy', label: `Spicy (${SPICY_COUNT})` },
];

const WavelengthCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  soundEnabled,
}) => {
  const sync = useGameSync<WavelengthPublicState, WavelengthPrivateState>(game.id);

  const [mode, setMode] = useState<GameModeType>('competitive');
  const [deckFilter, setDeckFilter] = useState<DeckFilter>('all');

  const [deckQueue, setDeckQueue] = useState<SpectrumCard[]>(() => shuffleCards(WAVELENGTH_CARDS));
  const [deckIdx, setDeckIdx] = useState(0);

  const [phase, setPhase] = useState<RoundPhase>('psychic-ready');
  const [targetAngle, setTargetAngle] = useState<number>(() => randomTargetAngle());
  const [spinOffset, setSpinOffset] = useState<number>(0);
  const [needleAngle, setNeedleAngle] = useState<number>(0);
  const [clueText, setClueText] = useState<string>('');
  const [rivalPick, setRivalPick] = useState<RivalPick>(null);
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [isDragging, setIsDragging] = useState<boolean>(false);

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

  const [syncedPlayerIds, setSyncedPlayerIds] = useState<string[]>([]);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const prevGuestRevealedRef = useRef<boolean>(false);

  // Safety release for hold-to-peek so target never stays stuck open on pointerup/blur
  useEffect(() => {
    if (!soloHoldPeeking) return;
    const lock = () => setSoloHoldPeeking(false);
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') setSoloHoldPeeking(false);
    };
    window.addEventListener('pointerup', lock, true);
    window.addEventListener('pointercancel', lock, true);
    window.addEventListener('mouseup', lock, true);
    window.addEventListener('touchend', lock, true);
    window.addEventListener('blur', lock);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('pointerup', lock, true);
      window.removeEventListener('pointercancel', lock, true);
      window.removeEventListener('mouseup', lock, true);
      window.removeEventListener('touchend', lock, true);
      window.removeEventListener('blur', lock);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [soloHoldPeeking]);

  const filteredPool = useMemo(() => {
    if (deckFilter === 'all') return WAVELENGTH_CARDS;
    return WAVELENGTH_CARDS.filter((c) => c.deck === deckFilter);
  }, [deckFilter]);

  const currentCard = deckQueue[deckIdx % deckQueue.length] ?? filteredPool[0];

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

  // Host listens to Guest actions
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      const data = (payload ?? {}) as Record<string, unknown>;
      if (type === 'set-needle' && phase === 'team-guessing') {
        if (from.id === effectivePsychicId) return;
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

  // === Unified View Model ===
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
      : { points: 0 as const, label: 'MISSED', tierColor: '#475569' };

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
      <StageCard>
        <div className="py-5 text-center space-y-2">
          <Radio className="w-7 h-7 text-[#0D9488] mx-auto animate-pulse" />
          <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
            Syncing Wavelength Dial…
          </h3>
          <p className="text-xs text-[#525B6E]">Room {sync.roomCode}</p>
        </div>
      </StageCard>
    );
  }

  const wizardStep =
    viewPhase === 'revealed' ? 2 : viewPhase === 'team-guessing' ? 1 : 0;

  const canSkipCard =
    (sync.isHost || amIPsychicInLiveRoom) &&
    (viewPhase === 'psychic-ready' || viewPhase === 'psychic-peeking');

  return (
    <div className="space-y-2.5">
      {/* Compact 1-Line Score Strip (eliminates overlapping mobile team cards!) */}
      <CompactScoreStrip
        left={`Rd ${viewRoundNumber}`}
        items={
          viewMode === 'competitive'
            ? [
                {
                  label: viewTeamNames[0],
                  value: `${viewTeamScores[0]}/10`,
                  dotColor: '#1D4ED8',
                  highlight: viewActiveTeam === 0,
                },
                {
                  label: viewTeamNames[1],
                  value: `${viewTeamScores[1]}/10`,
                  dotColor: '#BE123C',
                  highlight: viewActiveTeam === 1,
                },
              ]
            : [
                { label: 'Score', value: viewCoopScore, tone: 'cobalt' },
                { label: 'Cards', value: viewCoopCardsLeft, tone: 'amber' },
                { label: 'Goal', value: '16+', tone: 'emerald' },
              ]
        }
        right={
          sync.isLiveRoom && viewPsychicName ? (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#F0FDFA] text-[#115E59] border border-[#99F6E4] truncate max-w-[120px]">
              {amIPsychicInLiveRoom ? 'You: Broadcaster' : viewPsychicName}
            </span>
          ) : undefined
        }
      />

      {/* 3-Step Dial Wizard Bar */}
      <GameStepBar
        steps={['Broadcaster Peek', 'Team Dials', 'Reveal']}
        currentStep={wizardStep}
        accentColor={game.accentColor}
        rightSlot={
          canSkipCard ? (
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
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-[#FAF7F2] border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6]"
            >
              <RefreshCw className="w-3 h-3" />
              Skip
            </button>
          ) : undefined
        }
      />

      {/* Match Victory / Co-op Complete Banner */}
      {competitiveWinner !== null && viewPhase === 'revealed' && (
        <RoundEndCard
          eyebrow={competitiveWinner === 'tie' ? 'Sudden Death Tie' : 'Wavelength Champions'}
          title={
            competitiveWinner === 'tie'
              ? `Tied ${viewTeamScores[0]}–${viewTeamScores[1]}!`
              : `${viewTeamNames[competitiveWinner]} Wins ${viewTeamScores[0]}–${viewTeamScores[1]}!`
          }
          tone="emerald"
          icon={<Trophy className="w-5 h-5" />}
          primaryAction={
            sync.isHost
              ? {
                  label: competitiveWinner === 'tie' ? 'Sudden-Death Round' : 'Play New Match',
                  onClick: () =>
                    competitiveWinner === 'tie' ? startNextRound() : resetFullGame('competitive'),
                  icon: <RefreshCw className="w-4 h-4" />,
                }
              : undefined
          }
          waitingMessage={!sync.isHost ? 'Waiting for Host to start the next match…' : undefined}
        />
      )}

      {coopFinished && (
        <RoundEndCard
          eyebrow={`Co-op Complete · Score ${viewCoopScore}`}
          title={getCoopRank(viewCoopScore).title}
          detail={getCoopRank(viewCoopScore).subtitle}
          tone="emerald"
          icon={<Trophy className="w-5 h-5" />}
          primaryAction={
            sync.isHost
              ? {
                  label: 'Start Fresh 7-Card Co-op',
                  onClick: () => resetFullGame('coop'),
                  icon: <RefreshCw className="w-4 h-4" />,
                }
              : undefined
          }
          waitingMessage={!sync.isHost ? 'Waiting for Host to start a fresh 7-card Co-op…' : undefined}
        />
      )}

      {/* HERO SHOWSTOPPER: Spectrum Poles + Semicircular SVG Dial + Primary Phase CTA */}
      <StageCard
        padding="compact"
        accentColor="#0F766E"
        eyebrow={
          viewMode === 'competitive'
            ? `${viewTeamNames[viewActiveTeam]}'s Turn`
            : `Co-op · ${viewCoopCardsLeft} Card${viewCoopCardsLeft === 1 ? '' : 's'} Left`
        }
        headerAction={
          <ShowTableButton
            title="Wavelength · Spectrum Dial"
            subtitle={`${viewCard.left}  ↔  ${viewCard.right}`}
            accentColor="#0F766E"
          >
            {(() => {
              // ZERO-LEAK PRIVACY: Tabletop display ONLY shows target wedges when phase === 'revealed'!
              const tabletopRevealed = viewPhase === 'revealed' && displayTargetAngle !== null;
              const tabletopWedges = tabletopRevealed ? wedges : [];
              return (
                <div className="bg-white rounded-3xl border border-[#E5DFD3] shadow-md p-4 sm:p-7 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-[#EFF6FF] border-2 border-[#93C5FD] px-3 py-3 text-center flex flex-col justify-center min-w-0">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E40AF]">
                        ◀ Left Pole
                      </span>
                      <div className="font-display text-xl sm:text-3xl font-extrabold text-[#1F2430] leading-tight mt-0.5 break-words">
                        {viewCard.left}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#FFF1F2] border-2 border-[#FDA4AF] px-3 py-3 text-center flex flex-col justify-center min-w-0">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#9F1239]">
                        Right Pole ▶
                      </span>
                      <div className="font-display text-xl sm:text-3xl font-extrabold text-[#1F2430] leading-tight mt-0.5 break-words">
                        {viewCard.right}
                      </div>
                    </div>
                  </div>

                  {viewClueText.trim() && (viewPhase === 'revealed' || viewPhase === 'team-guessing') && (
                    <div className="text-center">
                      <span className="inline-block px-4 py-1.5 rounded-full bg-[#FAF7F2] border border-[#D3C9B8] text-sm sm:text-base font-extrabold text-[#1F2430]">
                        Clue: “{viewClueText.trim()}”
                      </span>
                    </div>
                  )}

                  <div className="max-w-[540px] mx-auto select-none">
                    <svg
                      viewBox="0 0 400 245"
                      className="w-full h-auto drop-shadow-sm rounded-2xl"
                      role="img"
                      aria-label={`Wavelength spectrum dial: ${viewCard.left} to ${viewCard.right}`}
                    >
                      <defs>
                        <clipPath id="wl-table-aperture-clip">
                          <path d={`M ${CX - OUTER_R} ${CY} A ${OUTER_R} ${OUTER_R} 0 0 1 ${CX + OUTER_R} ${CY} Z`} />
                        </clipPath>
                        <linearGradient id="wl-table-shutter-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#0F766E" />
                          <stop offset="100%" stopColor="#134E4A" />
                        </linearGradient>
                        <linearGradient id="wl-table-housing-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#262C3A" />
                          <stop offset="100%" stopColor="#171B24" />
                        </linearGradient>
                        <radialGradient id="wl-table-cream-face" cx="50%" cy="85%" r="80%">
                          <stop offset="0%" stopColor="#FFFFFF" />
                          <stop offset="100%" stopColor="#F6EFE3" />
                        </radialGradient>
                      </defs>

                      <path
                        d={`M ${CX - (OUTER_R + 14)} ${CY + 8}
                           A ${OUTER_R + 14} ${OUTER_R + 14} 0 0 1 ${CX + (OUTER_R + 14)} ${CY + 8}
                           L ${CX + (OUTER_R + 14)} ${CY + 24}
                           Q ${CX + (OUTER_R + 14)} ${CY + 34} ${CX + (OUTER_R + 4)} ${CY + 34}
                           L ${CX - (OUTER_R + 4)} ${CY + 34}
                           Q ${CX - (OUTER_R + 14)} ${CY + 34} ${CX - (OUTER_R + 14)} ${CY + 24}
                           Z`}
                        fill="url(#wl-table-housing-grad)"
                      />

                      <g clipPath="url(#wl-table-aperture-clip)">
                        <circle cx={CX} cy={CY} r={OUTER_R} fill="url(#wl-table-cream-face)" />
                        {tabletopWedges.length > 0 && (
                          <g>
                            {tabletopWedges.map((w) => {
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

                        {!tabletopRevealed && (
                          <g>
                            <path
                              d={`M ${CX - OUTER_R - 2} ${CY + 2} A ${OUTER_R + 2} ${OUTER_R + 2} 0 0 1 ${CX + OUTER_R + 2} ${CY + 2} Z`}
                              fill="url(#wl-table-shutter-grad)"
                            />
                            <text
                              x={CX}
                              y={CY - 82}
                              fill="#CCFBF1"
                              fontSize="14"
                              fontWeight="800"
                              letterSpacing="2.4"
                              textAnchor="middle"
                            >
                              TARGET HIDDEN
                            </text>
                          </g>
                        )}
                      </g>

                      <line
                        x1={CX - OUTER_R - 6}
                        y1={CY}
                        x2={CX + OUTER_R + 6}
                        y2={CY}
                        stroke="#1F2430"
                        strokeWidth="4"
                        strokeLinecap="round"
                      />

                      {(viewPhase === 'team-guessing' || viewPhase === 'revealed') && (
                        <g
                          style={{
                            transformOrigin: `${CX}px ${CY}px`,
                            transform: `rotate(${viewNeedleAngle}deg)`,
                          }}
                        >
                          <polygon
                            points={`${CX - 5.5},${CY} ${CX + 5.5},${CY} ${CX + 1.8},${CY - (OUTER_R - 4)} ${CX - 1.8},${CY - (OUTER_R - 4)}`}
                            fill="#E11D48"
                            stroke="#881337"
                            strokeWidth="1"
                          />
                          <circle
                            cx={CX}
                            cy={CY - (OUTER_R - 14)}
                            r={7}
                            fill="#E11D48"
                            stroke="#FFFFFF"
                            strokeWidth="2.5"
                          />
                        </g>
                      )}

                      <circle cx={CX} cy={CY} r={24} fill="#E11D48" stroke="#FFFFFF" strokeWidth="3.5" />
                      <circle cx={CX} cy={CY} r={10} fill="#9F1239" />

                      <text x={CX - OUTER_R + 12} y={CY + 22} fill="#E5DFD3" fontSize="10" fontWeight="800" letterSpacing="1.5" textAnchor="start">
                        ◀ LEFT
                      </text>
                      <text x={CX + OUTER_R - 12} y={CY + 22} fill="#E5DFD3" fontSize="10" fontWeight="800" letterSpacing="1.5" textAnchor="end">
                        RIGHT ▶
                      </text>
                    </svg>
                  </div>
                </div>
              );
            })()}
          </ShowTableButton>
        }
      >
        <div className="space-y-3">
          {/* Compact Spectrum Poles */}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-[#EFF6FF] border border-[#93C5FD] px-2.5 py-2 text-center flex flex-col justify-center min-h-[58px] min-w-0">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1E40AF]">
                ◀ Left
              </span>
              <div className="font-display text-sm sm:text-lg font-extrabold text-[#1F2430] leading-tight break-words">
                {viewCard.left}
              </div>
            </div>
            <div className="rounded-xl bg-[#FFF1F2] border border-[#FDA4AF] px-2.5 py-2 text-center flex flex-col justify-center min-h-[58px] min-w-0">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#9F1239]">
                Right ▶
              </span>
              <div className="font-display text-sm sm:text-lg font-extrabold text-[#1F2430] leading-tight break-words">
                {viewCard.right}
              </div>
            </div>
          </div>

          {viewClueText.trim() && (viewPhase === 'revealed' || viewPhase === 'team-guessing') && (
            <div className="text-center">
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#FAF7F2] border border-[#D3C9B8] text-xs font-extrabold text-[#1F2430]">
                Clue: “{viewClueText.trim()}”
              </span>
            </div>
          )}

          {/* SVG SEMICIRCULAR SPECTRUM DIAL */}
          <div className="relative max-w-[460px] mx-auto select-none">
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

              {/* Subtle Decorative Trim Arc */}
              <path
                d={`M ${CX - (OUTER_R + 5)} ${CY} A ${OUTER_R + 5} ${OUTER_R + 5} 0 0 1 ${CX + (OUTER_R + 5)} ${CY}`}
                fill="none"
                stroke="#E5DFD3"
                strokeWidth="3"
                strokeOpacity="0.35"
              />

              {/* Aperture Contents */}
              <g clipPath="url(#wl-aperture-clip)">
                <circle cx={CX} cy={CY} r={OUTER_R} fill="url(#wl-cream-face)" />

                <circle cx={CX} cy={CY} r={125} fill="none" stroke="#E5DFD3" strokeWidth="1" strokeDasharray="4 4" />
                <circle cx={CX} cy={CY} r={80} fill="none" stroke="#E5DFD3" strokeWidth="1" strokeDasharray="4 4" />

                {/* TARGET WEDGES (2 - 3 - 4 - 3 - 2) */}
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

                {/* Degree Tick Marks */}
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
                    y={CY - 86}
                    fill="#CCFBF1"
                    fontSize="13"
                    fontWeight="800"
                    letterSpacing="2.4"
                    textAnchor="middle"
                  >
                    {viewPhase === 'team-guessing' ? 'TARGET HIDDEN' : 'SHUTTER LOCKED'}
                  </text>
                  <text
                    x={CX}
                    y={CY - 66}
                    fill="#99F6E4"
                    fontSize="10"
                    fontWeight="600"
                    textAnchor="middle"
                  >
                    {viewPhase === 'team-guessing'
                      ? 'Drag the red needle into position'
                      : sync.isLiveRoom && !amIPsychicInLiveRoom
                        ? `${viewPsychicName ?? 'Broadcaster'} is peeking…`
                        : 'Hold button below to peek'}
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

              {/* Center Hub */}
              <circle cx={CX} cy={CY} r={24} fill="#E11D48" stroke="#FFFFFF" strokeWidth="3.5" />
              <circle cx={CX} cy={CY} r={10} fill="#9F1239" />

              <text x={CX - OUTER_R + 12} y={CY + 22} fill="#E5DFD3" fontSize="10" fontWeight="800" letterSpacing="1.5" textAnchor="start">
                ◀ LEFT
              </text>
              <text x={CX + OUTER_R - 12} y={CY + 22} fill="#E5DFD3" fontSize="10" fontWeight="800" letterSpacing="1.5" textAnchor="end">
                RIGHT ▶
              </text>
            </svg>
          </div>

          {/* STEP 1 CONTROLS: SOLO MODE (Unified Single Hold-to-Peek -> Start Team Dialing) */}
          {!sync.isLiveRoom && (phase === 'psychic-ready' || phase === 'psychic-peeking') && (
            <div className="max-w-md mx-auto space-y-2">
              {!soloHasPeeked ? (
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
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      setSoloHoldPeeking(true);
                      setSoloHasPeeked(true);
                    }
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  className="w-full select-none touch-none inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-extrabold text-base text-white bg-[#0F766E] hover:bg-[#115E59] shadow-sm transition active:scale-[0.985]"
                >
                  <Hand className="w-5 h-5" />
                  Broadcaster: Hold to Peek Target
                </button>
              ) : (
                <>
                  <PrimaryButton
                    fullWidth
                    size="lg"
                    tone="ink"
                    onClick={lockShutterForGuessing}
                    icon={<EyeOff className="w-5 h-5" />}
                  >
                    Start Team Dialing
                  </PrimaryButton>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        setSoloHoldPeeking(true);
                        playTick(false, soundEnabled);
                      }}
                      onPointerUp={() => setSoloHoldPeeking(false)}
                      onPointerLeave={() => setSoloHoldPeeking(false)}
                      onPointerCancel={() => setSoloHoldPeeking(false)}
                      onContextMenu={(e) => e.preventDefault()}
                      className="select-none touch-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] hover:bg-[#CCFBF1]"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Hold to Peek Again
                    </button>
                    <SecondaryButton
                      size="sm"
                      onClick={respinTarget}
                      icon={<RotateCw className="w-3.5 h-3.5" />}
                    >
                      Re-Spin
                    </SecondaryButton>
                  </div>
                </>
              )}
            </div>
          )}

          {/* LIVE ROOM PSYCHIC PRIVATE CONTROLS */}
          {sync.isLiveRoom && amIPsychicInLiveRoom && viewPhase !== 'revealed' && (
            <div className="max-w-md mx-auto space-y-2">
              <div className="flex items-center gap-2">
                <PrimaryButton
                  fullWidth
                  tone="teal"
                  onClick={() => {
                    setLocalPsychicPeeking((p) => !p);
                    playClick(soundEnabled);
                  }}
                  icon={localPsychicPeeking ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                >
                  {localPsychicPeeking ? 'Hide Secret Target' : 'Peek My Secret Target'}
                </PrimaryButton>
                {viewPhase !== 'team-guessing' && (
                  <SecondaryButton
                    size="md"
                    onClick={() => {
                      if (sync.isGuest) sync.sendAction('psychic-respin');
                      else respinTarget();
                      playTick(false, soundEnabled);
                    }}
                    icon={<RotateCw className="w-4 h-4" />}
                    aria-label="Re-spin target"
                  >
                    Spin
                  </SecondaryButton>
                )}
              </div>

              {viewPhase !== 'team-guessing' && (
                <PrimaryButton
                  fullWidth
                  tone="ink"
                  onClick={() => {
                    setLocalPsychicPeeking(false);
                    if (sync.isGuest) {
                      sync.sendAction('psychic-start-guessing', { clueText: guestClueDraft });
                    } else {
                      lockShutterForGuessing();
                    }
                    playChime(soundEnabled);
                  }}
                  icon={<Sparkles className="w-4 h-4" />}
                >
                  Start Team Dialing
                </PrimaryButton>
              )}
            </div>
          )}

          {/* LIVE ROOM NON-PSYCHIC HOST START */}
          {sync.isLiveRoom &&
            sync.isHost &&
            !amIPsychicInLiveRoom &&
            (phase === 'psychic-ready' || phase === 'psychic-peeking') && (
              <div className="max-w-md mx-auto">
                <PrimaryButton
                  fullWidth
                  tone="ink"
                  onClick={lockShutterForGuessing}
                  icon={<Sparkles className="w-4 h-4" />}
                >
                  {viewPsychicName ?? 'Broadcaster'} Gave Clue → Dial In
                </PrimaryButton>
              </div>
            )}

          {/* STEP 2 CONTROLS: SLIDER + RIVAL CALL + REVEAL CTA */}
          {viewPhase === 'team-guessing' && (
            <div className="max-w-md mx-auto space-y-3">
              {canDragNeedle && (
                <>
                  <input
                    type="range"
                    min={-88}
                    max={88}
                    step={0.5}
                    value={viewNeedleAngle}
                    onChange={(e) => emitNeedleUpdate(Number(e.target.value))}
                    aria-label="Dial needle position"
                    className="w-full accent-[#E11D48] cursor-pointer"
                  />

                  {viewMode === 'competitive' && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (sync.isGuest) sync.sendAction('set-rival-pick', { pick: 'left' });
                          else setRivalPick((prev) => (prev === 'left' ? null : 'left'));
                          playClick(soundEnabled);
                        }}
                        className={`py-2.5 px-3 rounded-xl font-extrabold text-xs sm:text-sm border-2 transition ${
                          viewRivalPick === 'left'
                            ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                            : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8] hover:bg-[#EFF6FF]'
                        }`}
                      >
                        ◀ Rival: LEFT
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (sync.isGuest) sync.sendAction('set-rival-pick', { pick: 'right' });
                          else setRivalPick((prev) => (prev === 'right' ? null : 'right'));
                          playClick(soundEnabled);
                        }}
                        className={`py-2.5 px-3 rounded-xl font-extrabold text-xs sm:text-sm border-2 transition ${
                          viewRivalPick === 'right'
                            ? 'bg-[#BE123C] text-white border-[#BE123C]'
                            : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8] hover:bg-[#FFF1F2]'
                        }`}
                      >
                        Rival: RIGHT ▶
                      </button>
                    </div>
                  )}
                </>
              )}

              {sync.isHost && (
                <PrimaryButton
                  fullWidth
                  size="lg"
                  tone="coral"
                  onClick={openShutterReveal}
                  icon={<Sparkles className="w-5 h-5" />}
                >
                  Open Screen &amp; Score
                </PrimaryButton>
              )}

              {/* Collapsed Fine-Tune & Optional Clue Input */}
              {(canDragNeedle || sync.isHost) && (
                <OptionsDisclosure label="Clue & Fine-Tune">
                  {(sync.isHost || amIPsychicInLiveRoom) && (
                    <div>
                      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1">
                        Spoken Clue (Optional)
                      </label>
                      <input
                        type="text"
                        value={sync.isHost ? clueText : guestClueDraft}
                        onChange={(e) =>
                          sync.isHost ? setClueText(e.target.value) : setGuestClueDraft(e.target.value)
                        }
                        placeholder="Type clue to display on screen…"
                        className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                      />
                    </div>
                  )}
                  {canDragNeedle && (
                    <div className="grid grid-cols-4 gap-1.5">
                      <SecondaryButton size="sm" onClick={() => nudgeNeedle(-4)} icon={<ChevronLeft className="w-3.5 h-3.5" />}>
                        4°
                      </SecondaryButton>
                      <SecondaryButton size="sm" onClick={() => nudgeNeedle(-1)}>
                        −1°
                      </SecondaryButton>
                      <SecondaryButton size="sm" onClick={() => nudgeNeedle(1)}>
                        +1°
                      </SecondaryButton>
                      <SecondaryButton size="sm" onClick={() => nudgeNeedle(4)} trailingIcon={<ChevronRight className="w-3.5 h-3.5" />}>
                        4°
                      </SecondaryButton>
                    </div>
                  )}
                </OptionsDisclosure>
              )}
            </div>
          )}

          {/* STEP 3: REVEAL RESULT */}
          {viewPhase === 'revealed' && !coopFinished && competitiveWinner === null && (
            <div className="space-y-3">
              <div
                className="rounded-2xl border-2 p-4 text-center space-y-2"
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
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider text-white"
                  style={{ backgroundColor: revealResult.tierColor }}
                >
                  {revealResult.points === 4 ? <Flame className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                  {revealResult.label}
                </div>

                <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                  {viewMode === 'competitive'
                    ? `${viewTeamNames[viewActiveTeam]} +${revealResult.points} pts`
                    : `Team +${awardedRoundPoints} pts`}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs font-bold">
                  {viewMode === 'competitive' && viewRivalPick !== null && (
                    <span
                      className={`px-2.5 py-0.5 rounded-full border ${
                        rivalWonBonus
                          ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                          : 'bg-white text-[#525B6E] border-[#E5DFD3]'
                      }`}
                    >
                      {rivalWonBonus
                        ? `${viewTeamNames[viewActiveTeam === 0 ? 1 : 0]} +1 (${viewRivalPick.toUpperCase()})`
                        : revealResult.points === 4
                          ? 'Bullseye blocks rival bonus'
                          : `${viewTeamNames[viewActiveTeam === 0 ? 1 : 0]} missed (${viewRivalPick.toUpperCase()})`}
                    </span>
                  )}

                  {viewCatchUp && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]">
                      <Zap className="w-3 h-3" />
                      Catch-Up! {viewTeamNames[viewActiveTeam]} goes again
                    </span>
                  )}

                  {viewCoopBonus && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#10B981]">
                      <Sparkles className="w-3 h-3" />
                      +1 Bonus Card!
                    </span>
                  )}
                </div>

                {sync.isHost && (
                  <div className="pt-2">
                    <PrimaryButton
                      fullWidth
                      tone="cobalt"
                      onClick={startNextRound}
                      icon={<RefreshCw className="w-4 h-4" />}
                    >
                      {viewCatchUp
                        ? `Bonus Turn (${viewTeamNames[viewActiveTeam]})`
                        : 'Next Round & New Spectrum'}
                    </PrimaryButton>
                  </div>
                )}
              </div>

              {/* Optional Party Player Score Sync (no duplicate Scorekeeper link) */}
              {sync.isHost && players.length > 0 && awardedRoundPoints > 0 && (
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
                    <Users className="w-3.5 h-3.5 text-[#0D9488]" />
                    Sync +{awardedRoundPoints} pts to Players
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {players.map((p) => {
                      const col = getMarkerColor(p.colorId);
                      const awarded = syncedPlayerIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={awarded}
                          onClick={() => handleAwardPlayer(p.id, awardedRoundPoints)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition disabled:opacity-65"
                          style={{
                            backgroundColor: awarded ? '#ECFDF5' : '#FFFFFF',
                            borderColor: awarded ? '#10B981' : col.borderHex,
                            color: awarded ? '#065F46' : '#1F2430',
                          }}
                        >
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: col.hex }} />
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
      </StageCard>

      {/* COLLAPSED OPTIONS DISCLOSURE (Mode, Deck, Flip/Spin, Team Names & +/-, Live Broadcaster) */}
      {sync.isHost && (
        <OptionsDisclosure
          label="Options"
          summary={[
            viewMode === 'competitive' ? '2-Team' : 'Co-op',
            deckFilter === 'all'
              ? `All (${WAVELENGTH_CARDS.length})`
              : deckFilter === 'spicy'
                ? `Spicy (${SPICY_COUNT})`
                : `Classic (${CLASSIC_COUNT})`,
          ]}
        >
          <ChoicePills
            label="Play Mode"
            options={MODE_OPTIONS}
            value={mode}
            onChange={(m) => resetFullGame(m)}
            accentColor="#0F766E"
            size="sm"
          />

          <ChoicePills
            label="Spectrum Deck"
            options={DECK_OPTIONS}
            value={deckFilter}
            onChange={handleDeckChange}
            size="sm"
          />

          <div className="flex flex-wrap gap-2">
            <SecondaryButton size="sm" onClick={flipCardSides}>
              ⇄ Flip Poles
            </SecondaryButton>
            <SecondaryButton
              size="sm"
              onClick={respinTarget}
              icon={<RotateCw className="w-3.5 h-3.5" />}
            >
              Re-Spin Target
            </SecondaryButton>
            <ConfirmButton
              label="Reset Game"
              confirmLabel="Confirm Reset?"
              onConfirm={() => resetFullGame(mode)}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            />
          </div>

          {viewMode === 'competitive' && (
            <div className="space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Teams &amp; Scores
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {([0, 1] as const).map((idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-1.5 p-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3]"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: idx === 0 ? '#1D4ED8' : '#BE123C' }}
                    />
                    <input
                      type="text"
                      value={teamNames[idx]}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTeamNames((prev) => (idx === 0 ? [val, prev[1]] : [prev[0], val]));
                      }}
                      aria-label={`Team ${idx + 1} name`}
                      className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setTeamScores((prev) =>
                          idx === 0
                            ? [Math.max(0, prev[0] - 1), prev[1]]
                            : [prev[0], Math.max(0, prev[1] - 1)]
                        )
                      }
                      className="w-7 h-7 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] font-bold text-xs hover:bg-[#F5EFE6] shrink-0"
                      aria-label={`Decrease ${teamNames[idx]} score`}
                    >
                      −
                    </button>
                    <span className="w-6 text-center font-extrabold text-sm text-[#1F2430] tabular-nums">
                      {teamScores[idx]}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setTeamScores((prev) =>
                          idx === 0 ? [prev[0] + 1, prev[1]] : [prev[0], prev[1] + 1]
                        )
                      }
                      className="w-7 h-7 rounded-lg text-white font-bold text-xs shrink-0"
                      style={{ backgroundColor: idx === 0 ? '#1D4ED8' : '#BE123C' }}
                      aria-label={`Increase ${teamNames[idx]} score`}
                    >
                      +
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sync.isLiveRoom && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Live Broadcaster (Private Target)
              </div>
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
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition disabled:opacity-50 ${
                        isSelected
                          ? 'bg-[#0F766E] text-white border-[#0F766E]'
                          : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: col.hex }} />
                      {m.name}
                      {m.id === sync.me?.id ? ' (You)' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </OptionsDisclosure>
      )}
    </div>
  );
};

export default WavelengthCompanion;
