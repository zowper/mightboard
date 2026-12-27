import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Sun,
  Star,
  Hand,
  Shuffle,
  RefreshCw,
  Check,
  Sparkles,
  Trophy,
  RotateCcw,
  Trash2,
  Send,
  Users,
  Search,
  BookOpen,
  Eye,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  GuestSyncCard,
  InlineTip,
  OptionsDisclosure,
  PassPhoneCard,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  StageCard,
} from '../../components/GameFlow';
import { useGameSync } from '../../hooks/useGameSync';
import {
  ALL_INVISIBLE_INK_OBJECTS,
  INVISIBLE_INK_OBJECT_CARDS,
  INVISIBLE_INK_QUESTIONS,
  type InvisibleInkObjectCard,
} from '../data/invisible-ink';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';

type TeamSide = 'sun' | 'star';
type PlayMode = 'teams' | 'coop';
type CoopDifficultyId = 'standard' | 'classic' | 'tight';
type InvisibleInkSeat = 'sun-scribe' | 'sun-detective' | 'star-scribe' | 'star-detective';

interface CoopDifficultyConfig {
  id: CoopDifficultyId;
  label: string;
  shortLabel: string;
  rows: number;
  budget: number;
  bonusRows: number[];
}

const COOP_DIFFICULTIES: Record<CoopDifficultyId, CoopDifficultyConfig> = {
  standard: {
    id: 'standard',
    label: 'Standard (8 Rows · 28 Ink)',
    shortLabel: 'Standard · 28 Ink',
    rows: 8,
    budget: 28,
    bonusRows: [4, 6, 7],
  },
  classic: {
    id: 'classic',
    label: 'Classic (8 Rows · 24 Ink)',
    shortLabel: 'Classic · 24 Ink',
    rows: 8,
    budget: 24,
    bonusRows: [4, 6, 7],
  },
  tight: {
    id: 'tight',
    label: 'Tight (6 Rows · 20 Ink)',
    shortLabel: 'Tight · 20 Ink',
    rows: 6,
    budget: 20,
    bonusRows: [3, 5],
  },
};

function countBudgetLetters(str: string): number {
  return str.replace(/[^A-Za-z]/g, '').length;
}

function getCoopCaseRank(
  solved: boolean,
  rowsUsed: number,
  maxRows: number,
  lettersSaved: number,
  maxBudget: number
): { title: string; subtitle: string; badge: string } {
  if (!solved) {
    return {
      title: 'Cold Case — Unsolved',
      badge: 'COLD CASE',
      subtitle: `Filled ${maxRows} rows with ${lettersSaved} letter${lettersSaved === 1 ? '' : 's'} left.`,
    };
  }
  if (
    rowsUsed <= Math.max(3, Math.floor(maxRows / 2) - 1) &&
    lettersSaved >= Math.ceil(maxBudget * 0.45)
  ) {
    return {
      title: 'Master Sleuths!',
      badge: 'S-RANK',
      subtitle: `Solved in ${rowsUsed}/${maxRows} rows with ${lettersSaved} letters saved.`,
    };
  }
  if (rowsUsed <= maxRows - 2 && lettersSaved >= Math.ceil(maxBudget * 0.25)) {
    return {
      title: 'Ace Detective Club!',
      badge: 'A-RANK',
      subtitle: `Cracked in ${rowsUsed} rows with ${lettersSaved} letters left.`,
    };
  }
  if (lettersSaved >= 4) {
    return {
      title: 'Sharp Investigators!',
      badge: 'B-RANK',
      subtitle: `Solved in ${rowsUsed} rows with ${lettersSaved} letters saved.`,
    };
  }
  return {
    title: 'Case Closed Just in Time!',
    badge: 'CASE SOLVED',
    subtitle: `Solved in ${rowsUsed}/${maxRows} rows with ${lettersSaved} letter${lettersSaved === 1 ? '' : 's'} left.`,
  };
}

interface ClueEntry {
  row: number;
  team: TeamSide;
  question: string;
  letters: string;
  wrongLetter?: string;
  freeBonusLetters?: number;
  status: 'writing' | 'freeze' | 'complete' | 'guess-miss' | 'guess-win';
}

interface PublicClueEntry {
  row: number;
  team: TeamSide;
  letters: string;
  wrongLetter?: string;
  freeBonusLetters?: number;
  status: 'writing' | 'freeze' | 'complete' | 'guess-miss' | 'guess-win';
}

interface TeamAnsweredQuestion {
  row: number;
  question: string;
  letters: string;
}

interface InvisibleInkPublicState {
  playMode: PlayMode;
  coopDifficulty: CoopDifficultyId;
  coopMaxRows: number;
  coopLetterBudget: number;
  coopLettersUsed: number;
  coopWins: { solved: number; unsolved: number };
  activeTurnTeam: TeamSide;
  sunTurnCount: number;
  starTurnCount: number;
  clues: PublicClueEntry[];
  liveLetters: string;
  isWritingClue: boolean;
  isGuessingObject: boolean;
  liveGuessPrefix: string;
  guessFeedback: string | null;
  discardedQuestions: { team: TeamSide; question: string }[];
  claimedBonusRows: Record<string, boolean>;
  wins: { sun: number; star: number; unsolved: number };
  winnerBanner: TeamSide | 'unsolved' | null;
  /** Strictly null until winnerBanner !== null! */
  revealedSecretObject: string | null;
  secretLocked: boolean;
  seatsByMemberId: Record<string, InvisibleInkSeat>;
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
      answeredQuestions: TeamAnsweredQuestion[];
    }
  | {
      role: 'detective';
      team: TeamSide;
      questionHand: string[];
      selectedOffers: string[];
      mulliganUsed: boolean;
      activeQuestion: string;
      answeredQuestions: TeamAnsweredQuestion[];
    };

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeObjectLetters(str: string): string {
  return str.toUpperCase().replace(/[^A-Z]/g, '');
}

const MAX_ROUNDS = 8;
const WIZARD_STEPS = ['Secret Object', 'Questions', 'Scribe Clue', 'Guess'];

const BONUS_LETTER_ROWS: Record<TeamSide, number[]> = {
  sun: [4, 6, 7],
  star: [3, 5, 6],
};

