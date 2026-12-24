import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Sun,
  Star,
  Sparkles,
  Hand,
  Shuffle,
  RefreshCw,
  Check,
  Trophy,
  RotateCcw,
  Trash2,
  Send,
  Radio,
  Users,
  Search,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { useGameSync } from '../../hooks/useGameSync';
import {
  ALL_INVISIBLE_INK_OBJECTS,
  INVISIBLE_INK_OBJECT_CARDS,
  INVISIBLE_INK_QUESTIONS,
  type InvisibleInkObjectCard,
} from '../data/invisible-ink';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';

type TeamSide = 'sun' | 'star';
type DetectiveSeat = 'sun-scribe' | 'sun-detective' | 'star-scribe' | 'star-detective';

interface ClueEntry {
  row: number;
  team: TeamSide;
  question: string;
  letters: string;
  status: 'writing' | 'frozen' | 'complete' | 'guess-miss' | 'guess-win';
}

interface PublicClueEntry {
  row: number;
  team: TeamSide;
  letters: string;
  status: 'writing' | 'frozen' | 'complete' | 'guess-miss' | 'guess-win';
}

interface InvisibleInkPublicState {
  activeTurnTeam: TeamSide;
  sunTurnCount: number;
  starTurnCount: number;
  clues: PublicClueEntry[];
  liveLetters: string;
  isWritingClue: boolean;
  discardedQuestions: { team: TeamSide; question: string }[];
  claimedBonuses: Record<string, boolean>;
  wins: { sun: number; star: number; unsolved: number };
  winnerBanner: TeamSide | 'unsolved' | null;
  /** Strictly null until winnerBanner !== null! */
  revealedSecretObject: string | null;
  secretLocked: boolean;
  seatsByMemberId: Record<string, DetectiveSeat>;
  scribeChoosingTeam: TeamSide | null;
}

type InvisibleInkPrivateState =
  | {
      role: 'scribe';
      team: TeamSide;
      secretObject: string;
      objectCardId: number;
      objectCardOptions: string[];
      offeredQuestions: string[];
      activeQuestion: string;
    }
  | {
      role: 'detective';
      team: TeamSide;
      questionHand: string[];
      selectedOffers: string[];
      mulliganUsed: boolean;
      activeQuestion: string;
    };

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const MAX_ROUNDS = 8;
const BONUS_ROWS = [3, 5];

const SEAT_OPTIONS: {
  id: DetectiveSeat;
  label: string;
  team: TeamSide;
  role: 'scribe' | 'detective';
}[] = [
  { id: 'sun-scribe', label: '☀️ Sun Scribe', team: 'sun', role: 'scribe' },
  { id: 'sun-detective', label: '☀️ Sun Detective', team: 'sun', role: 'detective' },
  { id: 'star-scribe', label: '⭐ Star Scribe', team: 'star', role: 'scribe' },
  { id: 'star-detective', label: '⭐ Star Detective', team: 'star', role: 'detective' },
];

const InvisibleInkCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<InvisibleInkPublicState, InvisibleInkPrivateState>(game.id);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Secret Object Vault
  const [objectCards] = useState<InvisibleInkObjectCard[]>(() =>
    shuffle(INVISIBLE_INK_OBJECT_CARDS)
  );
  const [objectCardIdx, setObjectCardIdx] = useState(0);
  const [secretObject, setSecretObject] = useState<string>('');
  const [customObjectInput, setCustomObjectInput] = useState('');
  const [vaultResetKey, setVaultResetKey] = useState(0);

  // Question Deck & Dual 7-Card Hands (single disjoint shuffle so Sun, Star, and deck never overlap)
  const [initialDeal] = useState(() => {
    const shuffled = shuffle(INVISIBLE_INK_QUESTIONS);
    return {
      sun: shuffled.slice(0, 7),
      star: shuffled.slice(7, 14),
      deck: shuffled.slice(14),
    };
  });
  const [questionDeck, setQuestionDeck] = useState<string[]>(initialDeal.deck);
  const [sunHand, setSunHand] = useState<string[]>(initialDeal.sun);
  const [starHand, setStarHand] = useState<string[]>(initialDeal.star);

  const [sunMulliganUsed, setSunMulliganUsed] = useState(false);
  const [starMulliganUsed, setStarMulliganUsed] = useState(false);

  // Active UI Tab & Turn Tracking
  const [activeTeamTab, setActiveTeamTab] = useState<TeamSide>('sun');
  const [activeTurnTeam, setActiveTurnTeam] = useState<TeamSide>('sun');
  const [sunTurnCount, setSunTurnCount] = useState(1);
  const [starTurnCount, setStarTurnCount] = useState(1);

  // Live Table Seats (memberId -> DetectiveSeat)
  const [seatsByMemberId, setSeatsByMemberId] = useState<Record<string, DetectiveSeat>>({});

  // 2-Card Offer Flow per team
  const [selectedOffers, setSelectedOffers] = useState<Record<TeamSide, string[]>>({
    sun: [],
    star: [],
  });
  const [scribeChoicePhase, setScribeChoicePhase] = useState<TeamSide | null>(null);
  const [activeQuestion, setActiveQuestion] = useState<string>('');
  const [discardedQuestions, setDiscardedQuestions] = useState<
    { team: TeamSide; question: string }[]
  >([]);

  // Live Letter-by-Letter Clue Board
  const [clues, setClues] = useState<ClueEntry[]>([]);
  const [liveLetters, setLiveLetters] = useState('');
  const [nextCharInput, setNextCharInput] = useState('');
  const [isWritingClue, setIsWritingClue] = useState(false);

  // Bonus Letter Row Tracker (Rows 3 & 5)
  const [claimedBonuses, setClaimedBonuses] = useState<Record<string, boolean>>({});
  const [bonusTargetId, setBonusTargetId] = useState<string | null>(null);
  const [bonusExtraChar, setBonusExtraChar] = useState('');

  // Win Tracker
  const [wins, setWins] = useState<{ sun: number; star: number; unsolved: number }>({
    sun: 0,
    star: 0,
    unsolved: 0,
  });
  const [winnerBanner, setWinnerBanner] = useState<TeamSide | 'unsolved' | null>(null);

  const currentObjectCard = objectCards[objectCardIdx % objectCards.length];

  const drawQuestions = useCallback(
    (count: number): string[] => {
      let pool = [...questionDeck];
      if (pool.length < count) {
        pool = [...pool, ...shuffle(INVISIBLE_INK_QUESTIONS)];
      }
      const drawn = pool.slice(0, count);
      setQuestionDeck(pool.slice(count));
      return drawn;
    },
    [questionDeck]
  );

  const toggleOfferQuestion = useCallback((team: TeamSide, question: string) => {
    setSelectedOffers((prev) => {
      const current = prev[team];
      if (current.includes(question)) {
        return { ...prev, [team]: current.filter((q) => q !== question) };
      }
      if (current.length >= 2) {
        return { ...prev, [team]: [current[1], question] };
      }
      return { ...prev, [team]: [...current, question] };
    });
    playClick(soundRef.current);
  }, []);

  const handleMulligan = useCallback(
    (team: TeamSide) => {
      const fresh7 = drawQuestions(7);
      if (team === 'sun') {
        setSunHand(fresh7);
        setSunMulliganUsed(true);
      } else {
        setStarHand(fresh7);
        setStarMulliganUsed(true);
      }
      setSelectedOffers((prev) => ({ ...prev, [team]: [] }));
      playChime(soundRef.current);
    },
    [drawQuestions]
  );

  const handleScribePickQuestion = useCallback(
    (team: TeamSide, chosenQuestion: string) => {
      const pair = selectedOffers[team];
      const rejected = pair.find((q) => q !== chosenQuestion);

      if (rejected) {
        setDiscardedQuestions((prev) => [{ team, question: rejected }, ...prev]);
      }

      const [r1, r2] = drawQuestions(2);
      if (team === 'sun') {
        setSunHand((prev) => [...prev.filter((q) => !pair.includes(q)), r1, r2]);
      } else {
        setStarHand((prev) => [...prev.filter((q) => !pair.includes(q)), r1, r2]);
      }

      setSelectedOffers((prev) => ({ ...prev, [team]: [] }));
      setScribeChoicePhase(null);
      setActiveQuestion(chosenQuestion);
      setActiveTurnTeam(team);
      setLiveLetters('');
      setNextCharInput('');
      setIsWritingClue(true);
      playClick(soundRef.current);
    },
    [selectedOffers, drawQuestions]
  );

  const appendLetterToLiveClue = useCallback((char: string) => {
    const cleaned = char.toUpperCase().replace(/[^A-Z ]/g, '');
    if (!cleaned) return;
    setLiveLetters((prev) => prev + cleaned);
    setNextCharInput('');
    playTick(false, soundRef.current);
  }, []);

  const advanceTurnAfterRow = useCallback(
    (team: TeamSide) => {
      const nextSun = team === 'sun' ? sunTurnCount + 1 : sunTurnCount;
      const nextStar = team === 'star' ? starTurnCount + 1 : starTurnCount;

      if (team === 'sun') setSunTurnCount(nextSun);
      else setStarTurnCount(nextStar);

      if (nextSun > MAX_ROUNDS && nextStar > MAX_ROUNDS) {
        setWinnerBanner('unsolved');
        setWins((w) => ({ ...w, unsolved: w.unsolved + 1 }));
        playBuzzer(soundRef.current);
        return;
      }

      const other: TeamSide = team === 'sun' ? 'star' : 'sun';
      setActiveTurnTeam(other);
      setActiveTeamTab(other);
    },
    [sunTurnCount, starTurnCount]
  );

  const finishLiveClue = useCallback(
    (mode: 'frozen' | 'complete') => {
      const rowNum = activeTurnTeam === 'sun' ? sunTurnCount : starTurnCount;
      const text = liveLetters.trim() || '(Blank)';
      setClues((prev) => [
        ...prev,
        {
          row: rowNum,
          team: activeTurnTeam,
          question: activeQuestion || 'Scribe Clue',
          letters: text,
          status: mode,
        },
      ]);
      setIsWritingClue(false);
      setLiveLetters('');
      setActiveQuestion('');

      if (mode === 'frozen') playBuzzer(soundRef.current);
      else playChime(soundRef.current);

      advanceTurnAfterRow(activeTurnTeam);
    },
    [activeTurnTeam, sunTurnCount, starTurnCount, liveLetters, activeQuestion, advanceTurnAfterRow]
  );

  const recordGuessOutcome = useCallback(
    (correct: boolean) => {
      const rowNum = activeTurnTeam === 'sun' ? sunTurnCount : starTurnCount;
      if (correct) {
        setClues((prev) => [
          ...prev,
          {
            row: rowNum,
            team: activeTurnTeam,
            question: 'Final Object Guess',
            letters: secretObject ? `${secretObject.toUpperCase()}.` : 'SOLVED!',
            status: 'guess-win',
          },
        ]);
        setWinnerBanner(activeTurnTeam);
        setWins((w) => ({
          ...w,
          [activeTurnTeam]: w[activeTurnTeam] + 1,
        }));
        playChime(soundRef.current);
      } else {
        setClues((prev) => [
          ...prev,
          {
            row: rowNum,
            team: activeTurnTeam,
            question: 'Object Guess (Missed)',
            letters: '✗ Wrong Letter',
            status: 'guess-miss',
          },
        ]);
        playBuzzer(soundRef.current);
        advanceTurnAfterRow(activeTurnTeam);
      }
    },
    [activeTurnTeam, sunTurnCount, starTurnCount, secretObject, advanceTurnAfterRow]
  );

  // Host receives Guest actions
  useEffect(() => {
    if (!sync.isHost) return;
    sync.onAction((from, type, payload) => {
      const data = (payload ?? {}) as Record<string, unknown>;
      const senderSeat = seatsByMemberId[from.id];

      if (type === 'set-seat') {
        const seat = data.seat as DetectiveSeat | undefined;
        if (
          seat === 'sun-scribe' ||
          seat === 'sun-detective' ||
          seat === 'star-scribe' ||
          seat === 'star-detective'
        ) {
          setSeatsByMemberId((prev) => ({ ...prev, [from.id]: seat }));
          playClick(soundRef.current);
        }
        return;
      }

      if (type === 'lock-object' && (senderSeat === 'sun-scribe' || senderSeat === 'star-scribe')) {
        const obj = String(data.object ?? '').trim();
        if (obj) {
          setSecretObject(obj);
          playChime(soundRef.current);
        }
        return;
      }

      if (
        type === 'new-object-card' &&
        (senderSeat === 'sun-scribe' || senderSeat === 'star-scribe')
      ) {
        setObjectCardIdx((i) => (i + 1) % objectCards.length);
        playClick(soundRef.current);
        return;
      }

      if (type === 'toggle-offer') {
        const team: TeamSide | null =
          senderSeat === 'sun-detective' ? 'sun' : senderSeat === 'star-detective' ? 'star' : null;
        const question = String(data.question ?? '');
        if (team && question) {
          toggleOfferQuestion(team, question);
        }
        return;
      }

      if (type === 'send-offer') {
        const team: TeamSide | null =
          senderSeat === 'sun-detective' ? 'sun' : senderSeat === 'star-detective' ? 'star' : null;
        if (team && selectedOffers[team].length === 2) {
          setScribeChoicePhase(team);
          playClick(soundRef.current);
        }
        return;
      }

      if (type === 'mulligan') {
        const team: TeamSide | null =
          senderSeat === 'sun-detective' ? 'sun' : senderSeat === 'star-detective' ? 'star' : null;
        if (team === 'sun' && !sunMulliganUsed) handleMulligan('sun');
        else if (team === 'star' && !starMulliganUsed) handleMulligan('star');
        return;
      }

      if (type === 'scribe-pick') {
        const team: TeamSide | null =
          senderSeat === 'sun-scribe' ? 'sun' : senderSeat === 'star-scribe' ? 'star' : null;
        const chosen = String(data.question ?? '');
        if (team && chosen && selectedOffers[team].includes(chosen)) {
          handleScribePickQuestion(team, chosen);
        }
        return;
      }

      if (type === 'append-letter') {
        const isActiveScribe =
          (activeTurnTeam === 'sun' && senderSeat === 'sun-scribe') ||
          (activeTurnTeam === 'star' && senderSeat === 'star-scribe');
        if (isActiveScribe && isWritingClue) {
          appendLetterToLiveClue(String(data.char ?? ''));
        }
        return;
      }

      if (type === 'undo-letter') {
        const isActiveScribe =
          (activeTurnTeam === 'sun' && senderSeat === 'sun-scribe') ||
          (activeTurnTeam === 'star' && senderSeat === 'star-scribe');
        if (isActiveScribe && isWritingClue) {
          setLiveLetters((prev) => prev.slice(0, -1));
        }
        return;
      }

      if (type === 'finish-clue') {
        const mode = data.mode === 'complete' ? 'complete' : 'frozen';
        const isOnActiveTeam =
          (activeTurnTeam === 'sun' &&
            (senderSeat === 'sun-scribe' || senderSeat === 'sun-detective')) ||
          (activeTurnTeam === 'star' &&
            (senderSeat === 'star-scribe' || senderSeat === 'star-detective'));
        if (isOnActiveTeam && isWritingClue) {
          finishLiveClue(mode);
        }
      }
    });
  }, [
    sync,
    seatsByMemberId,
    objectCards.length,
    selectedOffers,
    sunMulliganUsed,
    starMulliganUsed,
    activeTurnTeam,
    isWritingClue,
    toggleOfferQuestion,
    handleMulligan,
    handleScribePickQuestion,
    appendLetterToLiveClue,
    finishLiveClue,
  ]);

  // Host publishes strictly isolated publicState + privateByMemberId
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const publicClues: PublicClueEntry[] = clues.map((c) => ({
      row: c.row,
      team: c.team,
      letters: c.letters,
      status: c.status,
    }));

    const publicPayload: InvisibleInkPublicState = {
      activeTurnTeam,
      sunTurnCount,
      starTurnCount,
      clues: publicClues,
      liveLetters,
      isWritingClue,
      discardedQuestions,
      claimedBonuses,
      wins,
      winnerBanner,
      revealedSecretObject: winnerBanner ? secretObject || null : null,
      secretLocked: !!secretObject,
      seatsByMemberId,
      scribeChoosingTeam: scribeChoicePhase,
    };

    const privateMap: Record<string, InvisibleInkPrivateState | null> = {};
    sync.members.forEach((m) => {
      const seat = seatsByMemberId[m.id];
      if (!seat) {
        privateMap[m.id] = null;
        return;
      }
      if (seat === 'sun-scribe' || seat === 'star-scribe') {
        const team: TeamSide = seat === 'sun-scribe' ? 'sun' : 'star';
        privateMap[m.id] = {
          role: 'scribe',
          team,
          secretObject,
          objectCardId: currentObjectCard.id,
          objectCardOptions: [...currentObjectCard.objects],
          offeredQuestions: scribeChoicePhase === team ? selectedOffers[team] : [],
          activeQuestion: isWritingClue && activeTurnTeam === team ? activeQuestion : '',
        };
      } else {
        const team: TeamSide = seat === 'sun-detective' ? 'sun' : 'star';
        privateMap[m.id] = {
          role: 'detective',
          team,
          questionHand: team === 'sun' ? sunHand : starHand,
          selectedOffers: selectedOffers[team],
          mulliganUsed: team === 'sun' ? sunMulliganUsed : starMulliganUsed,
          activeQuestion: isWritingClue && activeTurnTeam === team ? activeQuestion : '',
        };
      }
    });

    sync.publishState(publicPayload, privateMap);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    activeTurnTeam,
    sunTurnCount,
    starTurnCount,
    clues,
    liveLetters,
    isWritingClue,
    discardedQuestions,
    claimedBonuses,
    wins,
    winnerBanner,
    secretObject,
    seatsByMemberId,
    scribeChoicePhase,
    currentObjectCard,
    selectedOffers,
    activeQuestion,
    sunHand,
    starHand,
    sunMulliganUsed,
    starMulliganUsed,
  ]);

  const startFreshCase = () => {
    const freshQ = shuffle(INVISIBLE_INK_QUESTIONS);
    setSunHand(freshQ.slice(0, 7));
    setStarHand(freshQ.slice(7, 14));
    setQuestionDeck(freshQ.slice(14));
    setSunMulliganUsed(false);
    setStarMulliganUsed(false);
    setSelectedOffers({ sun: [], star: [] });
    setScribeChoicePhase(null);
    setActiveQuestion('');
    setDiscardedQuestions([]);
    setClues([]);
    setLiveLetters('');
    setNextCharInput('');
    setIsWritingClue(false);
    setActiveTurnTeam('sun');
    setActiveTeamTab('sun');
    setSunTurnCount(1);
    setStarTurnCount(1);
    setClaimedBonuses({});
    setBonusTargetId(null);
    setWinnerBanner(null);
    setSecretObject('');
    setObjectCardIdx((i) => (i + 1) % objectCards.length);
    setVaultResetKey((k) => k + 1);
    playChime(soundEnabled);
  };

  const applyBonusLetter = () => {
    if (!bonusTargetId || !bonusExtraChar.trim()) return;
    const ch = bonusExtraChar.trim().charAt(0).toUpperCase();
    const currentRow = activeTurnTeam === 'sun' ? sunTurnCount : starTurnCount;
    const key = `${activeTurnTeam}-${currentRow}`;
    setClues((prev) =>
      prev.map((c) => {
        const id = `${c.team}-${c.row}`;
        if (id === bonusTargetId) {
          return { ...c, letters: `${c.letters}${ch}` };
        }
        return c;
      })
    );
    setClaimedBonuses((prev) => ({ ...prev, [key]: true }));
    setBonusTargetId(null);
    setBonusExtraChar('');
    playChime(soundEnabled);
  };

  const unfinishedClues = useMemo(
    () => clues.filter((c) => c.status === 'frozen'),
    [clues]
  );

  // ============================================================================
  // LIVE MULTI-PHONE TABLE MODE (Shared fair-play role view for BOTH Host & Guests!)
  // ============================================================================
  if (sync.isLiveRoom) {
    const pub = sync.isGuest
      ? sync.publicState
      : ({
          activeTurnTeam,
          sunTurnCount,
          starTurnCount,
          clues: clues.map((c) => ({
            row: c.row,
            team: c.team,
            letters: c.letters,
            status: c.status,
          })),
          liveLetters,
          isWritingClue,
          discardedQuestions,
          claimedBonuses,
          wins,
          winnerBanner,
          revealedSecretObject: winnerBanner ? secretObject || null : null,
          secretLocked: !!secretObject,
          seatsByMemberId,
          scribeChoosingTeam: scribeChoicePhase,
        } satisfies InvisibleInkPublicState);

    if (!pub) {
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-2">
          <Radio className="w-8 h-8 text-[#3730A3] mx-auto animate-pulse" />
          <h3 className="font-display text-xl font-bold text-[#1F2430]">
            Connected to Detective Room {sync.roomCode}
          </h3>
          <p className="text-sm text-[#525B6E]">Syncing with Host table…</p>
        </div>
      );
    }

    const myMemberId = sync.me?.id ?? '';
    const mySeat = pub.seatsByMemberId[myMemberId];
    const myPriv = sync.myPrivate;
    const activeRow = pub.activeTurnTeam === 'sun' ? pub.sunTurnCount : pub.starTurnCount;
    const bonusKey = `${pub.activeTurnTeam}-${activeRow}`;
    const liveBonusAvailable =
      BONUS_ROWS.includes(activeRow) && !pub.claimedBonuses[bonusKey] && !pub.winnerBanner;
    const liveUnfinishedClues = pub.clues.filter((c) => c.status === 'frozen');

    const chooseMySeat = (seat: DetectiveSeat) => {
      if (sync.isHost && myMemberId) {
        setSeatsByMemberId((prev) => ({ ...prev, [myMemberId]: seat }));
        playClick(soundEnabled);
      } else {
        sync.sendAction('set-seat', { seat });
        playClick(soundEnabled);
      }
    };

    const doLockObject = (obj: string) => {
      if (!obj.trim()) return;
      if (sync.isHost) {
        setSecretObject(obj.trim());
        playChime(soundEnabled);
      } else {
        sync.sendAction('lock-object', { object: obj.trim() });
      }
      setCustomObjectInput('');
    };

    const doNewObjectCard = () => {
      if (sync.isHost) {
        setObjectCardIdx((i) => (i + 1) % objectCards.length);
        playClick(soundEnabled);
      } else {
        sync.sendAction('new-object-card');
      }
    };

    const doToggleOffer = (team: TeamSide, question: string) => {
      if (sync.isHost) toggleOfferQuestion(team, question);
      else sync.sendAction('toggle-offer', { question });
    };

    const doSendOffer = (team: TeamSide) => {
      if (sync.isHost) {
        setScribeChoicePhase(team);
        playClick(soundEnabled);
      } else {
        sync.sendAction('send-offer');
      }
    };

    const doMulligan = (team: TeamSide) => {
      if (sync.isHost) handleMulligan(team);
      else sync.sendAction('mulligan');
    };

    const doScribePick = (team: TeamSide, q: string) => {
      if (sync.isHost) handleScribePickQuestion(team, q);
      else sync.sendAction('scribe-pick', { question: q });
    };

    const doAppendLetter = (ch: string) => {
      if (sync.isHost) appendLetterToLiveClue(ch);
      else {
        sync.sendAction('append-letter', { char: ch });
        setNextCharInput('');
      }
    };

    const doUndoLetter = () => {
      if (sync.isHost) setLiveLetters((prev) => prev.slice(0, -1));
      else sync.sendAction('undo-letter');
    };

    const doFinishClue = (mode: 'frozen' | 'complete') => {
      if (sync.isHost) finishLiveClue(mode);
      else sync.sendAction('finish-clue', { mode });
    };

    const canIWriteLetters =
      pub.isWritingClue &&
      ((pub.activeTurnTeam === 'sun' && mySeat === 'sun-scribe') ||
        (pub.activeTurnTeam === 'star' && mySeat === 'star-scribe'));

    const canICallFreeze =
      pub.isWritingClue &&
      ((pub.activeTurnTeam === 'sun' &&
        (mySeat === 'sun-detective' || mySeat === 'sun-scribe')) ||
        (pub.activeTurnTeam === 'star' &&
          (mySeat === 'star-detective' || mySeat === 'star-scribe')));

    return (
      <div className="space-y-5">
        {/* Top Case Status & Host Controls */}
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider border ${
                pub.activeTurnTeam === 'sun'
                  ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                  : 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]'
              }`}
            >
              {pub.activeTurnTeam === 'sun' ? (
                <Sun className="w-3.5 h-3.5 text-[#D97706]" />
              ) : (
                <Star className="w-3.5 h-3.5 text-[#4F46E5]" />
              )}
              {pub.activeTurnTeam === 'sun' ? 'Sun' : 'Star'} Turn • Row{' '}
              {Math.min(MAX_ROUNDS, activeRow)}/{MAX_ROUNDS}
            </span>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-bold text-[#1F2430]">
              <span className="text-[#B45309]">☀️ Sun: {pub.wins.sun}</span>
              <span className="text-[#D3C9B8]">|</span>
              <span className="text-[#3730A3]">⭐ Star: {pub.wins.star}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Trophy className="w-3.5 h-3.5 text-[#D97706]" />
              Scores
            </button>
            {sync.isHost && (
              <button
                type="button"
                onClick={startFreshCase}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#3730A3] hover:bg-[#312E81]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                New Case
              </button>
            )}
          </div>
        </div>

        {/* Live Multi-Phone Seat Selector */}
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#3730A3]" />
              <h3 className="font-display text-base font-bold text-[#1F2430]">
                Choose Your Detective Club Seat (Private to Your Phone)
              </h3>
            </div>
            <span className="text-xs font-semibold text-[#525B6E]">
              {pub.secretLocked ? '🔒 Secret Object Locked' : '⏳ Waiting for Scribes to pick Object'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {SEAT_OPTIONS.map((seat) => {
              const isMine = mySeat === seat.id;
              const occupants = sync.members
                .filter((m) => pub.seatsByMemberId[m.id] === seat.id)
                .map((m) => m.name);
              const isSun = seat.team === 'sun';
              return (
                <button
                  key={seat.id}
                  type="button"
                  onClick={() => chooseMySeat(seat.id)}
                  className={`p-3 rounded-xl border-2 text-left transition ${
                    isMine
                      ? isSun
                        ? 'bg-[#B45309] text-white border-[#92400E]'
                        : 'bg-[#3730A3] text-white border-[#312E81]'
                      : isSun
                        ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] hover:bg-[#FEF3C7]'
                        : 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE] hover:bg-[#E0E7FF]'
                  }`}
                >
                  <div className="text-xs font-extrabold">{seat.label}</div>
                  <div
                    className={`text-[11px] mt-1 truncate ${
                      isMine ? 'text-white/90' : 'text-[#525B6E]'
                    }`}
                  >
                    {occupants.length > 0 ? occupants.join(', ') : 'Tap to sit here'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Turn 3 / Turn 5 Bonus Letter Alert */}
        {liveBonusAvailable && (
          <div className="rounded-2xl border-2 border-[#D97706] bg-[#FFFBEB] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] flex items-center justify-center text-[#92400E] shrink-0">
                <Search className="w-5 h-5" />
              </div>
              <div>
                <p className="font-display font-bold text-sm sm:text-base text-[#92400E]">
                  Row {activeRow} Bonus Letter Active for{' '}
                  {pub.activeTurnTeam === 'sun' ? 'Sun' : 'Star'} Team!
                </p>
                <p className="text-xs text-[#78350F]">
                  Request <strong>+1 extra letter</strong> on any unfinished clue on the board
                  before taking your normal turn!
                </p>
              </div>
            </div>

            {sync.isHost && liveUnfinishedClues.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setBonusTargetId(`${liveUnfinishedClues[0].team}-${liveUnfinishedClues[0].row}`);
                  playClick(soundEnabled);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#B45309] hover:bg-[#92400E]"
              >
                Use Bonus Letter (+1)
              </button>
            )}
          </div>
        )}

        {/* Host Bonus Letter Adder */}
        {sync.isHost && bonusTargetId && (
          <div className="cardstock-card rounded-2xl p-4 border-2 border-[#D97706] bg-white">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#92400E] mb-2">
              Bonus Letter: Add 1 Scribe Letter to an Unfinished Clue
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bonusTargetId}
                onChange={(e) => setBonusTargetId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold"
              >
                {liveUnfinishedClues.map((c) => (
                  <option key={`${c.team}-${c.row}`} value={`${c.team}-${c.row}`}>
                    {c.team === 'sun' ? '☀️ Sun' : '⭐ Star'} Row {c.row}: &ldquo;{c.letters}…&rdquo;
                  </option>
                ))}
              </select>
              <input
                type="text"
                maxLength={1}
                value={bonusExtraChar}
                onChange={(e) => setBonusExtraChar(e.target.value.toUpperCase())}
                placeholder="Letter"
                className="w-20 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-extrabold text-center uppercase"
              />
              <button
                type="button"
                onClick={applyBonusLetter}
                disabled={!bonusExtraChar.trim()}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-40"
              >
                Add Letter
              </button>
              <button
                type="button"
                onClick={() => setBonusTargetId(null)}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Victory Banner */}
        {pub.winnerBanner && (
          <div className="rounded-2xl border-2 border-[#059669] bg-[#ECFDF5] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-extrabold text-[#065F46]">
                  {pub.winnerBanner === 'sun'
                    ? '☀️ Sun Team Cracked the Case!'
                    : pub.winnerBanner === 'star'
                      ? '⭐ Star Team Cracked the Case!'
                      : '🔎 All 8 Rows Filled — Case Closed Unsolved!'}
                </h3>
                {pub.revealedSecretObject && (
                  <p className="text-sm font-semibold text-[#047857] mt-0.5">
                    The Secret Object was:{' '}
                    <strong className="uppercase">{pub.revealedSecretObject}</strong>
                  </p>
                )}
              </div>
              {sync.isHost && (
                <button
                  type="button"
                  onClick={startFreshCase}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46]"
                >
                  Start Another Case
                </button>
              )}
            </div>
          </div>
        )}

        {/* Main Split: Left = STRICTLY MY PRIVATE ROLE PANEL | Right = Shared Live Clue Board */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 space-y-5">
            {!mySeat || !myPriv ? (
              <div className="cardstock-card rounded-2xl p-8 text-center space-y-2 border-2 border-dashed border-[#D3C9B8]">
                <Sparkles className="w-8 h-8 text-[#3730A3] mx-auto" />
                <h3 className="font-display text-xl font-bold text-[#1F2430]">
                  Pick Your Seat Above to Begin
                </h3>
                <p className="text-sm text-[#525B6E]">
                  Scribes privately see the Secret Object; Detectives privately see ONLY their own
                  team&apos;s 7 Question Cards!
                </p>
              </div>
            ) : myPriv.role === 'scribe' ? (
              <div className="cardstock-card rounded-2xl p-5 space-y-4 border-2 border-[#3730A3]">
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
                    {myPriv.team === 'sun' ? '☀️ Sun Scribe' : '⭐ Star Scribe'} — Eyes Only
                  </span>
                </div>

                {myPriv.secretObject ? (
                  <div className="whiteboard-frame rounded-2xl p-5 text-center">
                    <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#3730A3] mb-1">
                      Secret Object (Shared by Both Scribes)
                    </p>
                    <div className="font-display text-4xl font-extrabold text-[#1F2430]">
                      {myPriv.secretObject}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-[#3730A3]">
                        Object Card #{myPriv.objectCardId} — Tap 1 to Lock
                      </p>
                      <button
                        type="button"
                        onClick={doNewObjectCard}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                        New Card
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {myPriv.objectCardOptions.map((obj) => (
                        <button
                          key={obj}
                          type="button"
                          onClick={() => doLockObject(obj)}
                          className="py-3 px-2.5 rounded-xl font-display font-bold text-base bg-[#FAF7F2] text-[#1F2430] border-2 border-[#D3C9B8] hover:border-[#4F46E5] hover:bg-[#EEF2FF]"
                        >
                          {obj}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-[#E5DFD3]">
                      <input
                        type="text"
                        value={customObjectInput}
                        onChange={(e) => setCustomObjectInput(e.target.value)}
                        placeholder="Or type custom Secret Object…"
                        className="flex-1 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => doLockObject(customObjectInput)}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#3730A3] hover:bg-[#312E81]"
                      >
                        Lock
                      </button>
                    </div>
                  </div>
                )}

                {myPriv.offeredQuestions.length === 2 && (
                  <div className="rounded-2xl border-2 border-[#4F46E5] bg-[#FAF7F2] p-4 space-y-2.5">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#3730A3]">
                      Your Detectives Offered 2 Questions — Tap 1 to Answer!
                    </p>
                    {myPriv.offeredQuestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => doScribePick(myPriv.team, q)}
                        className="w-full text-left p-3.5 rounded-xl bg-white border-2 border-[#D3C9B8] hover:border-[#4F46E5] hover:bg-[#EEF2FF]"
                      >
                        <p className="font-display font-bold text-sm text-[#1F2430]">{q}</p>
                        <span className="text-xs font-bold text-[#3730A3]">
                          Answer this &amp; write clue →
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {myPriv.activeQuestion && (
                  <div className="rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] p-3 text-xs">
                    <span className="font-extrabold text-[#3730A3] uppercase tracking-wider">
                      Question You Are Answering:
                    </span>
                    <p className="font-bold text-[#1F2430] text-sm mt-0.5">
                      {myPriv.activeQuestion}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="cardstock-card rounded-2xl p-5 flex flex-col space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border ${
                      myPriv.team === 'sun'
                        ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                        : 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]'
                    }`}
                  >
                    {myPriv.team === 'sun'
                      ? '☀️ Sun Detective Hand (7)'
                      : '⭐ Star Detective Hand (7)'}
                  </span>
                  <button
                    type="button"
                    disabled={myPriv.mulliganUsed}
                    onClick={() => doMulligan(myPriv.team)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6] disabled:opacity-45"
                  >
                    <RefreshCw className="w-3 h-3" />
                    {myPriv.mulliganUsed ? 'Swap Used' : 'Swap All 7 (1×)'}
                  </button>
                </div>

                {myPriv.activeQuestion && (
                  <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3 text-xs">
                    <span className="font-extrabold text-[#065F46] uppercase tracking-wider">
                      Your Scribe Chose to Answer:
                    </span>
                    <p className="font-bold text-[#1F2430] text-sm mt-0.5">
                      {myPriv.activeQuestion}
                    </p>
                  </div>
                )}

                <p className="text-xs font-semibold text-[#525B6E]">
                  Pick <strong>2 Questions</strong> to offer your Scribe (
                  {myPriv.selectedOffers.length}/2 selected)
                </p>

                <div className="space-y-2">
                  {myPriv.questionHand.map((q) => {
                    const selected = myPriv.selectedOffers.includes(q);
                    return (
                      <button
                        key={q}
                        type="button"
                        onClick={() => doToggleOffer(myPriv.team, q)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border-2 text-sm font-semibold flex items-center justify-between gap-2 transition ${
                          selected
                            ? myPriv.team === 'sun'
                              ? 'bg-[#FFFBEB] border-[#D97706] text-[#92400E]'
                              : 'bg-[#EEF2FF] border-[#4F46E5] text-[#3730A3]'
                            : 'bg-white border-[#E5DFD3] text-[#1F2430] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <span>{q}</span>
                        {selected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={
                    myPriv.selectedOffers.length !== 2 || pub.scribeChoosingTeam === myPriv.team
                  }
                  onClick={() => doSendOffer(myPriv.team)}
                  className={`w-full py-3 px-4 rounded-xl font-bold text-sm text-white shadow-xs transition disabled:opacity-40 ${
                    myPriv.team === 'sun'
                      ? 'bg-[#B45309] hover:bg-[#92400E]'
                      : 'bg-[#3730A3] hover:bg-[#312E81]'
                  }`}
                >
                  <span className="inline-flex items-center justify-center gap-2">
                    <Send className="w-4 h-4" />
                    {pub.scribeChoosingTeam === myPriv.team
                      ? 'Sent! Waiting for Scribe to pick 1…'
                      : `Offer 2 Questions to ${myPriv.team === 'sun' ? 'Sun' : 'Star'} Scribe`}
                  </span>
                </button>
              </div>
            )}

            {pub.discardedQuestions.length > 0 && (
              <div className="cardstock-card rounded-2xl p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-2 flex items-center gap-1">
                  <Trash2 className="w-3 h-3" />
                  Publicly Discarded Questions (Rejected by Scribes)
                </p>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {pub.discardedQuestions.slice(0, 6).map((item, idx) => (
                    <div
                      key={idx}
                      className="text-xs px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] text-[#525B6E] border border-[#EDE7DC]"
                    >
                      <strong className="text-[#1F2430]">
                        {item.team === 'sun' ? '☀️ Sun' : '⭐ Star'}:
                      </strong>{' '}
                      {item.question}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Shared Live Letter-by-Letter Clue Board + FREEZE! */}
          <div className="lg:col-span-6 space-y-5">
            <div className="cardstock-card rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  Live Shared Clue Pad
                </h3>
                <p className="text-xs text-[#525B6E]">
                  Every letter appears live across all phones—Detectives shout{' '}
                  <strong>FREEZE!</strong> to stop early!
                </p>
              </div>

              {pub.isWritingClue ? (
                <div className="space-y-4">
                  <div className="whiteboard-frame rounded-2xl p-5 min-h-[88px] flex flex-wrap items-center justify-center gap-1.5">
                    {pub.liveLetters.length === 0 ? (
                      <span className="text-sm font-semibold text-[#6B7280]">
                        {canIWriteLetters
                          ? 'Type 1 letter at a time below…'
                          : `Waiting for ${pub.activeTurnTeam === 'sun' ? 'Sun' : 'Star'} Scribe to write…`}
                      </span>
                    ) : (
                      pub.liveLetters.split('').map((ch, idx) => (
                        <span
                          key={idx}
                          className="w-10 h-11 rounded-lg bg-[#FAF7F2] border-2 border-[#3730A3] flex items-center justify-center font-display text-2xl font-extrabold text-[#1F2430]"
                        >
                          {ch === ' ' ? '␣' : ch}
                        </span>
                      ))
                    )}
                  </div>

                  {canIWriteLetters && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={nextCharInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val.length > 0) doAppendLetter(val.slice(-1));
                        }}
                        placeholder="Type next letter…"
                        className="flex-1 px-4 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                      />
                      <button
                        type="button"
                        onClick={doUndoLetter}
                        className="px-3 py-2.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                      >
                        Undo
                      </button>
                    </div>
                  )}

                  {canICallFreeze && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => doFinishClue('frozen')}
                        className="inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl font-display font-extrabold text-base text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-sm transition"
                      >
                        <Hand className="w-5 h-5" />
                        FREEZE! (Stop)
                      </button>
                      {canIWriteLetters && (
                        <button
                          type="button"
                          onClick={() => doFinishClue('complete')}
                          className="inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                        >
                          <Check className="w-4 h-4" />
                          Finish Word ( . )
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                sync.isHost &&
                !pub.winnerBanner && (
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-wider text-[#1F2430]">
                        Host Table Controls: Object Guess
                      </p>
                      <p className="text-xs text-[#525B6E]">
                        Did {pub.activeTurnTeam === 'sun' ? 'Sun' : 'Star'} Team guess the Secret
                        Object aloud?
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => recordGuessOutcome(true)}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46]"
                      >
                        Correct! Win
                      </button>
                      <button
                        type="button"
                        onClick={() => recordGuessOutcome(false)}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#BE123C] hover:bg-[#9F1239]"
                      >
                        Wrong Guess
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>

            {/* 8-Row Sun vs. Star Case Pad */}
            <div className="cardstock-card rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-base font-bold text-[#1F2430]">
                  8-Row Case Pad (Sun vs. Star)
                </h3>
                <span className="text-[11px] font-bold text-[#525B6E]">
                  ⭐ Bonus Letter Rows: #3 &amp; #5
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-extrabold uppercase tracking-wider mb-2 px-1">
                <div className="text-[#92400E] flex items-center gap-1">
                  <Sun className="w-3.5 h-3.5" /> Sun Clues
                </div>
                <div className="text-[#3730A3] flex items-center gap-1">
                  <Star className="w-3.5 h-3.5" /> Star Clues
                </div>
              </div>

              <div className="space-y-1.5">
                {Array.from({ length: MAX_ROUNDS }, (_, i) => i + 1).map((rowNum) => {
                  const sunClue = pub.clues.find((c) => c.team === 'sun' && c.row === rowNum);
                  const starClue = pub.clues.find((c) => c.team === 'star' && c.row === rowNum);
                  const isBonus = BONUS_ROWS.includes(rowNum);

                  return (
                    <div
                      key={rowNum}
                      className={`grid grid-cols-[28px_1fr_1fr] items-center gap-2 p-1.5 rounded-xl border ${
                        isBonus
                          ? 'bg-[#FFFBEB] border-[#FDE68A]'
                          : 'bg-[#FAF7F2] border-[#EDE7DC]'
                      }`}
                    >
                      <div className="text-center">
                        <span className="text-xs font-extrabold text-[#525B6E]">{rowNum}</span>
                        {isBonus && (
                          <div className="text-[10px] leading-none" title="Bonus Letter Row">
                            ⭐
                          </div>
                        )}
                      </div>

                      <div className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E5DFD3] min-h-[34px] flex items-center">
                        {sunClue ? (
                          <span
                            className={`font-mono text-xs font-extrabold tracking-widest ${
                              sunClue.status === 'guess-miss'
                                ? 'text-[#BE123C] line-through'
                                : sunClue.status === 'guess-win'
                                  ? 'text-[#047857]'
                                  : 'text-[#1F2430]'
                            }`}
                          >
                            {sunClue.letters}
                            {sunClue.status === 'frozen'
                              ? '…'
                              : sunClue.status === 'complete'
                                ? '.'
                                : ''}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#9CA3AF]">—</span>
                        )}
                      </div>

                      <div className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E5DFD3] min-h-[34px] flex items-center">
                        {starClue ? (
                          <span
                            className={`font-mono text-xs font-extrabold tracking-widest ${
                              starClue.status === 'guess-miss'
                                ? 'text-[#BE123C] line-through'
                                : starClue.status === 'guess-win'
                                  ? 'text-[#047857]'
                                  : 'text-[#1F2430]'
                            }`}
                          >
                            {starClue.letters}
                            {starClue.status === 'frozen'
                              ? '…'
                              : starClue.status === 'complete'
                                ? '.'
                                : ''}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#9CA3AF]">—</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // SOLO MODE
  // ============================================================================
  const currentRowForActiveTeam = activeTurnTeam === 'sun' ? sunTurnCount : starTurnCount;
  const bonusKey = `${activeTurnTeam}-${currentRowForActiveTeam}`;
  const isBonusRowAvailable =
    BONUS_ROWS.includes(currentRowForActiveTeam) && !claimedBonuses[bonusKey] && !winnerBanner;

  const activeHand = activeTeamTab === 'sun' ? sunHand : starHand;
  const activeOfferList = selectedOffers[activeTeamTab];
  const mulliganUsed = activeTeamTab === 'sun' ? sunMulliganUsed : starMulliganUsed;

  return (
    <div className="space-y-5">
      {/* Top Case Score & Status Strip */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider border ${
              activeTurnTeam === 'sun'
                ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                : 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]'
            }`}
          >
            {activeTurnTeam === 'sun' ? (
              <Sun className="w-3.5 h-3.5 text-[#D97706]" />
            ) : (
              <Star className="w-3.5 h-3.5 text-[#4F46E5]" />
            )}
            {activeTurnTeam === 'sun' ? 'Sun' : 'Star'} Turn • Row{' '}
            {Math.min(MAX_ROUNDS, currentRowForActiveTeam)} / {MAX_ROUNDS}
          </span>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-bold text-[#1F2430]">
            <span className="text-[#B45309]">☀️ Sun: {wins.sun}</span>
            <span className="text-[#D3C9B8]">|</span>
            <span className="text-[#3730A3]">⭐ Star: {wins.star}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openScorekeeper}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
          >
            <Trophy className="w-3.5 h-3.5 text-[#D97706]" />
            Scores
          </button>
          <button
            type="button"
            onClick={startFreshCase}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#3730A3] hover:bg-[#312E81] transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Case
          </button>
        </div>
      </div>

      {/* Turn 3 / Turn 5 Bonus Letter Reminder Banner */}
      {isBonusRowAvailable && (
        <div className="rounded-2xl border-2 border-[#D97706] bg-[#FFFBEB] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] flex items-center justify-center text-[#92400E] shrink-0">
              <Search className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display font-bold text-sm sm:text-base text-[#92400E]">
                Row {currentRowForActiveTeam} Bonus Letter Active for{' '}
                {activeTurnTeam === 'sun' ? 'Sun' : 'Star'} Team!
              </p>
              <p className="text-xs text-[#78350F]">
                Before taking your normal turn, request <strong>+1 extra letter</strong> on ANY
                unfinished clue on the board (yours or the rival team&apos;s!).
              </p>
            </div>
          </div>

          {unfinishedClues.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setBonusTargetId(`${unfinishedClues[0].team}-${unfinishedClues[0].row}`);
                playClick(soundEnabled);
              }}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#B45309] hover:bg-[#92400E] transition"
            >
              Use Bonus Letter (+1)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setClaimedBonuses((prev) => ({ ...prev, [bonusKey]: true }))}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#92400E] border border-[#FDE68A] hover:bg-[#FEF3C7]"
            >
              Got It (No Unfinished Clues Yet)
            </button>
          )}
        </div>
      )}

      {/* Bonus Letter Modal Strip */}
      {bonusTargetId && (
        <div className="cardstock-card rounded-2xl p-4 border-2 border-[#D97706] bg-white">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#92400E] mb-2">
            Bonus Letter: Choose an Unfinished Clue &amp; Add 1 Scribe Letter
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bonusTargetId}
              onChange={(e) => setBonusTargetId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold"
            >
              {unfinishedClues.map((c) => (
                <option key={`${c.team}-${c.row}`} value={`${c.team}-${c.row}`}>
                  {c.team === 'sun' ? '☀️ Sun' : '⭐ Star'} Row {c.row}: &ldquo;{c.letters}…&rdquo;
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={1}
              value={bonusExtraChar}
              onChange={(e) => setBonusExtraChar(e.target.value.toUpperCase())}
              placeholder="Letter"
              className="w-20 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-extrabold text-center uppercase"
            />
            <button
              type="button"
              onClick={applyBonusLetter}
              disabled={!bonusExtraChar.trim()}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-40"
            >
              Add Letter
            </button>
            <button
              type="button"
              onClick={() => setBonusTargetId(null)}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Victory Banner + Award Points */}
      {winnerBanner && (
        <div className="rounded-2xl border-2 border-[#059669] bg-[#ECFDF5] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl font-extrabold text-[#065F46]">
                {winnerBanner === 'sun'
                  ? '☀️ Sun Team Cracked the Case!'
                  : winnerBanner === 'star'
                    ? '⭐ Star Team Cracked the Case!'
                    : '🔎 All 8 Rows Filled — Case Closed Unsolved!'}
              </h3>
              {secretObject && (
                <p className="text-sm font-semibold text-[#047857] mt-0.5">
                  The Secret Object was: <strong className="uppercase">{secretObject}</strong>
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={startFreshCase}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46]"
            >
              Start Another Case
            </button>
          </div>

          {winnerBanner !== 'unsolved' && players.length > 0 && (
            <div className="pt-3 border-t border-[#A7F3D0]">
              <p className="text-xs font-bold text-[#065F46] mb-2">
                Tap winning team members to award +1 victory point in Scorekeeper:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {players.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      awardPoints(p.id, 1, `Invisible Ink Win (${winnerBanner.toUpperCase()})`);
                      playChime(soundEnabled);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-[#065F46] border border-[#A7F3D0] hover:bg-[#D1FAE5] transition"
                  >
                    +1 {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Scribe Vault: PrivacyCurtain for Both Scribes */}
      <PrivacyCurtain
        mode="tap"
        markerColorId="indigo"
        title={secretObject ? 'Secret Object Locked (Scribes Only)' : 'Scribes: Pick Your Secret Object'}
        subtitle={
          secretObject
            ? 'Tap below ONLY if both Scribes need to re-verify the Secret Object.'
            : `Both Scribes (Sun & Star) peek together at a 6-word Object Card (${ALL_INVISIBLE_INK_OBJECTS.length} objects) and lock in 1 Secret Object.`
        }
        revealLabel={
          secretObject ? 'Scribes Only: Peek at Secret Object' : 'Scribes Only: Choose Secret Object'
        }
        doneLabel="Hide Secret Object"
        resetKey={vaultResetKey}
      >
        <div className="space-y-4">
          {secretObject ? (
            <div className="text-center py-2">
              <p className="text-xs font-extrabold uppercase tracking-widest text-[#3730A3] mb-1">
                Locked Secret Object
              </p>
              <div className="font-display text-4xl font-extrabold text-[#1F2430]">
                {secretObject}
              </div>
              <button
                type="button"
                onClick={() => setSecretObject('')}
                className="mt-3 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                Change Secret Object
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#3730A3]">
                  Object Card #{currentObjectCard.id} — Tap 1 to Lock
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const rand =
                        ALL_INVISIBLE_INK_OBJECTS[
                          Math.floor(Math.random() * ALL_INVISIBLE_INK_OBJECTS.length)
                        ];
                      setSecretObject(rand);
                      playChime(soundEnabled);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE] hover:bg-[#E0E7FF]"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Surprise Pick
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setObjectCardIdx((i) => (i + 1) % objectCards.length);
                      playClick(soundEnabled);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    New 6-Word Card
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {currentObjectCard.objects.map((obj) => (
                  <button
                    key={obj}
                    type="button"
                    onClick={() => {
                      setSecretObject(obj);
                      playChime(soundEnabled);
                    }}
                    className="py-3 px-3 rounded-xl font-display font-bold text-base bg-[#FAF7F2] text-[#1F2430] border-2 border-[#D3C9B8] hover:border-[#4F46E5] hover:bg-[#EEF2FF] transition"
                  >
                    {obj}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-[#E5DFD3]">
                <input
                  type="text"
                  value={customObjectInput}
                  onChange={(e) => setCustomObjectInput(e.target.value)}
                  placeholder="Or type your own Secret Object…"
                  className="flex-1 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!customObjectInput.trim()) return;
                    setSecretObject(customObjectInput.trim());
                    setCustomObjectInput('');
                    playChime(soundEnabled);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#3730A3] hover:bg-[#312E81]"
                >
                  Lock Custom
                </button>
              </div>
            </>
          )}
        </div>
      </PrivacyCurtain>

      {/* Main Split: Left = Sun & Star 7-Card Question Hands | Right = Live Clue Board + FREEZE! */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 cardstock-card rounded-2xl p-5 flex flex-col">
          <div className="grid grid-cols-2 gap-2 mb-4">
            <button
              type="button"
              onClick={() => {
                setActiveTeamTab('sun');
                playClick(soundEnabled);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-bold text-sm border-2 transition ${
                activeTeamTab === 'sun'
                  ? 'bg-[#B45309] text-white border-[#92400E] shadow-xs'
                  : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] hover:bg-[#FEF3C7]'
              }`}
            >
              <Sun className="w-4 h-4" />
              Sun Hand (7)
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTeamTab('star');
                playClick(soundEnabled);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-bold text-sm border-2 transition ${
                activeTeamTab === 'star'
                  ? 'bg-[#3730A3] text-white border-[#312E81] shadow-xs'
                  : 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE] hover:bg-[#E0E7FF]'
              }`}
            >
              <Star className="w-4 h-4" />
              Star Hand (7)
            </button>
          </div>

          {scribeChoicePhase === activeTeamTab ? (
            <div className="rounded-2xl border-2 border-[#4F46E5] bg-[#FAF7F2] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#3730A3]">
                  {activeTeamTab === 'sun' ? '☀️ Sun Scribe' : '⭐ Star Scribe'}: Tap the 1
                  Question You Will Answer
                </p>
                <button
                  type="button"
                  onClick={() => setScribeChoicePhase(null)}
                  className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430]"
                >
                  Back
                </button>
              </div>
              <p className="text-xs text-[#525B6E]">
                The unselected question is automatically discarded publicly and your team&apos;s
                hand refills to 7!
              </p>
              <div className="space-y-2.5">
                {activeOfferList.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleScribePickQuestion(activeTeamTab, q)}
                    className="w-full text-left p-4 rounded-xl bg-white border-2 border-[#D3C9B8] hover:border-[#4F46E5] hover:bg-[#EEF2FF] transition"
                  >
                    <p className="font-display font-bold text-base text-[#1F2430]">{q}</p>
                    <span className="mt-1 inline-block text-xs font-bold text-[#3730A3]">
                      Answer this &amp; start writing clue →
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <p className="text-xs font-semibold text-[#525B6E]">
                  Pick <strong>2 Questions</strong> to offer your Scribe ({activeOfferList.length}/2
                  selected)
                </p>
                <button
                  type="button"
                  disabled={mulliganUsed}
                  onClick={() => handleMulligan(activeTeamTab)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6] disabled:opacity-45"
                >
                  <RefreshCw className="w-3 h-3" />
                  {mulliganUsed ? 'Swap Used' : 'Swap All 7 (1×)'}
                </button>
              </div>

              <div className="space-y-2 flex-1">
                {activeHand.map((q) => {
                  const selected = activeOfferList.includes(q);
                  return (
                    <button
                      key={q}
                      type="button"
                      onClick={() => toggleOfferQuestion(activeTeamTab, q)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl border-2 text-sm font-semibold flex items-center justify-between gap-2 transition ${
                        selected
                          ? activeTeamTab === 'sun'
                            ? 'bg-[#FFFBEB] border-[#D97706] text-[#92400E]'
                            : 'bg-[#EEF2FF] border-[#4F46E5] text-[#3730A3]'
                          : 'bg-white border-[#E5DFD3] text-[#1F2430] hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <span>{q}</span>
                      {selected && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 pt-3 border-t border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={activeOfferList.length !== 2}
                  onClick={() => {
                    setScribeChoicePhase(activeTeamTab);
                    playClick(soundEnabled);
                  }}
                  className={`w-full py-3 px-4 rounded-xl font-bold text-sm text-white shadow-xs transition disabled:opacity-40 ${
                    activeTeamTab === 'sun'
                      ? 'bg-[#B45309] hover:bg-[#92400E]'
                      : 'bg-[#3730A3] hover:bg-[#312E81]'
                  }`}
                >
                  <span className="inline-flex items-center justify-center gap-2">
                    <Send className="w-4 h-4" />
                    Offer 2 Questions to {activeTeamTab === 'sun' ? 'Sun' : 'Star'} Scribe
                  </span>
                </button>
              </div>
            </>
          )}

          {discardedQuestions.length > 0 && (
            <div className="mt-4 pt-3 border-t border-[#E5DFD3]">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5 flex items-center gap-1">
                <Trash2 className="w-3 h-3" />
                Publicly Discarded Questions (Rejected by Scribes)
              </p>
              <div className="space-y-1 max-h-28 overflow-y-auto">
                {discardedQuestions.slice(0, 6).map((item, idx) => (
                  <div
                    key={idx}
                    className="text-xs px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] text-[#525B6E] border border-[#EDE7DC]"
                  >
                    <strong className="text-[#1F2430]">
                      {item.team === 'sun' ? '☀️ Sun' : '⭐ Star'}:
                    </strong>{' '}
                    {item.question}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Live Letter-by-Letter Clue Board + FREEZE! */}
        <div className="lg:col-span-6 space-y-5">
          <div className="cardstock-card rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  Live Scribe Clue Pad
                </h3>
                <p className="text-xs text-[#525B6E]">
                  Write clues one letter at a time—Detectives shout <strong>Freeze!</strong> to stop
                  early!
                </p>
              </div>
              {!isWritingClue && !winnerBanner && (
                <button
                  type="button"
                  onClick={() => {
                    setIsWritingClue(true);
                    setLiveLetters('');
                    playClick(soundEnabled);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                >
                  Open Quick Pad
                </button>
              )}
            </div>

            {isWritingClue ? (
              <div className="space-y-4">
                {activeQuestion && (
                  <div className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-semibold text-[#525B6E]">
                    Secret Question Chosen (only active team knows):{' '}
                    <span className="font-bold text-[#1F2430]">{activeQuestion}</span>
                  </div>
                )}

                <div className="whiteboard-frame rounded-2xl p-5 min-h-[88px] flex flex-wrap items-center justify-center gap-1.5">
                  {liveLetters.length === 0 ? (
                    <span className="text-sm font-semibold text-[#6B7280]">
                      Type 1 letter at a time below…
                    </span>
                  ) : (
                    liveLetters.split('').map((ch, idx) => (
                      <span
                        key={idx}
                        className="w-10 h-11 rounded-lg bg-[#FAF7F2] border-2 border-[#3730A3] flex items-center justify-center font-display text-2xl font-extrabold text-[#1F2430]"
                      >
                        {ch === ' ' ? '␣' : ch}
                      </span>
                    ))
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={nextCharInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.length > 0) {
                        appendLetterToLiveClue(val.slice(-1));
                      }
                    }}
                    placeholder="Type next letter here…"
                    className="flex-1 px-4 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                  />
                  <button
                    type="button"
                    onClick={() => setLiveLetters((prev) => prev.slice(0, -1))}
                    className="px-3 py-2.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    Undo
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => finishLiveClue('frozen')}
                    className="inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl font-display font-extrabold text-base text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-sm transition"
                  >
                    <Hand className="w-5 h-5" />
                    FREEZE! (Stop)
                  </button>
                  <button
                    type="button"
                    onClick={() => finishLiveClue('complete')}
                    className="inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                  >
                    <Check className="w-4 h-4" />
                    Finish Word ( . )
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#1F2430]">
                    Ready to Guess the Secret Object?
                  </p>
                  <p className="text-xs text-[#525B6E]">
                    Instead of asking a question, {activeTurnTeam === 'sun' ? 'Sun' : 'Star'} Team
                    can spell the full Secret Object aloud!
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={!!winnerBanner}
                    onClick={() => recordGuessOutcome(true)}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-40"
                  >
                    Correct! Win
                  </button>
                  <button
                    type="button"
                    disabled={!!winnerBanner}
                    onClick={() => recordGuessOutcome(false)}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#BE123C] hover:bg-[#9F1239] disabled:opacity-40"
                  >
                    Wrong Guess
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 8-Row Sun vs. Star Case Pad */}
          <div className="cardstock-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-bold text-[#1F2430]">
                8-Row Case Pad (Sun vs. Star)
              </h3>
              <span className="text-[11px] font-bold text-[#525B6E]">
                ⭐ Bonus Letter Rows: #3 &amp; #5
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-extrabold uppercase tracking-wider mb-2 px-1">
              <div className="text-[#92400E] flex items-center gap-1">
                <Sun className="w-3.5 h-3.5" /> Sun Clues
              </div>
              <div className="text-[#3730A3] flex items-center gap-1">
                <Star className="w-3.5 h-3.5" /> Star Clues
              </div>
            </div>

            <div className="space-y-1.5">
              {Array.from({ length: MAX_ROUNDS }, (_, i) => i + 1).map((rowNum) => {
                const sunClue = clues.find((c) => c.team === 'sun' && c.row === rowNum);
                const starClue = clues.find((c) => c.team === 'star' && c.row === rowNum);
                const isBonus = BONUS_ROWS.includes(rowNum);

                return (
                  <div
                    key={rowNum}
                    className={`grid grid-cols-[28px_1fr_1fr] items-center gap-2 p-1.5 rounded-xl border ${
                      isBonus
                        ? 'bg-[#FFFBEB] border-[#FDE68A]'
                        : 'bg-[#FAF7F2] border-[#EDE7DC]'
                    }`}
                  >
                    <div className="text-center">
                      <span className="text-xs font-extrabold text-[#525B6E]">{rowNum}</span>
                      {isBonus && (
                        <div className="text-[10px] leading-none" title="Bonus Letter Row">
                          ⭐
                        </div>
                      )}
                    </div>

                    <div className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E5DFD3] min-h-[34px] flex items-center justify-between gap-1">
                      {sunClue ? (
                        <span
                          className={`font-mono text-xs font-extrabold tracking-widest ${
                            sunClue.status === 'guess-miss'
                              ? 'text-[#BE123C] line-through'
                              : sunClue.status === 'guess-win'
                                ? 'text-[#047857]'
                                : 'text-[#1F2430]'
                          }`}
                        >
                          {sunClue.letters}
                          {sunClue.status === 'frozen'
                            ? '…'
                            : sunClue.status === 'complete'
                              ? '.'
                              : ''}
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#9CA3AF]">—</span>
                      )}
                    </div>

                    <div className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E5DFD3] min-h-[34px] flex items-center justify-between gap-1">
                      {starClue ? (
                        <span
                          className={`font-mono text-xs font-extrabold tracking-widest ${
                            starClue.status === 'guess-miss'
                              ? 'text-[#BE123C] line-through'
                              : starClue.status === 'guess-win'
                                ? 'text-[#047857]'
                                : 'text-[#1F2430]'
                          }`}
                        >
                          {starClue.letters}
                          {starClue.status === 'frozen'
                            ? '…'
                            : starClue.status === 'complete'
                              ? '.'
                              : ''}
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#9CA3AF]">—</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InvisibleInkCompanion;
