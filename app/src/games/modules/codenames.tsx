import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  DoorOpen,
  Eye,
  EyeOff,
  Flag,
  KeyRound,
  RotateCcw,
  Send,
  Shield,
  Shuffle,
  Target,
  Trophy,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  GuestSyncCard,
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
import { playBuzzer, playChime, playClick } from '../../utils/audio';
import { CODENAMES_WORDS } from '../data/codenames';

type CodenamesMode = 'teams' | 'coop';
type TileRole = 'red' | 'blue' | 'emerald' | 'neutral' | 'trapdoor';
type ActiveTeam = 'red' | 'blue' | 'coop';
type WinOutcome =
  | null
  | { winner: 'red' | 'blue'; reason: 'cleared' | 'trapdoor' }
  | { winner: 'coop'; reason: 'cleared' }
  | { winner: 'none'; reason: 'trapdoor' | 'out-of-turns' };

interface ClueEntry {
  id: string;
  team: ActiveTeam;
  word: string;
  count: string;
  byName?: string;
}

interface CodenamesBoard {
  id: number;
  mode: CodenamesMode;
  startingTeam: 'red' | 'blue';
  words: string[];
  roles: TileRole[];
}

interface CodenamesPublicState {
  boardId: number;
  mode: CodenamesMode;
  startingTeam: 'red' | 'blue';
  activeTeam: ActiveTeam;
  words: string[];
  revealed: boolean[];
  /** STRICT ZERO-LEAK: entry is null unless revealed[i] === true OR game is over! */
  revealedRoles: (TileRole | null)[];
  coopTurnsLeft: number;
  clues: ClueEntry[];
  outcome: WinOutcome;
  spymasterIds: string[];
  guestsCanTapTiles: boolean;
}

interface CodenamesPrivateState {
  isSpymaster: boolean;
  /** STRICT ZERO-LEAK: ONLY populated for verified Spymasters! */
  keycard: TileRole[] | null;
}

function shuffleArray<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createBoard(
  mode: CodenamesMode,
  boardId: number,
  startingTeam: 'red' | 'blue' = Math.random() < 0.5 ? 'red' : 'blue',
  presetWords?: string[]
): CodenamesBoard {
  const words = presetWords && presetWords.length === 25
    ? presetWords
    : shuffleArray(CODENAMES_WORDS).slice(0, 25);
  let rawRoles: TileRole[];
  if (mode === 'teams') {
    const redCount = startingTeam === 'red' ? 9 : 8;
    const blueCount = startingTeam === 'blue' ? 9 : 8;
    rawRoles = [
      ...Array<TileRole>(redCount).fill('red'),
      ...Array<TileRole>(blueCount).fill('blue'),
      ...Array<TileRole>(7).fill('neutral'),
      'trapdoor',
    ];
  } else {
    rawRoles = [
      ...Array<TileRole>(9).fill('emerald'),
      ...Array<TileRole>(14).fill('neutral'),
      'trapdoor',
      'trapdoor',
    ];
  }
  return {
    id: boardId,
    mode,
    startingTeam,
    words,
    roles: shuffleArray(rawRoles),
  };
}

const CLUE_COUNTS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '∞'] as const;

const ROLE_KEY_STYLE: Record<
  TileRole,
  { bg: string; border: string; text: string; label: string }
> = {
  red: { bg: '#B91C1C', border: '#991B1B', text: '#FFFFFF', label: 'Red' },
  blue: { bg: '#1D4ED8', border: '#1E40AF', text: '#FFFFFF', label: 'Blue' },
  emerald: { bg: '#047857', border: '#065F46', text: '#FFFFFF', label: 'Target' },
  neutral: { bg: '#E7DFD1', border: '#C9BFA9', text: '#4B5563', label: 'Neutral' },
  trapdoor: { bg: '#1F2430', border: '#111827', text: '#FFFFFF', label: 'Trapdoor (Instant Loss)' },
};

const CodenamesModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  soundEnabled,
}) => {
  const sync = useGameSync<CodenamesPublicState, CodenamesPrivateState>(game.id);

  const wordDeckRef = useRef<string[]>(shuffleArray(CODENAMES_WORDS));
  const wordCursorRef = useRef<number>(0);

  const drawNext25Words = useCallback((): string[] => {
    if (wordCursorRef.current + 25 > wordDeckRef.current.length) {
      wordDeckRef.current = shuffleArray(CODENAMES_WORDS);
      wordCursorRef.current = 0;
    }
    const slice = wordDeckRef.current.slice(wordCursorRef.current, wordCursorRef.current + 25);
    wordCursorRef.current += 25;
    return slice;
  }, []);

  const [mode, setMode] = useState<CodenamesMode>('teams');
  const [board, setBoard] = useState<CodenamesBoard>(() => {
    const initialWords = wordDeckRef.current.slice(0, 25);
    wordCursorRef.current = 25;
    return createBoard('teams', 1, Math.random() < 0.5 ? 'red' : 'blue', initialWords);
  });
  const [revealed, setRevealed] = useState<boolean[]>(() => Array<boolean>(25).fill(false));
  const [activeTeam, setActiveTeam] = useState<ActiveTeam>(() => board.startingTeam);
  const [coopTurnsLeft, setCoopTurnsLeft] = useState(6);
  const [clues, setClues] = useState<ClueEntry[]>([]);
  const [outcome, setOutcome] = useState<WinOutcome>(null);
  const [awardedPlayerIds, setAwardedPlayerIds] = useState<string[]>([]);

  const [spymasterIds, setSpymasterIds] = useState<string[]>([]);
  const [guestsCanTapTiles, setGuestsCanTapTiles] = useState(true);
  const [showKeyOverlayOnGrid, setShowKeyOverlayOnGrid] = useState(true);
  const [curtainKey, setCurtainKey] = useState(0);

  const [clueWord, setClueWord] = useState('');
  const [clueCount, setClueCount] = useState<string>('2');

  const startNewBoard = useCallback(
    (nextMode: CodenamesMode = mode) => {
      const nextStarter: 'red' | 'blue' = Math.random() < 0.5 ? 'red' : 'blue';
      const next = createBoard(nextMode, board.id + 1, nextStarter, drawNext25Words());
      setMode(nextMode);
      setBoard(next);
      setRevealed(Array<boolean>(25).fill(false));
      setActiveTeam(nextMode === 'teams' ? nextStarter : 'coop');
      setCoopTurnsLeft(6);
      setClues([]);
      setOutcome(null);
      setAwardedPlayerIds([]);
      setClueWord('');
      setClueCount('2');
      setCurtainKey((k) => k + 1);
      playChime(soundEnabled);
    },
    [mode, board.id, soundEnabled, drawNext25Words]
  );

  const revealTile = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= 25 || outcome || revealed[idx]) return;

      const nextRevealed = [...revealed];
      nextRevealed[idx] = true;
      setRevealed(nextRevealed);

      const tileRole = board.roles[idx];

      if (board.mode === 'teams') {
        if (tileRole === 'trapdoor') {
          const winner: 'red' | 'blue' = activeTeam === 'red' ? 'blue' : 'red';
          setOutcome({ winner, reason: 'trapdoor' });
          playBuzzer(soundEnabled);
          return;
        }

        const redLeft = board.roles.filter((r, i) => r === 'red' && !nextRevealed[i]).length;
        const blueLeft = board.roles.filter((r, i) => r === 'blue' && !nextRevealed[i]).length;

        if (redLeft === 0) {
          setOutcome({ winner: 'red', reason: 'cleared' });
          playChime(soundEnabled);
          return;
        }
        if (blueLeft === 0) {
          setOutcome({ winner: 'blue', reason: 'cleared' });
          playChime(soundEnabled);
          return;
        }

        if (tileRole === activeTeam) {
          playChime(soundEnabled);
        } else {
          playClick(soundEnabled);
          setActiveTeam((prev) => (prev === 'red' ? 'blue' : 'red'));
        }
      } else {
        if (tileRole === 'trapdoor') {
          setOutcome({ winner: 'none', reason: 'trapdoor' });
          playBuzzer(soundEnabled);
          return;
        }

        const emeraldLeft = board.roles.filter(
          (r, i) => r === 'emerald' && !nextRevealed[i]
        ).length;

        if (emeraldLeft === 0) {
          setOutcome({ winner: 'coop', reason: 'cleared' });
          playChime(soundEnabled);
          return;
        }

        if (tileRole === 'emerald') {
          playChime(soundEnabled);
        } else {
          playClick(soundEnabled);
          setCoopTurnsLeft((prev) => {
            const nextTurns = Math.max(0, prev - 1);
            if (nextTurns === 0) {
              setOutcome({ winner: 'none', reason: 'out-of-turns' });
              playBuzzer(soundEnabled);
            }
            return nextTurns;
          });
        }
      }
    },
    [outcome, revealed, board.roles, board.mode, activeTeam, soundEnabled]
  );

  const passTurn = useCallback(() => {
    if (outcome) return;
    if (board.mode === 'teams') {
      setActiveTeam((prev) => (prev === 'red' ? 'blue' : 'red'));
      playClick(soundEnabled);
    } else {
      setCoopTurnsLeft((prev) => {
        const nextTurns = Math.max(0, prev - 1);
        if (nextTurns === 0) {
          setOutcome({ winner: 'none', reason: 'out-of-turns' });
          playBuzzer(soundEnabled);
        } else {
          playClick(soundEnabled);
        }
        return nextTurns;
      });
    }
  }, [outcome, board.mode, soundEnabled]);

  const appendClue = useCallback(
    (rawWord: string, count: string, byName?: string) => {
      const clean = rawWord.trim().toUpperCase().replace(/\s+/g, ' ');
      if (!clean) return;
      setClues((prev) => [
        {
          id: `clue-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          team: activeTeam,
          word: clean,
          count,
          byName,
        },
        ...prev,
      ]);
      playClick(soundEnabled);
    },
    [activeTeam, soundEnabled]
  );

  const toggleSpymasterMember = useCallback(
    (memberId: string) => {
      setSpymasterIds((prev) =>
        prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
      );
      playClick(soundEnabled);
    },
    [soundEnabled]
  );

  // Host receives guest actions with strict role & bounds validation
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (type === 'toggle-spymaster') {
        if (!sync.members.some((m) => m.id === from.id)) return;
        toggleSpymasterMember(from.id);
      } else if (type === 'submit-clue') {
        if (outcome || !spymasterIds.includes(from.id)) return;
        const data = payload as { word?: unknown; count?: unknown } | undefined;
        if (typeof data?.word === 'string' && data.word.trim()) {
          const count = typeof data.count === 'string' ? data.count : '2';
          appendClue(data.word, count, from.name);
        }
      } else if (type === 'reveal-tile') {
        if (outcome || !guestsCanTapTiles || spymasterIds.includes(from.id)) return;
        const idx = (payload as { idx?: unknown } | undefined)?.idx;
        if (typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx < 25) {
          revealTile(idx);
        }
      } else if (type === 'pass-turn') {
        if (outcome || !guestsCanTapTiles || spymasterIds.includes(from.id)) return;
        passTurn();
      }
    });
  });

  // Host publishes Live Table State with STRICT ZERO-LEAK PRIVACY
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const revealedRoles: (TileRole | null)[] = board.roles.map((role, idx) =>
      revealed[idx] || outcome !== null ? role : null
    );

    const publicState: CodenamesPublicState = {
      boardId: board.id,
      mode: board.mode,
      startingTeam: board.startingTeam,
      activeTeam,
      words: board.words,
      revealed,
      revealedRoles,
      coopTurnsLeft,
      clues,
      outcome,
      spymasterIds,
      guestsCanTapTiles,
    };

    const privateByMemberId: Record<string, CodenamesPrivateState> = {};
    sync.members.forEach((member) => {
      const isSpy = spymasterIds.includes(member.id);
      privateByMemberId[member.id] = {
        isSpymaster: isSpy,
        keycard: isSpy ? board.roles : null,
      };
    });

    sync.publishState(publicState, privateByMemberId);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    board,
    activeTeam,
    revealed,
    coopTurnsLeft,
    clues,
    outcome,
    spymasterIds,
    guestsCanTapTiles,
  ]);

  const hostCounts = useMemo(() => {
    const redLeft = board.roles.filter((r, i) => r === 'red' && !revealed[i]).length;
    const blueLeft = board.roles.filter((r, i) => r === 'blue' && !revealed[i]).length;
    const emeraldLeft = board.roles.filter((r, i) => r === 'emerald' && !revealed[i]).length;
    return { redLeft, blueLeft, emeraldLeft };
  }, [board.roles, revealed]);

  const renderMiniKeycard = (roles: TileRole[], revealedFlags: boolean[], curMode: CodenamesMode) => (
    <div className="space-y-2.5">
      <div className="grid grid-cols-5 gap-1.5 max-w-[240px] mx-auto">
        {roles.map((role, i) => {
          const style = ROLE_KEY_STYLE[role];
          const isRev = revealedFlags[i];
          return (
            <div
              key={i}
              className="aspect-square rounded-lg border-2 flex items-center justify-center text-[10px] font-extrabold relative transition"
              style={{
                backgroundColor: style.bg,
                borderColor: style.border,
                color: style.text,
                opacity: isRev ? 0.35 : 1,
              }}
              title={`Row ${Math.floor(i / 5) + 1}, Col ${(i % 5) + 1}: ${style.label}`}
            >
              {role === 'trapdoor' ? (
                <DoorOpen className="w-3.5 h-3.5" />
              ) : role === 'emerald' ? (
                <Target className="w-3.5 h-3.5" />
              ) : isRev ? (
                <Check className="w-3.5 h-3.5" />
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold">
        {curMode === 'teams' ? (
          <>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
              <span className="w-2 h-2 rounded-sm bg-[#B91C1C]" /> Red
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
              <span className="w-2 h-2 rounded-sm bg-[#1D4ED8]" /> Blue
            </span>
          </>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
            <span className="w-2 h-2 rounded-sm bg-[#047857]" /> Target
          </span>
        )}
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5EFE6] text-[#525B6E] border border-[#D3C9B8]">
          <span className="w-2 h-2 rounded-sm bg-[#E7DFD1] border border-[#C9BFA9]" /> Neutral
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F3F4F6] text-[#1F2430] border border-[#D1D5DB]">
          <span className="w-2 h-2 rounded-sm bg-[#1F2430]" /> Trapdoor (Instant Loss)
        </span>
      </div>
    </div>
  );

  const getTileWordClasses = (word: string, fullscreen = false): string => {
    const isSingleWord = !word.includes(' ');
    const wrapClass = isSingleWord ? 'whitespace-nowrap' : 'break-words';
    const len = word.length;
    if (fullscreen) {
      if (len <= 6) return `${wrapClass} text-xs sm:text-base md:text-lg`;
      if (len <= 8) return `${wrapClass} text-[10.5px] sm:text-sm md:text-base`;
      if (len <= 10) return `${wrapClass} text-[9px] tracking-tight sm:text-xs md:text-sm`;
      return `${wrapClass} text-[8px] tracking-tighter sm:text-[11px] md:text-sm`;
    }
    if (len <= 6) return `${wrapClass} text-[11px] sm:text-xs md:text-sm`;
    if (len <= 8) return `${wrapClass} text-[9.5px] sm:text-xs md:text-sm`;
    if (len <= 10) return `${wrapClass} text-[8px] tracking-tight sm:text-[11px] md:text-xs`;
    return `${wrapClass} text-[7px] tracking-tighter sm:text-[10px] md:text-xs`;
  };

  // Mobile-safe 5x5 word grid: every single word fits cleanly on ONE line at 390px!
  const renderWordGrid = (params: {
    words: string[];
    revealedFlags: boolean[];
    visibleRoles: (TileRole | null)[];
    spymasterKeycard: TileRole[] | null;
    canTap: boolean;
    onTap: (idx: number) => void;
    gameOver: boolean;
    fullscreen?: boolean;
    tableSubtitle?: string;
  }) => {
    const {
      words,
      revealedFlags,
      visibleRoles,
      spymasterKeycard,
      canTap,
      onTap,
      gameOver,
      fullscreen = false,
      tableSubtitle,
    } = params;

    const tilePad = fullscreen
      ? 'min-h-[60px] sm:min-h-[96px] md:min-h-[108px] px-1 py-1.5 sm:px-2 sm:py-2'
      : 'min-h-[48px] sm:min-h-[76px] px-0.5 py-1 sm:px-1.5 sm:py-2';

    const gridContent = (
      <div className={`grid grid-cols-5 ${fullscreen ? 'gap-1.5 sm:gap-2.5' : 'gap-1 sm:gap-2'}`}>
        {words.map((word, idx) => {
          const isRev = revealedFlags[idx];
          const revRole = visibleRoles[idx];
          const spyRole =
            !fullscreen && !isRev && showKeyOverlayOnGrid && spymasterKeycard
              ? spymasterKeycard[idx]
              : null;
          const wordSizeClass = getTileWordClasses(word, fullscreen);

          if (isRev && revRole) {
            const style = ROLE_KEY_STYLE[revRole];
            return (
              <div
                key={`${word}-${idx}`}
                className={`min-w-0 overflow-hidden ${tilePad} rounded-lg sm:rounded-xl border-2 flex flex-col items-center justify-center text-center shadow-inner transition`}
                style={{
                  backgroundColor: style.bg,
                  borderColor: style.border,
                  color: style.text,
                }}
              >
                {revRole === 'trapdoor' ? (
                  <DoorOpen className="w-3.5 h-3.5 mb-0.5 shrink-0" />
                ) : revRole === 'emerald' ? (
                  <Target className="w-3 h-3 mb-0.5 shrink-0" />
                ) : null}
                <span className={`font-extrabold leading-none uppercase ${wordSizeClass}`}>
                  {word}
                </span>
              </div>
            );
          }

          if (gameOver && revRole) {
            const style = ROLE_KEY_STYLE[revRole];
            return (
              <div
                key={`${word}-${idx}`}
                className={`min-w-0 overflow-hidden ${tilePad} rounded-lg sm:rounded-xl border-2 border-dashed flex flex-col items-center justify-center text-center opacity-70`}
                style={{
                  backgroundColor: style.bg,
                  borderColor: style.border,
                  color: style.text,
                }}
              >
                <span className={`font-extrabold leading-none uppercase ${wordSizeClass}`}>
                  {word}
                </span>
              </div>
            );
          }

          const spyStyle = spyRole ? ROLE_KEY_STYLE[spyRole] : null;
          return (
            <button
              key={`${word}-${idx}`}
              type="button"
              disabled={!canTap}
              onClick={() => onTap(idx)}
              className={`min-w-0 overflow-hidden ${tilePad} rounded-lg sm:rounded-xl border-2 flex flex-col items-center justify-center text-center transition relative ${
                canTap
                  ? 'bg-[#FAF7F2] hover:bg-white hover:shadow-sm active:scale-[0.97]'
                  : 'bg-[#FAF7F2] cursor-default'
              }`}
              style={{
                borderColor: spyStyle ? spyStyle.bg : '#D3C9B8',
                boxShadow: spyStyle ? `inset 0 0 0 2px ${spyStyle.bg}33` : undefined,
              }}
            >
              {spyStyle && (
                <span
                  className="absolute top-1 right-1 w-2 h-2 rounded-full border border-white"
                  style={{ backgroundColor: spyStyle.bg }}
                  title={`Spymaster Key: ${spyStyle.label}`}
                />
              )}
              <span
                className={`font-extrabold text-[#1F2430] leading-none uppercase ${wordSizeClass}`}
              >
                {word}
              </span>
            </button>
          );
        })}
      </div>
    );

    if (fullscreen) {
      return (
        <div className="bg-white rounded-2xl border border-[#E5DFD3] shadow-sm p-2.5 sm:p-5">
          {gridContent}
        </div>
      );
    }

    return (
      <div className="cardstock-card rounded-2xl p-2 sm:p-3.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
            5×5 Word Grid
          </span>
          <ShowTableButton
            title="Codenames 5×5 Grid"
            subtitle={tableSubtitle}
            accentColor={game.accentColor}
          >
            {renderWordGrid({
              words,
              revealedFlags,
              visibleRoles,
              spymasterKeycard: null,
              canTap,
              onTap,
              gameOver,
              fullscreen: true,
            })}
          </ShowTableButton>
        </div>
        {gridContent}
      </div>
    );
  };

  const renderOutcomeBanner = (
    curOutcome: WinOutcome,
    curMode: CodenamesMode,
    showHostControls: boolean
  ) => {
    if (!curOutcome) return null;

    const isTrapdoorLoss = curOutcome.reason === 'trapdoor';
    const isCoopWin = curOutcome.winner === 'coop';
    const isRedWin = curOutcome.winner === 'red';
    const isBlueWin = curOutcome.winner === 'blue';

    const headline =
      curMode === 'teams'
        ? isTrapdoorLoss
          ? `Trapdoor (Instant Loss)! ${isRedWin ? 'Red' : 'Blue'} Team Wins!`
          : `${isRedWin ? 'Red' : 'Blue'} Team Wins!`
        : isCoopWin
          ? 'All 9 Targets Found!'
          : isTrapdoorLoss
            ? 'Trapdoor (Instant Loss) — Mission Failed'
            : 'Out of Turns!';

    return (
      <RoundEndCard
        eyebrow={isTrapdoorLoss ? 'Trapdoor (Instant Loss)' : 'Board Complete'}
        title={headline}
        tone={isRedWin ? 'coral' : isBlueWin ? 'cobalt' : isCoopWin ? 'emerald' : 'neutral'}
        icon={isTrapdoorLoss ? <DoorOpen className="w-5 h-5" /> : <Trophy className="w-5 h-5" />}
        primaryAction={
          showHostControls
            ? {
                label: 'Deal Fresh 5×5 Grid',
                onClick: () => startNewBoard(mode),
                icon: <Shuffle className="w-4 h-4" />,
              }
            : undefined
        }
        waitingMessage={!showHostControls ? 'Waiting for Host to deal a fresh grid…' : undefined}
      >
        {showHostControls && players.length > 0 && curOutcome.winner !== 'none' && (
          <div className="space-y-2">
            <p className="text-xs font-bold text-[#525B6E]">Award +3 victory pts:</p>
            <div className="flex flex-wrap gap-1.5">
              {curMode === 'coop' ? (
                <PrimaryButton
                  size="sm"
                  tone="emerald"
                  disabled={awardedPlayerIds.length >= players.length}
                  icon={
                    awardedPlayerIds.length >= players.length ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Trophy className="w-3.5 h-3.5" />
                    )
                  }
                  onClick={() => {
                    players.forEach((p) => {
                      if (!awardedPlayerIds.includes(p.id)) {
                        awardPoints(p.id, 3, 'Codenames Co-op Victory');
                      }
                    });
                    setAwardedPlayerIds(players.map((p) => p.id));
                    playChime(soundEnabled);
                  }}
                >
                  {awardedPlayerIds.length >= players.length
                    ? 'Awarded +3 to All'
                    : '+3 to All Players'}
                </PrimaryButton>
              ) : (
                players.map((p) => {
                  const col = getMarkerColor(p.colorId);
                  const done = awardedPlayerIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={done}
                      onClick={() => {
                        awardPoints(
                          p.id,
                          3,
                          `Codenames ${isRedWin ? 'Red' : 'Blue'} Team Win`
                        );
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
                })
              )}
            </div>
          </div>
        )}
      </RoundEndCard>
    );
  };

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    const pub = sync.publicState;
    const priv = sync.myPrivate;

    if (!pub) {
      return <GuestSyncCard title="Syncing Codenames Grid…" />;
    }

    const amSpymaster = Boolean(priv?.isSpymaster && priv.keycard);
    const totalRed = pub.startingTeam === 'red' ? 9 : 8;
    const totalBlue = pub.startingTeam === 'blue' ? 9 : 8;
    const redFound = pub.revealedRoles.filter((r, i) => pub.revealed[i] && r === 'red').length;
    const blueFound = pub.revealedRoles.filter((r, i) => pub.revealed[i] && r === 'blue').length;
    const emeraldFound = pub.revealedRoles.filter(
      (r, i) => pub.revealed[i] && r === 'emerald'
    ).length;

    const handleGuestClueSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!clueWord.trim()) return;
      sync.sendAction('submit-clue', { word: clueWord.trim(), count: clueCount });
      setClueWord('');
      playClick(soundEnabled);
    };

    return (
      <div className="space-y-3">
        <CompactScoreStrip
          items={
            pub.mode === 'teams'
              ? [
                  {
                    label: 'Red',
                    value: Math.max(0, totalRed - redFound),
                    dotColor: '#B91C1C',
                    tone: pub.activeTeam === 'red' && !pub.outcome ? 'coral' : 'neutral',
                  },
                  {
                    label: 'Blue',
                    value: Math.max(0, totalBlue - blueFound),
                    dotColor: '#1D4ED8',
                    tone: pub.activeTeam === 'blue' && !pub.outcome ? 'cobalt' : 'neutral',
                  },
                ]
              : [
                  {
                    label: 'Targets',
                    value: Math.max(0, 9 - emeraldFound),
                    tone: 'emerald',
                  },
                  { label: 'Turns', value: pub.coopTurnsLeft, tone: 'amber' },
                ]
          }
          right={
            !pub.outcome && pub.guestsCanTapTiles && !amSpymaster ? (
              <SecondaryButton
                size="sm"
                icon={<Flag className="w-3.5 h-3.5" />}
                onClick={() => sync.sendAction('pass-turn')}
              >
                End Turn
              </SecondaryButton>
            ) : undefined
          }
        />

        {pub.clues[0] && !pub.outcome && (
          <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-3 py-2 text-xs font-extrabold text-[#1F2430] flex items-center justify-between">
            <span>
              Latest Clue: {pub.clues[0].word} — {pub.clues[0].count}
            </span>
            <span className="text-[#525B6E]">
              {pub.activeTeam === 'red'
                ? 'Red Turn'
                : pub.activeTeam === 'blue'
                  ? 'Blue Turn'
                  : 'Co-op'}
            </span>
          </div>
        )}

        {renderOutcomeBanner(pub.outcome, pub.mode, false)}

        {/* 5x5 Word Grid */}
        {renderWordGrid({
          words: pub.words,
          revealedFlags: pub.revealed,
          visibleRoles: pub.revealedRoles,
          spymasterKeycard: amSpymaster ? (priv?.keycard ?? null) : null,
          canTap: Boolean(pub.guestsCanTapTiles && !amSpymaster && !pub.outcome),
          onTap: (idx) => sync.sendAction('reveal-tile', { idx }),
          gameOver: pub.outcome !== null,
          tableSubtitle:
            pub.mode === 'teams'
              ? `Red ${Math.max(0, totalRed - redFound)} · Blue ${Math.max(0, totalBlue - blueFound)}`
              : `Targets ${Math.max(0, 9 - emeraldFound)} · Turns ${pub.coopTurnsLeft}`,
        })}

        {/* Spymaster Keycard or Claim Button */}
        {amSpymaster && priv?.keycard ? (
          <StageCard
            eyebrow="Private Spymaster Keycard"
            hint="Spymaster gives 1-word clues."
            accentColor="#6D28D9"
            headerAction={
              <div className="flex items-center gap-1.5">
                <SecondaryButton
                  size="sm"
                  icon={
                    showKeyOverlayOnGrid ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )
                  }
                  onClick={() => setShowKeyOverlayOnGrid((v) => !v)}
                >
                  {showKeyOverlayOnGrid ? 'Hide Hints' : 'Grid Hints'}
                </SecondaryButton>
                <SecondaryButton
                  size="sm"
                  variant="warm"
                  onClick={() => sync.sendAction('toggle-spymaster')}
                >
                  Operative
                </SecondaryButton>
              </div>
            }
          >
            <div className="space-y-3">
              {renderMiniKeycard(priv.keycard, pub.revealed, pub.mode)}

              {!pub.outcome && (
                <form
                  onSubmit={handleGuestClueSubmit}
                  className="pt-3 border-t border-[#EDE7DC] flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={clueWord}
                    onChange={(e) => setClueWord(e.target.value)}
                    placeholder="1-WORD CLUE"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold uppercase focus:outline-none focus:ring-2 focus:ring-[#6D28D9]"
                  />
                  <select
                    value={clueCount}
                    onChange={(e) => setClueCount(e.target.value)}
                    aria-label="Clue number"
                    className="px-2.5 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold"
                  >
                    {CLUE_COUNTS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <PrimaryButton
                    type="submit"
                    tone="plum"
                    size="sm"
                    disabled={!clueWord.trim()}
                    icon={<Send className="w-3.5 h-3.5" />}
                  >
                    Post
                  </PrimaryButton>
                </form>
              )}
            </div>
          </StageCard>
        ) : (
          <PrimaryButton
            fullWidth
            tone="plum"
            icon={<KeyRound className="w-4 h-4" />}
            onClick={() => sync.sendAction('toggle-spymaster')}
          >
            Claim Spymaster Keycard
          </PrimaryButton>
        )}

        {pub.clues.length > 0 && (
          <CollapsiblePanel title="Clue Log" badge={pub.clues.length}>
            <div className="flex flex-wrap gap-1.5">
              {pub.clues.map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold border"
                  style={{
                    backgroundColor:
                      c.team === 'red' ? '#FEF2F2' : c.team === 'blue' ? '#EFF6FF' : '#ECFDF5',
                    color:
                      c.team === 'red' ? '#991B1B' : c.team === 'blue' ? '#1E40AF' : '#065F46',
                    borderColor:
                      c.team === 'red' ? '#FECACA' : c.team === 'blue' ? '#BFDBFE' : '#A7F3D0',
                  }}
                >
                  {c.word} — {c.count}
                </span>
              ))}
            </div>
          </CollapsiblePanel>
        )}
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const hostId = sync.me?.id ?? 'host';
  const hostIsSpymaster = sync.isLiveRoom && spymasterIds.includes(hostId);

  const handleHostClueSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clueWord.trim()) return;
    appendClue(clueWord, clueCount, sync.me?.name);
    setClueWord('');
  };

  return (
    <div className="space-y-2.5">
      {/* Compact Score Strip + Pass Turn */}
      <CompactScoreStrip
        items={
          mode === 'teams'
            ? [
                {
                  label: 'Red',
                  value: hostCounts.redLeft,
                  dotColor: '#B91C1C',
                  tone: activeTeam === 'red' && !outcome ? 'coral' : 'neutral',
                },
                {
                  label: 'Blue',
                  value: hostCounts.blueLeft,
                  dotColor: '#1D4ED8',
                  tone: activeTeam === 'blue' && !outcome ? 'cobalt' : 'neutral',
                },
              ]
            : [
                { label: 'Targets', value: `${hostCounts.emeraldLeft}/9`, tone: 'emerald' },
                { label: 'Turns', value: `${coopTurnsLeft}/6`, tone: 'amber' },
              ]
        }
        right={
          !outcome ? (
            <PrimaryButton
              size="sm"
              tone={
                mode === 'teams' ? (activeTeam === 'red' ? 'coral' : 'cobalt') : 'amber'
              }
              icon={<Flag className="w-3.5 h-3.5" />}
              onClick={passTurn}
            >
              {mode === 'teams'
                ? `${activeTeam === 'red' ? 'Red' : 'Blue'} · Pass`
                : 'End Turn'}
            </PrimaryButton>
          ) : undefined
        }
      />

      {/* Options Disclosure */}
      <OptionsDisclosure
        summary={[
          mode === 'teams' ? 'Teams' : 'Co-op',
          'New Grid',
          clues.length > 0 ? `${clues.length} Clues` : 'Clue Log',
        ]}
      >
        <ChoicePills
          label="Game Mode"
          value={mode}
          onChange={(next) => {
            if (next !== mode) startNewBoard(next);
          }}
          accentColor={game.accentColor}
          size="sm"
          options={[
            { value: 'teams', label: 'Teams (Red vs Blue)' },
            { value: 'coop', label: 'Co-op (9 in 6 Turns)' },
          ]}
        />

        {sync.isLiveRoom && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5B21B6]">
                Live Spymaster Seats
              </span>
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F2430] cursor-pointer">
                <input
                  type="checkbox"
                  checked={guestsCanTapTiles}
                  onChange={(e) => setGuestsCanTapTiles(e.target.checked)}
                  className="rounded border-[#D3C9B8]"
                />
                Operatives tap tiles
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {sync.members.map((m) => {
                const isSpy = spymasterIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleSpymasterMember(m.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                      isSpy
                        ? 'bg-[#6D28D9] text-white border-[#5B21B6]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    <Shield className="w-3 h-3" />
                    {m.name}
                    {isSpy ? ' · Spy' : ''}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <ConfirmButton
            label="New 5×5 Grid"
            confirmLabel="Confirm New Grid?"
            icon={<Shuffle className="w-3.5 h-3.5" />}
            onConfirm={() => startNewBoard(mode)}
          />

          {revealed.some(Boolean) && !outcome && (
            <ConfirmButton
              label="Reset Reveals"
              confirmLabel="Confirm Reset?"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onConfirm={() => {
                setRevealed(Array<boolean>(25).fill(false));
                setActiveTeam(mode === 'teams' ? board.startingTeam : 'coop');
                setCoopTurnsLeft(6);
                setClues([]);
                playClick(soundEnabled);
              }}
            />
          )}
        </div>
      </OptionsDisclosure>

      {/* Victory / Trapdoor Card */}
      {renderOutcomeBanner(outcome, mode, true)}

      {/* 5×5 Word Grid Immediately Above the Fold */}
      {renderWordGrid({
        words: board.words,
        revealedFlags: revealed,
        visibleRoles: board.roles.map((r, i) => (revealed[i] || outcome !== null ? r : null)),
        spymasterKeycard: hostIsSpymaster ? board.roles : null,
        canTap: !outcome && !hostIsSpymaster,
        onTap: revealTile,
        gameOver: outcome !== null,
        tableSubtitle:
          mode === 'teams'
            ? `Red ${hostCounts.redLeft} · Blue ${hostCounts.blueLeft} · ${activeTeam === 'red' ? 'Red' : 'Blue'} Turn`
            : `Targets ${hostCounts.emeraldLeft}/9 · Turns ${coopTurnsLeft}/6`,
      })}

      {/* Spymaster Keycard Sheet */}
      {sync.isLiveRoom ? (
        hostIsSpymaster ? (
          <StageCard
            eyebrow="Your Spymaster Keycard"
            hint="Spymaster gives 1-word clues."
            accentColor="#6D28D9"
            headerAction={
              <div className="flex items-center gap-1.5">
                <SecondaryButton
                  size="sm"
                  icon={
                    showKeyOverlayOnGrid ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )
                  }
                  onClick={() => setShowKeyOverlayOnGrid((v) => !v)}
                >
                  {showKeyOverlayOnGrid ? 'Hide Hints' : 'Grid Hints'}
                </SecondaryButton>
                <SecondaryButton
                  size="sm"
                  variant="warm"
                  onClick={() => toggleSpymasterMember(hostId)}
                >
                  Operative
                </SecondaryButton>
              </div>
            }
          >
            {renderMiniKeycard(board.roles, revealed, mode)}
          </StageCard>
        ) : (
          <PrimaryButton
            fullWidth
            tone="plum"
            icon={<KeyRound className="w-4 h-4" />}
            onClick={() => toggleSpymasterMember(hostId)}
          >
            Claim Spymaster Keycard
          </PrimaryButton>
        )
      ) : (
        <PassPhoneCard
          mode="hold"
          markerColorId="plum"
          resetKey={curtainKey}
          title="Spymaster Keycard"
          hint={
            mode === 'teams'
              ? `Spymaster gives 1-word clues · ${board.startingTeam === 'red' ? 'Red' : 'Blue'} starts (9).`
              : 'Spymaster gives 1-word clues · 9 Targets.'
          }
          revealLabel="Hold to Peek Keycard"
        >
          {renderMiniKeycard(board.roles, revealed, mode)}
        </PassPhoneCard>
      )}

      {/* Collapsible Clue Log */}
      <CollapsiblePanel
        title="Clue Log"
        badge={clues.length > 0 ? clues.length : undefined}
      >
        <div className="space-y-3">
          <form onSubmit={handleHostClueSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={clueWord}
              onChange={(e) => setClueWord(e.target.value)}
              disabled={outcome !== null}
              placeholder="ONE-WORD CLUE"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold uppercase focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
            <select
              value={clueCount}
              onChange={(e) => setClueCount(e.target.value)}
              disabled={outcome !== null}
              aria-label="Clue count"
              className="px-2.5 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold"
            >
              {CLUE_COUNTS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <PrimaryButton
              type="submit"
              tone="cobalt"
              size="sm"
              disabled={!clueWord.trim() || outcome !== null}
              icon={<Send className="w-3.5 h-3.5" />}
            >
              Log
            </PrimaryButton>
          </form>

          {clues.length > 0 && (
            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {clues.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold"
                  style={{
                    backgroundColor:
                      c.team === 'red' ? '#FEF2F2' : c.team === 'blue' ? '#EFF6FF' : '#ECFDF5',
                    borderColor:
                      c.team === 'red' ? '#FECACA' : c.team === 'blue' ? '#BFDBFE' : '#A7F3D0',
                    color:
                      c.team === 'red' ? '#991B1B' : c.team === 'blue' ? '#1E40AF' : '#065F46',
                  }}
                >
                  <span className="font-extrabold">
                    {c.team === 'red' ? 'RED' : c.team === 'blue' ? 'BLUE' : 'CO-OP'} · {c.word} —{' '}
                    {c.count}
                  </span>
                  {c.byName && <span className="opacity-75">{c.byName}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </CollapsiblePanel>
    </div>
  );
};

export default CodenamesModule;