const SEAT_OPTIONS: {
  id: InvisibleInkSeat;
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
  soundEnabled,
}) => {
  const gameSlug = game.id || 'invisible-ink';
  const sync = useGameSync<InvisibleInkPublicState, InvisibleInkPrivateState>(gameSlug);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Play Mode & Co-op Letter-Budget State
  const [playMode, setPlayMode] = useState<PlayMode>('teams');
  const [coopDifficulty, setCoopDifficulty] = useState<CoopDifficultyId>('standard');
  const [coopWins, setCoopWins] = useState<{ solved: number; unsolved: number }>({
    solved: 0,
    unsolved: 0,
  });

  // Secret Object Vault
  const [objectCards] = useState<InvisibleInkObjectCard[]>(() =>
    shuffle(INVISIBLE_INK_OBJECT_CARDS)
  );
  const [objectCardIdx, setObjectCardIdx] = useState(0);
  const [secretObject, setSecretObject] = useState<string>('');
  const [customObjectInput, setCustomObjectInput] = useState('');
  const [vaultResetKey, setVaultResetKey] = useState(0);
  const [soloPeekSecretOpen, setSoloPeekSecretOpen] = useState(false);
  const [soloPeekQuestionOpen, setSoloPeekQuestionOpen] = useState(false);

  // Question Deck & Dual 7-Card Hands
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

  // Live Table Seats
  const [seatsByMemberId, setSeatsByMemberId] = useState<Record<string, InvisibleInkSeat>>({});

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

  // Live Letter-by-Letter Clue Pad
  const [clues, setClues] = useState<ClueEntry[]>([]);
  const [liveLetters, setLiveLetters] = useState('');
  const [nextCharInput, setNextCharInput] = useState('');
  const [isWritingClue, setIsWritingClue] = useState(false);

  // Live Letter-by-Letter Object Guesser
  const [isGuessingObject, setIsGuessingObject] = useState(false);
  const [liveGuessPrefix, setLiveGuessPrefix] = useState('');
  const [guessCharInput, setGuessCharInput] = useState('');
  const [guessFeedback, setGuessFeedback] = useState<string | null>(null);

  // Bonus Letter Row Tracker
  const [claimedBonusRows, setClaimedBonusRows] = useState<Record<string, boolean>>({});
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
  const coopConfig = COOP_DIFFICULTIES[coopDifficulty];

  // Live Letter-Budget accounting for Co-op mode
  const coopCommittedLetters = useMemo(
    () =>
      clues
        .filter((c) => c.status === 'freeze' || c.status === 'complete')
        .reduce(
          (sum, c) =>
            sum + Math.max(0, countBudgetLetters(c.letters) - (c.freeBonusLetters ?? 0)),
          0
        ),
    [clues]
  );
  const coopLiveLettersCost = isWritingClue ? countBudgetLetters(liveLetters) : 0;
  const coopLettersUsed = coopCommittedLetters + coopLiveLettersCost;
  const coopLettersRemaining = Math.max(0, coopConfig.budget - coopLettersUsed);

  const drawQuestions = useCallback(
    (count: number, excludeCards: string[] = []): string[] => {
      const blocked = new Set([...sunHand, ...starHand, ...excludeCards]);
      let pool = questionDeck.filter((q) => !blocked.has(q));
      if (pool.length < count) {
        const refill = shuffle(
          INVISIBLE_INK_QUESTIONS.filter((q) => !blocked.has(q) && !pool.includes(q))
        );
        pool = [...pool, ...refill];
      }
      const drawn = pool.slice(0, count);
      setQuestionDeck(pool.slice(count));
      return drawn;
    },
    [questionDeck, sunHand, starHand]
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
      const currentHand = team === 'sun' ? sunHand : starHand;
      const fresh7 = drawQuestions(7, currentHand);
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
    [drawQuestions, sunHand, starHand]
  );

  const handleScribePickQuestion = useCallback(
    (team: TeamSide, chosenQuestion: string) => {
      const pair = selectedOffers[team];
      const rejected = pair.find((q) => q !== chosenQuestion);

      if (rejected) {
        setDiscardedQuestions((prev) => [{ team, question: rejected }, ...prev]);
      }

      const [r1, r2] = drawQuestions(2, pair);
      if (team === 'sun') {
        setSunHand((prev) => [...prev.filter((q) => !pair.includes(q)), r1, r2].filter(Boolean));
      } else {
        setStarHand((prev) => [...prev.filter((q) => !pair.includes(q)), r1, r2].filter(Boolean));
      }

      setSelectedOffers((prev) => ({ ...prev, [team]: [] }));
      setScribeChoicePhase(null);
      setActiveQuestion(chosenQuestion);
      setActiveTurnTeam(team);
      setLiveLetters('');
      setNextCharInput('');
      setIsGuessingObject(false);
      setLiveGuessPrefix('');
      setGuessFeedback(null);
      setIsWritingClue(true);
      playClick(soundRef.current);
    },
    [selectedOffers, drawQuestions]
  );

  const appendLetterToLiveClue = useCallback(
    (char: string) => {
      const cleaned = char.toUpperCase().replace(/[^A-Z ]/g, '');
      if (!cleaned) return;
      if (playMode === 'coop') {
        const letterCost = countBudgetLetters(cleaned);
        if (
          letterCost > 0 &&
          coopCommittedLetters + countBudgetLetters(liveLetters) >= coopConfig.budget
        ) {
          playBuzzer(soundRef.current);
          setNextCharInput('');
          return;
        }
        setLiveLetters((prev) => {
          if (letterCost > 0 && coopCommittedLetters + countBudgetLetters(prev) >= coopConfig.budget) {
            return prev;
          }
          return prev + cleaned;
        });
        setNextCharInput('');
        playTick(false, soundRef.current);
        return;
      }
      setLiveLetters((prev) => prev + cleaned);
      setNextCharInput('');
      playTick(false, soundRef.current);
    },
    [playMode, coopCommittedLetters, liveLetters, coopConfig.budget]
  );

  const advanceTurnAfterRow = useCallback(
    (team: TeamSide) => {
      if (playMode === 'coop') {
        const nextRow = sunTurnCount + 1;
        setSunTurnCount(nextRow);
        if (nextRow > coopConfig.rows) {
          setWinnerBanner('unsolved');
          setCoopWins((w) => ({ ...w, unsolved: w.unsolved + 1 }));
          playBuzzer(soundRef.current);
          return;
        }
        setActiveTurnTeam('sun');
        setActiveTeamTab('sun');
        return;
      }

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
    [playMode, sunTurnCount, starTurnCount, coopConfig.rows]
  );

  const finishLiveClue = useCallback(
    (mode: 'freeze' | 'complete') => {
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
      setSoloPeekQuestionOpen(false);

      if (mode === 'freeze') playBuzzer(soundRef.current);
      else playChime(soundRef.current);

      advanceTurnAfterRow(activeTurnTeam);
    },
    [activeTurnTeam, sunTurnCount, starTurnCount, liveLetters, activeQuestion, advanceTurnAfterRow]
  );

  const submitGuessLetter = useCallback(
    (rawChar: string) => {
      const ch = rawChar.toUpperCase().replace(/[^A-Z]/g, '').charAt(0);
      if (!ch || !secretObject || winnerBanner) return;

      const targetNormalized = normalizeObjectLetters(secretObject);
      const currentIdx = liveGuessPrefix.length;
      const expected = targetNormalized[currentIdx];
      const rowNum = activeTurnTeam === 'sun' ? sunTurnCount : starTurnCount;

      if (ch === expected) {
        const nextPrefix = liveGuessPrefix + ch;
        setLiveGuessPrefix(nextPrefix);
        setGuessCharInput('');

        if (nextPrefix.length >= targetNormalized.length) {
          setClues((prev) => [
            ...prev,
            {
              row: rowNum,
              team: activeTurnTeam,
              question: 'Final Object Guess',
              letters: `${secretObject.toUpperCase()}.`,
              status: 'guess-win',
            },
          ]);
          setIsGuessingObject(false);
          setLiveGuessPrefix('');
          setGuessFeedback(null);
          setWinnerBanner(activeTurnTeam);
          if (playMode === 'coop') {
            setCoopWins((w) => ({ ...w, solved: w.solved + 1 }));
          } else {
            setWins((w) => ({ ...w, [activeTurnTeam]: w[activeTurnTeam] + 1 }));
          }
          playChime(soundRef.current);
        } else {
          setGuessFeedback(`👏 "${ch}" is right — spell the next letter!`);
          playChime(soundRef.current);
        }
      } else {
        setClues((prev) => [
          ...prev,
          {
            row: rowNum,
            team: activeTurnTeam,
            question: 'Object Guess (Stopped)',
            letters: liveGuessPrefix,
            wrongLetter: ch,
            status: 'guess-miss',
          },
        ]);
        setIsGuessingObject(false);
        setLiveGuessPrefix('');
        setGuessCharInput('');
        setGuessFeedback(
          playMode === 'coop'
            ? `✋ "${ch}" missed — confirmed letters stay on your Clue Board.`
            : `✋ "${ch}" missed — turn passes to ${activeTurnTeam === 'sun' ? 'Star' : 'Sun'}.`
        );
        playBuzzer(soundRef.current);
        advanceTurnAfterRow(activeTurnTeam);
      }
    },
    [
      playMode,
      secretObject,
      winnerBanner,
      liveGuessPrefix,
      activeTurnTeam,
      sunTurnCount,
      starTurnCount,
      advanceTurnAfterRow,
    ]
  );

  const recordManualGuessOutcome = useCallback(
    (correct: boolean) => {
      const rowNum = activeTurnTeam === 'sun' ? sunTurnCount : starTurnCount;
      setIsGuessingObject(false);
      setLiveGuessPrefix('');
      setGuessFeedback(null);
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
        if (playMode === 'coop') {
          setCoopWins((w) => ({ ...w, solved: w.solved + 1 }));
        } else {
          setWins((w) => ({ ...w, [activeTurnTeam]: w[activeTurnTeam] + 1 }));
        }
        playChime(soundRef.current);
      } else {
        setClues((prev) => [
          ...prev,
          {
            row: rowNum,
            team: activeTurnTeam,
            question: 'Object Guess (Missed)',
            letters: '',
            wrongLetter: '✗',
            status: 'guess-miss',
          },
        ]);
        playBuzzer(soundRef.current);
        advanceTurnAfterRow(activeTurnTeam);
      }
    },
    [playMode, activeTurnTeam, sunTurnCount, starTurnCount, secretObject, advanceTurnAfterRow]
  );

  const applyBonusLetter = useCallback(
    (targetId: string, rawChar: string) => {
      const ch = rawChar.trim().toUpperCase().replace(/[^A-Z]/g, '').charAt(0);
      if (!targetId || !ch) return;
      const currentRow = activeTurnTeam === 'sun' ? sunTurnCount : starTurnCount;
      const key = `${activeTurnTeam}-${currentRow}`;
      setClues((prev) =>
        prev.map((c) => {
          const id = `${c.team}-${c.row}`;
          if (id === targetId) {
            return {
              ...c,
              letters: `${c.letters}${ch}`,
              freeBonusLetters: (c.freeBonusLetters ?? 0) + 1,
            };
          }
          return c;
        })
      );
      setClaimedBonusRows((prev) => ({ ...prev, [key]: true }));
      setBonusTargetId(null);
      setBonusExtraChar('');
      playChime(soundRef.current);
    },
    [activeTurnTeam, sunTurnCount, starTurnCount]
  );

  // Host receives Guest actions (all 11 actions preserved verbatim)
  useEffect(() => {
    if (!sync.isHost) return;
    sync.onAction((from, type, payload) => {
      const data = (payload ?? {}) as Record<string, unknown>;
      const senderSeat = seatsByMemberId[from.id];

      if (type === 'set-seat') {
        const seat = data.seat as InvisibleInkSeat | undefined;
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
          playMode === 'coop'
            ? senderSeat === 'sun-detective' || senderSeat === 'star-detective'
              ? 'sun'
              : null
            : senderSeat === 'sun-detective'
              ? 'sun'
              : senderSeat === 'star-detective'
                ? 'star'
                : null;
        const question = String(data.question ?? '');
        if (team && question) toggleOfferQuestion(team, question);
        return;
      }

      if (type === 'send-offer') {
        const team: TeamSide | null =
          playMode === 'coop'
            ? senderSeat === 'sun-detective' || senderSeat === 'star-detective'
              ? 'sun'
              : null
            : senderSeat === 'sun-detective'
              ? 'sun'
              : senderSeat === 'star-detective'
                ? 'star'
                : null;
        if (
          team &&
          team === activeTurnTeam &&
          selectedOffers[team].length === 2 &&
          !isWritingClue &&
          !winnerBanner &&
          (playMode !== 'coop' || coopLettersRemaining > 0)
        ) {
          setScribeChoicePhase(team);
          playClick(soundRef.current);
        }
        return;
      }

      if (type === 'mulligan') {
        const team: TeamSide | null =
          playMode === 'coop'
            ? senderSeat === 'sun-detective' || senderSeat === 'star-detective'
              ? 'sun'
              : null
            : senderSeat === 'sun-detective'
              ? 'sun'
              : senderSeat === 'star-detective'
                ? 'star'
                : null;
        if (team === 'sun' && !sunMulliganUsed) handleMulligan('sun');
        else if (team === 'star' && !starMulliganUsed) handleMulligan('star');
        return;
      }

      if (type === 'scribe-pick') {
        const team: TeamSide | null =
          playMode === 'coop'
            ? senderSeat === 'sun-scribe' || senderSeat === 'star-scribe'
              ? 'sun'
              : null
            : senderSeat === 'sun-scribe'
              ? 'sun'
              : senderSeat === 'star-scribe'
                ? 'star'
                : null;
        const chosen = String(data.question ?? '');
        if (team && chosen && selectedOffers[team].includes(chosen)) {
          handleScribePickQuestion(team, chosen);
        }
        return;
      }

      if (type === 'append-letter') {
        const isActiveScribe =
          playMode === 'coop'
            ? senderSeat === 'sun-scribe' || senderSeat === 'star-scribe'
            : (activeTurnTeam === 'sun' && senderSeat === 'sun-scribe') ||
              (activeTurnTeam === 'star' && senderSeat === 'star-scribe');
        if (isActiveScribe && isWritingClue) appendLetterToLiveClue(String(data.char ?? ''));
        return;
      }

      if (type === 'undo-letter') {
        const isActiveScribe =
          playMode === 'coop'
            ? senderSeat === 'sun-scribe' || senderSeat === 'star-scribe'
            : (activeTurnTeam === 'sun' && senderSeat === 'sun-scribe') ||
              (activeTurnTeam === 'star' && senderSeat === 'star-scribe');
        if (isActiveScribe && isWritingClue) setLiveLetters((prev) => prev.slice(0, -1));
        return;
      }

      if (type === 'finish-clue') {
        const mode = data.mode === 'complete' ? 'complete' : 'freeze';
        const isOnActiveTeam =
          playMode === 'coop'
            ? Boolean(senderSeat)
            : (activeTurnTeam === 'sun' &&
                (senderSeat === 'sun-scribe' || senderSeat === 'sun-detective')) ||
              (activeTurnTeam === 'star' &&
                (senderSeat === 'star-scribe' || senderSeat === 'star-detective'));
        if (isOnActiveTeam && isWritingClue) finishLiveClue(mode);
        return;
      }

      if (type === 'start-guess') {
        const isActiveDetective =
          playMode === 'coop'
            ? senderSeat === 'sun-detective' || senderSeat === 'star-detective'
            : (activeTurnTeam === 'sun' && senderSeat === 'sun-detective') ||
              (activeTurnTeam === 'star' && senderSeat === 'star-detective');
        if (isActiveDetective && !isWritingClue && !winnerBanner && secretObject) {
          setIsGuessingObject(true);
          setLiveGuessPrefix('');
          setGuessFeedback(null);
          playClick(soundRef.current);
        }
        return;
      }

      if (type === 'guess-letter') {
        const isActiveDetective =
          playMode === 'coop'
            ? senderSeat === 'sun-detective' || senderSeat === 'star-detective'
            : (activeTurnTeam === 'sun' && senderSeat === 'sun-detective') ||
              (activeTurnTeam === 'star' && senderSeat === 'star-detective');
        if (isActiveDetective && isGuessingObject && !winnerBanner) {
          submitGuessLetter(String(data.char ?? ''));
        }
        return;
      }

      if (type === 'apply-bonus-letter') {
        if (senderSeat === 'sun-scribe' || senderSeat === 'star-scribe') {
          applyBonusLetter(String(data.targetId ?? ''), String(data.char ?? ''));
        }
      }
    });
  }, [
    sync,
    playMode,
    coopLettersRemaining,
    seatsByMemberId,
    objectCards.length,
    selectedOffers,
    sunMulliganUsed,
    starMulliganUsed,
    activeTurnTeam,
    isWritingClue,
    isGuessingObject,
    winnerBanner,
    secretObject,
    toggleOfferQuestion,
    handleMulligan,
    handleScribePickQuestion,
    appendLetterToLiveClue,
    finishLiveClue,
    submitGuessLetter,
    applyBonusLetter,
  ]);

  // Host publishes strictly isolated publicState + privateByMemberId
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const publicClues: PublicClueEntry[] = clues.map((c) => ({
      row: c.row,
      team: c.team,
      letters: c.letters,
      wrongLetter: c.wrongLetter,
      freeBonusLetters: c.freeBonusLetters,
      status: c.status,
    }));

    const publicPayload: InvisibleInkPublicState = {
      playMode,
      coopDifficulty,
      coopMaxRows: coopConfig.rows,
      coopLetterBudget: coopConfig.budget,
      coopLettersUsed,
      coopWins,
      activeTurnTeam,
      sunTurnCount,
      starTurnCount,
      clues: publicClues,
      liveLetters,
      isWritingClue,
      isGuessingObject,
      liveGuessPrefix,
      guessFeedback,
      discardedQuestions,
      claimedBonusRows,
      wins,
      winnerBanner,
      revealedSecretObject: winnerBanner ? secretObject || null : null,
      secretLocked: !!secretObject,
      seatsByMemberId,
      scribeChoosingTeam: scribeChoicePhase,
    };

    const getTeamAnswered = (team: TeamSide): TeamAnsweredQuestion[] =>
      clues
        .filter((c) => c.team === team && (c.status === 'freeze' || c.status === 'complete'))
        .map((c) => ({ row: c.row, question: c.question, letters: c.letters }));

    const privateMap: Record<string, InvisibleInkPrivateState | null> = {};
    sync.members.forEach((m) => {
      const seat = seatsByMemberId[m.id];
      if (!seat) {
        privateMap[m.id] = null;
        return;
      }
      if (seat === 'sun-scribe' || seat === 'star-scribe') {
        const team: TeamSide =
          playMode === 'coop' ? 'sun' : seat === 'sun-scribe' ? 'sun' : 'star';
        privateMap[m.id] = {
          role: 'scribe',
          team,
          secretObject,
          objectCardId: currentObjectCard.id,
          objectCardOptions: [...currentObjectCard.objects],
          offeredQuestions: scribeChoicePhase === team ? selectedOffers[team] : [],
          activeQuestion: isWritingClue && activeTurnTeam === team ? activeQuestion : '',
          answeredQuestions: getTeamAnswered(team),
        };
      } else {
        const team: TeamSide =
          playMode === 'coop' ? 'sun' : seat === 'sun-detective' ? 'sun' : 'star';
        privateMap[m.id] = {
          role: 'detective',
          team,
          questionHand: team === 'sun' ? sunHand : starHand,
          selectedOffers: selectedOffers[team],
          mulliganUsed: team === 'sun' ? sunMulliganUsed : starMulliganUsed,
          activeQuestion: isWritingClue && activeTurnTeam === team ? activeQuestion : '',
          answeredQuestions: getTeamAnswered(team),
        };
      }
    });

    sync.publishState(publicPayload, privateMap);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    playMode,
    coopDifficulty,
    coopConfig.rows,
    coopConfig.budget,
    coopLettersUsed,
    coopWins,
    activeTurnTeam,
    sunTurnCount,
    starTurnCount,
    clues,
    liveLetters,
    isWritingClue,
    isGuessingObject,
    liveGuessPrefix,
    guessFeedback,
    discardedQuestions,
    claimedBonusRows,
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

  const startFreshCase = (nextMode?: PlayMode, nextDifficulty?: CoopDifficultyId) => {
    const resolvedMode = nextMode ?? playMode;
    if (nextMode) {
      setPlayMode(nextMode);
      if (nextMode === 'coop') {
        setSeatsByMemberId((prev) => {
          const updated: Record<string, InvisibleInkSeat> = {};
          for (const [id, seat] of Object.entries(prev)) {
            if (seat === 'star-scribe') updated[id] = 'sun-scribe';
            else if (seat === 'star-detective') updated[id] = 'sun-detective';
            else updated[id] = seat;
          }
          return updated;
        });
      }
    }
    if (nextDifficulty) setCoopDifficulty(nextDifficulty);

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
    setIsGuessingObject(false);
    setLiveGuessPrefix('');
    setGuessCharInput('');
    setGuessFeedback(null);
    setActiveTurnTeam('sun');
    setActiveTeamTab('sun');
    setSunTurnCount(1);
    setStarTurnCount(1);
    setClaimedBonusRows({});
    setBonusTargetId(null);
    setWinnerBanner(null);
    setSecretObject('');
    setSoloPeekSecretOpen(false);
    setObjectCardIdx((i) => (i + 1) % objectCards.length);
    setVaultResetKey((k) => k + 1);
    if (resolvedMode === 'coop') playClick(soundEnabled);
    else playChime(soundEnabled);
  };

  const closeCoopAsColdCase = () => {
    if (winnerBanner) return;
    setIsWritingClue(false);
    setIsGuessingObject(false);
    setLiveLetters('');
    setLiveGuessPrefix('');
    setWinnerBanner('unsolved');
    setCoopWins((w) => ({ ...w, unsolved: w.unsolved + 1 }));
    playBuzzer(soundEnabled);
  };

  const unfinishedClues = useMemo(() => clues.filter((c) => c.status === 'freeze'), [clues]);

  const renderCasePadTable = (
    isCoopPad: boolean,
    maxRows: number,
    bonusRows: number[],
    padClues: PublicClueEntry[]
  ) =>
    isCoopPad ? (
      <div className="space-y-1.5">
        {Array.from({ length: maxRows }, (_, i) => i + 1).map((rowNum) => {
          const rowClue = padClues.find((c) => c.row === rowNum);
          const isBonus = bonusRows.includes(rowNum);
          const isClueRow =
            rowClue && (rowClue.status === 'freeze' || rowClue.status === 'complete');
          const rowCost = isClueRow
            ? Math.max(0, countBudgetLetters(rowClue.letters) - (rowClue.freeBonusLetters ?? 0))
            : 0;
          return (
            <div
              key={rowNum}
              className="grid grid-cols-[24px_1fr] items-center gap-2 p-1 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC]"
            >
              <span className="text-center text-xs font-extrabold text-[#525B6E]">{rowNum}</span>
              <div
                className={`px-2.5 py-1.5 rounded-lg border min-h-[32px] flex items-center justify-between gap-2 ${
                  isBonus ? 'bg-[#FFFBEB] border-[#FDE68A]' : 'bg-white border-[#E5DFD3]'
                }`}
              >
                {rowClue ? (
                  <span className="font-mono text-xs font-extrabold tracking-widest">
                    {rowClue.status === 'guess-miss' ? (
                      <>
                        <span className="text-[#047857]">{rowClue.letters}</span>
                        <span className="text-[#BE123C] line-through ml-0.5">
                          {rowClue.wrongLetter || '✗'}
                        </span>
                      </>
                    ) : (
                      <span
                        className={
                          rowClue.status === 'guess-win' ? 'text-[#047857]' : 'text-[#1F2430]'
                        }
                      >
                        {rowClue.letters}
                        {rowClue.status === 'freeze'
                          ? '…'
                          : rowClue.status === 'complete'
                            ? '.'
                            : ''}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-[11px] text-[#6B7280]">—</span>
                )}
                <div className="flex items-center gap-1 shrink-0">
                  {isClueRow && (
                    <span className="px-1.5 py-0.2 rounded bg-[#EEF2FF] text-[#3730A3] text-[10px] font-extrabold tabular-nums">
                      −{rowCost}L
                    </span>
                  )}
                  {isBonus && <span className="text-[10px]">⭐</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    ) : (
      <div className="space-y-1.5">
        <div className="grid grid-cols-[24px_1fr_1fr] gap-2 text-[11px] font-extrabold uppercase px-1">
          <span />
          <span className="text-[#92400E] flex items-center gap-1">
            <Sun className="w-3 h-3" /> Sun
          </span>
          <span className="text-[#3730A3] flex items-center gap-1">
            <Star className="w-3 h-3" /> Star
          </span>
        </div>
        {Array.from({ length: MAX_ROUNDS }, (_, i) => i + 1).map((rowNum) => {
          const sunClue = padClues.find((c) => c.team === 'sun' && c.row === rowNum);
          const starClue = padClues.find((c) => c.team === 'star' && c.row === rowNum);
          const sunBonus = BONUS_LETTER_ROWS.sun.includes(rowNum);
          const starBonus = BONUS_LETTER_ROWS.star.includes(rowNum);
          const renderCell = (clue: PublicClueEntry | undefined, bonus: boolean, tone: 'sun' | 'star') => (
            <div
              className={`px-2 py-1.5 rounded-lg border min-h-[30px] flex items-center justify-between gap-1 ${
                bonus
                  ? tone === 'sun'
                    ? 'bg-[#FFFBEB] border-[#FDE68A]'
                    : 'bg-[#EEF2FF] border-[#C7D2FE]'
                  : 'bg-white border-[#E5DFD3]'
              }`}
            >
              {clue ? (
                <span className="font-mono text-xs font-extrabold tracking-wider break-all leading-tight">
                  {clue.status === 'guess-miss' ? (
                    <>
                      <span className="text-[#047857]">{clue.letters}</span>
                      <span className="text-[#BE123C] line-through ml-0.5">
                        {clue.wrongLetter || '✗'}
                      </span>
                    </>
                  ) : (
                    <span
                      className={clue.status === 'guess-win' ? 'text-[#047857]' : 'text-[#1F2430]'}
                    >
                      {clue.letters}
                      {clue.status === 'freeze' ? '…' : clue.status === 'complete' ? '.' : ''}
                    </span>
                  )}
                </span>
              ) : (
                <span className="text-[11px] text-[#6B7280]">—</span>
              )}
              {bonus && <span className="text-[10px] shrink-0">⭐</span>}
            </div>
          );
          return (
            <div
              key={rowNum}
              className="grid grid-cols-[24px_1fr_1fr] items-center gap-1.5 p-1 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC]"
            >
              <span className="text-center text-xs font-extrabold text-[#525B6E]">{rowNum}</span>
              {renderCell(sunClue, sunBonus, 'sun')}
              {renderCell(starClue, starBonus, 'star')}
            </div>
          );
        })}
      </div>
    );

  // ============================================================================
  // LIVE MULTI-PHONE TABLE MODE (Zero-leak fair-play preserved 100%)
  // ============================================================================
  if (sync.isLiveRoom) {
    const pub = sync.isGuest
      ? sync.publicState
      : ({
          playMode,
          coopDifficulty,
          coopMaxRows: coopConfig.rows,
          coopLetterBudget: coopConfig.budget,
          coopLettersUsed,
          coopWins,
          activeTurnTeam,
          sunTurnCount,
          starTurnCount,
          clues: clues.map((c) => ({
            row: c.row,
            team: c.team,
            letters: c.letters,
            wrongLetter: c.wrongLetter,
            freeBonusLetters: c.freeBonusLetters,
            status: c.status,
          })),
          liveLetters,
          isWritingClue,
          isGuessingObject,
          liveGuessPrefix,
          guessFeedback,
          discardedQuestions,
          claimedBonusRows,
          wins,
          winnerBanner,
          revealedSecretObject: winnerBanner ? secretObject || null : null,
          secretLocked: !!secretObject,
          seatsByMemberId,
          scribeChoosingTeam: scribeChoicePhase,
        } satisfies InvisibleInkPublicState);

    if (!pub) {
      return (
        <GuestSyncCard
          title="Connecting to Case Room…"
          message="Waiting for the Host to share the active case."
        />
      );
    }

    const isLiveCoop = pub.playMode === 'coop';
    const liveCoopConfig = COOP_DIFFICULTIES[pub.coopDifficulty] ?? COOP_DIFFICULTIES.standard;
    const liveMaxRows = isLiveCoop ? pub.coopMaxRows : MAX_ROUNDS;
    const liveBudget = pub.coopLetterBudget;
    const liveRemaining = Math.max(0, liveBudget - pub.coopLettersUsed);
    const liveClueCost = pub.isWritingClue ? countBudgetLetters(pub.liveLetters) : 0;

    const myMemberId = sync.me?.id ?? '';
    const mySeat = pub.seatsByMemberId[myMemberId];
    const myPriv = sync.myPrivate;
    const activeRow = isLiveCoop
      ? pub.sunTurnCount
      : pub.activeTurnTeam === 'sun'
        ? pub.sunTurnCount
        : pub.starTurnCount;
    const bonusKey = `${isLiveCoop ? 'sun' : pub.activeTurnTeam}-${activeRow}`;
    const activeBonusList = isLiveCoop
      ? liveCoopConfig.bonusRows
      : BONUS_LETTER_ROWS[pub.activeTurnTeam];
    const liveBonusAvailable =
      activeBonusList.includes(activeRow) && !pub.claimedBonusRows[bonusKey] && !pub.winnerBanner;
    const liveUnfinishedClues = pub.clues.filter((c) => c.status === 'freeze');
    const amScribe = mySeat === 'sun-scribe' || mySeat === 'star-scribe';
    const amDetective = mySeat === 'sun-detective' || mySeat === 'star-detective';

    const chooseMySeat = (seat: InvisibleInkSeat) => {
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

    const doFinishClue = (mode: 'freeze' | 'complete') => {
      if (sync.isHost) finishLiveClue(mode);
      else sync.sendAction('finish-clue', { mode });
    };

    const doStartGuess = () => {
      if (sync.isHost) {
        setIsGuessingObject(true);
        setLiveGuessPrefix('');
        setGuessFeedback(null);
        playClick(soundEnabled);
      } else {
        sync.sendAction('start-guess');
      }
    };

    const doGuessLetter = (ch: string) => {
      if (sync.isHost) submitGuessLetter(ch);
      else {
        sync.sendAction('guess-letter', { char: ch });
        setGuessCharInput('');
      }
    };

    const canIWriteLetters =
      pub.isWritingClue &&
      (isLiveCoop
        ? amScribe
        : (pub.activeTurnTeam === 'sun' && mySeat === 'sun-scribe') ||
          (pub.activeTurnTeam === 'star' && mySeat === 'star-scribe'));

    const canICallFreeze =
      pub.isWritingClue &&
      (isLiveCoop
        ? Boolean(mySeat)
        : (pub.activeTurnTeam === 'sun' &&
            (mySeat === 'sun-detective' || mySeat === 'sun-scribe')) ||
          (pub.activeTurnTeam === 'star' &&
            (mySeat === 'star-detective' || mySeat === 'star-scribe')));

    const canIGuessObject =
      !pub.isWritingClue &&
      !pub.winnerBanner &&
      pub.secretLocked &&
      (isLiveCoop
        ? amDetective
        : (pub.activeTurnTeam === 'sun' && mySeat === 'sun-detective') ||
          (pub.activeTurnTeam === 'star' && mySeat === 'star-detective'));

    const liveRowsUsed = pub.winnerBanner
      ? Math.min(liveMaxRows, pub.clues.length || activeRow)
      : Math.min(liveMaxRows, activeRow);
    const liveCoopRank =
      isLiveCoop && pub.winnerBanner
        ? getCoopCaseRank(
            pub.winnerBanner !== 'unsolved',
            liveRowsUsed,
            liveMaxRows,
            liveRemaining,
            liveBudget
          )
        : null;

    return (
      <div className="space-y-3">
        <CompactScoreStrip
          left={`Row ${Math.min(liveMaxRows, activeRow)}/${liveMaxRows}`}
          items={
            isLiveCoop
              ? [
                  {
                    label: 'Ink',
                    value: `${liveRemaining}/${liveBudget}`,
                    tone: liveRemaining <= 5 ? 'coral' : 'cobalt',
                  },
                  { label: 'Solved', value: pub.coopWins.solved, tone: 'emerald' },
                ]
              : [
                  {
                    label: 'Sun',
                    value: pub.wins.sun,
                    dotColor: '#D97706',
                    highlight: pub.activeTurnTeam === 'sun',
                  },
                  {
                    label: 'Star',
                    value: pub.wins.star,
                    dotColor: '#4F46E5',
                    highlight: pub.activeTurnTeam === 'star',
                  },
                ]
          }
          right={
            <span className="text-[11px] font-extrabold text-[#3730A3]">
              {pub.secretLocked ? '🔒 Locked' : '⏳ Pick Word'}
            </span>
          }
        />

        {sync.isHost && (
          <OptionsDisclosure
            summary={[
              isLiveCoop ? `Co-op · ${liveCoopConfig.shortLabel}` : 'Sun vs Star',
              'New Case',
            ]}
          >
            <ChoicePills
              label="Mode"
              size="sm"
              options={[
                { value: 'teams' as PlayMode, label: 'Sun vs Star' },
                { value: 'coop' as PlayMode, label: 'Co-op Letter-Budget' },
              ]}
              value={pub.playMode}
              onChange={(m) => startFreshCase(m)}
              accentColor="#3730A3"
            />
            {isLiveCoop && (
              <ChoicePills
                label="Difficulty"
                size="sm"
                options={(Object.keys(COOP_DIFFICULTIES) as CoopDifficultyId[]).map((id) => ({
                  value: id,
                  label: COOP_DIFFICULTIES[id].shortLabel,
                }))}
                value={pub.coopDifficulty}
                onChange={(d) => startFreshCase('coop', d)}
              />
            )}
            <ConfirmButton
              label="New Case"
              confirmLabel="Confirm New Case?"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onConfirm={() => startFreshCase()}
            />
          </OptionsDisclosure>
        )}

        {/* Seat Selector */}
        <CollapsiblePanel
          title="Your Seat"
          badge={
            mySeat
              ? isLiveCoop
                ? amScribe
                  ? 'Club Scribe'
                  : 'Detective'
                : SEAT_OPTIONS.find((s) => s.id === mySeat)?.label
              : 'Choose'
          }
          icon={<Users className="w-4 h-4" />}
          defaultOpen={!mySeat}
        >
          <p className="text-xs font-semibold text-[#525B6E] mb-2">
            Scribe writes 1 letter at a time until your team yells FREEZE!
          </p>
          {isLiveCoop ? (
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'sun-scribe' as InvisibleInkSeat, label: '🖋️ Club Scribe' },
                  { id: 'sun-detective' as InvisibleInkSeat, label: '🔎 Detective' },
                ] as const
              ).map((seat) => {
                const isMine = seat.id === 'sun-scribe' ? amScribe : amDetective;
                return (
                  <button
                    key={seat.id}
                    type="button"
                    onClick={() => chooseMySeat(seat.id)}
                    className={`p-3 rounded-xl border-2 text-left text-xs font-extrabold transition ${
                      isMine
                        ? 'bg-[#3730A3] text-white border-[#312E81]'
                        : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8]'
                    }`}
                  >
                    {seat.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {SEAT_OPTIONS.map((seat) => {
                const isMine = mySeat === seat.id;
                const isSun = seat.team === 'sun';
                return (
                  <button
                    key={seat.id}
                    type="button"
                    onClick={() => chooseMySeat(seat.id)}
                    className={`p-2.5 rounded-xl border-2 text-left text-xs font-extrabold transition ${
                      isMine
                        ? isSun
                          ? 'bg-[#B45309] text-white border-[#92400E]'
                          : 'bg-[#3730A3] text-white border-[#312E81]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                    }`}
                  >
                    {seat.label}
                  </button>
                );
              })}
            </div>
          )}
        </CollapsiblePanel>

        {/* Bonus Row Banner */}
        {liveBonusAvailable && (
          <InlineTip
            tone="warm"
            icon={<Sparkles className="w-4 h-4" />}
            action={
              (sync.isHost || amScribe) && liveUnfinishedClues.length > 0 ? (
                <PrimaryButton
                  size="sm"
                  tone="amber"
                  onClick={() => {
                    setBonusTargetId(`${liveUnfinishedClues[0].team}-${liveUnfinishedClues[0].row}`);
                    playClick(soundEnabled);
                  }}
                >
                  +1 Letter
                </PrimaryButton>
              ) : undefined
            }
          >
            Row {activeRow} Bonus Letter active!
          </InlineTip>
        )}

        {(sync.isHost || amScribe) && bonusTargetId && (
          <StageCard title="Add Bonus Letter" padding="compact">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bonusTargetId}
                onChange={(e) => setBonusTargetId(e.target.value)}
                className="flex-1 min-w-[140px] px-2.5 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
              >
                {liveUnfinishedClues.map((c) => (
                  <option key={`${c.team}-${c.row}`} value={`${c.team}-${c.row}`}>
                    {c.team === 'sun' ? 'Sun' : 'Star'} R{c.row}: {c.letters}…
                  </option>
                ))}
              </select>
              <input
                type="text"
                maxLength={1}
                value={bonusExtraChar}
                onChange={(e) => setBonusExtraChar(e.target.value.toUpperCase())}
                placeholder="A"
                className="w-14 px-2.5 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-extrabold text-center uppercase"
              />
              <PrimaryButton
                size="sm"
                tone="emerald"
                disabled={!bonusExtraChar.trim()}
                onClick={() => {
                  if (sync.isHost) applyBonusLetter(bonusTargetId, bonusExtraChar);
                  else {
                    sync.sendAction('apply-bonus-letter', {
                      targetId: bonusTargetId,
                      char: bonusExtraChar,
                    });
                    setBonusTargetId(null);
                    setBonusExtraChar('');
                  }
                }}
              >
                Add
              </PrimaryButton>
              <SecondaryButton size="sm" onClick={() => setBonusTargetId(null)}>
                Cancel
              </SecondaryButton>
            </div>
          </StageCard>
        )}

        {/* Victory / Cold Case Banner */}
        {pub.winnerBanner && (
          <RoundEndCard
            eyebrow={isLiveCoop && liveCoopRank ? liveCoopRank.badge : 'Case Closed'}
            title={
              isLiveCoop && liveCoopRank
                ? liveCoopRank.title
                : pub.winnerBanner === 'sun'
                  ? 'Sun Team Cracked the Case!'
                  : pub.winnerBanner === 'star'
                    ? 'Star Team Cracked the Case!'
                    : 'Case Unsolved'
            }
            detail={
              pub.revealedSecretObject ? `Secret Object: ${pub.revealedSecretObject.toUpperCase()}` : undefined
            }
            tone={pub.winnerBanner === 'unsolved' ? 'neutral' : 'emerald'}
            icon={<Trophy className="w-5 h-5" />}
            primaryAction={
              sync.isHost
                ? {
                    label: 'New Case',
                    onClick: () => startFreshCase(),
                  }
                : undefined
            }
            waitingMessage={!sync.isHost ? 'Waiting for Host to start a new case…' : undefined}
          >
            {sync.isHost && pub.winnerBanner !== 'unsolved' && players.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {players.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      awardPoints(p.id, 1, 'Invisible Ink Win');
                      playChime(soundEnabled);
                    }}
                    className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#065F46] border border-[#A7F3D0]"
                  >
                    +1 {p.name}
                  </button>
                ))}
              </div>
            )}
          </RoundEndCard>
        )}

        {/* Live Writing / Guessing Active Stage */}
        {pub.isWritingClue && (
          <StageCard
            title="Live Clue Board"
            eyebrow={isLiveCoop ? `−${liveClueCost} Ink · ${liveRemaining} Ink left` : undefined}
            accentColor="#3730A3"
            padding="compact"
          >
            <div className="space-y-3">
              <div className="whiteboard-frame rounded-xl p-4 min-h-[72px] flex flex-wrap items-center justify-center gap-1.5">
                {pub.liveLetters.length === 0 ? (
                  <span className="text-xs font-semibold text-[#525B6E]">
                    {canIWriteLetters ? 'Type 1 letter at a time…' : 'Waiting for Scribe…'}
                  </span>
                ) : (
                  pub.liveLetters.split('').map((ch, idx) => (
                    <span
                      key={idx}
                      className="w-9 h-10 rounded-lg bg-[#FAF7F2] border-2 border-[#3730A3] flex items-center justify-center font-display text-xl font-extrabold text-[#1F2430]"
                    >
                      {ch === ' ' ? '␣' : ch}
                    </span>
                  ))
                )}
              </div>

              {canIWriteLetters && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    disabled={isLiveCoop && liveRemaining <= 0}
                    value={nextCharInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.length > 0) doAppendLetter(val.slice(-1));
                    }}
                    placeholder="Next letter…"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                  />
                  <SecondaryButton size="sm" onClick={() => doAppendLetter(' ')}>
                    Space
                  </SecondaryButton>
                  <SecondaryButton size="sm" onClick={doUndoLetter}>
                    Undo
                  </SecondaryButton>
                </div>
              )}

              {canICallFreeze && (
                <div className="grid grid-cols-2 gap-2">
                  <PrimaryButton
                    fullWidth
                    tone="coral"
                    icon={<Hand className="w-4 h-4" />}
                    onClick={() => doFinishClue('freeze')}
                  >
                    FREEZE!
                  </PrimaryButton>
                  {canIWriteLetters && (
                    <PrimaryButton
                      fullWidth
                      tone="emerald"
                      icon={<Check className="w-4 h-4" />}
                      onClick={() => doFinishClue('complete')}
                    >
                      Finish (.)
                    </PrimaryButton>
                  )}
                </div>
              )}
            </div>
          </StageCard>
        )}

        {pub.isGuessingObject && (
          <StageCard
            title="Spelling Secret Object"
            hint="Spell 1 letter at a time — spaces & hyphens are skipped automatically."
            accentColor="#047857"
            padding="compact"
          >
            <div className="space-y-3">
              <div className="whiteboard-frame rounded-xl p-4 min-h-[60px] flex flex-wrap items-center justify-center gap-1.5">
                {pub.liveGuessPrefix.length === 0 ? (
                  <span className="text-xs font-semibold text-[#525B6E]">Spell 1st letter…</span>
                ) : (
                  pub.liveGuessPrefix.split('').map((ch, idx) => (
                    <span
                      key={idx}
                      className="w-9 h-10 rounded-lg bg-[#ECFDF5] border-2 border-[#047857] flex items-center justify-center font-display text-xl font-extrabold text-[#065F46]"
                    >
                      {ch}
                    </span>
                  ))
                )}
              </div>
              {(canIGuessObject || sync.isHost) && (
                <input
                  type="text"
                  value={guessCharInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.length > 0) doGuessLetter(val.slice(-1));
                  }}
                  placeholder="Type next guess letter…"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#047857]"
                />
              )}
            </div>
          </StageCard>
        )}

        {pub.guessFeedback && !pub.isWritingClue && (
          <InlineTip tone="warm">{pub.guessFeedback}</InlineTip>
        )}

        {/* Private Role Panel (Scribe or Detective) */}
        {mySeat && myPriv && (
          myPriv.role === 'scribe' ? (
            <StageCard
              eyebrow="Scribe Eyes Only"
              title={myPriv.secretObject || `Pick Secret Object (Card #${myPriv.objectCardId})`}
              accentColor="#3730A3"
              padding="compact"
            >
              <div className="space-y-3">
                {!myPriv.secretObject && (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {myPriv.objectCardOptions.map((obj) => (
                        <button
                          key={obj}
                          type="button"
                          onClick={() => doLockObject(obj)}
                          className="min-h-[52px] py-2 px-2 rounded-xl font-display font-bold text-sm leading-tight flex items-center justify-center text-center bg-[#FAF7F2] text-[#1F2430] border-2 border-[#D3C9B8] hover:border-[#4F46E5]"
                        >
                          {obj}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customObjectInput}
                        onChange={(e) => setCustomObjectInput(e.target.value)}
                        placeholder="Custom object…"
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold"
                      />
                      <PrimaryButton
                        size="sm"
                        tone="plum"
                        onClick={() => doLockObject(customObjectInput)}
                      >
                        Lock
                      </PrimaryButton>
                      <SecondaryButton
                        size="sm"
                        icon={<Shuffle className="w-3.5 h-3.5" />}
                        onClick={doNewObjectCard}
                      >
                        New
                      </SecondaryButton>
                    </div>
                  </>
                )}

                {myPriv.offeredQuestions.length === 2 && (
                  <div className="space-y-2">
                    <p className="text-xs font-extrabold uppercase text-[#3730A3]">
                      Pick 1 Question to Answer:
                    </p>
                    {myPriv.offeredQuestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => doScribePick(myPriv.team, q)}
                        className="w-full text-left p-3 rounded-xl bg-white border-2 border-[#4F46E5] text-sm font-bold text-[#1F2430] hover:bg-[#EEF2FF]"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}

                {myPriv.activeQuestion && (
                  <InlineTip tone="info">Answering: {myPriv.activeQuestion}</InlineTip>
                )}
              </div>
            </StageCard>
          ) : (
            <StageCard
              title={`Pick 2 Questions (${myPriv.selectedOffers.length}/2)`}
              accentColor={myPriv.team === 'sun' ? '#B45309' : '#3730A3'}
              padding="compact"
              headerAction={
                <SecondaryButton
                  size="sm"
                  disabled={myPriv.mulliganUsed}
                  icon={<RefreshCw className="w-3 h-3" />}
                  onClick={() => doMulligan(myPriv.team)}
                >
                  {myPriv.mulliganUsed ? 'Swapped' : 'Swap 7'}
                </SecondaryButton>
              }
              footer={
                <>
                  <PrimaryButton
                    className="flex-1"
                    tone={myPriv.team === 'sun' && !isLiveCoop ? 'amber' : 'plum'}
                    disabled={
                      myPriv.selectedOffers.length !== 2 ||
                      pub.scribeChoosingTeam === myPriv.team ||
                      pub.activeTurnTeam !== myPriv.team ||
                      pub.isWritingClue ||
                      !!pub.winnerBanner ||
                      (isLiveCoop && liveRemaining <= 0)
                    }
                    icon={<Send className="w-4 h-4" />}
                    onClick={() => doSendOffer(myPriv.team)}
                  >
                    {pub.scribeChoosingTeam === myPriv.team ? 'Waiting for Scribe…' : 'Offer 2 to Scribe'}
                  </PrimaryButton>
                  {(canIGuessObject || (sync.isHost && pub.secretLocked)) && !pub.isGuessingObject && (
                    <SecondaryButton icon={<Search className="w-4 h-4" />} onClick={doStartGuess}>
                      Guess
                    </SecondaryButton>
                  )}
                </>
              }
            >
              <div className="space-y-1.5">
                {myPriv.activeQuestion && (
                  <InlineTip tone="success">Scribe chose: {myPriv.activeQuestion}</InlineTip>
                )}
                {myPriv.questionHand.map((q) => {
                  const selected = myPriv.selectedOffers.includes(q);
                  return (
                    <button
                      key={q}
                      type="button"
                      onClick={() => doToggleOffer(myPriv.team, q)}
                      className={`w-full text-left px-3 py-2 rounded-xl border-2 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 ${
                        selected
                          ? 'bg-[#EEF2FF] border-[#4F46E5] text-[#3730A3]'
                          : 'bg-white border-[#E5DFD3] text-[#1F2430]'
                      }`}
                    >
                      <span>{q}</span>
                      {selected && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </StageCard>
          )
        )}

        {/* Clue Board & History Collapsible */}
        {(pub.clues.length > 0 || pub.discardedQuestions.length > 0) && (
          <CollapsiblePanel
            title="Clue Board & History"
            badge={`${pub.clues.length} logged`}
            icon={<BookOpen className="w-4 h-4" />}
            defaultOpen={pub.clues.length > 0}
          >
            <div className="space-y-3">
              {renderCasePadTable(isLiveCoop, liveMaxRows, liveCoopConfig.bonusRows, pub.clues)}
              {pub.discardedQuestions.length > 0 && (
                <div className="pt-2 border-t border-[#E5DFD3] space-y-1">
                  <p className="text-[11px] font-extrabold uppercase text-[#525B6E]">
                    Discarded Questions
                  </p>
                  {pub.discardedQuestions.slice(0, 6).map((item, idx) => (
                    <div key={idx} className="text-xs text-[#525B6E]">
                      <strong>{item.team === 'sun' ? 'Sun' : 'Star'}:</strong> {item.question}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CollapsiblePanel>
        )}
      </div>
    );
  }

  // ============================================================================
  // SOLO MODE — STRICT 4-STEP WIZARD
  // 1. Lock Secret Object → 2. Pick 2 Questions → 3. Scribe Writes & FREEZE! → 4. Guess
  // ============================================================================
  const isCoop = playMode === 'coop';
  const soloMaxRows = isCoop ? coopConfig.rows : MAX_ROUNDS;
  const currentRowForActiveTeam = isCoop
    ? sunTurnCount
    : activeTurnTeam === 'sun'
      ? sunTurnCount
      : starTurnCount;
  const bonusKey = `${isCoop ? 'sun' : activeTurnTeam}-${currentRowForActiveTeam}`;
  const soloBonusRows = isCoop ? coopConfig.bonusRows : BONUS_LETTER_ROWS[activeTurnTeam];
  const isBonusRowAvailable =
    soloBonusRows.includes(currentRowForActiveTeam) &&
    !claimedBonusRows[bonusKey] &&
    !winnerBanner;

  const effectiveTab: TeamSide = isCoop ? 'sun' : activeTeamTab;
  const activeHand = effectiveTab === 'sun' ? sunHand : starHand;
  const activeOfferList = selectedOffers[effectiveTab];
  const mulliganUsed = effectiveTab === 'sun' ? sunMulliganUsed : starMulliganUsed;
  const activeTabAnswered = clues.filter(
    (c) => c.team === effectiveTab && (c.status === 'freeze' || c.status === 'complete')
  );

  const soloRowsUsed = winnerBanner
    ? Math.min(soloMaxRows, clues.length || currentRowForActiveTeam)
    : Math.min(soloMaxRows, currentRowForActiveTeam);
  const soloCoopRank =
    isCoop && winnerBanner
      ? getCoopCaseRank(
          winnerBanner !== 'unsolved',
          soloRowsUsed,
          soloMaxRows,
          coopLettersRemaining,
          coopConfig.budget
        )
      : null;

  const soloWizardStep = !secretObject
    ? 0
    : isGuessingObject
      ? 3
      : scribeChoicePhase !== null || isWritingClue
        ? 2
        : 1;

  const lockSoloObject = (obj: string) => {
    const cleaned = obj.trim();
    if (!cleaned) return;
    setSecretObject(cleaned);
    setCustomObjectInput('');
    setVaultResetKey((k) => k + 1);
    playChime(soundEnabled);
  };

  return (
    <div className="space-y-3">
      {/* Compact Score Strip */}
      <CompactScoreStrip
        left={`Row ${Math.min(soloMaxRows, currentRowForActiveTeam)}/${soloMaxRows}`}
        items={
          isCoop
            ? [
                {
                  label: 'Ink Left',
                  value: `${coopLettersRemaining}/${coopConfig.budget}`,
                  tone: coopLettersRemaining <= 5 ? 'coral' : 'cobalt',
                },
                { label: 'Solved', value: coopWins.solved, tone: 'emerald' },
              ]
            : [
                {
                  label: 'Sun',
                  value: wins.sun,
                  dotColor: '#D97706',
                  highlight: activeTurnTeam === 'sun',
                },
                {
                  label: 'Star',
                  value: wins.star,
                  dotColor: '#4F46E5',
                  highlight: activeTurnTeam === 'star',
                },
              ]
        }
      />

      {/* 4-Step Wizard Bar */}
      <GameStepBar
        steps={WIZARD_STEPS}
        currentStep={soloWizardStep}
        onBack={
          soloWizardStep === 3
            ? () => {
                setIsGuessingObject(false);
                setLiveGuessPrefix('');
              }
            : soloWizardStep === 2 && scribeChoicePhase !== null && !isWritingClue
              ? () => setScribeChoicePhase(null)
              : undefined
        }
        accentColor={game.accentColor}
      />

      {/* Progressive Disclosure Options */}
      <OptionsDisclosure
        summary={[
          isCoop ? `Co-op · ${coopConfig.shortLabel}` : 'Sun vs Star',
          'New Case',
        ]}
      >
        <ChoicePills
          label="Mode"
          size="sm"
          options={[
            { value: 'teams' as PlayMode, label: 'Sun vs Star' },
            { value: 'coop' as PlayMode, label: 'Co-op Letter-Budget' },
          ]}
          value={playMode}
          onChange={(m) => startFreshCase(m)}
          accentColor="#3730A3"
        />

        {isCoop && (
          <ChoicePills
            label="Co-op Difficulty"
            size="sm"
            options={(Object.keys(COOP_DIFFICULTIES) as CoopDifficultyId[]).map((id) => ({
              value: id,
              label: COOP_DIFFICULTIES[id].shortLabel,
            }))}
            value={coopDifficulty}
            onChange={(d) => startFreshCase('coop', d)}
          />
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          {secretObject && (
            <SecondaryButton
              size="sm"
              disabled={mulliganUsed}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => handleMulligan(effectiveTab)}
            >
              {mulliganUsed ? 'Swap 7 Used' : 'Swap All 7 (1×)'}
            </SecondaryButton>
          )}
          {secretObject && (
            <SecondaryButton
              size="sm"
              icon={<Eye className="w-3.5 h-3.5" />}
              onClick={() => setSoloPeekSecretOpen((v) => !v)}
            >
              {soloPeekSecretOpen ? 'Hide Scribe Peek' : 'Scribe: Peek Object'}
            </SecondaryButton>
          )}
          <ConfirmButton
            label="New Case"
            confirmLabel="Confirm New Case?"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onConfirm={() => startFreshCase()}
          />
        </div>
      </OptionsDisclosure>

      {/* Optional On-Demand Scribe Re-Peek */}
      {secretObject && soloPeekSecretOpen && (
        <PassPhoneCard
          mode="hold"
          playerName="Scribes"
          markerColorId="indigo"
          title="Scribe Re-Peek"
          hint="Hold to verify the locked Secret Object."
          revealLabel="Hold to Peek Object"
          resetKey={`repeek-${vaultResetKey}`}
        >
          <div className="text-center py-2">
            <div className="font-display text-3xl font-extrabold text-[#1F2430]">
              {secretObject}
            </div>
          </div>
        </PassPhoneCard>
      )}

      {/* Victory / Cold Case Card */}
      {winnerBanner && (
        <RoundEndCard
          eyebrow={isCoop && soloCoopRank ? soloCoopRank.badge : 'Case Closed'}
          title={
            isCoop && soloCoopRank
              ? soloCoopRank.title
              : winnerBanner === 'sun'
                ? 'Sun Team Cracked the Case!'
                : winnerBanner === 'star'
                  ? 'Star Team Cracked the Case!'
                  : 'All 8 Rows Filled — Unsolved'
          }
          detail={
            secretObject
              ? `Secret Object: ${secretObject.toUpperCase()}${
                  isCoop && soloCoopRank ? ` · ${soloCoopRank.subtitle}` : ''
                }`
              : undefined
          }
          tone={winnerBanner === 'unsolved' ? 'neutral' : 'emerald'}
          icon={<Trophy className="w-5 h-5" />}
          primaryAction={{
            label: isCoop ? 'Next Co-op Case' : 'Start New Case',
            onClick: () => startFreshCase(),
            icon: <RotateCcw className="w-4 h-4" />,
          }}
        >
          {winnerBanner !== 'unsolved' && players.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {isCoop && (
                <button
                  type="button"
                  onClick={() => {
                    players.forEach((p) => awardPoints(p.id, 1, 'Invisible Ink Co-op Solved'));
                    playChime(soundEnabled);
                  }}
                  className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-[#047857] text-white"
                >
                  +1 All
                </button>
              )}
              {players.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    awardPoints(p.id, 1, `Invisible Ink Win`);
                    playChime(soundEnabled);
                  }}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#065F46] border border-[#A7F3D0]"
                >
                  +1 {p.name}
                </button>
              ))}
            </div>
          )}
        </RoundEndCard>
      )}

      {/* ==================== STEP 1: LOCK SECRET OBJECT ==================== */}
      {!secretObject && !winnerBanner && (
        <PassPhoneCard
          mode="tap"
          playerName={isCoop ? 'Club Scribe' : 'Scribes'}
          markerColorId="indigo"
          title={isCoop ? 'Club Scribe: Lock Secret Object' : 'Scribes: Lock Secret Object'}
          hint="Scribe writes 1 letter at a time until your team yells FREEZE!"
          revealLabel="Reveal 6-Word Card"
          doneLabel="Hide Card"
          resetKey={vaultResetKey}
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase text-[#3730A3]">
                Card #{currentObjectCard.id} — Tap 1 to Lock
              </span>
              <div className="flex items-center gap-1.5">
                <SecondaryButton
                  size="sm"
                  variant="warm"
                  icon={<Sparkles className="w-3.5 h-3.5" />}
                  onClick={() => {
                    const rand =
                      ALL_INVISIBLE_INK_OBJECTS[
                        Math.floor(Math.random() * ALL_INVISIBLE_INK_OBJECTS.length)
                      ];
                    lockSoloObject(rand);
                  }}
                >
                  Surprise Pick
                </SecondaryButton>
                <SecondaryButton
                  size="sm"
                  icon={<Shuffle className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setObjectCardIdx((i) => (i + 1) % objectCards.length);
                    playClick(soundEnabled);
                  }}
                >
                  New 6
                </SecondaryButton>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {currentObjectCard.objects.map((obj) => (
                <button
                  key={obj}
                  type="button"
                  onClick={() => lockSoloObject(obj)}
                  className="min-h-[52px] py-2 px-2.5 rounded-xl font-display font-bold text-sm leading-tight flex items-center justify-center text-center bg-[#FAF7F2] text-[#1F2430] border-2 border-[#D3C9B8] hover:border-[#4F46E5] hover:bg-[#EEF2FF] transition"
                >
                  {obj}
                </button>
              ))}
            </div>

            <div className="flex gap-2 pt-2 border-t border-[#E5DFD3]">
              <input
                type="text"
                value={customObjectInput}
                onChange={(e) => setCustomObjectInput(e.target.value)}
                placeholder="Or type custom object…"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
              <PrimaryButton
                size="sm"
                tone="plum"
                disabled={!customObjectInput.trim()}
                onClick={() => lockSoloObject(customObjectInput)}
              >
                Lock
              </PrimaryButton>
            </div>
          </div>
        </PassPhoneCard>
      )}

      {/* ==================== STEP 2: PICK 2 QUESTIONS ==================== */}
      {secretObject && !winnerBanner && soloWizardStep === 1 && (
        <div className="space-y-3">
          {guessFeedback && <InlineTip tone="warm">{guessFeedback}</InlineTip>}

          {isBonusRowAvailable && (
            <InlineTip
              tone="warm"
              icon={<Sparkles className="w-4 h-4" />}
              action={
                unfinishedClues.length > 0 ? (
                  <PrimaryButton
                    size="sm"
                    tone="amber"
                    onClick={() => {
                      setBonusTargetId(`${unfinishedClues[0].team}-${unfinishedClues[0].row}`);
                      playClick(soundEnabled);
                    }}
                  >
                    +1 Bonus Letter
                  </PrimaryButton>
                ) : (
                  <SecondaryButton
                    size="sm"
                    onClick={() => setClaimedBonusRows((prev) => ({ ...prev, [bonusKey]: true }))}
                  >
                    Dismiss
                  </SecondaryButton>
                )
              }
            >
              Row {currentRowForActiveTeam} Bonus Letter active!
            </InlineTip>
          )}

          {bonusTargetId && (
            <StageCard title="Add 1 Bonus Letter" padding="compact">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={bonusTargetId}
                  onChange={(e) => setBonusTargetId(e.target.value)}
                  className="flex-1 min-w-[140px] px-2.5 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
                >
                  {unfinishedClues.map((c) => (
                    <option key={`${c.team}-${c.row}`} value={`${c.team}-${c.row}`}>
                      {c.team === 'sun' ? 'Sun' : 'Star'} R{c.row}: {c.letters}…
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={1}
                  value={bonusExtraChar}
                  onChange={(e) => setBonusExtraChar(e.target.value.toUpperCase())}
                  placeholder="A"
                  className="w-14 px-2.5 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-extrabold text-center uppercase"
                />
                <PrimaryButton
                  size="sm"
                  tone="emerald"
                  disabled={!bonusExtraChar.trim()}
                  onClick={() => applyBonusLetter(bonusTargetId, bonusExtraChar)}
                >
                  Add
                </PrimaryButton>
                <SecondaryButton size="sm" onClick={() => setBonusTargetId(null)}>
                  Cancel
                </SecondaryButton>
              </div>
            </StageCard>
          )}

          <StageCard
            eyebrow={
              isCoop
                ? `Detective Club · Row ${Math.min(soloMaxRows, currentRowForActiveTeam)}`
                : `${effectiveTab === 'sun' ? '☀️ Sun' : '⭐ Star'} Team Turn · Row ${Math.min(MAX_ROUNDS, currentRowForActiveTeam)}`
            }
            title={`Pick 2 Questions (${activeOfferList.length}/2)`}
            accentColor={effectiveTab === 'sun' && !isCoop ? '#B45309' : '#3730A3'}
            padding="compact"
            headerAction={
              !isCoop ? (
                <ChoicePills
                  size="sm"
                  options={[
                    { value: 'sun' as TeamSide, label: '☀️ Sun' },
                    { value: 'star' as TeamSide, label: '⭐ Star' },
                  ]}
                  value={activeTeamTab}
                  onChange={(t) => {
                    setActiveTeamTab(t);
                    playClick(soundEnabled);
                  }}
                />
              ) : undefined
            }
            footer={
              <>
                <PrimaryButton
                  className="flex-1"
                  size="lg"
                  tone={effectiveTab === 'sun' && !isCoop ? 'amber' : 'plum'}
                  disabled={activeOfferList.length !== 2 || (isCoop && coopLettersRemaining <= 0)}
                  icon={<Send className="w-4 h-4" />}
                  onClick={() => {
                    setScribeChoicePhase(effectiveTab);
                    playClick(soundEnabled);
                  }}
                >
                  {isCoop && coopLettersRemaining <= 0
                    ? '0 Letters Left — Guess Object'
                    : 'Offer 2 to Scribe'}
                </PrimaryButton>
                <SecondaryButton
                  size="lg"
                  icon={<Search className="w-4 h-4" />}
                  onClick={() => {
                    setIsGuessingObject(true);
                    setLiveGuessPrefix('');
                    setGuessFeedback(null);
                    playClick(soundEnabled);
                  }}
                >
                  Guess Object
                </SecondaryButton>
              </>
            }
          >
            <div className="space-y-1.5">
              {activeHand.map((q) => {
                const selected = activeOfferList.includes(q);
                return (
                  <button
                    key={q}
                    type="button"
                    onClick={() => toggleOfferQuestion(effectiveTab, q)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border-2 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition ${
                      selected
                        ? effectiveTab === 'sun' && !isCoop
                          ? 'bg-[#FFFBEB] border-[#B45309] text-[#92400E]'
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
          </StageCard>
        </div>
      )}

      {/* ==================== STEP 3: SCRIBE PICKS 1 & WRITES + FREEZE! ==================== */}
      {secretObject && !winnerBanner && soloWizardStep === 2 && (
        scribeChoicePhase !== null && !isWritingClue ? (
          <StageCard
            eyebrow={
              isCoop
                ? 'Club Scribe'
                : scribeChoicePhase === 'sun'
                  ? '☀️ Sun Scribe'
                  : '⭐ Star Scribe'
            }
            title="Pick 1 of 2 Questions to Answer"
            hint="The other question is discarded publicly."
            accentColor="#4F46E5"
            padding="compact"
          >
            <div className="space-y-2.5">
              {selectedOffers[scribeChoicePhase].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleScribePickQuestion(scribeChoicePhase, q)}
                  className="w-full text-left p-4 rounded-xl bg-white border-2 border-[#D3C9B8] hover:border-[#4F46E5] hover:bg-[#EEF2FF] transition"
                >
                  <p className="font-display font-bold text-base text-[#1F2430]">{q}</p>
                  <span className="mt-1 inline-block text-xs font-bold text-[#3730A3]">
                    Answer &amp; write clue →
                  </span>
                </button>
              ))}
            </div>
          </StageCard>
        ) : (
          <StageCard
            eyebrow={
              isCoop
                ? `−${coopLiveLettersCost} Ink · ${coopLettersRemaining} Ink left`
                : `${activeTurnTeam === 'sun' ? '☀️ Sun' : '⭐ Star'} Scribe Writing`
            }
            title="Write Clue Letter-by-Letter"
            hint="Scribe writes 1 letter at a time until teammates yell FREEZE! Chosen question stays secret from rivals."
            accentColor="#3730A3"
            padding="compact"
            headerAction={
              activeQuestion ? (
                <button
                  type="button"
                  onPointerDown={() => setSoloPeekQuestionOpen(true)}
                  onPointerUp={() => setSoloPeekQuestionOpen(false)}
                  onPointerLeave={() => setSoloPeekQuestionOpen(false)}
                  onPointerCancel={() => setSoloPeekQuestionOpen(false)}
                  className="select-none touch-none inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-extrabold bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE] hover:bg-[#E0E7FF] transition"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {soloPeekQuestionOpen ? 'Peeking…' : 'Hold: Scribe Q'}
                </button>
              ) : undefined
            }
          >
            <div className="space-y-3.5">
              {soloPeekQuestionOpen && activeQuestion && (
                <InlineTip tone="info">
                  Scribe Secret Question: &ldquo;{activeQuestion}&rdquo;
                </InlineTip>
              )}
              <div className="whiteboard-frame rounded-2xl p-5 min-h-[84px] flex flex-wrap items-center justify-center gap-1.5">
                {liveLetters.length === 0 ? (
                  <span className="text-sm font-semibold text-[#525B6E]">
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

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  disabled={isCoop && coopLettersRemaining <= 0}
                  value={nextCharInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.length > 0) appendLetterToLiveClue(val.slice(-1));
                  }}
                  placeholder={
                    isCoop && coopLettersRemaining <= 0 ? '0 letters left' : 'Type next letter…'
                  }
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
                <SecondaryButton size="sm" onClick={() => appendLetterToLiveClue(' ')}>
                  Space
                </SecondaryButton>
                <SecondaryButton
                  size="sm"
                  onClick={() => setLiveLetters((prev) => prev.slice(0, -1))}
                >
                  Undo
                </SecondaryButton>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <PrimaryButton
                  fullWidth
                  size="lg"
                  tone="coral"
                  icon={<Hand className="w-5 h-5" />}
                  onClick={() => finishLiveClue('freeze')}
                >
                  FREEZE!
                </PrimaryButton>
                <PrimaryButton
                  fullWidth
                  size="lg"
                  tone="emerald"
                  icon={<Check className="w-5 h-5" />}
                  onClick={() => finishLiveClue('complete')}
                >
                  Finish Word
                </PrimaryButton>
              </div>
            </div>
          </StageCard>
        )
      )}

      {/* ==================== STEP 4: GUESS SECRET OBJECT ==================== */}
      {secretObject && !winnerBanner && soloWizardStep === 3 && (
        <StageCard
          eyebrow={
            isCoop
              ? 'Detective Club'
              : activeTurnTeam === 'sun'
                ? '☀️ Sun Team Guess'
                : '⭐ Star Team Guess'
          }
          title="Spell the Secret Object"
          hint="Type 1 letter at a time — right gets a tap, wrong ends the turn (spaces & hyphens auto-skipped)."
          accentColor="#047857"
          padding="compact"
        >
          <div className="space-y-3.5">
            <div className="whiteboard-frame rounded-xl p-4 min-h-[68px] flex flex-wrap items-center justify-center gap-1.5">
              {liveGuessPrefix.length === 0 ? (
                <span className="text-xs font-semibold text-[#525B6E]">
                  Spell the first letter…
                </span>
              ) : (
                liveGuessPrefix.split('').map((ch, idx) => (
                  <span
                    key={idx}
                    className="w-9 h-10 rounded-lg bg-[#ECFDF5] border-2 border-[#047857] flex items-center justify-center font-display text-xl font-extrabold text-[#065F46]"
                  >
                    {ch}
                  </span>
                ))
              )}
            </div>

            <input
              type="text"
              value={guessCharInput}
              onChange={(e) => {
                const val = e.target.value;
                if (val.length > 0) submitGuessLetter(val.slice(-1));
              }}
              placeholder="Type next guess letter…"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#047857]"
            />

            <div className="pt-2 border-t border-[#EDE7DC] space-y-2">
              <p className="text-[11px] font-bold uppercase text-[#525B6E]">
                Or log a physical whiteboard guess:
              </p>
              <div className="flex flex-wrap gap-2">
                <PrimaryButton
                  size="sm"
                  tone="emerald"
                  onClick={() => recordManualGuessOutcome(true)}
                >
                  Correct! Win
                </PrimaryButton>
                <PrimaryButton
                  size="sm"
                  tone="coral"
                  onClick={() => recordManualGuessOutcome(false)}
                >
                  Wrong Guess
                </PrimaryButton>
                {isCoop && coopLettersRemaining <= 0 && (
                  <SecondaryButton size="sm" onClick={closeCoopAsColdCase}>
                    Cold Case
                  </SecondaryButton>
                )}
              </div>
            </div>
          </div>
        </StageCard>
      )}

      {/* Clue Board & History (Hidden while empty on Step 1!) */}
      {(clues.length > 0 || discardedQuestions.length > 0) && (
        <CollapsiblePanel
          title="Clue Board & History"
          badge={`${clues.length} logged`}
          icon={<BookOpen className="w-4 h-4" />}
          defaultOpen={clues.length > 0 && soloWizardStep === 1}
        >
          <div className="space-y-3">
            {renderCasePadTable(isCoop, soloMaxRows, coopConfig.bonusRows, clues)}

            {activeTabAnswered.length > 0 && (
              <div className="pt-2 border-t border-[#E5DFD3] space-y-1">
                <p className="text-[11px] font-extrabold uppercase text-[#3730A3]">
                  Answered Questions ({activeTabAnswered.length})
                </p>
                {activeTabAnswered.map((item) => (
                  <div
                    key={`${item.team}-${item.row}`}
                    className="text-xs px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] flex items-center justify-between gap-2"
                  >
                    <span className="font-semibold text-[#1F2430] truncate">
                      <strong>R{item.row}:</strong> {item.question}
                    </span>
                    <span className="font-mono font-extrabold text-[#3730A3] shrink-0">
                      {item.letters}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {discardedQuestions.length > 0 && (
              <div className="pt-2 border-t border-[#E5DFD3] space-y-1">
                <p className="text-[11px] font-extrabold uppercase text-[#525B6E] flex items-center gap-1">
                  <Trash2 className="w-3 h-3" />
                  Discarded Questions
                </p>
                {discardedQuestions.slice(0, 6).map((item, idx) => (
                  <div key={idx} className="text-xs text-[#525B6E]">
                    <strong>{item.team === 'sun' ? 'Sun' : 'Star'}:</strong> {item.question}
                  </div>
                ))}
              </div>
            )}
          </div>
        </CollapsiblePanel>
      )}
    </div>
  );
};

export default InvisibleInkCompanion;
