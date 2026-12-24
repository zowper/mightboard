import { useEffect, useState } from 'react';
import {
  Crown,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
  Undo2,
  Users,
  X,
  Palette,
} from 'lucide-react';
import { useParty } from '../context/PartyContext';
import { MARKER_COLORS, getMarkerColor } from '../utils/colors';

const QUICK_DELTAS = [1, 2, 3, 5];

export function ScorekeeperDrawer() {
  const {
    players,
    teams,
    teamMode,
    setTeamMode,
    history,
    addPlayer,
    removePlayer,
    updatePlayer,
    updateTeamName,
    awardPoints,
    undoLastScore,
    resetScores,
    scorekeeperOpen,
    setScorekeeperOpen,
  } = useParty();

  const [colorPickerPlayerId, setColorPickerPlayerId] = useState<string | null>(null);
  const [customIncrements, setCustomIncrements] = useState<Record<string, string>>({});
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!scorekeeperOpen) {
      setConfirmReset(false);
      setColorPickerPlayerId(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setScorekeeperOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scorekeeperOpen, setScorekeeperOpen]);

  if (!scorekeeperOpen) return null;

  const maxScore = players.reduce((max, p) => Math.max(max, p.score), 0);
  const hasLeader = maxScore > 0;

  // Compute team standings
  const activeTeams = teams.map((team) => {
    const members = players.filter((p) => p.teamId === team.id);
    const total = members.reduce((sum, m) => sum + m.score, 0);
    return { ...team, members, total };
  });
  const maxTeamScore = activeTeams.reduce((max, t) => Math.max(max, t.total), 0);

  const handleCustomSubmit = (playerId: string) => {
    const val = parseInt(customIncrements[playerId] || '', 10);
    if (!Number.isNaN(val) && val !== 0) {
      awardPoints(playerId, val, 'Custom adjustment');
      setCustomIncrements((prev) => ({ ...prev, [playerId]: '' }));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1F2430]/35 backdrop-blur-[2px]">
      <div
        className="fixed inset-0"
        onClick={() => setScorekeeperOpen(false)}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Universal Scorekeeper"
        className="relative z-10 w-full max-w-lg bg-[#FAF7F2] h-full shadow-2xl border-l border-[#E5DFD3] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E5DFD3]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#1F2430] leading-tight">
                Scorekeeper
              </h2>
              <p className="text-xs text-[#525B6E]">
                {players.length}/12 whiteboards • Saved automatically
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setScorekeeperOpen(false)}
            className="p-2 rounded-lg text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6] transition"
            aria-label="Close scorekeeper"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="px-5 py-3 bg-[#F5EFE6]/70 border-b border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2">
          {/* Individual vs Team Mode Toggle */}
          <div className="inline-flex rounded-xl bg-white border border-[#D3C9B8] p-0.5">
            <button
              type="button"
              onClick={() => setTeamMode(false)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                !teamMode
                  ? 'bg-[#1F2430] text-white'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              Players
            </button>
            <button
              type="button"
              onClick={() => setTeamMode(true)}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                teamMode
                  ? 'bg-[#1F2430] text-white'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Teams
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={undoLastScore}
              disabled={history.length === 0}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] disabled:opacity-45 disabled:cursor-not-allowed transition"
              title="Undo last score change"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Undo
            </button>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white border border-[#D3C9B8] text-[#9F1239] hover:bg-[#FFF1F2] transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Zero All
              </button>
            ) : (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    resetScores();
                    setConfirmReset(false);
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#BE123C] text-white hover:bg-[#9F1239] transition"
                >
                  Confirm Zero
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-1.5 rounded-lg text-xs font-semibold bg-white border border-[#D3C9B8] text-[#1F2430]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Team Standings Summary when Team Mode is ON */}
          {teamMode && (
            <div className="grid grid-cols-2 gap-2.5">
              {activeTeams.map((team) => {
                const color = getMarkerColor(team.colorId);
                const isTeamLeader = maxTeamScore > 0 && team.total === maxTeamScore;
                return (
                  <div
                    key={team.id}
                    className="cardstock-card rounded-xl p-3 border-t-4"
                    style={{ borderTopColor: color.hex }}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                        <input
                          type="text"
                          value={team.name}
                          onChange={(e) => updateTeamName(team.id, e.target.value)}
                          onBlur={(e) => {
                            if (!e.target.value.trim()) {
                              updateTeamName(team.id, `Team ${team.id.slice(-1).toUpperCase()}`);
                            }
                          }}
                          aria-label="Team name"
                          className="w-full text-xs font-bold text-[#1F2430] bg-white border border-transparent hover:border-[#D3C9B8] focus:border-[#2563EB] rounded px-1.5 py-0.5 focus:outline-none"
                        />
                      {isTeamLeader && (
                        <Crown className="w-4 h-4 text-[#D97706] shrink-0 fill-[#FDE68A]" />
                      )}
                    </div>
                    <div className="flex items-baseline justify-between px-1.5">
                      <span className="text-2xl font-display font-bold tabular-nums text-[#1F2430]">
                        {team.total}
                      </span>
                      <span className="text-[11px] font-medium text-[#525B6E]">
                        {team.members.length} {team.members.length === 1 ? 'player' : 'players'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Player Cards */}
          <div className="space-y-3">
            {players.map((player, playerIdx) => {
              const color = getMarkerColor(player.colorId);
              const isLeader = hasLeader && player.score === maxScore;
              const pickerOpen = colorPickerPlayerId === player.id;

              return (
                <div
                  key={player.id}
                  className="cardstock-card rounded-2xl p-3.5 transition-all"
                  style={{
                    borderLeftWidth: '5px',
                    borderLeftColor: color.hex,
                  }}
                >
                  {/* Top Row: Marker Swatch, Name Input, Team Select, Score, Delete */}
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setColorPickerPlayerId(pickerOpen ? null : player.id)
                      }
                      className="w-8 h-8 rounded-full shrink-0 border-2 border-white shadow-sm ring-1 ring-[#D3C9B8] flex items-center justify-center text-white transition hover:scale-105"
                      style={{ backgroundColor: color.buttonBg }}
                      title={`Marker color: ${color.name} (click to change)`}
                      aria-label={`Change marker color for ${player.name}`}
                    >
                      <Palette className="w-3.5 h-3.5" />
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={player.name}
                          onChange={(e) => updatePlayer(player.id, { name: e.target.value })}
                          onBlur={(e) => {
                            if (!e.target.value.trim()) {
                              updatePlayer(player.id, { name: `Player ${playerIdx + 1}` });
                            }
                          }}
                          aria-label="Player name"
                          className="w-full px-2 py-1 rounded-lg bg-white border border-[#E5DFD3] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 text-sm font-bold text-[#1F2430] focus:outline-none"
                        />
                        {isLeader && (
                          <span
                            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] shrink-0"
                            title="Current leader"
                          >
                            <Crown className="w-3 h-3 fill-[#F59E0B] text-[#B45309]" />
                            Lead
                          </span>
                        )}
                      </div>

                      {teamMode && (
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-[#525B6E]">Team:</span>
                          <select
                            value={player.teamId || 'team-a'}
                            onChange={(e) => updatePlayer(player.id, { teamId: e.target.value })}
                            aria-label={`Team for ${player.name}`}
                            className="text-xs font-semibold bg-white text-[#1F2430] border border-[#D3C9B8] rounded-md px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                          >
                            {teams.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="text-right shrink-0 pl-1">
                      <div className="font-display text-2xl font-extrabold tabular-nums text-[#1F2430] leading-none">
                        {player.score}
                      </div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                        pts
                      </span>
                    </div>

                    {players.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removePlayer(player.id)}
                        className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#BE123C] hover:bg-[#FFF1F2] transition shrink-0"
                        title={`Remove ${player.name}`}
                        aria-label={`Remove ${player.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Expandable Marker Color Palette */}
                  {pickerOpen && (
                    <div className="mt-3 p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3]">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mb-2">
                        Pick Dry-Erase Marker Color
                      </p>
                      <div className="grid grid-cols-6 gap-2">
                        {MARKER_COLORS.map((swatch) => {
                          const selected = swatch.id === player.colorId;
                          return (
                            <button
                              key={swatch.id}
                              type="button"
                              onClick={() => {
                                updatePlayer(player.id, { colorId: swatch.id });
                                setColorPickerPlayerId(null);
                              }}
                              className={`h-8 rounded-lg border-2 transition flex items-center justify-center text-[10px] font-bold text-white ${
                                selected
                                  ? 'border-[#1F2430] scale-105 shadow-sm'
                                  : 'border-white hover:scale-105'
                              }`}
                              style={{ backgroundColor: swatch.buttonBg }}
                              title={swatch.name}
                              aria-label={swatch.name}
                            >
                              {selected ? '✓' : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Quick Score Controls */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => awardPoints(player.id, -1)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white border border-[#D3C9B8] text-[#9F1239] hover:bg-[#FFF1F2] transition"
                    >
                      −1
                    </button>
                    {QUICK_DELTAS.map((delta) => (
                      <button
                        key={delta}
                        type="button"
                        onClick={() => awardPoints(player.id, delta)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-bold border transition"
                        style={{
                          backgroundColor: color.softBg,
                          color: color.softText,
                          borderColor: color.borderHex,
                        }}
                      >
                        +{delta}
                      </button>
                    ))}

                    <div className="ml-auto flex items-center gap-1">
                      <input
                        type="number"
                        placeholder="±#"
                        value={customIncrements[player.id] ?? ''}
                        onChange={(e) =>
                          setCustomIncrements((prev) => ({
                            ...prev,
                            [player.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleCustomSubmit(player.id);
                        }}
                        aria-label={`Custom points for ${player.name}`}
                        className="w-16 px-2 py-1 rounded-lg bg-white border border-[#D3C9B8] text-xs font-semibold text-[#1F2430] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                      />
                      <button
                        type="button"
                        onClick={() => handleCustomSubmit(player.id)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#1F2430] text-white hover:bg-[#11151D] transition"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add Player Button */}
          {players.length < 12 && (
            <button
              type="button"
              onClick={() => addPlayer()}
              className="w-full py-3 rounded-xl border-2 border-dashed border-[#C7BCA9] bg-white hover:bg-[#F5EFE6] text-sm font-bold text-[#1F2430] flex items-center justify-center gap-2 transition"
            >
              <Plus className="w-4 h-4 text-[#2563EB]" />
              Add Whiteboard Player ({players.length}/12)
            </button>
          )}

          {/* Recent Score Activity */}
          {history.length > 0 && (
            <div className="pt-3 border-t border-[#E5DFD3]">
              <p className="text-xs font-bold uppercase tracking-wider text-[#525B6E] mb-2">
                Recent Changes
              </p>
              <div className="space-y-1">
                {history.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between text-xs text-[#525B6E] bg-white/80 rounded-lg px-2.5 py-1.5 border border-[#EDE7DC]"
                  >
                    <span className="font-semibold text-[#1F2430] truncate">
                      {item.playerName}
                      {item.reason ? ` • ${item.reason}` : ''}
                    </span>
                    <span
                      className={`font-bold tabular-nums ${
                        item.delta >= 0 ? 'text-[#047857]' : 'text-[#BE123C]'
                      }`}
                    >
                      {item.delta > 0 ? `+${item.delta}` : item.delta}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
