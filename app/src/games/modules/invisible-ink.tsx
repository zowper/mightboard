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
  Radio,
  Users,
  Search,
  BookOpen,
  ChevronDown,
  ChevronUp,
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
    label: 'Standard (8 Rows · 28 Letters)',
    shortLabel: 'Standard · 8R / 28L',
    rows: 8,
    budget: 28,
    bonusRows: [4, 6, 7],
  },
  classic: {
    id: 'classic',
    label: 'Classic (8 Rows · 24 Letters)',
    shortLabel: 'Classic · 8R / 24L',
    rows: 8,
    budget: 24,
    bonusRows: [4, 6, 7],
  },
  tight: {
    id: 'tight',
    label: 'Tight (6 Rows · 20 Letters)',
    shortLabel: 'Tight · 6R / 20L',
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
      subtitle: `Filled all ${maxRows} rows with ${lettersSaved} letter${lettersSaved === 1 ? '' : 's'} left in the inkwell. Regroup and crack the next mystery!`,
    };
  }
  if (rowsUsed <= Math.max(3, Math.floor(maxRows / 2) - 1) && lettersSaved >= Math.ceil(maxBudget * 0.45)) {
    return {
      title: 'Master Sleuths! 🔍✨',
      badge: 'S-RANK DETECTIVES',
      subtitle: `Solved in just ${rowsUsed} of ${maxRows} rows with ${lettersSaved} letters saved! Legendary Freeze discipline!`,
    };
  }
  if (rowsUsed <= maxRows - 2 && lettersSaved >= Math.ceil(maxBudget * 0.25)) {
    return {
      title: 'Ace Detective Club! 🕵️',
      badge: 'A-RANK DETECTIVES',
      subtitle: `Cracked in ${rowsUsed} rows with ${lettersSaved} letters left in the budget — sharp deductions!`,
    };
  }
  if (lettersSaved >= 4) {
    return {
      title: 'Sharp Investigators! 🖋️',
      badge: 'B-RANK DETECTIVES',
      subtitle: `Solved in ${rowsUsed} rows while preserving ${lettersSaved} letters of invisible ink!`,
    };
  }
  return {
    title: 'Case Closed Just in Time! 🔎',
    badge: 'CASE SOLVED',
    subtitle: `Solved in ${rowsUsed} of ${maxRows} rows with ${lettersSaved} letter${lettersSaved === 1 ? '' : 's'} to spare — down to the last drop of ink!`,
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

/**
 * Official asymmetric Bonus Letter rows (balances Sun going first):
 * - Sun Team (goes 1st): Rows 4, 6, 7
 * - Star Team (goes 2nd): Rows 3, 5, 6
 */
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
  openScorekeeper,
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

  // Live Table Seats (memberId -> InvisibleInkSeat)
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
  const [showAnsweredLog, setShowAnsweredLog] = useState(false);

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

  // Live Letter-Budget accounting for Co-op mode (Bonus Letter rows are FREE!)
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
        if (letterCost > 0 && coopCommittedLetters + countBudgetLetters(liveLetters) >= coopConfig.budget) {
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
          // Completed the full Secret Object!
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
          setGuessFeedback(`👏 Scribe taps the table! "${ch}" is right — spell the next letter!`);
          playChime(soundRef.current);
        }
      } else {
        // Wrong letter: Scribe raises stop hand, cross out wrong letter, preserve correct prefix!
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
            ? `✋ Scribe raises a stop hand! "${ch}" was crossed out — confirmed letters stay on your pad for the next row!`
            : `✋ Scribe raises a stop hand! "${ch}" was crossed out — turn passes to ${
                activeTurnTeam === 'sun' ? 'Star' : 'Sun'
              }.`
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
          setWins((w) => ({
            ...w,
            [activeTurnTeam]: w[activeTurnTeam] + 1,
          }));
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

  // Host receives Guest actions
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
        if (team && question) {
          toggleOfferQuestion(team, question);
        }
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
        if (isActiveScribe && isWritingClue) {
          appendLetterToLiveClue(String(data.char ?? ''));
        }
        return;
      }

      if (type === 'undo-letter') {
        const isActiveScribe =
          playMode === 'coop'
            ? senderSeat === 'sun-scribe' || senderSeat === 'star-scribe'
            : (activeTurnTeam === 'sun' && senderSeat === 'sun-scribe') ||
              (activeTurnTeam === 'star' && senderSeat === 'star-scribe');
        if (isActiveScribe && isWritingClue) {
          setLiveLetters((prev) => prev.slice(0, -1));
        }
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
        if (isOnActiveTeam && isWritingClue) {
          finishLiveClue(mode);
        }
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
        const team: TeamSide = playMode === 'coop' ? 'sun' : seat === 'sun-scribe' ? 'sun' : 'star';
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
        // Map any Star seats cleanly into the single Co-op Detective Club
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
    if (nextDifficulty) {
      setCoopDifficulty(nextDifficulty);
    }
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
    setObjectCardIdx((i) => (i + 1) % objectCards.length);
    setVaultResetKey((k) => k + 1);
    if (resolvedMode === 'coop') {
      playClick(soundEnabled);
    } else {
      playChime(soundEnabled);
    }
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

  // ============================================================================
  // LIVE MULTI-PHONE TABLE MODE (Shared fair-play role view for BOTH Host & Guests!)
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
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-2">
          <Radio className="w-8 h-8 text-[#3730A3] mx-auto animate-pulse" />
          <h3 className="font-display text-xl font-bold text-[#1F2430]">
            Connected to Case Room {sync.roomCode}
          </h3>
          <p className="text-sm text-[#525B6E]">Syncing with Host table…</p>
        </div>
      );
    }

    const isLiveCoop = pub.playMode === 'coop';
    const liveCoopConfig = COOP_DIFFICULTIES[pub.coopDifficulty] ?? COOP_DIFFICULTIES.standard;
    const liveMaxRows = isLiveCoop ? pub.coopMaxRows : MAX_ROUNDS;
    const liveBudget = pub.coopLetterBudget;
    const liveUsed = pub.coopLettersUsed;
    const liveRemaining = Math.max(0, liveBudget - liveUsed);
    const liveBudgetPct = liveBudget > 0 ? Math.max(0, Math.min(100, (liveRemaining / liveBudget) * 100)) : 0;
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
        : (pub.activeTurnTeam === 'sun' && (mySeat === 'sun-detective' || mySeat === 'sun-scribe')) ||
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
    const liveCoopRank = isLiveCoop && pub.winnerBanner
      ? getCoopCaseRank(
          pub.winnerBanner !== 'unsolved',
          liveRowsUsed,
          liveMaxRows,
          liveRemaining,
          liveBudget
        )
      : null;

    return (
      <div className="space-y-5">
        {/* Top Case Status, Mode Toggle & Host Controls */}
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {sync.isHost ? (
              <div className="flex items-center gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
                <button
                  type="button"
                  onClick={() => startFreshCase('teams')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                    !isLiveCoop
                      ? 'bg-[#3730A3] text-white shadow-sm'
                      : 'text-[#525B6E] hover:text-[#1F2430]'
                  }`}
                >
                  Sun vs. Star (Teams)
                </button>
                <button
                  type="button"
                  onClick={() => startFreshCase('coop')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                    isLiveCoop
                      ? 'bg-[#3730A3] text-white shadow-sm'
                      : 'text-[#525B6E] hover:text-[#1F2430]'
                  }`}
                >
                  Co-op: Letter-Budget
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
                {isLiveCoop ? '🕵️ Co-op: Letter-Budget' : '☀️ Sun vs. Star (Teams)'}
              </span>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openScorekeeper}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                <Trophy className="w-3.5 h-3.5 text-[#B45309]" />
                Scores
              </button>
              {sync.isHost && (
                <button
                  type="button"
                  onClick={() => startFreshCase()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#3730A3] hover:bg-[#312E81]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  New Case
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {isLiveCoop ? (
                <>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
                    <Search className="w-3.5 h-3.5" />
                    Detective Club • Row {Math.min(liveMaxRows, activeRow)}/{liveMaxRows}
                  </span>
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-bold text-[#1F2430]">
                    <span className="text-[#047857]">✓ Solved: {pub.coopWins.solved}</span>
                    <span className="text-[#D3C9B8]">|</span>
                    <span className="text-[#525B6E]">Cold: {pub.coopWins.unsolved}</span>
                  </div>
                </>
              ) : (
                <>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider border ${
                      pub.activeTurnTeam === 'sun'
                        ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                        : 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]'
                    }`}
                  >
                    {pub.activeTurnTeam === 'sun' ? (
                      <Sun className="w-3.5 h-3.5 text-[#B45309]" />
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
                </>
              )}
            </div>

            {isLiveCoop && sync.isHost && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(Object.keys(COOP_DIFFICULTIES) as CoopDifficultyId[]).map((diffId) => {
                  const cfg = COOP_DIFFICULTIES[diffId];
                  const active = pub.coopDifficulty === diffId;
                  return (
                    <button
                      key={diffId}
                      type="button"
                      onClick={() => startFreshCase('coop', diffId)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                        active
                          ? 'bg-[#1F2430] text-white border-[#1F2430]'
                          : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                      }`}
                    >
                      {cfg.shortLabel}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Shared Letter Budget Bar (Co-op Mode Only) */}
          {isLiveCoop && (
            <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#3730A3]">
                    Shared Inkwell Letter Budget
                  </span>
                  <p className="text-xs text-[#525B6E]">
                    Every Scribe letter costs <strong>1</strong> — shout <strong>FREEZE!</strong> early to save letters! Bonus rows are <strong>FREE</strong>.
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-extrabold tabular-nums border ${
                    liveRemaining <= 5
                      ? 'bg-[#FFF1F2] text-[#9F1239] border-[#FDA4AF]'
                      : liveBudgetPct <= 35
                        ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                        : 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                  }`}
                >
                  {liveRemaining} / {liveBudget} Letters Left
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-white border border-[#E5DFD3] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${liveBudgetPct}%`,
                    backgroundColor:
                      liveRemaining <= 5
                        ? '#BE123C'
                        : liveBudgetPct <= 35
                          ? '#D97706'
                          : '#3730A3',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Live Multi-Phone Seat Selector (Zero-Leak Role Assignment!) */}
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#3730A3]" />
              <h3 className="font-display text-base font-bold text-[#1F2430]">
                {isLiveCoop
                  ? 'Choose Your Co-op Detective Club Role (Private to Your Phone)'
                  : 'Choose Your Detective Club Seat (Private to Your Phone)'}
              </h3>
            </div>
            <span className="text-xs font-semibold text-[#525B6E]">
              {pub.secretLocked
                ? '🔒 Secret Object Locked'
                : isLiveCoop
                  ? '⏳ Waiting for Club Scribe to pick Object'
                  : '⏳ Waiting for Scribes to pick Object'}
            </span>
          </div>

          {isLiveCoop ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  {
                    id: 'sun-scribe' as InvisibleInkSeat,
                    label: '🖋️ Club Scribe (1 Player)',
                    desc: 'Privately sees the Secret Object & writes clues letter-by-letter',
                  },
                  {
                    id: 'sun-detective' as InvisibleInkSeat,
                    label: '🔎 Club Detectives (Everyone Else)',
                    desc: 'Shares the 7 Question Cards, shouts FREEZE! & guesses the Object',
                  },
                ] as const
              ).map((seat) => {
                const isMine =
                  seat.id === 'sun-scribe' ? amScribe : amDetective;
                const occupants = sync.members
                  .filter((m) => {
                    const s = pub.seatsByMemberId[m.id];
                    return seat.id === 'sun-scribe'
                      ? s === 'sun-scribe' || s === 'star-scribe'
                      : s === 'sun-detective' || s === 'star-detective';
                  })
                  .map((m) => m.name);
                return (
                  <button
                    key={seat.id}
                    type="button"
                    onClick={() => chooseMySeat(seat.id)}
                    className={`p-3.5 rounded-xl border-2 text-left transition ${
                      isMine
                        ? 'bg-[#3730A3] text-white border-[#312E81] shadow-xs'
                        : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8] hover:bg-[#EEF2FF] hover:border-[#4F46E5]'
                    }`}
                  >
                    <div className="text-sm font-extrabold">{seat.label}</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        isMine ? 'text-white/90' : 'text-[#525B6E]'
                      }`}
                    >
                      {seat.desc}
                    </div>
                    <div
                      className={`text-[11px] font-bold mt-1.5 truncate ${
                        isMine ? 'text-[#E0E7FF]' : 'text-[#3730A3]'
                      }`}
                    >
                      {occupants.length > 0 ? occupants.join(', ') : 'Tap to take this role'}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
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
                        isMine ? 'text-white/95' : 'text-[#525B6E]'
                      }`}
                    >
                      {occupants.length > 0 ? occupants.join(', ') : 'Tap to sit here'}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Asymmetric Bonus Letter Row Alert */}
        {liveBonusAvailable && (
          <div className="rounded-2xl border-2 border-[#B45309] bg-[#FFFBEB] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] flex items-center justify-center text-[#92400E] shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <p className="font-display font-bold text-sm sm:text-base text-[#92400E]">
                  {isLiveCoop
                    ? `Row ${activeRow} FREE Bonus Letter Active (+0 Budget Cost)!`
                    : `Row ${activeRow} Bonus Letter Active for ${pub.activeTurnTeam === 'sun' ? 'Sun Team' : 'Star Team'}!`}
                </p>
                <p className="text-xs text-[#78350F]">
                  {isLiveCoop
                    ? 'Request +1 FREE extra letter on ANY frozen clue on your pad before taking this row!'
                    : 'Request +1 extra letter on ANY unfinished clue on the board (yours or rivals\') before taking your normal turn!'}
                </p>
              </div>
            </div>

            {(sync.isHost || amScribe) && liveUnfinishedClues.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setBonusTargetId(`${liveUnfinishedClues[0].team}-${liveUnfinishedClues[0].row}`);
                  playClick(soundEnabled);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#B45309] hover:bg-[#92400E]"
              >
                {isLiveCoop ? 'Reveal Free Bonus Letter (+1)' : 'Reveal Bonus Letter (+1)'}
              </button>
            )}
          </div>
        )}

        {/* Bonus Letter Adder (Host or Scribe) */}
        {(sync.isHost || amScribe) && bonusTargetId && (
          <div className="cardstock-card rounded-2xl p-4 border-2 border-[#B45309] bg-white">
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

        {/* Victory / Co-op Case Rank Banner */}
        {pub.winnerBanner && (
          isLiveCoop && liveCoopRank ? (
            <div
              className={`rounded-2xl border-2 p-5 space-y-3 ${
                pub.winnerBanner !== 'unsolved'
                  ? 'border-[#047857] bg-[#ECFDF5]'
                  : 'border-[#475569] bg-[#FAF7F2]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider ${
                      pub.winnerBanner !== 'unsolved'
                        ? 'bg-[#047857] text-white'
                        : 'bg-[#475569] text-white'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    {liveCoopRank.badge}
                  </span>
                  <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                    {liveCoopRank.title}
                  </h3>
                  <p className="text-xs sm:text-sm font-semibold text-[#525B6E]">
                    {liveCoopRank.subtitle}
                  </p>
                  {pub.revealedSecretObject && (
                    <p className="text-sm font-bold text-[#047857]">
                      Secret Object:{' '}
                      <strong className="uppercase">{pub.revealedSecretObject}</strong>
                    </p>
                  )}
                </div>
                {sync.isHost && (
                  <button
                    type="button"
                    onClick={() => startFreshCase('coop')}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#3730A3] hover:bg-[#312E81]"
                  >
                    Start Next Co-op Case
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <span className="px-3 py-1 rounded-lg bg-white border border-[#E5DFD3] text-xs font-extrabold text-[#1F2430]">
                  Rows Used: {liveRowsUsed} / {liveMaxRows}
                </span>
                <span className="px-3 py-1 rounded-lg bg-white border border-[#E5DFD3] text-xs font-extrabold text-[#3730A3]">
                  Letters Saved: {liveRemaining} / {liveBudget}
                </span>
              </div>

              {sync.isHost && pub.winnerBanner !== 'unsolved' && players.length > 0 && (
                <div className="pt-3 border-t border-[#A7F3D0] flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      players.forEach((p) =>
                        awardPoints(p.id, 1, `Invisible Ink Co-op Solved (${liveCoopRank.badge})`)
                      );
                      playChime(soundEnabled);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-extrabold bg-[#047857] text-white hover:bg-[#065F46] transition"
                  >
                    +1 All Players
                  </button>
                  {players.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        awardPoints(p.id, 1, `Invisible Ink Co-op Solved`);
                        playChime(soundEnabled);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-[#065F46] border border-[#A7F3D0] hover:bg-[#D1FAE5] transition"
                    >
                      +1 {p.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border-2 border-[#047857] bg-[#ECFDF5] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-2xl font-extrabold text-[#065F46]">
                    {pub.winnerBanner === 'sun'
                      ? '☀️ Sun Team Cracked the Case!'
                      : pub.winnerBanner === 'star'
                        ? '⭐ Star Team Cracked the Case!'
                        : '🔎 All 8 Rows Filled — Case Closes Unsolved!'}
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
                    onClick={() => startFreshCase()}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46]"
                  >
                    Start Another Case
                  </button>
                )}
              </div>

              {sync.isHost && pub.winnerBanner !== 'unsolved' && players.length > 0 && (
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
                          awardPoints(p.id, 1, `Invisible Ink Win (${pub.winnerBanner?.toUpperCase()})`);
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
          )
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
              /* SCRIBE PRIVATE CONSOLE (Sun Scribe or Star Scribe) */
              <div className="cardstock-card rounded-2xl p-5 space-y-4 border-2 border-[#3730A3]">
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
                    {isLiveCoop
                      ? '🖋️ Club Scribe — Eyes Only'
                      : myPriv.team === 'sun'
                        ? '☀️ Sun Scribe — Eyes Only'
                        : '⭐ Star Scribe — Eyes Only'}
                  </span>
                </div>

                {myPriv.secretObject ? (
                  <div className="whiteboard-frame rounded-2xl p-5 text-center">
                    <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#3730A3] mb-1">
                      {isLiveCoop
                        ? 'Secret Object (Scribe Eyes Only)'
                        : 'Secret Object (Shared by Both Scribes)'}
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

                {/* Offered Questions from This Team's Detectives */}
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
                          Answer this &amp; spell clue →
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
              /* DETECTIVE PRIVATE CONSOLE (Strictly own 7-card hand + own team's answered Qs!) */
              <div className="cardstock-card rounded-2xl p-5 flex flex-col space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border ${
                      isLiveCoop
                        ? 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]'
                        : myPriv.team === 'sun'
                          ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                          : 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]'
                    }`}
                  >
                    {isLiveCoop
                      ? '🔎 Co-op Detective Hand (7)'
                      : myPriv.team === 'sun'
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
                  {pub.activeTurnTeam === myPriv.team
                    ? `Your team's turn! Pick 2 Questions to offer your Scribe (${myPriv.selectedOffers.length}/2 selected):`
                    : `Waiting for ${pub.activeTurnTeam === 'sun' ? 'Sun' : 'Star'} Team — plan your next 2 Questions (${myPriv.selectedOffers.length}/2 selected):`}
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

                <button
                  type="button"
                  disabled={
                    myPriv.selectedOffers.length !== 2 ||
                    pub.scribeChoosingTeam === myPriv.team ||
                    pub.activeTurnTeam !== myPriv.team ||
                    pub.isWritingClue ||
                    !!pub.winnerBanner ||
                    (isLiveCoop && liveRemaining <= 0)
                  }
                  onClick={() => doSendOffer(myPriv.team)}
                  className={`w-full py-3 px-4 rounded-xl font-bold text-sm text-white shadow-xs transition disabled:opacity-40 ${
                    isLiveCoop
                      ? 'bg-[#3730A3] hover:bg-[#312E81]'
                      : myPriv.team === 'sun'
                        ? 'bg-[#B45309] hover:bg-[#92400E]'
                        : 'bg-[#3730A3] hover:bg-[#312E81]'
                  }`}
                >
                  <span className="inline-flex items-center justify-center gap-2">
                    <Send className="w-4 h-4" />
                    {isLiveCoop && liveRemaining <= 0
                      ? '0 Letters Left — Use Remaining Rows to Guess!'
                      : pub.scribeChoosingTeam === myPriv.team
                        ? 'Sent! Waiting for Scribe to pick 1…'
                        : !isLiveCoop && pub.activeTurnTeam !== myPriv.team
                          ? `Wait for ${myPriv.team === 'sun' ? 'Sun' : 'Star'} Team's Turn`
                          : isLiveCoop
                            ? 'Offer 2 Questions to Club Scribe'
                            : `Offer 2 Questions to ${myPriv.team === 'sun' ? 'Sun' : 'Star'} Scribe`}
                  </span>
                </button>

                {/* Private Team Answered-Questions Notebook (Official Step 5) */}
                {myPriv.answeredQuestions.length > 0 && (
                  <div className="pt-2 border-t border-[#E5DFD3]">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5 flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5 text-[#3730A3]" />
                      Your Team&apos;s Private Answered Questions
                    </p>
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {myPriv.answeredQuestions.map((item) => (
                        <div
                          key={item.row}
                          className="text-xs px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] flex items-center justify-between gap-2"
                        >
                          <span className="text-[#1F2430] font-semibold">
                            <strong>R{item.row}:</strong> {item.question}
                          </span>
                          <span className="font-mono font-extrabold text-[#3730A3] shrink-0">
                            {item.letters}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Publicly Discarded Questions Feed */}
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

          {/* RIGHT: Shared Live Letter-by-Letter Clue Pad + FREEZE! + Object Guesser */}
          <div className="lg:col-span-6 space-y-5">
            <div className="cardstock-card rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  Live Shared Case Pad
                </h3>
                <p className="text-xs text-[#525B6E]">
                  Every letter appears live across all phones — Detectives shout{' '}
                  <strong>FREEZE!</strong> to stop their Scribe early!
                </p>
              </div>

              {pub.guessFeedback && !pub.isWritingClue && (
                <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 text-xs font-bold text-[#92400E]">
                  {pub.guessFeedback}
                </div>
              )}

              {pub.isWritingClue ? (
                <div className="space-y-4">
                  {isLiveCoop && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] text-xs font-bold text-[#3730A3]">
                      <span>This clue: −{liveClueCost} letter{liveClueCost === 1 ? '' : 's'}</span>
                      <span className={liveRemaining <= 3 ? 'text-[#9F1239] font-extrabold' : ''}>
                        {liveRemaining === 0
                          ? 'Inkwell Empty (0 left) — FREEZE or Finish now!'
                          : `${liveRemaining} letter${liveRemaining === 1 ? '' : 's'} left in budget`}
                      </span>
                    </div>
                  )}

                  <div className="whiteboard-frame rounded-2xl p-5 min-h-[88px] flex flex-wrap items-center justify-center gap-1.5">
                    {pub.liveLetters.length === 0 ? (
                      <span className="text-sm font-semibold text-[#525B6E]">
                        {canIWriteLetters
                          ? 'Type 1 letter at a time below…'
                          : isLiveCoop
                            ? 'Waiting for Club Scribe to write…'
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
                        disabled={isLiveCoop && liveRemaining <= 0}
                        value={nextCharInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val.length > 0) doAppendLetter(val.slice(-1));
                        }}
                        placeholder={
                          isLiveCoop && liveRemaining <= 0
                            ? '0 letters left — tap FREEZE or Finish!'
                            : 'Type next letter…'
                        }
                        className="flex-1 px-4 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#4F46E5] disabled:bg-[#F5EFE6] disabled:text-[#525B6E]"
                      />
                      <button
                        type="button"
                        onClick={() => doAppendLetter(' ')}
                        className="px-3 py-2.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                      >
                        Space
                      </button>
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
                        onClick={() => doFinishClue('freeze')}
                        className="inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl font-display font-extrabold text-base text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-sm transition"
                      >
                        <Hand className="w-5 h-5" />
                        {isLiveCoop ? 'FREEZE! (Save Letters)' : 'FREEZE! (Stop)'}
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
              ) : pub.isGuessingObject ? (
                <div className="space-y-3 rounded-2xl bg-[#ECFDF5] border-2 border-[#047857] p-4">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#065F46]">
                    🔎{' '}
                    {isLiveCoop
                      ? 'Detective Club'
                      : pub.activeTurnTeam === 'sun'
                        ? 'Sun Team'
                        : 'Star Team'}{' '}
                    Is Spelling the Secret Object Letter-by-Letter!
                  </p>
                  <div className="whiteboard-frame rounded-xl p-4 min-h-[64px] flex flex-wrap items-center justify-center gap-1.5">
                    {pub.liveGuessPrefix.length === 0 ? (
                      <span className="text-sm font-semibold text-[#525B6E]">
                        Spell the first letter of your guess…
                      </span>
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
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={guessCharInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val.length > 0) doGuessLetter(val.slice(-1));
                        }}
                        placeholder="Type next guess letter…"
                        className="flex-1 px-4 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#047857]"
                      />
                    </div>
                  )}
                </div>
              ) : (
                !pub.winnerBanner && (
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-extrabold uppercase tracking-wider text-[#1F2430]">
                          Option B: Guess the Secret Object
                        </p>
                        <p className="text-xs text-[#525B6E]">
                          Spell the object one letter at a time! Right = Scribe taps table · Wrong =
                          stop hand (confirmed letters stay!).
                        </p>
                      </div>
                      {(canIGuessObject || (sync.isHost && pub.secretLocked)) && (
                        <button
                          type="button"
                          onClick={doStartGuess}
                          className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46]"
                        >
                          <Search className="w-3.5 h-3.5" />
                          Spell Guess Letter-by-Letter
                        </button>
                      )}
                    </div>

                    {sync.isHost && (
                      <div className="pt-2.5 border-t border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#525B6E]">
                          Or record physical whiteboard guess:
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => recordManualGuessOutcome(true)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46]"
                          >
                            Correct! Win
                          </button>
                          <button
                            type="button"
                            onClick={() => recordManualGuessOutcome(false)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-[#BE123C] hover:bg-[#9F1239]"
                          >
                            Wrong Guess
                          </button>
                          {isLiveCoop && liveRemaining <= 0 && (
                            <button
                              type="button"
                              onClick={closeCoopAsColdCase}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                            >
                              Cold Case
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              )}
            </div>

            {/* Case Pad (Single Shared Co-op Pad OR 8-Row Sun vs. Star Pad) */}
            {isLiveCoop ? (
              <div className="cardstock-card rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="font-display text-base font-bold text-[#1F2430]">
                    {liveMaxRows}-Row Co-op Detective Pad
                  </h3>
                  <span className="text-[11px] font-bold text-[#525B6E]">
                    ⭐ Free Bonus Rows: #{liveCoopConfig.bonusRows.join(', #')}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {Array.from({ length: liveMaxRows }, (_, i) => i + 1).map((rowNum) => {
                    const rowClue = pub.clues.find((c) => c.row === rowNum);
                    const isBonus = liveCoopConfig.bonusRows.includes(rowNum);
                    const isClueRow =
                      rowClue && (rowClue.status === 'freeze' || rowClue.status === 'complete');
                    const rowCost = isClueRow
                      ? Math.max(
                          0,
                          countBudgetLetters(rowClue.letters) - (rowClue.freeBonusLetters ?? 0)
                        )
                      : 0;

                    return (
                      <div
                        key={rowNum}
                        className="grid grid-cols-[28px_1fr] items-center gap-2 p-1.5 rounded-xl border bg-[#FAF7F2] border-[#EDE7DC]"
                      >
                        <div className="text-center">
                          <span className="text-xs font-extrabold text-[#525B6E]">{rowNum}</span>
                        </div>

                        <div
                          className={`px-3 py-1.5 rounded-lg border min-h-[36px] flex items-center justify-between gap-2 ${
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
                                    rowClue.status === 'guess-win'
                                      ? 'text-[#047857]'
                                      : 'text-[#1F2430]'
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
                            <span className="text-[11px] text-[#525B6E]">—</span>
                          )}
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isClueRow && (
                              <span className="px-1.5 py-0.5 rounded bg-[#EEF2FF] text-[#3730A3] text-[10px] font-extrabold tabular-nums">
                                −{rowCost}L
                              </span>
                            )}
                            {rowClue?.freeBonusLetters ? (
                              <span className="px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[10px] font-extrabold">
                                +{rowClue.freeBonusLetters}⭐ free
                              </span>
                            ) : null}
                            {isBonus && (
                              <span className="text-[10px]" title="Free Bonus Letter Row (+0 budget)">
                                ⭐
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="cardstock-card rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="font-display text-base font-bold text-[#1F2430]">
                    8-Row Case Pad (Sun vs. Star)
                  </h3>
                  <span className="text-[11px] font-bold text-[#525B6E]">
                    ⭐ Bonus Letter: Sun #4,6,7 · Star #3,5,6
                  </span>
                </div>

                <div className="grid grid-cols-[28px_1fr_1fr] gap-2 text-xs font-extrabold uppercase tracking-wider mb-2 px-1">
                  <span />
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
                    const sunBonus = BONUS_LETTER_ROWS.sun.includes(rowNum);
                    const starBonus = BONUS_LETTER_ROWS.star.includes(rowNum);

                    return (
                      <div
                        key={rowNum}
                        className="grid grid-cols-[28px_1fr_1fr] items-center gap-2 p-1.5 rounded-xl border bg-[#FAF7F2] border-[#EDE7DC]"
                      >
                        <div className="text-center">
                          <span className="text-xs font-extrabold text-[#525B6E]">{rowNum}</span>
                        </div>

                        <div
                          className={`px-2.5 py-1.5 rounded-lg border min-h-[34px] flex items-center justify-between gap-1 ${
                            sunBonus ? 'bg-[#FFFBEB] border-[#FDE68A]' : 'bg-white border-[#E5DFD3]'
                          }`}
                        >
                          {sunClue ? (
                            <span className="font-mono text-xs font-extrabold tracking-widest">
                              {sunClue.status === 'guess-miss' ? (
                                <>
                                  <span className="text-[#047857]">{sunClue.letters}</span>
                                  <span className="text-[#BE123C] line-through ml-0.5">
                                    {sunClue.wrongLetter || '✗'}
                                  </span>
                                </>
                              ) : (
                                <span
                                  className={
                                    sunClue.status === 'guess-win'
                                      ? 'text-[#047857]'
                                      : 'text-[#1F2430]'
                                  }
                                >
                                  {sunClue.letters}
                                  {sunClue.status === 'freeze'
                                    ? '…'
                                    : sunClue.status === 'complete'
                                      ? '.'
                                      : ''}
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#525B6E]">—</span>
                          )}
                          {sunBonus && (
                            <span className="text-[10px] shrink-0" title="Sun Bonus Letter Row (+1 letter)">
                              ⭐
                            </span>
                          )}
                        </div>

                        <div
                          className={`px-2.5 py-1.5 rounded-lg border min-h-[34px] flex items-center justify-between gap-1 ${
                            starBonus ? 'bg-[#EEF2FF] border-[#C7D2FE]' : 'bg-white border-[#E5DFD3]'
                          }`}
                        >
                          {starClue ? (
                            <span className="font-mono text-xs font-extrabold tracking-widest">
                              {starClue.status === 'guess-miss' ? (
                                <>
                                  <span className="text-[#047857]">{starClue.letters}</span>
                                  <span className="text-[#BE123C] line-through ml-0.5">
                                    {starClue.wrongLetter || '✗'}
                                  </span>
                                </>
                              ) : (
                                <span
                                  className={
                                    starClue.status === 'guess-win'
                                      ? 'text-[#047857]'
                                      : 'text-[#1F2430]'
                                  }
                                >
                                  {starClue.letters}
                                  {starClue.status === 'freeze'
                                    ? '…'
                                    : starClue.status === 'complete'
                                      ? '.'
                                      : ''}
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#525B6E]">—</span>
                          )}
                          {starBonus && (
                            <span className="text-[10px] shrink-0" title="Star Bonus Letter Row (+1 letter)">
                              ⭐
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // SOLO MODE (Single-device pass-and-play detective experience)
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

  const soloBudgetPct =
    coopConfig.budget > 0
      ? Math.max(0, Math.min(100, (coopLettersRemaining / coopConfig.budget) * 100))
      : 0;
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

  return (
    <div className="space-y-5">
      {/* Top Case Score, Mode Toggle & Status Strip */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
            <button
              type="button"
              onClick={() => startFreshCase('teams')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                !isCoop
                  ? 'bg-[#3730A3] text-white shadow-sm'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              Sun vs. Star (Teams)
            </button>
            <button
              type="button"
              onClick={() => startFreshCase('coop')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                isCoop
                  ? 'bg-[#3730A3] text-white shadow-sm'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              Co-op: Letter-Budget
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Trophy className="w-3.5 h-3.5 text-[#B45309]" />
              Scores
            </button>
            <button
              type="button"
              onClick={() => startFreshCase()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#3730A3] hover:bg-[#312E81] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Case
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {isCoop ? (
              <>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
                  <Search className="w-3.5 h-3.5" />
                  Detective Club • Row {Math.min(soloMaxRows, currentRowForActiveTeam)} / {soloMaxRows}
                </span>
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-bold text-[#1F2430]">
                  <span className="text-[#047857]">✓ Solved: {coopWins.solved}</span>
                  <span className="text-[#D3C9B8]">|</span>
                  <span className="text-[#525B6E]">Cold: {coopWins.unsolved}</span>
                </div>
              </>
            ) : (
              <>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider border ${
                    activeTurnTeam === 'sun'
                      ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                      : 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]'
                  }`}
                >
                  {activeTurnTeam === 'sun' ? (
                    <Sun className="w-3.5 h-3.5 text-[#B45309]" />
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
              </>
            )}
          </div>

          {isCoop && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(COOP_DIFFICULTIES) as CoopDifficultyId[]).map((diffId) => {
                const cfg = COOP_DIFFICULTIES[diffId];
                const active = coopDifficulty === diffId;
                return (
                  <button
                    key={diffId}
                    type="button"
                    onClick={() => startFreshCase('coop', diffId)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                      active
                        ? 'bg-[#1F2430] text-white border-[#1F2430]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    {cfg.shortLabel}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Shared Letter Budget Bar (Co-op Mode Only) */}
        {isCoop && (
          <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#3730A3]">
                  Shared Inkwell Letter Budget
                </span>
                <p className="text-xs text-[#525B6E]">
                  Every letter the Scribe writes deducts <strong>1</strong> — shout{' '}
                  <strong>FREEZE!</strong> early to save letters for future rows! Bonus Letter rows are{' '}
                  <strong>FREE</strong>.
                </p>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-extrabold tabular-nums border ${
                  coopLettersRemaining <= 5
                    ? 'bg-[#FFF1F2] text-[#9F1239] border-[#FDA4AF]'
                    : soloBudgetPct <= 35
                      ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                      : 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                }`}
              >
                {coopLettersRemaining} / {coopConfig.budget} Letters Left
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-white border border-[#E5DFD3] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${soloBudgetPct}%`,
                  backgroundColor:
                    coopLettersRemaining <= 5
                      ? '#BE123C'
                      : soloBudgetPct <= 35
                        ? '#D97706'
                        : '#3730A3',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bonus Letter Row Reminder Banner */}
      {isBonusRowAvailable && (
        <div className="rounded-2xl border-2 border-[#B45309] bg-[#FFFBEB] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] flex items-center justify-center text-[#92400E] shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display font-bold text-sm sm:text-base text-[#92400E]">
                {isCoop
                  ? `Row ${currentRowForActiveTeam} FREE Bonus Letter Active (+0 Budget Cost)!`
                  : `Row ${currentRowForActiveTeam} Bonus Letter Active for ${activeTurnTeam === 'sun' ? 'Sun Team' : 'Star Team'}!`}
              </p>
              <p className="text-xs text-[#78350F]">
                {isCoop
                  ? 'Before taking this row, request +1 FREE extra letter on ANY frozen clue on your pad!'
                  : 'Before taking your normal turn, request +1 extra letter on ANY unfinished clue on the board (yours or the rival team\'s!).'}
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
              {isCoop ? 'Use Free Bonus Letter (+1)' : 'Use Bonus Letter (+1)'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setClaimedBonusRows((prev) => ({ ...prev, [bonusKey]: true }))}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#92400E] border border-[#FDE68A] hover:bg-[#FEF3C7]"
            >
              Got It (No Unfinished Clues Yet)
            </button>
          )}
        </div>
      )}

      {/* Bonus Letter Modal Strip */}
      {bonusTargetId && (
        <div className="cardstock-card rounded-2xl p-4 border-2 border-[#B45309] bg-white">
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
              onClick={() => applyBonusLetter(bonusTargetId, bonusExtraChar)}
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

      {/* Victory / Co-op Rank Banner + Award Points */}
      {winnerBanner && (
        isCoop && soloCoopRank ? (
          <div
            className={`rounded-2xl border-2 p-5 space-y-3 ${
              winnerBanner !== 'unsolved'
                ? 'border-[#047857] bg-[#ECFDF5]'
                : 'border-[#475569] bg-[#FAF7F2]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider ${
                    winnerBanner !== 'unsolved'
                      ? 'bg-[#047857] text-white'
                      : 'bg-[#475569] text-white'
                  }`}
                >
                  <Trophy className="w-3.5 h-3.5" />
                  {soloCoopRank.badge}
                </span>
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                  {soloCoopRank.title}
                </h3>
                <p className="text-xs sm:text-sm font-semibold text-[#525B6E]">
                  {soloCoopRank.subtitle}
                </p>
                {secretObject && (
                  <p className="text-sm font-bold text-[#047857]">
                    The Secret Object was: <strong className="uppercase">{secretObject}</strong>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => startFreshCase('coop')}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#3730A3] hover:bg-[#312E81]"
              >
                Start Next Co-op Case
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="px-3 py-1 rounded-lg bg-white border border-[#E5DFD3] text-xs font-extrabold text-[#1F2430]">
                Rows Used: {soloRowsUsed} / {soloMaxRows}
              </span>
              <span className="px-3 py-1 rounded-lg bg-white border border-[#E5DFD3] text-xs font-extrabold text-[#3730A3]">
                Letters Saved: {coopLettersRemaining} / {coopConfig.budget}
              </span>
            </div>

            {winnerBanner !== 'unsolved' && players.length > 0 && (
              <div className="pt-3 border-t border-[#A7F3D0] flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    players.forEach((p) =>
                      awardPoints(p.id, 1, `Invisible Ink Co-op Solved (${soloCoopRank.badge})`)
                    );
                    playChime(soundEnabled);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-extrabold bg-[#047857] text-white hover:bg-[#065F46] transition"
                >
                  +1 All Players
                </button>
                {players.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      awardPoints(p.id, 1, `Invisible Ink Co-op Solved`);
                      playChime(soundEnabled);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-[#065F46] border border-[#A7F3D0] hover:bg-[#D1FAE5] transition"
                  >
                    +1 {p.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-[#047857] bg-[#ECFDF5] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-extrabold text-[#065F46]">
                  {winnerBanner === 'sun'
                    ? '☀️ Sun Team Cracked the Case!'
                    : winnerBanner === 'star'
                      ? '⭐ Star Team Cracked the Case!'
                      : '🔎 All 8 Rows Filled — Case Closes Unsolved!'}
                </h3>
                {secretObject && (
                  <p className="text-sm font-semibold text-[#047857] mt-0.5">
                    The Secret Object was: <strong className="uppercase">{secretObject}</strong>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => startFreshCase()}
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
        )
      )}

      {/* Scribe Vault: PrivacyCurtain */}
      <PrivacyCurtain
        mode="tap"
        markerColorId="indigo"
        title={
          secretObject
            ? isCoop
              ? 'Secret Object Locked (Club Scribe Only)'
              : 'Secret Object Locked (Scribes Only)'
            : isCoop
              ? 'Club Scribe: Pick the Secret Object'
              : 'Scribes: Pick Your Secret Object'
        }
        subtitle={
          secretObject
            ? isCoop
              ? 'Tap below ONLY if the Club Scribe needs to re-verify the Secret Object.'
              : 'Tap below ONLY if both Scribes need to re-verify the Secret Object.'
            : isCoop
              ? `The 1 Club Scribe peeks privately at a 6-word Object Card (${ALL_INVISIBLE_INK_OBJECTS.length} objects) and locks in 1 Secret Object while Detectives look away.`
              : `Both Scribes (Sun & Star) peek together at a 6-word Object Card (${ALL_INVISIBLE_INK_OBJECTS.length} objects) and lock in 1 Secret Object.`
        }
        revealLabel={
          secretObject
            ? isCoop
              ? 'Club Scribe Only: Peek at Secret Object'
              : 'Scribes Only: Peek at Secret Object'
            : isCoop
              ? 'Club Scribe Only: Choose Secret Object'
              : 'Scribes Only: Choose Secret Object'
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

      {/* Main Split: Left = Sun & Star 7-Card Question Hands | Right = Live Clue Pad + FREEZE! */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 cardstock-card rounded-2xl p-5 flex flex-col">
          {isCoop ? (
            <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-[#E5DFD3]">
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-extrabold uppercase tracking-wider bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
                <Search className="w-3.5 h-3.5" />
                Detective Club Hand (7 Cards)
              </span>
              <span className="text-xs font-bold text-[#525B6E]">1 Shared Team</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 mb-4">
              <button
                type="button"
                onClick={() => {
                  setActiveTeamTab('sun');
                  setShowAnsweredLog(false);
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
                  setShowAnsweredLog(false);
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
          )}

          {scribeChoicePhase === effectiveTab ? (
            <div className="rounded-2xl border-2 border-[#4F46E5] bg-[#FAF7F2] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#3730A3]">
                  {isCoop
                    ? '🖋️ Club Scribe'
                    : effectiveTab === 'sun'
                      ? '☀️ Sun Scribe'
                      : '⭐ Star Scribe'}
                  : Tap the 1 Question You Will Answer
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
                The unselected question is automatically discarded publicly and your hand refills to 7!
              </p>
              <div className="space-y-2.5">
                {activeOfferList.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleScribePickQuestion(effectiveTab, q)}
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
                  onClick={() => handleMulligan(effectiveTab)}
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
                      onClick={() => toggleOfferQuestion(effectiveTab, q)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl border-2 text-sm font-semibold flex items-center justify-between gap-2 transition ${
                        selected
                          ? isCoop
                            ? 'bg-[#EEF2FF] border-[#4F46E5] text-[#3730A3]'
                            : effectiveTab === 'sun'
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

              <div className="mt-4 pt-3 border-t border-[#E5DFD3]">
                <button
                  type="button"
                  disabled={
                    activeOfferList.length !== 2 ||
                    !!winnerBanner ||
                    (isCoop && coopLettersRemaining <= 0)
                  }
                  onClick={() => {
                    setScribeChoicePhase(effectiveTab);
                    playClick(soundEnabled);
                  }}
                  className={`w-full py-3 px-4 rounded-xl font-bold text-sm text-white shadow-xs transition disabled:opacity-40 ${
                    isCoop
                      ? 'bg-[#3730A3] hover:bg-[#312E81]'
                      : effectiveTab === 'sun'
                        ? 'bg-[#B45309] hover:bg-[#92400E]'
                        : 'bg-[#3730A3] hover:bg-[#312E81]'
                  }`}
                >
                  <span className="inline-flex items-center justify-center gap-2">
                    <Send className="w-4 h-4" />
                    {isCoop && coopLettersRemaining <= 0
                      ? '0 Letters Left — Use Remaining Rows to Guess!'
                      : isCoop
                        ? 'Offer 2 Questions to Club Scribe'
                        : `Offer 2 Questions to ${effectiveTab === 'sun' ? 'Sun' : 'Star'} Scribe`}
                  </span>
                </button>
              </div>
            </>
          )}

          {/* Collapsible Team Answered Questions Peek (Official Step 5) */}
          {activeTabAnswered.length > 0 && (
            <div className="mt-4 pt-3 border-t border-[#E5DFD3]">
              <button
                type="button"
                onClick={() => setShowAnsweredLog((v) => !v)}
                className="w-full flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#3730A3]"
              >
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" />
                  {isCoop
                    ? `Peek Club's Answered Questions (${activeTabAnswered.length})`
                    : `Peek ${activeTeamTab === 'sun' ? 'Sun' : 'Star'} Team's Answered Questions (${activeTabAnswered.length})`}
                </span>
                {showAnsweredLog ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
              {showAnsweredLog && (
                <div className="mt-2 space-y-1 max-h-28 overflow-y-auto">
                  {activeTabAnswered.map((item) => (
                    <div
                      key={item.row}
                      className="text-xs px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] flex items-center justify-between gap-2"
                    >
                      <span className="text-[#1F2430] font-semibold">
                        <strong>R{item.row}:</strong> {item.question}
                      </span>
                      <span className="font-mono font-extrabold text-[#3730A3] shrink-0">
                        {item.letters}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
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

        {/* RIGHT: Live Letter-by-Letter Clue Pad + FREEZE! + Letter-by-Letter Guesser */}
        <div className="lg:col-span-6 space-y-5">
          <div className="cardstock-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  Live Scribe Clue Pad
                </h3>
                <p className="text-xs text-[#525B6E]">
                  Spell clues one letter at a time — Detectives shout <strong>FREEZE!</strong> to
                  stop early!
                </p>
              </div>
              {!isWritingClue &&
                !isGuessingObject &&
                !winnerBanner &&
                (!isCoop || coopLettersRemaining > 0) && (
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

            {guessFeedback && !isWritingClue && (
              <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 text-xs font-bold text-[#92400E]">
                {guessFeedback}
              </div>
            )}

            {isWritingClue ? (
              <div className="space-y-4">
                {isCoop && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] text-xs font-bold text-[#3730A3]">
                    <span>
                      This clue: −{coopLiveLettersCost} letter{coopLiveLettersCost === 1 ? '' : 's'}
                    </span>
                    <span className={coopLettersRemaining <= 3 ? 'text-[#9F1239] font-extrabold' : ''}>
                      {coopLettersRemaining === 0
                        ? 'Inkwell Empty (0 left) — FREEZE or Finish now!'
                        : `${coopLettersRemaining} letter${coopLettersRemaining === 1 ? '' : 's'} left in budget`}
                    </span>
                  </div>
                )}

                {activeQuestion && (
                  <div className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-semibold text-[#525B6E]">
                    Secret Question Chosen{isCoop ? '' : ' (active team only)'}:{' '}
                    <span className="font-bold text-[#1F2430]">{activeQuestion}</span>
                  </div>
                )}

                <div className="whiteboard-frame rounded-2xl p-5 min-h-[88px] flex flex-wrap items-center justify-center gap-1.5">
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

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    disabled={isCoop && coopLettersRemaining <= 0}
                    value={nextCharInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.length > 0) {
                        appendLetterToLiveClue(val.slice(-1));
                      }
                    }}
                    placeholder={
                      isCoop && coopLettersRemaining <= 0
                        ? '0 letters left — tap FREEZE or Finish!'
                        : 'Type next letter here…'
                    }
                    className="flex-1 px-4 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#4F46E5] disabled:bg-[#F5EFE6] disabled:text-[#525B6E]"
                  />
                  <button
                    type="button"
                    onClick={() => appendLetterToLiveClue(' ')}
                    className="px-3 py-2.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    Space
                  </button>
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
                    onClick={() => finishLiveClue('freeze')}
                    className="inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl font-display font-extrabold text-base text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-sm transition"
                  >
                    <Hand className="w-5 h-5" />
                    {isCoop ? 'FREEZE! (Save Letters)' : 'FREEZE! (Stop)'}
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
            ) : isGuessingObject ? (
              <div className="space-y-3 rounded-2xl bg-[#ECFDF5] border-2 border-[#047857] p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#065F46]">
                    🔎 {isCoop ? 'Detective Club' : activeTurnTeam === 'sun' ? 'Sun Team' : 'Star Team'}:
                    Spell Secret Object Letter-by-Letter
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsGuessingObject(false);
                      setLiveGuessPrefix('');
                    }}
                    className="text-xs font-bold text-[#065F46] hover:underline"
                  >
                    Cancel
                  </button>
                </div>
                <div className="whiteboard-frame rounded-xl p-4 min-h-[64px] flex flex-wrap items-center justify-center gap-1.5">
                  {liveGuessPrefix.length === 0 ? (
                    <span className="text-sm font-semibold text-[#525B6E]">
                      Type 1 letter at a time — right letters get a table tap!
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
                  className="w-full px-4 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#047857]"
                />
              </div>
            ) : (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 space-y-3">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#1F2430]">
                      Ready to Guess the Secret Object?
                    </p>
                    <p className="text-xs text-[#525B6E]">
                      {isCoop
                        ? 'Your Detective Club'
                        : activeTurnTeam === 'sun'
                          ? 'Sun Team'
                          : 'Star Team'}{' '}
                      can spell the Secret Object letter-by-letter (right = table tap · wrong = stop
                      hand)!
                    </p>
                  </div>
                  {secretObject && !winnerBanner && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsGuessingObject(true);
                        setLiveGuessPrefix('');
                        setGuessFeedback(null);
                        playClick(soundEnabled);
                      }}
                      className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46]"
                    >
                      <Search className="w-3.5 h-3.5" />
                      Spell Guess
                    </button>
                  )}
                </div>

                <div className="pt-2.5 border-t border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#525B6E]">
                    Or log a physical whiteboard guess:
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={!!winnerBanner}
                      onClick={() => recordManualGuessOutcome(true)}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-40"
                    >
                      Correct! Win
                    </button>
                    <button
                      type="button"
                      disabled={!!winnerBanner}
                      onClick={() => recordManualGuessOutcome(false)}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#BE123C] hover:bg-[#9F1239] disabled:opacity-40"
                    >
                      Wrong Guess
                    </button>
                    {isCoop && coopLettersRemaining <= 0 && !winnerBanner && (
                      <button
                        type="button"
                        onClick={closeCoopAsColdCase}
                        className="px-3 py-2 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                      >
                        Cold Case
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Case Pad (Single Shared Co-op Pad OR 8-Row Sun vs. Star Pad) */}
          {isCoop ? (
            <div className="cardstock-card rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="font-display text-base font-bold text-[#1F2430]">
                  {soloMaxRows}-Row Co-op Detective Pad
                </h3>
                <span className="text-[11px] font-bold text-[#525B6E]">
                  ⭐ Free Bonus Rows: #{coopConfig.bonusRows.join(', #')}
                </span>
              </div>

              <div className="space-y-1.5">
                {Array.from({ length: soloMaxRows }, (_, i) => i + 1).map((rowNum) => {
                  const rowClue = clues.find((c) => c.row === rowNum);
                  const isBonus = coopConfig.bonusRows.includes(rowNum);
                  const isClueRow =
                    rowClue && (rowClue.status === 'freeze' || rowClue.status === 'complete');
                  const rowCost = isClueRow
                    ? Math.max(
                        0,
                        countBudgetLetters(rowClue.letters) - (rowClue.freeBonusLetters ?? 0)
                      )
                    : 0;

                  return (
                    <div
                      key={rowNum}
                      className="grid grid-cols-[28px_1fr] items-center gap-2 p-1.5 rounded-xl border bg-[#FAF7F2] border-[#EDE7DC]"
                    >
                      <div className="text-center">
                        <span className="text-xs font-extrabold text-[#525B6E]">{rowNum}</span>
                      </div>

                      <div
                        className={`px-3 py-1.5 rounded-lg border min-h-[36px] flex items-center justify-between gap-2 ${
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
                                  rowClue.status === 'guess-win'
                                    ? 'text-[#047857]'
                                    : 'text-[#1F2430]'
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
                          <span className="text-[11px] text-[#525B6E]">—</span>
                        )}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isClueRow && (
                            <span className="px-1.5 py-0.5 rounded bg-[#EEF2FF] text-[#3730A3] text-[10px] font-extrabold tabular-nums">
                              −{rowCost}L
                            </span>
                          )}
                          {rowClue?.freeBonusLetters ? (
                            <span className="px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[10px] font-extrabold">
                              +{rowClue.freeBonusLetters}⭐ free
                            </span>
                          ) : null}
                          {isBonus && (
                            <span className="text-[10px]" title="Free Bonus Letter Row (+0 budget)">
                              ⭐
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="cardstock-card rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="font-display text-base font-bold text-[#1F2430]">
                  8-Row Case Pad (Sun vs. Star)
                </h3>
                <span className="text-[11px] font-bold text-[#525B6E]">
                  ⭐ Bonus Letter: Sun #4,6,7 · Star #3,5,6
                </span>
              </div>

              <div className="grid grid-cols-[28px_1fr_1fr] gap-2 text-xs font-extrabold uppercase tracking-wider mb-2 px-1">
                <span />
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
                  const sunBonus = BONUS_LETTER_ROWS.sun.includes(rowNum);
                  const starBonus = BONUS_LETTER_ROWS.star.includes(rowNum);

                  return (
                    <div
                      key={rowNum}
                      className="grid grid-cols-[28px_1fr_1fr] items-center gap-2 p-1.5 rounded-xl border bg-[#FAF7F2] border-[#EDE7DC]"
                    >
                      <div className="text-center">
                        <span className="text-xs font-extrabold text-[#525B6E]">{rowNum}</span>
                      </div>

                      <div
                        className={`px-2.5 py-1.5 rounded-lg border min-h-[34px] flex items-center justify-between gap-1 ${
                          sunBonus ? 'bg-[#FFFBEB] border-[#FDE68A]' : 'bg-white border-[#E5DFD3]'
                        }`}
                      >
                        {sunClue ? (
                          <span className="font-mono text-xs font-extrabold tracking-widest">
                            {sunClue.status === 'guess-miss' ? (
                              <>
                                <span className="text-[#047857]">{sunClue.letters}</span>
                                <span className="text-[#BE123C] line-through ml-0.5">
                                  {sunClue.wrongLetter || '✗'}
                                </span>
                              </>
                            ) : (
                              <span
                                className={
                                  sunClue.status === 'guess-win'
                                    ? 'text-[#047857]'
                                    : 'text-[#1F2430]'
                                }
                              >
                                {sunClue.letters}
                                {sunClue.status === 'freeze'
                                  ? '…'
                                  : sunClue.status === 'complete'
                                    ? '.'
                                    : ''}
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#525B6E]">—</span>
                        )}
                        {sunBonus && (
                          <span className="text-[10px] shrink-0" title="Sun Bonus Letter Row (+1 letter)">
                            ⭐
                          </span>
                        )}
                      </div>

                      <div
                        className={`px-2.5 py-1.5 rounded-lg border min-h-[34px] flex items-center justify-between gap-1 ${
                          starBonus ? 'bg-[#EEF2FF] border-[#C7D2FE]' : 'bg-white border-[#E5DFD3]'
                        }`}
                      >
                        {starClue ? (
                          <span className="font-mono text-xs font-extrabold tracking-widest">
                            {starClue.status === 'guess-miss' ? (
                              <>
                                <span className="text-[#047857]">{starClue.letters}</span>
                                <span className="text-[#BE123C] line-through ml-0.5">
                                  {starClue.wrongLetter || '✗'}
                                </span>
                              </>
                            ) : (
                              <span
                                className={
                                  starClue.status === 'guess-win'
                                    ? 'text-[#047857]'
                                    : 'text-[#1F2430]'
                                }
                              >
                                {starClue.letters}
                                {starClue.status === 'freeze'
                                  ? '…'
                                  : starClue.status === 'complete'
                                    ? '.'
                                    : ''}
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#525B6E]">—</span>
                        )}
                        {starBonus && (
                          <span className="text-[10px] shrink-0" title="Star Bonus Letter Row (+1 letter)">
                            ⭐
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default InvisibleInkCompanion;
