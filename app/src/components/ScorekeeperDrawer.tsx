import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Crown,
  History,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import { usePartyRoster } from '../context/PartyContext';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { MARKER_COLORS, getMarkerColor } from '../utils/colors';

const MAX_PLAYERS = 12;

export function ScorekeeperDrawer() {
  const {
    players,
    teams,
    teamMode,
    isGuestControlled,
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
  } = usePartyRoster();

  const drawerRef = useRef<HTMLElement | null>(null);
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);
  const [quickAddName, setQuickAddName] = useState('');
  const [customIncrements, setCustomIncrements] = useState<Record<string, string>>({});
  const [confirmReset, setConfirmReset] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  useModalBehavior({
    open: scorekeeperOpen,
    onClose: () => setScorekeeperOpen(false),
    containerRef: drawerRef,
  });

  useEffect(() => {
    if (!scorekeeperOpen) {
      setConfirmReset(false);
      setExpandedPlayerId(null);
      setHistoryOpen(false);
    }
  }, [scorekeeperOpen]);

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
    <div className="fixed inset-0 z-50 flex justify-end bg-[#221D1A]/40 backdrop-blur-[3px]">
      <div
        className="fixed inset-0"
        onClick={() => setScorekeeperOpen(false)}
        aria-hidden="true"
      />
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Universal Scoreboard"
        className="relative z-10 w-full max-w-lg bg-[#FBF6EC] paper-canvas h-full shadow-2xl border-l-2 border-[#DFD2BC] flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]"
      >
        {/* Dry-erase rainbow header trim */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{
            background:
              'linear-gradient(90deg, #D97706 0%, #E11D48 35%, #2563EB 70%, #059669 100%)',
          }}
          aria-hidden="true"
        />

        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 bg-[#FFFDF9] border-b-2 border-[#E5D9C5]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#FEF3C7] text-[#B45309] border-2 border-[#F59E0B] flex items-center justify-center shrink-0 -rotate-2 shadow-2xs">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#221D1A] leading-tight truncate">
                  Scoreboard
                </h2>
                <span className="px-2 py-0.5 rounded-full text-xs font-extrabold tabular-nums bg-[#FEF3C7] text-[#78350F] border border-[#FCD34D] shrink-0">
                  {players.length}/{MAX_PLAYERS}
                </span>
              </div>
              <p className="font-hand text-xs sm:text-sm font-bold text-[#6E5C49] truncate">
                {isGuestControlled
                  ? 'Viewing live scores shared by the Host'
                  : 'Tap a player name to pick marker colors & custom points'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setScorekeeperOpen(false)}
            className="p-2 rounded-xl text-[#5C5249] hover:text-[#221D1A] hover:bg-[#F5ECDC] transition shrink-0"
            aria-label="Close scoreboard"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Guest Read-Only Lock Banner */}
        {isGuestControlled && (
          <div className="px-4 sm:px-5 py-2.5 bg-[#F5ECDC] border-b border-[#DFD2BC] flex items-center justify-between gap-2 text-xs font-extrabold text-[#5C5249]">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#5C5249] shrink-0" />
              <span>Controlled by Host</span>
            </span>
            <span className="text-[11px] font-semibold">Read-only on Guest phones</span>
          </div>
        )}

        {/* Action Toolbar */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#F5ECDC]/80 border-b border-[#E5D9C5] flex flex-wrap items-center justify-between gap-2">
          {/* Players / Teams Segmented Toggle */}
          <div className="inline-flex rounded-xl bg-[#FFFDF9] border-2 border-[#DFD2BC] p-0.5 shrink-0">
            <button
              type="button"
              disabled={isGuestControlled}
              onClick={() => setTeamMode(false)}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition disabled:opacity-55 disabled:cursor-not-allowed ${
                !teamMode
                  ? 'bg-[#B45309] text-white shadow-2xs'
                  : 'text-[#5C5249] hover:text-[#221D1A]'
              }`}
            >
              Players
            </button>
            <button
              type="button"
              disabled={isGuestControlled}
              onClick={() => setTeamMode(true)}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-extrabold transition disabled:opacity-55 disabled:cursor-not-allowed ${
                teamMode
                  ? 'bg-[#B45309] text-white shadow-2xs'
                  : 'text-[#5C5249] hover:text-[#221D1A]'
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
              disabled={isGuestControlled || history.length === 0}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#FFFDF9] border-2 border-[#DFD2BC] text-[#221D1A] hover:bg-[#F5ECDC] disabled:opacity-45 disabled:cursor-not-allowed transition"
              title="Undo last score change"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Undo
            </button>

            {!confirmReset ? (
              <button
                type="button"
                disabled={isGuestControlled}
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#FFF1F2] border-2 border-[#FDA4AF] text-[#9F1239] hover:bg-[#FFE4E6] disabled:opacity-45 disabled:cursor-not-allowed transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Zero All
              </button>
            ) : (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={isGuestControlled}
                  onClick={() => {
                    resetScores();
                    setConfirmReset(false);
                  }}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-extrabold bg-[#BE123C] text-white hover:bg-[#9F1239] disabled:opacity-45 disabled:cursor-not-allowed transition"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-1.5 rounded-xl text-xs font-bold bg-[#FFFDF9] border-2 border-[#DFD2BC] text-[#221D1A]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Sleek 1-Row Quick-Add Player Input (Light Warm Ivory — Never Black!) */}
        <form
          onSubmit={handleQuickAdd}
          className="px-4 sm:px-5 py-3 bg-[#FFFDF9] border-b-2 border-[#E5D9C5] flex items-center gap-2"
        >
          <input
            type="text"
            value={quickAddName}
            onChange={(e) => setQuickAddName(e.target.value)}
            disabled={isGuestControlled || atCapacity}
            placeholder={
              isGuestControlled
                ? 'Roster managed by Host'
                : atCapacity
                  ? 'Max 12 players reached'
                  : 'Add player (or comma-separated names)...'
            }
            aria-label="Add player name"
            className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-[#FFFDF9] text-[#221D1A] border-2 border-[#CEBFA7] text-sm font-semibold placeholder:text-[#786C61] focus:outline-none focus:ring-2 focus:ring-[#B45309] focus:border-[#B45309] disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isGuestControlled || atCapacity}
            className="btn-tactile inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white border-2 border-[#065F46] disabled:opacity-45 disabled:cursor-not-allowed transition shrink-0"
            title="Add player"
            aria-label="Add player"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
          </button>
        </form>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3.5">
          {/* Team Standings Summary when Team Mode is ON */}
          {teamMode && (
            <div className="grid grid-cols-2 gap-2.5">
              {activeTeams.map((team) => {
                const color = getMarkerColor(team.colorId);
                const isTeamLeader = maxTeamScore > 0 && team.total === maxTeamScore;
                return (
                  <div
                    key={team.id}
                    className="cardstock-card rounded-2xl p-3 border-t-4 min-w-0"
                    style={{ borderTopColor: color.hex }}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <input
                        type="text"
                        value={team.name}
                        disabled={isGuestControlled}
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
                        className="w-full min-w-0 text-xs font-extrabold text-[#221D1A] bg-[#FFFDF9] border border-transparent hover:border-[#CEBFA7] focus:border-[#B45309] rounded-lg px-1.5 py-0.5 focus:outline-none disabled:opacity-80 disabled:cursor-not-allowed"
                      />
                      {isTeamLeader && (
                        <Crown className="w-4 h-4 text-[#B45309] shrink-0 fill-[#FCD34D]" />
                      )}
                    </div>
                    <div className="flex items-baseline justify-between px-1.5">
                      <span className="text-2xl font-display font-extrabold tabular-nums text-[#221D1A]">
                        {team.total}
                      </span>
                      <span className="text-[11px] font-bold text-[#5C5249]">
                        {team.members.length}p
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Compact Player Rows with Dry-Erase Marker Flair */}
          <div className="space-y-2.5">
            {players.map((player, playerIdx) => {
              const color = getMarkerColor(player.colorId);
              const isLeader = hasLeader && player.score === maxScore;
              const isExpanded = expandedPlayerId === player.id;
              const currentTeamName =
                teamNameById.get(player.teamId || 'team-a') || 'Team Cobalt';

              return (
                <div
                  key={player.id}
                  className={`rounded-2xl px-3.5 py-2.5 border-2 shadow-[0_3px_0_rgba(34,29,26,0.08)] transition-all ${
                    isLeader
                      ? 'bg-[#FFFDF5] border-[#F59E0B]'
                      : 'bg-[#FFFDF9] border-[#E5D9C5]'
                  }`}
                  style={{
                    borderLeftWidth: '6px',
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
                      className="flex-1 min-w-0 flex items-center gap-2 text-left py-0.5 rounded-xl hover:bg-[#FBF6EC] transition group"
                      aria-expanded={isExpanded}
                      aria-label={`Edit options for ${player.name}`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 ring-2 ring-white shadow-2xs"
                        style={{ backgroundColor: color.hex }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-sm font-extrabold text-[#221D1A] truncate">
                            {player.name}
                          </span>
                          {isLeader && (
                            <Crown
                              className="w-4 h-4 shrink-0 fill-[#FCD34D] text-[#B45309]"
                              aria-label="Current leader"
                            />
                          )}
                        </div>
                        {teamMode && (
                          <div className="text-[11px] font-semibold text-[#5C5249] truncate leading-tight">
                            {currentTeamName}
                          </div>
                        )}
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-[#786C61] group-hover:text-[#221D1A] shrink-0 transition-transform ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {/* Big Tabular Score */}
                    <span className="font-display text-2xl font-extrabold tabular-nums text-[#221D1A] min-w-[30px] text-right shrink-0">
                      {player.score}
                    </span>

                    {/* Clean -1 / +1 / +2 Tactile Controls */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={isGuestControlled}
                        onClick={() => awardPoints(player.id, -1)}
                        className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] px-2 py-1.5 rounded-xl text-xs font-extrabold bg-[#FFFDF9] border-2 border-[#FDA4AF] text-[#9F1239] hover:bg-[#FFF1F2] disabled:opacity-45 disabled:cursor-not-allowed transition tabular-nums"
                        aria-label={`Subtract 1 from ${player.name}`}
                      >
                        −1
                      </button>
                      <button
                        type="button"
                        disabled={isGuestControlled}
                        onClick={() => awardPoints(player.id, 1)}
                        className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-extrabold border-2 disabled:opacity-45 disabled:cursor-not-allowed transition tabular-nums hover:brightness-95"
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
                        disabled={isGuestControlled}
                        onClick={() => awardPoints(player.id, 2)}
                        className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-extrabold border-2 disabled:opacity-45 disabled:cursor-not-allowed transition tabular-nums hover:brightness-105"
                        style={{
                          backgroundColor: color.buttonBg,
                          color: '#FFFFFF',
                          borderColor: color.buttonBg,
                        }}
                        aria-label={`Add 2 to ${player.name}`}
                      >
                        +2
                      </button>
                    </div>
                  </div>

                  {/* Expanded Progressive Disclosure Panel */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-[#EDE2CF] space-y-3">
                      {/* Inline Name Edit + Team Switcher */}
                      <div className="flex flex-wrap items-center gap-2">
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
                              updatePlayer(player.id, {
                                name: `Player ${playerIdx + 1}`,
                              });
                            }
                          }}
                          aria-label={`Edit name for ${player.name}`}
                          className="flex-1 min-w-[140px] px-3 py-1.5 rounded-xl bg-[#FFFDF9] text-[#221D1A] border-2 border-[#CEBFA7] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#B45309] focus:border-[#B45309] disabled:opacity-60"
                        />

                        {teamMode && (
                          <select
                            value={player.teamId || 'team-a'}
                            disabled={isGuestControlled}
                            onChange={(e) =>
                              updatePlayer(player.id, { teamId: e.target.value })
                            }
                            aria-label={`Team for ${player.name}`}
                            className="px-2.5 py-1.5 rounded-xl bg-[#FFFDF9] text-[#221D1A] border-2 border-[#CEBFA7] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#B45309] disabled:opacity-60"
                          >
                            {teams.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      {/* Dry-Erase Marker Color Swatches */}
                      <div className="grid grid-cols-6 gap-1.5">
                        {MARKER_COLORS.map((swatch) => {
                          const selected = swatch.id === player.colorId;
                          return (
                            <button
                              key={swatch.id}
                              type="button"
                              disabled={isGuestControlled}
                              onClick={() =>
                                updatePlayer(player.id, { colorId: swatch.id })
                              }
                              className={`h-8 rounded-full border-2 transition flex items-center justify-center text-white disabled:opacity-55 disabled:cursor-not-allowed ${
                                selected
                                  ? 'border-[#221D1A] ring-2 ring-[#221D1A]/20 scale-105 shadow-xs'
                                  : 'border-white hover:scale-105 shadow-2xs'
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
                            disabled={isGuestControlled}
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
                            className="w-24 px-2.5 py-1.5 rounded-xl bg-[#FFFDF9] text-[#221D1A] border-2 border-[#CEBFA7] text-xs font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#B45309] disabled:opacity-60"
                          />
                          <button
                            type="button"
                            disabled={isGuestControlled}
                            onClick={() => handleCustomSubmit(player.id)}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-45 disabled:cursor-not-allowed transition"
                          >
                            Apply
                          </button>
                        </div>

                        {players.length > 1 && (
                          <button
                            type="button"
                            disabled={isGuestControlled}
                            onClick={() => {
                              setExpandedPlayerId(null);
                              removePlayer(player.id);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold text-[#9F1239] bg-[#FFF1F2] border-2 border-[#FDA4AF] hover:bg-[#FFE4E6] disabled:opacity-45 disabled:cursor-not-allowed transition"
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

          {/* Collapsed Recent History Disclosure (Ruled Scorepad Paper) */}
          <div className="pt-2 border-t-2 border-dashed border-[#E5D9C5]">
            <button
              type="button"
              onClick={() => setHistoryOpen((prev) => !prev)}
              disabled={history.length === 0}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#FFFDF9] border-2 border-[#E5D9C5] text-xs font-extrabold text-[#221D1A] hover:bg-[#F5ECDC] disabled:opacity-50 disabled:cursor-not-allowed transition"
              aria-expanded={historyOpen}
            >
              <span className="inline-flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-[#B45309]" />
                Scorepad Log ({history.length})
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#5C5249] transition-transform ${
                  historyOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {historyOpen && history.length > 0 && (
              <div className="mt-2 rounded-2xl border-2 border-[#E5D9C5] scorepad-paper p-2.5 space-y-1.5">
                {history.slice(0, 8).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 text-xs text-[#5C5249] px-2 py-1 rounded-lg bg-[#FFFDF9]/80"
                  >
                    <span className="font-bold text-[#221D1A] truncate">
                      {item.playerName}
                      {item.reason ? ` • ${item.reason}` : ''}
                    </span>
                    <span
                      className={`font-extrabold tabular-nums shrink-0 ${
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
