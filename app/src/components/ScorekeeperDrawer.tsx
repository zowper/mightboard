import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  Crown,
  History,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import { useParty } from '../context/PartyContext';
import { MARKER_COLORS, getMarkerColor } from '../utils/colors';

const MAX_PLAYERS = 12;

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

  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);
  const [quickAddName, setQuickAddName] = useState('');
  const [customIncrements, setCustomIncrements] = useState<Record<string, string>>({});
  const [confirmReset, setConfirmReset] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    if (!scorekeeperOpen) {
      setConfirmReset(false);
      setExpandedPlayerId(null);
      setHistoryOpen(false);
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
  const remainingSlots = Math.max(0, MAX_PLAYERS - players.length);
  const atCapacity = remainingSlots === 0;

  const activeTeams = teams.map((team) => {
    const members = players.filter((p) => p.teamId === team.id);
    const total = members.reduce((sum, m) => sum + m.score, 0);
    return { ...team, members, total };
  });
  const maxTeamScore = activeTeams.reduce((max, t) => Math.max(max, t.total), 0);

  const teamNameById = new Map(teams.map((t) => [t.id, t.name]));

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (atCapacity) return;
    const raw = quickAddName.trim();
    if (!raw) {
      addPlayer();
      return;
    }
    const parsed = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, remainingSlots);
    if (parsed.length === 0) return;
    parsed.forEach((name) => addPlayer(name.slice(0, 24)));
    setQuickAddName('');
  };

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
        className="relative z-10 w-full max-w-lg bg-[#FAF7F2] h-full shadow-2xl border-l border-[#E5DFD3] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 bg-white border-b border-[#E5DFD3]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] flex items-center justify-center shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-display text-lg font-bold text-[#1F2430] leading-tight truncate">
                Scorekeeper
              </h2>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold tabular-nums bg-[#F5EFE6] text-[#1F2430] border border-[#E5DFD3] shrink-0">
                {players.length}/{MAX_PLAYERS}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setScorekeeperOpen(false)}
            className="p-2 rounded-lg text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6] transition shrink-0"
            aria-label="Close scorekeeper"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#F5EFE6]/70 border-b border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2">
          {/* Players / Teams Segmented Toggle */}
          <div className="inline-flex rounded-xl bg-white border border-[#D3C9B8] p-0.5 shrink-0">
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
                  Confirm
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

        {/* Sleek 1-Row Quick-Add Player Input */}
        <form
          onSubmit={handleQuickAdd}
          className="px-4 sm:px-5 py-2.5 bg-white border-b border-[#E5DFD3] flex items-center gap-2"
        >
          <input
            type="text"
            value={quickAddName}
            onChange={(e) => setQuickAddName(e.target.value)}
            disabled={atCapacity}
            placeholder={atCapacity ? 'Max 12 players' : 'Add player…'}
            aria-label="Add player name"
            className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-semibold placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB] disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={atCapacity}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white disabled:opacity-45 disabled:cursor-not-allowed transition shrink-0"
            title="Add player"
            aria-label="Add player"
          >
            <Plus className="w-4 h-4" />
          </button>
        </form>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3.5 space-y-3">
          {/* Team Standings Summary when Team Mode is ON */}
          {teamMode && (
            <div className="grid grid-cols-2 gap-2">
              {activeTeams.map((team) => {
                const color = getMarkerColor(team.colorId);
                const isTeamLeader = maxTeamScore > 0 && team.total === maxTeamScore;
                return (
                  <div
                    key={team.id}
                    className="cardstock-card rounded-xl p-2.5 border-t-4 min-w-0"
                    style={{ borderTopColor: color.hex }}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <input
                        type="text"
                        value={team.name}
                        onChange={(e) => updateTeamName(team.id, e.target.value)}
                        onBlur={(e) => {
                          if (!e.target.value.trim()) {
                            updateTeamName(
                              team.id,
                              `Team ${team.id.slice(-1).toUpperCase()}`
                            );
                          }
                        }}
                        aria-label="Team name"
                        className="w-full min-w-0 text-xs font-bold text-[#1F2430] bg-white border border-transparent hover:border-[#D3C9B8] focus:border-[#2563EB] rounded px-1.5 py-0.5 focus:outline-none"
                      />
                      {isTeamLeader && (
                        <Crown className="w-3.5 h-3.5 text-[#D97706] shrink-0 fill-[#FDE68A]" />
                      )}
                    </div>
                    <div className="flex items-baseline justify-between px-1.5">
                      <span className="text-xl font-display font-extrabold tabular-nums text-[#1F2430]">
                        {team.total}
                      </span>
                      <span className="text-[11px] font-medium text-[#525B6E]">
                        {team.members.length}p
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Compact Player Rows with In-Place Progressive Disclosure */}
          <div className="space-y-2">
            {players.map((player, playerIdx) => {
              const color = getMarkerColor(player.colorId);
              const isLeader = hasLeader && player.score === maxScore;
              const isExpanded = expandedPlayerId === player.id;
              const currentTeamName =
                teamNameById.get(player.teamId || 'team-a') || 'Team Cobalt';

              return (
                <div
                  key={player.id}
                  className="cardstock-card rounded-2xl px-3 py-2.5 transition-all"
                  style={{
                    borderLeftWidth: '4px',
                    borderLeftColor: color.hex,
                  }}
                >
                  {/* Default Scan Layer: Dot, Name, Chevron, Score, -1 / +1 / +2 */}
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPlayerId(isExpanded ? null : player.id)
                      }
                      className="flex-1 min-w-0 flex items-center gap-2 text-left py-0.5 rounded-lg hover:bg-[#FAF7F2] transition group"
                      aria-expanded={isExpanded}
                      aria-label={`Edit options for ${player.name}`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 ring-2 ring-white shadow-2xs"
                        style={{ backgroundColor: color.hex }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-sm font-bold text-[#1F2430] truncate">
                            {player.name}
                          </span>
                          {isLeader && (
                            <Crown
                              className="w-3.5 h-3.5 shrink-0 fill-[#F59E0B] text-[#B45309]"
                              aria-label="Current leader"
                            />
                          )}
                        </div>
                        {teamMode && (
                          <div className="text-[11px] font-medium text-[#525B6E] truncate leading-tight">
                            {currentTeamName}
                          </div>
                        )}
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-[#6B7280] group-hover:text-[#1F2430] shrink-0 transition-transform ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {/* Big Tabular Score */}
                    <span className="font-display text-xl sm:text-2xl font-extrabold tabular-nums text-[#1F2430] min-w-[28px] text-right shrink-0">
                      {player.score}
                    </span>

                    {/* Clean -1 / +1 / +2 Controls */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => awardPoints(player.id, -1)}
                        className="px-2 py-1.5 rounded-lg text-xs font-bold bg-white border border-[#D3C9B8] text-[#9F1239] hover:bg-[#FFF1F2] transition tabular-nums"
                        aria-label={`Subtract 1 from ${player.name}`}
                      >
                        −1
                      </button>
                      <button
                        type="button"
                        onClick={() => awardPoints(player.id, 1)}
                        className="px-2 py-1.5 rounded-lg text-xs font-bold border transition tabular-nums"
                        style={{
                          backgroundColor: color.softBg,
                          color: color.softText,
                          borderColor: color.borderHex,
                        }}
                        aria-label={`Add 1 to ${player.name}`}
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() => awardPoints(player.id, 2)}
                        className="px-2 py-1.5 rounded-lg text-xs font-bold border transition tabular-nums"
                        style={{
                          backgroundColor: color.softBg,
                          color: color.softText,
                          borderColor: color.borderHex,
                        }}
                        aria-label={`Add 2 to ${player.name}`}
                      >
                        +2
                      </button>
                    </div>
                  </div>

                  {/* Expanded Progressive Disclosure Panel */}
                  {isExpanded && (
                    <div className="mt-2.5 pt-3 border-t border-[#EDE7DC] space-y-3">
                      {/* Inline Name Edit + Team Switcher */}
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={player.name}
                          maxLength={24}
                          onChange={(e) =>
                            updatePlayer(player.id, { name: e.target.value })
                          }
                          onBlur={(e) => {
                            if (!e.target.value.trim()) {
                              updatePlayer(player.id, {
                                name: `Player ${playerIdx + 1}`,
                              });
                            }
                          }}
                          aria-label={`Edit name for ${player.name}`}
                          className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg bg-white text-[#1F2430] border border-[#D3C9B8] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB]"
                        />

                        {teamMode && (
                          <select
                            value={player.teamId || 'team-a'}
                            onChange={(e) =>
                              updatePlayer(player.id, { teamId: e.target.value })
                            }
                            aria-label={`Team for ${player.name}`}
                            className="px-2.5 py-1.5 rounded-lg bg-white text-[#1F2430] border border-[#D3C9B8] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                          >
                            {teams.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      {/* Marker Color Swatches */}
                      <div className="grid grid-cols-6 gap-1.5">
                        {MARKER_COLORS.map((swatch) => {
                          const selected = swatch.id === player.colorId;
                          return (
                            <button
                              key={swatch.id}
                              type="button"
                              onClick={() =>
                                updatePlayer(player.id, { colorId: swatch.id })
                              }
                              className={`h-7 rounded-lg border-2 transition flex items-center justify-center text-white ${
                                selected
                                  ? 'border-[#1F2430] scale-105 shadow-xs'
                                  : 'border-white hover:scale-105'
                              }`}
                              style={{ backgroundColor: swatch.buttonBg }}
                              title={swatch.name}
                              aria-label={`Set marker color to ${swatch.name}`}
                            >
                              {selected && (
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Custom +/- Score Input & Remove Player */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            placeholder="± points"
                            value={customIncrements[player.id] ?? ''}
                            onChange={(e) =>
                              setCustomIncrements((prev) => ({
                                ...prev,
                                [player.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleCustomSubmit(player.id);
                              }
                            }}
                            aria-label={`Custom points for ${player.name}`}
                            className="w-24 px-2.5 py-1.5 rounded-lg bg-white text-[#1F2430] border border-[#D3C9B8] text-xs font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                          />
                          <button
                            type="button"
                            onClick={() => handleCustomSubmit(player.id)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#1F2430] text-white hover:bg-[#11151D] transition"
                          >
                            Apply
                          </button>
                        </div>

                        {players.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setExpandedPlayerId(null);
                              removePlayer(player.id);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#9F1239] bg-[#FFF1F2] border border-[#FECDD3] hover:bg-[#FFE4E6] transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Collapsed Recent History Disclosure */}
          <div className="pt-2 border-t border-[#E5DFD3]">
            <button
              type="button"
              onClick={() => setHistoryOpen((prev) => !prev)}
              disabled={history.length === 0}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-[#E5DFD3] text-xs font-bold text-[#1F2430] hover:bg-[#F5EFE6] disabled:opacity-50 disabled:cursor-not-allowed transition"
              aria-expanded={historyOpen}
            >
              <span className="inline-flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-[#525B6E]" />
                History ({history.length})
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#525B6E] transition-transform ${
                  historyOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {historyOpen && history.length > 0 && (
              <div className="mt-2 space-y-1">
                {history.slice(0, 8).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 text-xs text-[#525B6E] bg-white rounded-lg px-2.5 py-1.5 border border-[#EDE7DC]"
                  >
                    <span className="font-semibold text-[#1F2430] truncate">
                      {item.playerName}
                      {item.reason ? ` • ${item.reason}` : ''}
                    </span>
                    <span
                      className={`font-bold tabular-nums shrink-0 ${
                        item.delta >= 0 ? 'text-[#047857]' : 'text-[#BE123C]'
                      }`}
                    >
                      {item.delta > 0 ? `+${item.delta}` : item.delta}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
