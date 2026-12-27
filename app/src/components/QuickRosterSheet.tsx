import { useEffect, useRef, useState } from 'react';
import { Check, Lock, PenTool, Plus, RotateCcw, Users, X } from 'lucide-react';
import { usePartyRoster } from '../context/PartyContext';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { MARKER_COLORS, getMarkerColor } from '../utils/colors';

const MAX_PLAYERS = 12;
const MIN_PLAYERS = 2;

export function QuickRosterSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    players,
    isGuestControlled,
    addPlayer,
    removePlayer,
    updatePlayer,
    resetRoster,
  } = usePartyRoster();

  const [quickName, setQuickName] = useState('');
  const [colorPickerId, setColorPickerId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const sheetRef = useRef<HTMLElement | null>(null);

  useModalBehavior({
    open,
    onClose,
    containerRef: sheetRef,
  });

  useEffect(() => {
    if (!open) {
      setColorPickerId(null);
      setConfirmReset(false);
    }
  }, [open]);

  if (!open) return null;

  const remainingSlots = Math.max(0, MAX_PLAYERS - players.length);
  const atCapacity = remainingSlots === 0;

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (atCapacity) return;

    const raw = quickName.trim();
    if (!raw) return;

    const parsedNames = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, remainingSlots);

    if (parsedNames.length === 0) return;

    parsedNames.forEach((name) => {
      addPlayer(name.slice(0, 24));
    });

    setQuickName('');
    inputRef.current?.focus();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#221D1A]/45 backdrop-blur-[2px]">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />

      <section
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label="Group Roster"
        className="relative z-10 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 flex flex-col max-h-[88vh] sm:max-h-[84vh] overflow-hidden animate-pop-in"
        style={{
          backgroundColor: 'var(--game-page-bg, #FBF6EC)',
          borderColor: 'var(--game-border, #E5D9C5)',
        }}
      >
        {/* Themed Game-Box Top Trim */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{ backgroundImage: 'var(--game-gradient, linear-gradient(135deg, #B45309 0%, #9A3412 100%))' }}
          aria-hidden="true"
        />

        {/* Mobile bottom-sheet handle */}
        <div
          className="sm:hidden flex justify-center pt-2 pb-0.5"
          style={{ backgroundColor: 'var(--game-surface, #FFFDF9)' }}
        >
          <span className="w-10 h-1 rounded-full bg-[#CEBFA7]" />
        </div>

        {/* Header */}
        <div
          className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b"
          style={{
            backgroundColor: 'var(--game-surface, #FFFDF9)',
            borderColor: 'var(--game-border, #E5D9C5)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--game-badge-bg, #FEF3C7)',
                color: 'var(--game-badge-text, #78350F)',
                borderColor: 'var(--game-border, #E5D9C5)',
              }}
            >
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-extrabold text-[#221D1A] truncate leading-tight">
                  Table Roster
                </h2>
                <span
                  className="px-2 py-0.5 rounded-full text-xs font-extrabold tabular-nums border shrink-0"
                  style={{
                    backgroundColor: 'var(--game-badge-bg, #FEF3C7)',
                    color: 'var(--game-badge-text, #78350F)',
                    borderColor: 'var(--game-border, #E5D9C5)',
                  }}
                >
                  {players.length}/{MAX_PLAYERS}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-[#5C5249] flex items-center gap-1 mt-0.5">
                {isGuestControlled ? (
                  <>
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>Controlled by Host</span>
                  </>
                ) : (
                  <>
                    <PenTool className="w-3 h-3 shrink-0" />
                    <span>Pick a dry-erase marker cap for each player</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#5C5249] hover:text-[#221D1A] hover:bg-[#F5ECDC] transition shrink-0"
            aria-label="Close roster"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Guest Read-Only Lock Banner */}
        {isGuestControlled && (
          <div className="px-4 sm:px-5 py-2.5 bg-[#F5ECDC] border-b border-[#DFD2BC] flex items-center justify-between gap-2 text-xs font-extrabold text-[#5C5249]">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Controlled by Host</span>
            </span>
            <span className="text-[11px] font-semibold">Read-only on Guest phones</span>
          </div>
        )}

        {/* Quick-Add Bar */}
        <form
          onSubmit={handleQuickAdd}
          className="px-4 sm:px-5 py-3 border-b"
          style={{
            backgroundColor: 'var(--game-page-bg, #FBF6EC)',
            borderColor: 'var(--game-border, #E5D9C5)',
          }}
        >
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
              disabled={isGuestControlled || atCapacity}
              placeholder={
                isGuestControlled
                  ? 'Roster managed by Host'
                  : atCapacity
                    ? 'Max 12 players reached'
                    : 'Add player name…'
              }
              aria-label="Add player name (comma-separated supported)"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FFFDF9] text-[#221D1A] border-2 border-[#CEBFA7] text-sm font-semibold placeholder:text-[#786C61] focus:outline-none focus:ring-2 focus:ring-[var(--game-primary,#B45309)] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isGuestControlled || atCapacity || !quickName.trim()}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-extrabold btn-tactile disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
              style={{
                backgroundColor: 'var(--game-primary, #B45309)',
                color: 'var(--game-primary-text, #FFFFFF)',
              }}
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>
          {!isGuestControlled && !atCapacity && (
            <p className="mt-1.5 font-marker text-xs text-[#5C5249]">
              Tip: Separate multiple names with commas (e.g. Sam, Maya, Chris)
            </p>
          )}
        </form>

        {/* Player List — Dry-Erase Name Tags */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3 space-y-2 scorepad-paper">
          {players.map((player, idx) => {
            const color = getMarkerColor(player.colorId);
            const pickerOpen = colorPickerId === player.id;
            const canRemove = players.length > MIN_PLAYERS;

            return (
              <div
                key={player.id}
                className="bg-[#FFFDF9] rounded-2xl border-2 px-2.5 py-2 shadow-[0_2px_0_rgba(34,29,26,0.06)] transition"
                style={{ borderColor: pickerOpen ? color.hex : '#E5D9C5' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {/* Dry-Erase Marker Cap Color Trigger */}
                  <button
                    type="button"
                    disabled={isGuestControlled}
                    onClick={() =>
                      setColorPickerId(pickerOpen ? null : player.id)
                    }
                    className={`relative w-8 h-8 rounded-xl shrink-0 border-2 border-white shadow-xs transition hover:scale-105 disabled:hover:scale-100 disabled:cursor-not-allowed flex items-center justify-center ${
                      pickerOpen
                        ? 'ring-2 ring-[#221D1A]'
                        : 'ring-1 ring-[#CEBFA7]'
                    }`}
                    style={{ backgroundColor: color.buttonBg }}
                    title={
                      isGuestControlled
                        ? `Marker color: ${color.name} (Controlled by Host)`
                        : `Marker color: ${color.name} — tap to change`
                    }
                    aria-label={`Change marker color for ${player.name}`}
                    aria-expanded={pickerOpen}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-white/35" aria-hidden="true" />
                  </button>

                  {/* Inline Editable Name (always light warm background) */}
                  <input
                    type="text"
                    value={player.name}
                    maxLength={24}
                    disabled={isGuestControlled}
                    onChange={(e) =>
                      updatePlayer(player.id, { name: e.target.value })
                    }
                    onBlur={(e) => {
                      if (!e.target.value.trim()) {
                        updatePlayer(player.id, { name: `Player ${idx + 1}` });
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.currentTarget.blur();
                      }
                    }}
                    aria-label={`Edit name for Player ${idx + 1}`}
                    className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-[#FFFDF9] text-[#221D1A] border border-transparent hover:border-[#E5D9C5] focus:border-[var(--game-primary,#B45309)] focus:ring-2 focus:ring-[var(--game-primary,#B45309)]/20 text-sm font-bold focus:outline-none disabled:opacity-80"
                  />

                  {/* Remove Button (Min 2 Guard) */}
                  <button
                    type="button"
                    onClick={() => removePlayer(player.id)}
                    disabled={isGuestControlled || !canRemove}
                    className="p-1.5 rounded-lg text-[#786C61] hover:text-[#BE123C] hover:bg-[#FFF1F2] disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#786C61] disabled:cursor-not-allowed transition shrink-0"
                    title={
                      isGuestControlled
                        ? 'Controlled by Host'
                        : canRemove
                          ? `Remove ${player.name}`
                          : 'At least 2 players required'
                    }
                    aria-label={`Remove ${player.name}`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Inline Marker-Cap Color Picker Swatches */}
                {pickerOpen && !isGuestControlled && (
                  <div className="mt-2.5 pt-2.5 border-t border-[#EDE3D2] grid grid-cols-6 gap-1.5">
                    {MARKER_COLORS.map((swatch) => {
                      const selected = swatch.id === player.colorId;
                      return (
                        <button
                          key={swatch.id}
                          type="button"
                          onClick={() => {
                            updatePlayer(player.id, { colorId: swatch.id });
                            setColorPickerId(null);
                          }}
                          className={`h-8 rounded-xl border-2 flex items-center justify-center text-white transition ${
                            selected
                              ? 'border-[#221D1A] scale-105 shadow-xs'
                              : 'border-white hover:scale-105'
                          }`}
                          style={{ backgroundColor: swatch.buttonBg }}
                          title={swatch.name}
                          aria-label={`Set ${player.name} color to ${swatch.name}`}
                        >
                          {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div
          className="px-4 sm:px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3 border-t flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--game-surface, #FFFDF9)',
            borderColor: 'var(--game-border, #E5D9C5)',
          }}
        >
          {!confirmReset ? (
            <button
              type="button"
              disabled={isGuestControlled}
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold text-[#5C5249] hover:text-[#9F1239] hover:bg-[#FFF1F2] disabled:opacity-45 disabled:cursor-not-allowed transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset to Default 4
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={isGuestControlled}
                onClick={() => {
                  resetRoster();
                  setConfirmReset(false);
                  setColorPickerId(null);
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[#BE123C] text-white hover:bg-[#9F1239] disabled:opacity-45 disabled:cursor-not-allowed transition"
              >
                Reset 4
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#FFFDF9] border border-[#CEBFA7] text-[#221D1A] hover:bg-[#F5ECDC] transition"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-sm font-extrabold btn-tactile shrink-0"
            style={{
              backgroundColor: 'var(--game-primary, #221D1A)',
              color: 'var(--game-primary-text, #FFFFFF)',
            }}
          >
            Done
          </button>
        </div>
      </section>
    </div>
  );
}
