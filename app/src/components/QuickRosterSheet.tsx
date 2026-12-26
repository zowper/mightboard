import { useEffect, useRef, useState } from 'react';
import { Check, Plus, RotateCcw, Users, X } from 'lucide-react';
import { useParty } from '../context/PartyContext';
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
  const { players, addPlayer, removePlayer, updatePlayer, resetRoster } =
    useParty();

  const [quickName, setQuickName] = useState('');
  const [colorPickerId, setColorPickerId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setColorPickerId(null);
      setConfirmReset(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#1F2430]/40 backdrop-blur-[2px]">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label="Group Roster"
        className="relative z-10 w-full sm:max-w-md bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E5DFD3] flex flex-col max-h-[88vh] sm:max-h-[84vh] overflow-hidden"
      >
        {/* Mobile bottom-sheet handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-white">
          <span className="w-10 h-1 rounded-full bg-[#D3C9B8]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 bg-white border-b border-[#E5DFD3]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-display text-lg font-bold text-[#1F2430] truncate">
                Players
              </h2>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold tabular-nums bg-[#F5EFE6] text-[#1F2430] border border-[#E5DFD3] shrink-0">
                {players.length}/{MAX_PLAYERS}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6] transition shrink-0"
            aria-label="Close roster"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick-Add Bar */}
        <form
          onSubmit={handleQuickAdd}
          className="px-4 sm:px-5 py-3 bg-[#F5EFE6]/70 border-b border-[#E5DFD3]"
        >
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
              disabled={atCapacity}
              placeholder={
                atCapacity
                  ? 'Max 12 players reached'
                  : 'Add player name…'
              }
              aria-label="Add player name (comma-separated supported)"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-semibold placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={atCapacity || !quickName.trim()}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-45 disabled:cursor-not-allowed transition shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>
          {!atCapacity && (
            <p className="mt-1.5 text-[11px] font-medium text-[#525B6E]">
              Tip: Separate multiple names with commas (e.g. Sam, Maya, Chris)
            </p>
          )}
        </form>

        {/* Player List */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3 space-y-2">
          {players.map((player, idx) => {
            const color = getMarkerColor(player.colorId);
            const pickerOpen = colorPickerId === player.id;
            const canRemove = players.length > MIN_PLAYERS;

            return (
              <div
                key={player.id}
                className="bg-white rounded-xl border border-[#E5DFD3] px-2.5 py-2 shadow-2xs transition"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {/* Color Dot Trigger */}
                  <button
                    type="button"
                    onClick={() =>
                      setColorPickerId(pickerOpen ? null : player.id)
                    }
                    className={`w-7 h-7 rounded-full shrink-0 border-2 border-white shadow-xs transition hover:scale-105 ${
                      pickerOpen
                        ? 'ring-2 ring-[#1F2430]'
                        : 'ring-1 ring-[#D3C9B8]'
                    }`}
                    style={{ backgroundColor: color.buttonBg }}
                    title={`Marker color: ${color.name} — tap to change`}
                    aria-label={`Change marker color for ${player.name}`}
                    aria-expanded={pickerOpen}
                  />

                  {/* Inline Editable Name */}
                  <input
                    type="text"
                    value={player.name}
                    maxLength={24}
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
                    className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white text-[#1F2430] border border-transparent hover:border-[#E5DFD3] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 text-sm font-bold focus:outline-none"
                  />

                  {/* Remove Button (Min 2 Guard) */}
                  <button
                    type="button"
                    onClick={() => removePlayer(player.id)}
                    disabled={!canRemove}
                    className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#BE123C] hover:bg-[#FFF1F2] disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#6B7280] disabled:cursor-not-allowed transition shrink-0"
                    title={
                      canRemove
                        ? `Remove ${player.name}`
                        : 'At least 2 players required'
                    }
                    aria-label={`Remove ${player.name}`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Inline Color Picker Swatches */}
                {pickerOpen && (
                  <div className="mt-2 pt-2 border-t border-[#EDE7DC] grid grid-cols-6 gap-1.5">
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
                          className={`h-7 rounded-lg border-2 flex items-center justify-center text-white transition ${
                            selected
                              ? 'border-[#1F2430] scale-105 shadow-xs'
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
        <div className="px-4 sm:px-5 py-3 bg-white border-t border-[#E5DFD3] flex items-center justify-between gap-2">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-[#525B6E] hover:text-[#9F1239] hover:bg-[#FFF1F2] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset to Default 4
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  resetRoster();
                  setConfirmReset(false);
                  setColorPickerId(null);
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#BE123C] text-white hover:bg-[#9F1239] transition"
              >
                Reset 4
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] transition"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition shrink-0"
          >
            Done
          </button>
        </div>
      </section>
    </div>
  );
}
