import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  Download,
  MessageSquareQuote,
  Trash2,
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useLeaderboard } from '../context/LeaderboardContext';
import { getAllGames } from '../games/registry';
import { getLeaderboardConfig } from '../utils/leaderboardConfig';

interface HallOfFameModalProps {
  onOpenGameLeaderboard: (slug: string) => void;
}

function formatDate(iso: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
  return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function HallOfFameModal({ onOpenGameLeaderboard }: HallOfFameModalProps) {
  const {
    entries,
    hallOfFameOpen,
    setHallOfFameOpen,
    clearAllEntries,
    exportJson,
    importJson,
  } = useLeaderboard();

  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!hallOfFameOpen) {
      setConfirmClearAll(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHallOfFameOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hallOfFameOpen, setHallOfFameOpen]);

  const gameLookup = useMemo(() => {
    const map = new Map<string, { title: string; accentColor: string }>();
    getAllGames().forEach(({ definition }) => {
      map.set(definition.id, {
        title: definition.title,
        accentColor: definition.accentColor,
      });
    });
    return map;
  }, []);

  const stats = useMemo(() => {
    const byGame = new Map<string, number>();
    for (const e of entries) {
      byGame.set(e.gameId, (byGame.get(e.gameId) || 0) + 1);
    }
    let topGameId: string | null = null;
    let topGameCount = 0;
    for (const [gid, count] of byGame.entries()) {
      if (count > topGameCount) {
        topGameCount = count;
        topGameId = gid;
      }
    }
    return {
      totalSessions: entries.length,
      distinctGames: byGame.size,
      topGameTitle: topGameId ? gameLookup.get(topGameId)?.title || topGameId : '—',
      topGameCount,
      gameBreakdown: Array.from(byGame.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [entries, gameLookup]);

  const recentMemories = useMemo(() => {
    return [...entries]
      .sort((a, b) => {
        const cmp = b.date.localeCompare(a.date);
        return cmp !== 0 ? cmp : b.createdAt - a.createdAt;
      })
      .slice(0, 12);
  }, [entries]);

  if (!hallOfFameOpen) return null;

  const handleExport = () => {
    const json = exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `mightboard-leaderboards-${stamp}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMsg({ ok: true, text: `Exported ${entries.length} leaderboard entries!` });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = importJson(text, importMode);
      if (result.ok) {
        setStatusMsg({
          ok: true,
          text:
            importMode === 'merge'
              ? `Merged ${result.count} entries into your Hall of Fame!`
              : `Restored ${result.count} entries from backup!`,
        });
      } else {
        setStatusMsg({ ok: false, text: result.error || 'Could not import file.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const jumpToGame = (gameId: string) => {
    setHallOfFameOpen(false);
    onOpenGameLeaderboard(gameId);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#1F2430]/45 backdrop-blur-[2px]">
      <div
        className="fixed inset-0"
        onClick={() => setHallOfFameOpen(false)}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mightboard Hall of Fame"
        className="relative z-10 w-full sm:max-w-2xl bg-[#FAF7F2] rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[#E5DFD3] overflow-hidden max-h-[90vh] flex flex-col"
      >
        {/* Top Accent */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{
            background:
              'linear-gradient(90deg, #D97706 0%, #E11D48 50%, #2563EB 100%)',
          }}
        />

        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-white border-b border-[#E5DFD3] flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#1F2430] leading-tight truncate">
                Hall of Fame &amp; Game Night Memories
              </h2>
              <p className="text-xs text-[#525B6E] truncate">
                All-time history across all 33 Mightboard Games • Saved offline
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setHallOfFameOpen(false)}
            className="p-2 rounded-lg text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6] transition shrink-0"
            aria-label="Close Hall of Fame"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {/* Headline Stats */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="cardstock-card rounded-xl p-2.5 sm:p-3.5 text-center min-w-0">
              <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
                Games Logged
              </div>
              <div className="font-display text-xl sm:text-2xl font-extrabold text-[#1F2430] tabular-nums mt-0.5">
                {stats.totalSessions}
              </div>
            </div>
            <div className="cardstock-card rounded-xl p-2.5 sm:p-3.5 text-center min-w-0">
              <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
                Titles Played
              </div>
              <div className="font-display text-xl sm:text-2xl font-extrabold text-[#1D4ED8] tabular-nums mt-0.5">
                {stats.distinctGames} / 33
              </div>
            </div>
            <div className="cardstock-card rounded-xl p-2.5 sm:p-3.5 text-center min-w-0">
              <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
                Most Played
              </div>
              <div className="font-display text-sm sm:text-lg font-extrabold text-[#047857] mt-1 truncate">
                {stats.topGameTitle}
              </div>
            </div>
          </div>

          {/* Quick Jump to Active Game Leaderboards */}
          {stats.gameBreakdown.length > 0 && (
            <section>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2.5">
                Jump to a Game Leaderboard
              </h3>
              <div className="flex flex-wrap gap-2">
                {stats.gameBreakdown.map(([gid, count]) => {
                  const info = gameLookup.get(gid);
                  return (
                    <button
                      key={gid}
                      type="button"
                      onClick={() => jumpToGame(gid)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:border-[#1F2430] transition"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: info?.accentColor || '#2563EB' }}
                      />
                      {info?.title || gid}
                      <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-[#F5EFE6] text-[#525B6E] tabular-nums">
                        {count}
                      </span>
                      <ArrowUpRight className="w-3 h-3 text-[#525B6E]" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Recent Memories Feed */}
          <section>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2.5">
              Recent Game Night Memories
            </h3>

            {recentMemories.length === 0 ? (
              <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center">
                <p className="font-display text-lg font-bold text-[#1F2430] mb-1">
                  Your Hall of Fame Awaits!
                </p>
                <p className="text-xs sm:text-sm text-[#525B6E] max-w-md mx-auto leading-relaxed">
                  Open <strong>⋯ Tools → Leaderboard</strong> inside any game or tap{' '}
                  <strong>Log to Hall of Fame</strong> at the end of a round to save scores and game-night memories.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentMemories.map((entry) => {
                  const info = gameLookup.get(entry.gameId);
                  const cfg = getLeaderboardConfig(entry.gameId);
                  const metric = cfg.computeSessionMetric(entry);
                  return (
                    <div
                      key={entry.id}
                      className="cardstock-card rounded-xl p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: info?.accentColor || '#2563EB' }}
                          />
                          <span className="font-display font-bold text-base text-[#1F2430]">
                            {info?.title || entry.gameId}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-xs font-extrabold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] tabular-nums">
                            {metric.display}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => jumpToGame(entry.gameId)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
                        >
                          Leaderboard
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#525B6E] mb-2">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(entry.date)}
                        </span>
                        {entry.players.length > 0 && (
                          <span>• {entry.players.map((p) => p.name).join(', ')}</span>
                        )}
                      </div>

                      {entry.comment && (
                        <div className="rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] px-3 py-2 flex items-start gap-2">
                          <MessageSquareQuote className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
                          <p className="text-xs sm:text-sm text-[#1F2430] italic">
                            &ldquo;{entry.comment}&rdquo;
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Export / Import Backup (Progressive Disclosure) */}
          <details className="group cardstock-card rounded-2xl overflow-hidden">
            <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 text-sm font-bold text-[#1F2430] hover:bg-[#FAF7F2]/60 transition select-none">
              <span className="inline-flex items-center gap-2 min-w-0">
                <Download className="w-4 h-4 text-[#525B6E] shrink-0" />
                <span className="truncate">Backup &amp; Restore</span>
                <span className="text-[11px] font-semibold text-[#525B6E] shrink-0">
                  (.json)
                </span>
              </span>
              <ChevronDown className="w-4 h-4 text-[#525B6E] transition-transform group-open:rotate-180 shrink-0" />
            </summary>

            <div className="px-4 sm:px-5 pb-4 pt-2 border-t border-[#EDE7DC] space-y-3">
              <p className="text-xs text-[#525B6E]">
                Leaderboards are saved privately on this device. Export a JSON backup anytime or import one onto a new phone or tablet.
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExport}
                  disabled={entries.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D] disabled:opacity-45 disabled:cursor-not-allowed transition whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  Export Backup
                </button>

                <select
                  value={importMode}
                  onChange={(e) => setImportMode(e.target.value as 'merge' | 'replace')}
                  aria-label="Import backup mode"
                  className="px-2.5 py-2 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  <option value="merge">Merge</option>
                  <option value="replace">Replace</option>
                </select>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                  Import Backup
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </div>

              {entries.length > 0 && clearAllEntries && (
                <div className="pt-2.5 border-t border-[#EDE7DC] flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#525B6E]">
                    Reset local history
                  </span>
                  {!confirmClearAll ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#9F1239] bg-white border border-[#FECDD3] hover:bg-[#FFF1F2] transition whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      Clear All
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          clearAllEntries();
                          setConfirmClearAll(false);
                          setStatusMsg({ ok: true, text: 'Cleared all leaderboard history.' });
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-[#BE123C] hover:bg-[#9F1239] transition whitespace-nowrap"
                      >
                        Confirm Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(false)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-[#D3C9B8] text-[#1F2430] whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              )}

              {statusMsg && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs font-bold flex items-center gap-2 border ${
                    statusMsg.ok
                      ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                      : 'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3]'
                  }`}
                >
                  {statusMsg.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  {statusMsg.text}
                </div>
              )}
            </div>
          </details>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 bg-white border-t border-[#E5DFD3] flex justify-end">
          <button
            type="button"
            onClick={() => setHallOfFameOpen(false)}
            className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
