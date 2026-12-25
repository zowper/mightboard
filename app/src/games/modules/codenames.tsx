import type React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Crown,
  DoorOpen,
  Eye,
  EyeOff,
  Flag,
  KeyRound,
  Radio,
  RotateCcw,
  Send,
  Shield,
  Shuffle,
  Sparkles,
  Target,
  Trophy,
  Users,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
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
  startingTeam: 'red' | 'blue' = Math.random() < 0.5 ? 'red' : 'blue'
): CodenamesBoard {
  const words = shuffleArray(CODENAMES_WORDS).slice(0, 25);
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
    // Co-op Mode: 9 Emerald Targets, 14 Neutral, 2 Trapdoors in 6 Turns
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
  trapdoor: { bg: '#1F2430', border: '#111827', text: '#FFFFFF', label: 'Trapdoor' },
};

const CodenamesModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<CodenamesPublicState, CodenamesPrivateState>(game.id);

  const [mode, setMode] = useState<CodenamesMode>('teams');
  const [board, setBoard] = useState<CodenamesBoard>(() => createBoard('teams', 1));
  const [revealed, setRevealed] = useState<boolean[]>(() => Array<boolean>(25).fill(false));
  const [activeTeam, setActiveTeam] = useState<ActiveTeam>(() => board.startingTeam);
  const [coopTurnsLeft, setCoopTurnsLeft] = useState(6);
  const [clues, setClues] = useState<ClueEntry[]>([]);
  const [outcome, setOutcome] = useState<WinOutcome>(null);
  const [awardedPlayerIds, setAwardedPlayerIds] = useState<string[]>([]);

  // Spymaster & Live Table settings
  const [spymasterIds, setSpymasterIds] = useState<string[]>([]);
  const [guestsCanTapTiles, setGuestsCanTapTiles] = useState(true);
  const [showKeyOverlayOnGrid, setShowKeyOverlayOnGrid] = useState(true);
  const [curtainKey, setCurtainKey] = useState(0);

  // Clue input state (shared for Host & Guest Spymasters)
  const [clueWord, setClueWord] = useState('');
  const [clueCount, setClueCount] = useState<string>('2');

  const startNewBoard = useCallback(
    (nextMode: CodenamesMode = mode) => {
      const nextStarter: 'red' | 'blue' = Math.random() < 0.5 ? 'red' : 'blue';
      const next = createBoard(nextMode, board.id + 1, nextStarter);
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
    [mode, board.id, soundEnabled]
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
        // Co-op Team Mode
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
          // Neutral ends the turn and consumes 1 turn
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

  // Host receives guest actions (claim Spymaster, submit clue, tap tile if Operative)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (type === 'toggle-spymaster') {
        toggleSpymasterMember(from.id);
      } else if (type === 'submit-clue') {
        const data = payload as { word?: string; count?: string } | undefined;
        if (data?.word) {
          appendClue(data.word, data.count ?? '2', from.name);
        }
      } else if (type === 'reveal-tile') {
        if (!guestsCanTapTiles || spymasterIds.includes(from.id)) return;
        const idx = (payload as { idx?: number } | undefined)?.idx;
        if (typeof idx === 'number') {
          revealTile(idx);
        }
      } else if (type === 'pass-turn') {
        if (!guestsCanTapTiles) return;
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

  // Derived remaining counters for Host/Solo
  const hostCounts = useMemo(() => {
    const redLeft = board.roles.filter((r, i) => r === 'red' && !revealed[i]).length;
    const blueLeft = board.roles.filter((r, i) => r === 'blue' && !revealed[i]).length;
    const emeraldLeft = board.roles.filter((r, i) => r === 'emerald' && !revealed[i]).length;
    return { redLeft, blueLeft, emeraldLeft };
  }, [board.roles, revealed]);

  const renderMiniKeycard = (roles: TileRole[], revealedFlags: boolean[], curMode: CodenamesMode) => (
    <div className="space-y-3">
      <div className="grid grid-cols-5 gap-1.5 max-w-[260px] mx-auto">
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

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold">
        {curMode === 'teams' ? (
          <>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#B91C1C]" /> Red
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#1D4ED8]" /> Blue
            </span>
          </>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#047857]" /> Emerald Target
          </span>
        )}
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5EFE6] text-[#525B6E] border border-[#D3C9B8]">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#E7DFD1] border border-[#C9BFA9]" /> Neutral
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F3F4F6] text-[#1F2430] border border-[#D1D5DB]">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#1F2430]" /> Trapdoor
        </span>
      </div>
    </div>
  );

  const renderWordGrid = (params: {
    words: string[];
    revealedFlags: boolean[];
    visibleRoles: (TileRole | null)[];
    spymasterKeycard: TileRole[] | null;
    canTap: boolean;
    onTap: (idx: number) => void;
    gameOver: boolean;
  }) => {
    const { words, revealedFlags, visibleRoles, spymasterKeycard, canTap, onTap, gameOver } =
      params;

    return (
      <div className="cardstock-card rounded-2xl p-3 sm:p-4">
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
          {words.map((word, idx) => {
            const isRev = revealedFlags[idx];
            const revRole = visibleRoles[idx];
            const spyRole =
              !isRev && showKeyOverlayOnGrid && spymasterKeycard ? spymasterKeycard[idx] : null;

            if (isRev && revRole) {
              const style = ROLE_KEY_STYLE[revRole];
              return (
                <div
                  key={`${word}-${idx}`}
                  className="min-h-[60px] sm:min-h-[78px] rounded-xl border-2 p-1.5 sm:p-2 flex flex-col items-center justify-center text-center shadow-inner transition"
                  style={{
                    backgroundColor: style.bg,
                    borderColor: style.border,
                    color: style.text,
                  }}
                >
                  {revRole === 'trapdoor' ? (
                    <DoorOpen className="w-4 h-4 mb-0.5 opacity-95" />
                  ) : revRole === 'emerald' ? (
                    <Target className="w-3.5 h-3.5 mb-0.5 opacity-90" />
                  ) : null}
                  <span className="font-extrabold text-[10px] sm:text-xs md:text-sm tracking-wide leading-tight break-words uppercase">
                    {word}
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-wider opacity-85 mt-0.5">
                    {style.label}
                  </span>
                </div>
              );
            }

            // End of game reveal of remaining unrevealed tiles (faded preview)
            if (gameOver && revRole) {
              const style = ROLE_KEY_STYLE[revRole];
              return (
                <div
                  key={`${word}-${idx}`}
                  className="min-h-[60px] sm:min-h-[78px] rounded-xl border-2 border-dashed p-1.5 sm:p-2 flex flex-col items-center justify-center text-center opacity-70"
                  style={{
                    backgroundColor: style.bg,
                    borderColor: style.border,
                    color: style.text,
                  }}
                >
                  <span className="font-extrabold text-[10px] sm:text-xs md:text-sm tracking-wide leading-tight break-words uppercase">
                    {word}
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-wider opacity-85 mt-0.5">
                    {style.label}
                  </span>
                </div>
              );
            }

            // Unrevealed active tile (optionally ringed with Spymaster hint border)
            const spyStyle = spyRole ? ROLE_KEY_STYLE[spyRole] : null;
            return (
              <button
                key={`${word}-${idx}`}
                type="button"
                disabled={!canTap}
                onClick={() => onTap(idx)}
                className={`min-h-[60px] sm:min-h-[78px] rounded-xl border-2 p-1.5 sm:p-2 flex flex-col items-center justify-center text-center transition relative ${
                  canTap
                    ? 'bg-[#FAF7F2] hover:bg-white hover:shadow-md active:scale-[0.98]'
                    : 'bg-[#FAF7F2] cursor-default'
                }`}
                style={{
                  borderColor: spyStyle ? spyStyle.bg : '#D3C9B8',
                  boxShadow: spyStyle ? `inset 0 0 0 2px ${spyStyle.bg}33` : undefined,
                }}
              >
                {spyStyle && (
                  <span
                    className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full border border-white"
                    style={{ backgroundColor: spyStyle.bg }}
                    title={`Spymaster Key: ${spyStyle.label}`}
                  />
                )}
                <span className="font-extrabold text-[10px] sm:text-xs md:text-sm tracking-wide text-[#1F2430] leading-tight break-words uppercase">
                  {word}
                </span>
              </button>
            );
          })}
        </div>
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

    const bannerBg = isRedWin
      ? '#FEF2F2'
      : isBlueWin
        ? '#EFF6FF'
        : isCoopWin
          ? '#ECFDF5'
          : '#F3F4F6';
    const bannerBorder = isRedWin
      ? '#B91C1C'
      : isBlueWin
        ? '#1D4ED8'
        : isCoopWin
          ? '#047857'
          : '#1F2430';

    const headline =
      curMode === 'teams'
        ? isTrapdoorLoss
          ? `TRAPDOOR OPENED! ${isRedWin ? 'Red' : 'Blue'} Team Wins!`
          : `${isRedWin ? 'Red' : 'Blue'} Team Found All Agents!`
        : isCoopWin
          ? 'Mission Accomplished! All 9 Emerald Targets Found!'
          : isTrapdoorLoss
            ? 'TRAPDOOR OPENED! Mission Failed!'
            : 'Out of Turns! Try Another Grid!';

    return (
      <div
        className="cardstock-card rounded-2xl p-5 sm:p-6 border-2 text-center space-y-3"
        style={{ backgroundColor: bannerBg, borderColor: bannerBorder }}
      >
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#1F2430] text-white">
          {isTrapdoorLoss ? (
            <DoorOpen className="w-4 h-4" />
          ) : (
            <Trophy className="w-4 h-4 text-[#FBBF24]" />
          )}
          {isTrapdoorLoss ? 'Trapdoor Triggered' : 'Board Complete'}
        </div>
        <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
          {headline}
        </h3>

        {showHostControls && (
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            {players.length > 0 && curOutcome.winner !== 'none' && (
              <div className="w-full space-y-2 pb-2">
                <p className="text-xs font-bold text-[#525B6E]">
                  Award +3 victory points in Scorekeeper:
                </p>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {curMode === 'coop' ? (
                    <button
                      type="button"
                      disabled={awardedPlayerIds.length >= players.length}
                      onClick={() => {
                        players.forEach((p) => {
                          if (!awardedPlayerIds.includes(p.id)) {
                            awardPoints(p.id, 3, 'Codenames Co-op Victory');
                          }
                        });
                        setAwardedPlayerIds(players.map((p) => p.id));
                        playChime(soundEnabled);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-60 transition"
                    >
                      {awardedPlayerIds.length >= players.length ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Trophy className="w-3.5 h-3.5" />
                      )}
                      {awardedPlayerIds.length >= players.length
                        ? 'Awarded +3 pts to All Players!'
                        : 'Award +3 pts to All Players'}
                    </button>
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

            <button
              type="button"
              onClick={() => startNewBoard(mode)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
            >
              <Shuffle className="w-4 h-4" />
              Deal Fresh 5×5 Grid
            </button>
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Trophy className="w-4 h-4 text-[#B45309]" />
              Scoreboard
            </button>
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Live Table · Room {sync.roomCode}
          </div>
          <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
            Syncing Codenames 5×5 Grid…
          </h3>
        </div>
      );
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
      <div className="space-y-5">
        {/* Guest Top Bar */}
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3.5 h-3.5" />
              Live · {pub.mode === 'teams' ? 'Teams' : 'Co-op'}
            </span>
            {pub.mode === 'teams' ? (
              <>
                <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
                  Red Left: {Math.max(0, totalRed - redFound)}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                  Blue Left: {Math.max(0, totalBlue - blueFound)}
                </span>
              </>
            ) : (
              <>
                <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                  Targets Left: {Math.max(0, 9 - emeraldFound)}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                  Turns Left: {pub.coopTurnsLeft}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => sync.sendAction('toggle-spymaster')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                amSpymaster
                  ? 'bg-[#6D28D9] text-white hover:bg-[#5B21B6]'
                  : 'bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              {amSpymaster ? 'Spymaster Active (Switch to Operative)' : 'Claim Spymaster Keycard'}
            </button>
          </div>
        </div>

        {/* Turn Banner */}
        {!pub.outcome && (
          <div
            className="rounded-2xl px-4 py-3 border-2 flex flex-wrap items-center justify-between gap-2"
            style={{
              backgroundColor:
                pub.activeTeam === 'red'
                  ? '#FEF2F2'
                  : pub.activeTeam === 'blue'
                    ? '#EFF6FF'
                    : '#ECFDF5',
              borderColor:
                pub.activeTeam === 'red'
                  ? '#B91C1C'
                  : pub.activeTeam === 'blue'
                    ? '#1D4ED8'
                    : '#047857',
            }}
          >
            <span className="text-sm font-extrabold text-[#1F2430]">
              {pub.mode === 'teams'
                ? `${pub.activeTeam === 'red' ? 'Red' : 'Blue'} Team's Turn`
                : `Co-op Turn · ${pub.coopTurnsLeft} Turns Remaining`}
              {pub.clues[0]
                ? ` · Latest Clue: ${pub.clues[0].word} — ${pub.clues[0].count}`
                : ''}
            </span>
            {pub.guestsCanTapTiles && !amSpymaster && (
              <button
                type="button"
                onClick={() => sync.sendAction('pass-turn')}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                <Flag className="w-3.5 h-3.5" />
                End Turn
              </button>
            )}
          </div>
        )}

        {renderOutcomeBanner(pub.outcome, pub.mode, false)}

        {/* Guest Spymaster Private Keycard */}
        {amSpymaster && priv?.keycard && (
          <div className="cardstock-card rounded-2xl p-4 sm:p-5 border-2 border-[#6D28D9] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#6D28D9]" />
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#5B21B6]">
                  Private Spymaster Keycard (Only on Your Phone)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowKeyOverlayOnGrid((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE] hover:bg-[#EDE9FE] transition"
              >
                {showKeyOverlayOnGrid ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showKeyOverlayOnGrid ? 'Hide Grid Hints' : 'Show Grid Hints'}
              </button>
            </div>

            {renderMiniKeycard(priv.keycard, pub.revealed, pub.mode)}

            {/* Spymaster Clue Submission */}
            {!pub.outcome && (
              <form
                onSubmit={handleGuestClueSubmit}
                className="pt-3 border-t border-[#E5DFD3] flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  value={clueWord}
                  onChange={(e) => setClueWord(e.target.value)}
                  placeholder="Enter 1-word clue..."
                  className="flex-1 min-w-[140px] px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold uppercase focus:outline-none focus:ring-2 focus:ring-[#6D28D9]"
                />
                <select
                  value={clueCount}
                  onChange={(e) => setClueCount(e.target.value)}
                  aria-label="Clue number"
                  className="px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold"
                >
                  {CLUE_COUNTS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={!clueWord.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold text-white bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-50 transition"
                >
                  <Send className="w-4 h-4" />
                  Post Clue
                </button>
              </form>
            )}
          </div>
        )}

        {/* 5x5 Word Grid */}
        {renderWordGrid({
          words: pub.words,
          revealedFlags: pub.revealed,
          visibleRoles: pub.revealedRoles,
          spymasterKeycard: amSpymaster ? priv?.keycard ?? null : null,
          canTap: Boolean(pub.guestsCanTapTiles && !amSpymaster && !pub.outcome),
          onTap: (idx) => sync.sendAction('reveal-tile', { idx }),
          gameOver: pub.outcome !== null,
        })}

        {/* Clue Log */}
        {pub.clues.length > 0 && (
          <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
              Clue History
            </h4>
            <div className="flex flex-wrap gap-2">
              {pub.clues.map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-extrabold border"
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
                  {c.byName ? <span className="font-semibold opacity-75">({c.byName})</span> : null}
                </span>
              ))}
            </div>
          </div>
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
    <div className="space-y-5">
      {/* Top Mode & Controls Bar */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Mode Toggle */}
          <div className="inline-flex rounded-xl p-1 bg-[#F5EFE6] border border-[#E5DFD3]">
            <button
              type="button"
              onClick={() => {
                if (mode !== 'teams') startNewBoard('teams');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                mode === 'teams'
                  ? 'bg-[#1D4ED8] text-white shadow-sm'
                  : 'text-[#1F2430] hover:bg-white/70'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Teams (Red vs Blue)
            </button>
            <button
              type="button"
              onClick={() => {
                if (mode !== 'coop') startNewBoard('coop');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                mode === 'coop'
                  ? 'bg-[#047857] text-white shadow-sm'
                  : 'text-[#1F2430] hover:bg-white/70'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Co-op (9 in 6 Turns)
            </button>
          </div>

          {/* Right Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => startNewBoard(mode)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Shuffle className="w-3.5 h-3.5" />
              New 5×5 Grid
            </button>
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] hover:bg-[#DBEAFE] transition"
            >
              <Trophy className="w-3.5 h-3.5" />
              Scoreboard
            </button>
          </div>
        </div>

        {/* Remaining Counters & Active Turn Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5DFD3]">
          <div className="flex flex-wrap items-center gap-2">
            {mode === 'teams' ? (
              <>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition ${
                    activeTeam === 'red' && !outcome
                      ? 'bg-[#B91C1C] text-white border-[#991B1B] shadow-sm'
                      : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
                  }`}
                >
                  {activeTeam === 'red' && !outcome && <Crown className="w-3.5 h-3.5" />}
                  Red Remaining: {hostCounts.redLeft}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition ${
                    activeTeam === 'blue' && !outcome
                      ? 'bg-[#1D4ED8] text-white border-[#1E40AF] shadow-sm'
                      : 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]'
                  }`}
                >
                  {activeTeam === 'blue' && !outcome && <Crown className="w-3.5 h-3.5" />}
                  Blue Remaining: {hostCounts.blueLeft}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-[#FAF7F2] text-[#525B6E] border border-[#E5DFD3]">
                  <DoorOpen className="w-3.5 h-3.5 text-[#1F2430]" />1 Trapdoor
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[#047857] text-white shadow-sm">
                  <Target className="w-3.5 h-3.5" />
                  Emerald Targets Left: {hostCounts.emeraldLeft} / 9
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                  Turns Remaining: {coopTurnsLeft} / 6
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-[#FAF7F2] text-[#525B6E] border border-[#E5DFD3]">
                  <DoorOpen className="w-3.5 h-3.5 text-[#1F2430]" />2 Trapdoors
                </span>
              </>
            )}
          </div>

          {!outcome && (
            <button
              type="button"
              onClick={passTurn}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-extrabold text-white bg-[#B45309] hover:bg-[#92400E] shadow-sm transition"
            >
              <Flag className="w-3.5 h-3.5" />
              {mode === 'teams'
                ? `Pass Turn to ${activeTeam === 'red' ? 'Blue' : 'Red'}`
                : 'End Co-op Turn (-1 Turn)'}
            </button>
          )}
        </div>

        {/* Live Room Spymaster Seat Assignment */}
        {sync.isLiveRoom && (
          <div className="pt-2 border-t border-[#E5DFD3] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#5B21B6]">
                <KeyRound className="w-3.5 h-3.5" />
                Live Spymaster Seats (Tap to Send Private Keycard):
              </span>
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#525B6E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={guestsCanTapTiles}
                  onChange={(e) => setGuestsCanTapTiles(e.target.checked)}
                  className="rounded border-[#D3C9B8]"
                />
                Operatives can tap tiles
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
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border transition ${
                      isSpy
                        ? 'bg-[#6D28D9] text-white border-[#5B21B6]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    <Shield className="w-3 h-3" />
                    {m.name}
                    {isSpy ? ' · Spymaster' : ''}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Victory / Trapdoor Banner */}
      {renderOutcomeBanner(outcome, mode, true)}

      {/* Main 5×5 Grid */}
      {renderWordGrid({
        words: board.words,
        revealedFlags: revealed,
        visibleRoles: board.roles.map((r, i) => (revealed[i] || outcome !== null ? r : null)),
        spymasterKeycard: hostIsSpymaster ? board.roles : null,
        canTap: !outcome && !hostIsSpymaster,
        onTap: revealTile,
        gameOver: outcome !== null,
      })}

      {/* Clue Input & History + Spymaster Keycard Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Clue Log Panel */}
        <div className="lg:col-span-7 cardstock-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-[#1F2430]">Clue Log</h3>
            <span className="text-xs font-bold text-[#525B6E]">
              {clues.length} clue{clues.length === 1 ? '' : 's'} logged
            </span>
          </div>

          <form onSubmit={handleHostClueSubmit} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={clueWord}
              onChange={(e) => setClueWord(e.target.value)}
              disabled={outcome !== null}
              placeholder="ONE-WORD CLUE"
              className="flex-1 min-w-[160px] px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold uppercase focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
            <select
              value={clueCount}
              onChange={(e) => setClueCount(e.target.value)}
              disabled={outcome !== null}
              aria-label="Clue count"
              className="px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold"
            >
              {CLUE_COUNTS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!clueWord.trim() || outcome !== null}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 shadow-sm transition"
            >
              <Send className="w-4 h-4" />
              Log Clue
            </button>
          </form>

          {clues.length === 0 ? (
            <p className="text-xs text-[#525B6E] bg-[#FAF7F2] border border-[#E5DFD3] rounded-xl p-3">
              Spymasters give a <strong>one-word clue + number</strong> (e.g.{' '}
              <strong>OCEAN — 3</strong>). Operatives tap tiles above to reveal!
            </p>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {clues.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-bold"
                  style={{
                    backgroundColor:
                      c.team === 'red' ? '#FEF2F2' : c.team === 'blue' ? '#EFF6FF' : '#ECFDF5',
                    borderColor:
                      c.team === 'red' ? '#FECACA' : c.team === 'blue' ? '#BFDBFE' : '#A7F3D0',
                    color:
                      c.team === 'red' ? '#991B1B' : c.team === 'blue' ? '#1E40AF' : '#065F46',
                  }}
                >
                  <span className="font-extrabold tracking-wide">
                    {c.team === 'red' ? 'RED' : c.team === 'blue' ? 'BLUE' : 'CO-OP'} · {c.word} —{' '}
                    {c.count}
                  </span>
                  {c.byName && <span className="opacity-75">{c.byName}</span>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Spymaster Keycard Panel */}
        <div className="lg:col-span-5">
          {sync.isLiveRoom ? (
            hostIsSpymaster ? (
              <div className="cardstock-card rounded-2xl p-5 border-2 border-[#6D28D9] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#5B21B6]">
                    <KeyRound className="w-4 h-4" />
                    Your Spymaster Keycard
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowKeyOverlayOnGrid((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]"
                  >
                    {showKeyOverlayOnGrid ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                    {showKeyOverlayOnGrid ? 'Hide Grid Hints' : 'Show Grid Hints'}
                  </button>
                </div>
                {renderMiniKeycard(board.roles, revealed, mode)}
              </div>
            ) : (
              <div className="cardstock-card rounded-2xl p-5 bg-[#FAF7F2] text-center space-y-3">
                <KeyRound className="w-7 h-7 text-[#6D28D9] mx-auto" />
                <h4 className="font-display text-lg font-bold text-[#1F2430]">
                  Operative View Active
                </h4>
                <p className="text-xs text-[#525B6E]">
                  Your keycard is hidden so you can guess fairly! Tap your name above to become a
                  Spymaster if you&apos;re giving clues this round.
                </p>
                <button
                  type="button"
                  onClick={() => toggleSpymasterMember(hostId)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#6D28D9] hover:bg-[#5B21B6] transition"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Switch to Spymaster View
                </button>
              </div>
            )
          ) : (
            <PrivacyCurtain
              mode="hold"
              markerColorId="plum"
              resetKey={curtainKey}
              title="Spymaster 5×5 Keycard"
              subtitle="Spymasters press & hold to privately peek at the color map — release anytime to lock instantly!"
              revealLabel="Hold to Peek Keycard"
            >
              <div className="space-y-3">
                <p className="text-center text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  {mode === 'teams'
                    ? `${board.startingTeam === 'red' ? 'Red' : 'Blue'} Starts (9 words)`
                    : 'Co-op Keycard · 9 Emerald Targets · 2 Trapdoors'}
                </p>
                {renderMiniKeycard(board.roles, revealed, mode)}
              </div>
            </PrivacyCurtain>
          )}
        </div>
      </div>

      {/* Reset Board Helper Footer */}
      {revealed.some(Boolean) && !outcome && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setRevealed(Array<boolean>(25).fill(false));
              setActiveTeam(mode === 'teams' ? board.startingTeam : 'coop');
              setCoopTurnsLeft(6);
              setClues([]);
              playClick(soundEnabled);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#525B6E] hover:text-[#1F2430] transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Reveals on Current Grid
          </button>
        </div>
      )}
    </div>
  );
};

export default CodenamesModule;
