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
import { usePartyRoster, type ToolkitTab } from '../context/PartyContext';
import { useModalBehavior } from '../hooks/useModalBehavior';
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
  const isAce = value === 1;

  return (
    <div
      className={`w-20 h-20 rounded-2xl bg-[#FFFDF9] border-2 border-[#221D1A] border-b-[5px] shadow-[0_8px_18px_-6px_rgba(34,29,26,0.28)] p-3 grid grid-cols-3 grid-rows-3 gap-1.5 ${
        rolling ? 'animate-wobble' : ''
      }`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-center">
          {active.includes(idx) && (
            <span
              className={`${
                isAce ? 'w-4 h-4 bg-[#BE123C]' : 'w-3 h-3 bg-[#221D1A]'
              } rounded-full shadow-inner`}
            />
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
  } = usePartyRoster();

  const dialogRef = useRef<HTMLDivElement | null>(null);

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

  useModalBehavior({
    open: toolkitOpen,
    onClose: () => setToolkitOpen(false),
    containerRef: dialogRef,
    closeOnEscape: !rosterOpen,
  });

  useEffect(() => {
    if (!toolkitOpen) {
      clearAllAnimations();
      setRosterOpen(false);
    }
  }, [toolkitOpen, clearAllAnimations]);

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

  const tabs: {
    id: ToolkitTab;
    label: string;
    title: string;
    icon: typeof Dices;
    activeClass: string;
  }[] = [
    {
      id: 'dice',
      label: 'Dice',
      title: 'Dice Roller',
      icon: Dices,
      activeClass: 'bg-[#1D4ED8] text-white shadow-[0_2px_0_#1E3A8A]',
    },
    {
      id: 'first-player',
      label: 'First',
      title: 'First Player Picker',
      icon: UserCheck,
      activeClass: 'bg-[#047857] text-white shadow-[0_2px_0_#065F46]',
    },
    {
      id: 'spinner',
      label: 'Spin',
      title: 'Color & Letter Spinner',
      icon: Sparkles,
      activeClass: 'bg-[#6D28D9] text-white shadow-[0_2px_0_#4C1D95]',
    },
    {
      id: 'coin',
      label: 'Coin',
      title: 'Coin Flip',
      icon: Coins,
      activeClass: 'bg-[#B45309] text-white shadow-[0_2px_0_#78350F]',
    },
  ];

  const chosenColor = MARKER_COLORS[pickedColorIdx];
  const chosenPlayer = players.find((p) => p.id === chosenPlayerId);

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#221D1A]/45 backdrop-blur-[3px]">
        <div
          className="fixed inset-0"
          onClick={() => setToolkitOpen(false)}
          aria-hidden="true"
        />
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Party Toolkit"
          className="relative z-10 w-full sm:max-w-xl bg-[#FBF6EC] paper-canvas rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#DFD2BC] overflow-hidden max-h-[90vh] flex flex-col animate-pop-in pb-[env(safe-area-inset-bottom)]"
        >
          {/* Multi-color tabletop dry-erase trim */}
          <div
            className="h-1.5 w-full shrink-0"
            style={{
              background:
                'linear-gradient(90deg, #1D4ED8 0%, #047857 34%, #6D28D9 67%, #D97706 100%)',
            }}
            aria-hidden="true"
          />

          {/* Mobile bottom-sheet handle */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-[#FFFDF9]">
            <span className="w-10 h-1 rounded-full bg-[#CEBFA7]" />
          </div>

          {/* Header */}
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#FFFDF9] border-b-2 border-[#E5D9C5] flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-[#F5F3FF] border-2 border-[#C4B5FD] text-[#6D28D9] flex items-center justify-center shrink-0 -rotate-2 shadow-2xs">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#221D1A] leading-tight">
                  Party Toolkit
                </h2>
                <p className="font-hand text-sm font-bold text-[#6E5C49] truncate">
                  Dice, randomizers &amp; tie-breakers right on the table
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setToolkitOpen(false)}
              className="p-2 rounded-xl text-[#5C5249] hover:text-[#221D1A] hover:bg-[#F5ECDC] border border-transparent hover:border-[#E5D9C5] transition shrink-0"
              aria-label="Close Party Toolkit"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tabs */}
          <div className="px-4 sm:px-5 pt-3.5 pb-2">
            <div className="grid grid-cols-4 gap-1.5 bg-[#FFFDF9] p-1.5 rounded-2xl border-2 border-[#E5D9C5] shadow-2xs">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = toolkitTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    title={tab.title}
                    onClick={() => openToolkit(tab.id)}
                    className={`flex flex-col items-center justify-center gap-1 py-2 px-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition ${
                      active
                        ? tab.activeClass
                        : 'text-[#5C5249] hover:text-[#221D1A] hover:bg-[#F5ECDC]'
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
              <div className="text-center cardstock-card rounded-2xl p-5 sm:p-6">
                <div className="flex items-center justify-center gap-2 mb-6">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#5C5249]">
                    Dice Count:
                  </span>
                  {([1, 2, 3] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        setDiceCount(n);
                        setDiceValues(
                          Array.from({ length: n }, () => Math.floor(Math.random() * 6) + 1)
                        );
                      }}
                      className={`w-9 h-9 rounded-xl font-extrabold text-sm border-2 transition ${
                        diceCount === n
                          ? 'bg-[#1D4ED8] text-white border-[#1E3A8A] shadow-[0_2px_0_#1E3A8A]'
                          : 'bg-[#FBF6EC] text-[#221D1A] border-[#CEBFA7] hover:bg-[#F5ECDC]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-center gap-4 min-h-[104px] mb-5">
                  {diceValues.slice(0, diceCount).map((val, idx) => (
                    <DieFace key={idx} value={val} rolling={diceRolling} />
                  ))}
                </div>

                <div className="inline-flex items-baseline gap-2 px-4 py-1.5 rounded-full bg-[#EFF6FF] border-2 border-[#BFDBFE] mb-6">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#1E40AF]">
                    Total
                  </span>
                  <span className="font-display text-2xl font-extrabold text-[#1E3A8A] tabular-nums">
                    {diceValues.slice(0, diceCount).reduce((a, b) => a + b, 0)}
                  </span>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => rollDice()}
                    disabled={diceRolling}
                    className="btn-tactile inline-flex items-center justify-center gap-2 px-8 py-3 rounded-2xl font-extrabold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] border-2 border-[#1E3A8A] disabled:opacity-60 transition"
                  >
                    <Dices className="w-4 h-4" />
                    {diceRolling ? 'Rolling...' : 'Roll Dice'}
                  </button>
                </div>
              </div>
            )}

            {toolkitTab === 'first-player' && (
              <div className="cardstock-card rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2 mb-3.5">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#5C5249] min-w-0 truncate">
                    Table Roster ({players.length} players)
                  </p>
                  <button
                    type="button"
                    onClick={() => setRosterOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold text-[#1E3A8A] bg-[#EFF6FF] border-2 border-[#93C5FD] hover:bg-[#DBEAFE] transition whitespace-nowrap shrink-0"
                  >
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    Edit Players
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-5">
                  {players.map((player) => {
                    const color = getMarkerColor(player.colorId);
                    const isHighlighted = highlightedPlayerId === player.id;
                    const isWinner = chosenPlayerId === player.id;
                    return (
                      <div
                        key={player.id}
                        className={`rounded-2xl px-3 py-2.5 border-2 transition-all flex items-center gap-2 ${
                          isWinner
                            ? 'scale-[1.04] shadow-md'
                            : isHighlighted
                              ? 'shadow-sm'
                              : 'bg-[#FFFDF9] border-[#E5D9C5]'
                        }`}
                        style={{
                          backgroundColor: isWinner || isHighlighted ? color.softBg : undefined,
                          borderColor: isWinner || isHighlighted ? color.hex : undefined,
                        }}
                      >
                        <span
                          className="w-4 h-4 rounded-full shrink-0 border-2 border-white shadow-2xs"
                          style={{ backgroundColor: color.hex }}
                        />
                        <span className="text-sm font-extrabold text-[#221D1A] truncate">
                          {player.name}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {chosenPlayer && !pickingPlayer && (
                  <div className="mb-5 p-4 rounded-2xl sticky-note-mint text-center animate-pop-in">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#065F46]">
                      Up First!
                    </span>
                    <div className="font-display text-2xl font-extrabold text-[#064E3B] mt-0.5">
                      {chosenPlayer.name}
                    </div>
                  </div>
                )}

                <div className="text-center">
                  <button
                    type="button"
                    onClick={pickFirstPlayer}
                    disabled={pickingPlayer || players.length === 0}
                    className="btn-tactile inline-flex items-center justify-center gap-2 px-7 py-3 rounded-2xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] border-2 border-[#065F46] disabled:opacity-60 transition"
                  >
                    <UserCheck className="w-4 h-4" />
                    {pickingPlayer ? 'Picking...' : 'Pick Random First Player'}
                  </button>
                </div>
              </div>
            )}

            {toolkitTab === 'spinner' && (
              <div className="text-center cardstock-card rounded-2xl p-5 sm:p-6">
                <div className="inline-flex max-w-full rounded-2xl bg-[#FBF6EC] border-2 border-[#DFD2BC] p-1 mb-6">
                  <button
                    type="button"
                    onClick={() => setSpinnerMode('color')}
                    className={`px-3.5 sm:px-4 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition ${
                      spinnerMode === 'color'
                        ? 'bg-[#6D28D9] text-white shadow-2xs'
                        : 'text-[#5C5249] hover:text-[#221D1A]'
                    }`}
                  >
                    Dry-Erase Color
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpinnerMode('letter')}
                    className={`px-3.5 sm:px-4 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition ${
                      spinnerMode === 'letter'
                        ? 'bg-[#6D28D9] text-white shadow-2xs'
                        : 'text-[#5C5249] hover:text-[#221D1A]'
                    }`}
                  >
                    Party Letter (20-Die)
                  </button>
                </div>

                {spinnerMode === 'color' ? (
                  <div className="mb-6">
                    <div
                      className={`mx-auto w-36 h-36 rounded-full border-4 border-[#FFFDF9] shadow-[0_8px_20px_-6px_rgba(34,29,26,0.3)] ring-4 ring-[#E5D9C5] flex flex-col items-center justify-center text-white transition-all ${
                        spinning ? 'scale-105' : ''
                      }`}
                      style={{ backgroundColor: chosenColor.buttonBg }}
                    >
                      <span className="text-[10px] font-extrabold uppercase tracking-widest opacity-90">
                        Marker
                      </span>
                      <span className="font-display text-xl font-extrabold mt-0.5 px-2 leading-tight">
                        {chosenColor.name}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="mb-6">
                    <div
                      className={`mx-auto w-36 h-36 rounded-3xl bg-[#FFFDF5] border-2 border-[#221D1A] border-b-[6px] shadow-[0_10px_22px_-8px_rgba(34,29,26,0.28)] flex flex-col items-center justify-center ${
                        spinning ? 'animate-wobble' : ''
                      }`}
                    >
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#78350F]">
                        Letter
                      </span>
                      <span className="font-display text-6xl font-extrabold text-[#221D1A] leading-none mt-1">
                        {pickedLetter}
                      </span>
                    </div>
                    <p className="mt-3 font-hand text-sm font-bold text-[#6E5C49]">
                      Classic 20-letter party die (excludes Q, U, V, X, Y, Z)
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={spinWheel}
                  disabled={spinning}
                  className="btn-tactile inline-flex items-center justify-center gap-2 px-7 py-3 rounded-2xl font-extrabold text-sm text-white bg-[#6D28D9] hover:bg-[#5B21B6] border-2 border-[#4C1D95] disabled:opacity-60 transition"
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
              <div className="text-center cardstock-card rounded-2xl p-5 sm:p-6">
                <div className="my-4 flex justify-center">
                  <div
                    className={`w-36 h-36 rounded-full border-4 border-[#92400E] bg-gradient-to-br from-[#FEF9C3] via-[#FCD34D] to-[#D97706] shadow-[0_8px_20px_-6px_rgba(146,64,14,0.45)] ring-4 ring-[#FEF3C7] flex flex-col items-center justify-center ${
                      flipping ? 'animate-coin-spin' : ''
                    }`}
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#78350F]">
                      Mightboard
                    </span>
                    <span className="font-display text-3xl font-extrabold text-[#221D1A] mt-0.5">
                      {flipping ? '...' : coinResult}
                    </span>
                  </div>
                </div>

                <p className="font-hand text-base font-bold text-[#6E5C49] mb-5">
                  {flipCount === 0
                    ? 'Tap below to settle the tie with a coin flip!'
                    : `Flip #${flipCount}`}
                </p>

                <button
                  type="button"
                  onClick={flipCoin}
                  disabled={flipping}
                  className="btn-tactile inline-flex items-center justify-center gap-2 px-7 py-3 rounded-2xl font-extrabold text-sm text-white bg-[#B45309] hover:bg-[#92400E] border-2 border-[#78350F] disabled:opacity-60 transition"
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
