import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Dices,
  Sparkles,
  UserCheck,
  Coins,
  Users,
  X,
  RotateCw,
  RefreshCw,
} from 'lucide-react';
import { useParty, type ToolkitTab } from '../context/PartyContext';
import { MARKER_COLORS, getMarkerColor } from '../utils/colors';
import { playChime, playClick } from '../utils/audio';
import { QuickRosterSheet } from './QuickRosterSheet';

const LETTERS = 'ABCDEFGHIJKLMNOPRSTW'.split(''); // Classic Scattergories / party alphabet

function DieFace({ value, rolling }: { value: number; rolling: boolean }) {
  const pips: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const active = pips[value] || [4];

  return (
    <div
      className={`w-20 h-20 rounded-2xl bg-white border-2 border-[#1F2430] shadow-md p-3 grid grid-cols-3 grid-rows-3 gap-1.5 ${
        rolling ? 'animate-wobble' : ''
      }`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-center">
          {active.includes(idx) && (
            <span className="w-3 h-3 rounded-full bg-[#1F2430]" />
          )}
        </div>
      ))}
    </div>
  );
}

export function PartyToolkit() {
  const {
    toolkitOpen,
    setToolkitOpen,
    toolkitTab,
    openToolkit,
    players,
    soundEnabled,
  } = useParty();

  // Dice state
  const [diceCount, setDiceCount] = useState<1 | 2 | 3>(2);
  const [diceValues, setDiceValues] = useState<number[]>([4, 6]);
  const [diceRolling, setDiceRolling] = useState(false);

  // First Player state
  const [pickingPlayer, setPickingPlayer] = useState(false);
  const [highlightedPlayerId, setHighlightedPlayerId] = useState<string | null>(null);
  const [chosenPlayerId, setChosenPlayerId] = useState<string | null>(null);
  const [rosterOpen, setRosterOpen] = useState(false);

  // Marker Color & Letter Spinner state
  const [spinnerMode, setSpinnerMode] = useState<'color' | 'letter'>('color');
  const [spinning, setSpinning] = useState(false);
  const [pickedColorIdx, setPickedColorIdx] = useState(0);
  const [pickedLetter, setPickedLetter] = useState('M');

  // Coin Flip state
  const [flipping, setFlipping] = useState(false);
  const [coinResult, setCoinResult] = useState<'Heads' | 'Tails'>('Heads');
  const [flipCount, setFlipCount] = useState(0);

  // Refs to ensure animations & audio intervals always clean up on close/unmount/tab-change
  const diceIntervalRef = useRef<number | null>(null);
  const playerIntervalRef = useRef<number | null>(null);
  const spinIntervalRef = useRef<number | null>(null);
  const coinTimeoutRef = useRef<number | null>(null);

  const clearAllAnimations = useCallback(() => {
    if (diceIntervalRef.current !== null) {
      window.clearInterval(diceIntervalRef.current);
      diceIntervalRef.current = null;
      setDiceRolling(false);
    }
    if (playerIntervalRef.current !== null) {
      window.clearInterval(playerIntervalRef.current);
      playerIntervalRef.current = null;
      setPickingPlayer(false);
    }
    if (spinIntervalRef.current !== null) {
      window.clearInterval(spinIntervalRef.current);
      spinIntervalRef.current = null;
      setSpinning(false);
    }
    if (coinTimeoutRef.current !== null) {
      window.clearTimeout(coinTimeoutRef.current);
      coinTimeoutRef.current = null;
      setFlipping(false);
    }
  }, []);

  useEffect(() => {
    if (!toolkitOpen) {
      clearAllAnimations();
      setRosterOpen(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !rosterOpen) setToolkitOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [toolkitOpen, rosterOpen, setToolkitOpen, clearAllAnimations]);

  useEffect(() => {
    return () => clearAllAnimations();
  }, [clearAllAnimations]);

  if (!toolkitOpen) return null;

  const rollDice = (countOverride?: 1 | 2 | 3) => {
    if (diceIntervalRef.current !== null) {
      window.clearInterval(diceIntervalRef.current);
    }
    const count = countOverride ?? diceCount;
    setDiceRolling(true);
    let ticks = 0;
    diceIntervalRef.current = window.setInterval(() => {
      ticks += 1;
      setDiceValues(
        Array.from({ length: count }, () => Math.floor(Math.random() * 6) + 1)
      );
      playClick(soundEnabled);
      if (ticks >= 8) {
        if (diceIntervalRef.current !== null) {
          window.clearInterval(diceIntervalRef.current);
          diceIntervalRef.current = null;
        }
        setDiceRolling(false);
        playChime(soundEnabled);
      }
    }, 65);
  };

  const pickFirstPlayer = () => {
    if (players.length === 0) return;
    if (playerIntervalRef.current !== null) {
      window.clearInterval(playerIntervalRef.current);
    }
    const snapshot = [...players];
    setPickingPlayer(true);
    setChosenPlayerId(null);
    let steps = 0;
    const totalSteps = 12 + Math.floor(Math.random() * 6);
    playerIntervalRef.current = window.setInterval(() => {
      const idx = steps % snapshot.length;
      setHighlightedPlayerId(snapshot[idx].id);
      playClick(soundEnabled);
      steps += 1;
      if (steps >= totalSteps) {
        if (playerIntervalRef.current !== null) {
          window.clearInterval(playerIntervalRef.current);
          playerIntervalRef.current = null;
        }
        const winner = snapshot[Math.floor(Math.random() * snapshot.length)];
        setHighlightedPlayerId(winner.id);
        setChosenPlayerId(winner.id);
        setPickingPlayer(false);
        playChime(soundEnabled);
      }
    }, 85);
  };

  const spinWheel = () => {
    if (spinIntervalRef.current !== null) {
      window.clearInterval(spinIntervalRef.current);
    }
    const activeMode = spinnerMode;
    setSpinning(true);
    let steps = 0;
    const totalSteps = 12;
    spinIntervalRef.current = window.setInterval(() => {
      if (activeMode === 'color') {
        setPickedColorIdx(Math.floor(Math.random() * MARKER_COLORS.length));
      } else {
        setPickedLetter(LETTERS[Math.floor(Math.random() * LETTERS.length)]);
      }
      playClick(soundEnabled);
      steps += 1;
      if (steps >= totalSteps) {
        if (spinIntervalRef.current !== null) {
          window.clearInterval(spinIntervalRef.current);
          spinIntervalRef.current = null;
        }
        setSpinning(false);
        playChime(soundEnabled);
      }
    }, 70);
  };

  const flipCoin = () => {
    if (coinTimeoutRef.current !== null) {
      window.clearTimeout(coinTimeoutRef.current);
    }
    setFlipping(true);
    playClick(soundEnabled);
    coinTimeoutRef.current = window.setTimeout(() => {
      coinTimeoutRef.current = null;
      const next: 'Heads' | 'Tails' = Math.random() < 0.5 ? 'Heads' : 'Tails';
      setCoinResult(next);
      setFlipCount((c) => c + 1);
      setFlipping(false);
      playChime(soundEnabled);
    }, 550);
  };

  const tabs: { id: ToolkitTab; label: string; title: string; icon: typeof Dices }[] = [
    { id: 'dice', label: 'Dice', title: 'Dice Roller', icon: Dices },
    { id: 'first-player', label: 'First', title: 'First Player Picker', icon: UserCheck },
    { id: 'spinner', label: 'Spin', title: 'Color & Letter Spinner', icon: Sparkles },
    { id: 'coin', label: 'Coin', title: 'Coin Flip', icon: Coins },
  ];

  const chosenColor = MARKER_COLORS[pickedColorIdx];
  const chosenPlayer = players.find((p) => p.id === chosenPlayerId);

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#1F2430]/40 backdrop-blur-[2px]">
        <div
          className="fixed inset-0"
          onClick={() => setToolkitOpen(false)}
          aria-hidden="true"
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Party Toolkit"
          className="relative z-10 w-full sm:max-w-xl bg-[#FAF7F2] rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[#E5DFD3] overflow-hidden max-h-[90vh] flex flex-col"
        >
          {/* Mobile bottom-sheet handle */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-white">
            <span className="w-10 h-1 rounded-full bg-[#D3C9B8]" />
          </div>

          {/* Header */}
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-white border-b border-[#E5DFD3] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#1F2430] leading-tight">
                Party Toolkit
              </h2>
              <p className="text-xs text-[#525B6E] truncate">
                Quick tabletop utilities for any game night moment
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToolkitOpen(false)}
              className="p-2 rounded-lg text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6] transition shrink-0"
              aria-label="Close Party Toolkit"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tabs */}
          <div className="px-4 sm:px-5 pt-3.5 pb-2 bg-[#FAF7F2]">
            <div className="grid grid-cols-4 gap-1 sm:gap-1.5 bg-white p-1 rounded-2xl border border-[#E5DFD3]">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = toolkitTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    title={tab.title}
                    onClick={() => openToolkit(tab.id)}
                    className={`flex flex-col items-center justify-center gap-1 py-2 px-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                      active
                        ? 'bg-[#1F2430] text-white shadow-xs'
                        : 'text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="leading-tight whitespace-nowrap">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Body */}
          <div className="p-4 sm:p-6 overflow-y-auto">
          {toolkitTab === 'dice' && (
            <div className="text-center">
              <div className="flex items-center justify-center gap-2 mb-6">
                <span className="text-xs font-bold uppercase tracking-wider text-[#525B6E]">
                  Number of Dice:
                </span>
                {([1, 2, 3] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setDiceCount(n);
                      setDiceValues(Array.from({ length: n }, () => Math.floor(Math.random() * 6) + 1));
                    }}
                    className={`w-9 h-9 rounded-xl font-bold text-sm border transition ${
                      diceCount === n
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-center gap-4 min-h-[100px] mb-5">
                {diceValues.slice(0, diceCount).map((val, idx) => (
                  <DieFace key={idx} value={val} rolling={diceRolling} />
                ))}
              </div>

              <p className="text-sm font-semibold text-[#525B6E] mb-6">
                Total:{' '}
                <span className="font-display text-2xl font-extrabold text-[#1F2430] tabular-nums ml-1">
                  {diceValues.slice(0, diceCount).reduce((a, b) => a + b, 0)}
                </span>
              </p>

              <button
                type="button"
                onClick={() => rollDice()}
                disabled={diceRolling}
                className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 transition shadow-sm"
              >
                <Dices className="w-4 h-4" />
                {diceRolling ? 'Rolling...' : 'Roll Dice'}
              </button>
            </div>
          )}

          {toolkitTab === 'first-player' && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <p className="text-xs font-semibold text-[#525B6E] min-w-0 truncate">
                  Scoreboard roster ({players.length} players)
                </p>
                <button
                  type="button"
                  onClick={() => setRosterOpen(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#1E40AF] bg-[#EFF6FF] border border-[#BFDBFE] hover:bg-[#DBEAFE] transition whitespace-nowrap shrink-0"
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  Edit Players
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-6">
                {players.map((player) => {
                  const color = getMarkerColor(player.colorId);
                  const isHighlighted = highlightedPlayerId === player.id;
                  const isWinner = chosenPlayerId === player.id;
                  return (
                    <div
                      key={player.id}
                      className={`rounded-xl px-3 py-2.5 border-2 transition-all flex items-center gap-2 ${
                        isWinner
                          ? 'bg-white scale-[1.03] shadow-md'
                          : isHighlighted
                            ? 'bg-white shadow-sm'
                            : 'bg-white/80 border-[#E5DFD3]'
                      }`}
                      style={{
                        borderColor: isWinner || isHighlighted ? color.hex : undefined,
                      }}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="text-sm font-bold text-[#1F2430] truncate">
                        {player.name}
                      </span>
                    </div>
                  );
                })}
              </div>

              {chosenPlayer && !pickingPlayer && (
                <div className="mb-5 p-4 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] text-center">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#065F46]">
                    Goes First!
                  </span>
                  <div className="font-display text-2xl font-extrabold text-[#1F2430] mt-0.5">
                    {chosenPlayer.name}
                  </div>
                </div>
              )}

              <div className="text-center">
                <button
                  type="button"
                  onClick={pickFirstPlayer}
                  disabled={pickingPlayer || players.length === 0}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-60 transition shadow-sm"
                >
                  <UserCheck className="w-4 h-4" />
                  {pickingPlayer ? 'Picking...' : 'Pick Random First Player'}
                </button>
              </div>
            </div>
          )}

          {toolkitTab === 'spinner' && (
            <div className="text-center">
              <div className="inline-flex max-w-full rounded-xl bg-white border border-[#D3C9B8] p-1 mb-6">
                <button
                  type="button"
                  onClick={() => setSpinnerMode('color')}
                  className={`px-3 sm:px-4 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                    spinnerMode === 'color'
                      ? 'bg-[#1F2430] text-white'
                      : 'text-[#525B6E] hover:text-[#1F2430]'
                  }`}
                >
                  Dry-Erase Color
                </button>
                <button
                  type="button"
                  onClick={() => setSpinnerMode('letter')}
                  className={`px-3 sm:px-4 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                    spinnerMode === 'letter'
                      ? 'bg-[#1F2430] text-white'
                      : 'text-[#525B6E] hover:text-[#1F2430]'
                  }`}
                >
                  Party Letter (20-Die)
                </button>
              </div>

              {spinnerMode === 'color' ? (
                <div className="mb-6">
                  <div
                    className="mx-auto w-36 h-36 rounded-full border-4 border-white shadow-lg ring-2 ring-[#E5DFD3] flex flex-col items-center justify-center text-white transition-all"
                    style={{ backgroundColor: chosenColor.buttonBg }}
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider opacity-90">
                      Marker
                    </span>
                    <span className="font-display text-xl font-extrabold mt-0.5 px-2 leading-tight">
                      {chosenColor.name}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mb-6">
                  <div className="mx-auto w-36 h-36 rounded-3xl bg-white border-2 border-[#1F2430] shadow-md flex flex-col items-center justify-center">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
                      Letter
                    </span>
                    <span className="font-display text-6xl font-extrabold text-[#1F2430] leading-none mt-1">
                      {pickedLetter}
                    </span>
                  </div>
                  <p className="mt-2.5 text-[11px] font-medium text-[#525B6E]">
                    Classic 20-letter party die (excludes Q, U, V, X, Y, Z)
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={spinWheel}
                disabled={spinning}
                className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-bold text-sm text-white bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-60 transition shadow-sm"
              >
                <RotateCw className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`} />
                {spinning
                  ? 'Spinning...'
                  : spinnerMode === 'color'
                    ? 'Spin Marker Color'
                    : 'Spin Random Letter'}
              </button>
            </div>
          )}

          {toolkitTab === 'coin' && (
            <div className="text-center">
              <div className="my-4 flex justify-center">
                <div
                  className={`w-36 h-36 rounded-full border-4 border-[#B45309] bg-gradient-to-br from-[#FEF3C7] via-[#FDE68A] to-[#F59E0B] shadow-lg flex flex-col items-center justify-center ${
                    flipping ? 'animate-coin-spin' : ''
                  }`}
                >
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#78350F]">
                    Mightboard
                  </span>
                  <span className="font-display text-3xl font-extrabold text-[#1F2430] mt-0.5">
                    {flipping ? '...' : coinResult}
                  </span>
                </div>
              </div>

              <p className="text-xs font-semibold text-[#525B6E] mb-6">
                {flipCount === 0 ? 'Tap below to flip the tie-breaker coin' : `Flip #${flipCount}`}
              </p>

              <button
                type="button"
                onClick={flipCoin}
                disabled={flipping}
                className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-bold text-sm text-white bg-[#B45309] hover:bg-[#92400E] disabled:opacity-60 transition shadow-sm"
              >
                <RefreshCw className={`w-4 h-4 ${flipping ? 'animate-spin' : ''}`} />
                {flipping ? 'Flipping...' : 'Flip Coin'}
              </button>
            </div>
          )}
          </div>
        </div>
      </div>

      <QuickRosterSheet open={rosterOpen} onClose={() => setRosterOpen(false)} />
    </>
  );
}
