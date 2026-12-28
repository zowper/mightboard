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
  Sparkles,
} from 'lucide-react';
import { useLeaderboard } from '../context/LeaderboardContext';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { getAllGames } from '../games/registry';
import { getLeaderboardConfig } from '../utils/leaderboardConfig';
import { getGameTheme } from '../utils/gameThemes';
import {
  TabletopMarkerDivider,
  TrophyCrestIllustration,
} from './assets/TabletopIllustrations';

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
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useModalBehavior({
    open: hallOfFameOpen,
    onClose: () => setHallOfFameOpen(false),
    containerRef: dialogRef,
  });

  useEffect(() => {
    if (!hallOfFameOpen) {
      setConfirmClearAll(false);
    }
  }, [hallOfFameOpen]);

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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#221D1A]/50 backdrop-blur-[3px]">
      <div
        className="fixed inset-0"
        onClick={() => setHallOfFameOpen(false)}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Mightboard Hall of Fame"
        className="relative z-10 w-full sm:max-w-2xl bg-[#FBF6EC] paper-canvas rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#DFD2BC] overflow-hidden max-h-[90vh] flex flex-col animate-pop-in"
      >
        {/* Celebratory Trophy Ribbon Trim */}
        <div
          className="h-2 w-full shrink-0"
          style={{
            background:
              'linear-gradient(90deg, #D97706 0%, #E11D48 48%, #2563EB 100%)',
          }}
          aria-hidden="true"
        />

        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#FFFDF9] border-b-2 border-[#E5D9C5] flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#FEF3C7] border-2 border-[#F59E0B] text-[#B45309] flex items-center justify-center shrink-0 -rotate-2 shadow-[0_3px_0_rgba(180,83,9,0.2)]">
              <Award className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-2xl font-extrabold text-[#221D1A] leading-tight truncate">
                Hall of Fame &amp; Memories
              </h2>
              <p className="font-hand text-sm font-bold text-[#78350F] truncate">
                All-time legends across all {gameLookup.size} Mightboard Games • Saved offline
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setHallOfFameOpen(false)}
            className="p-2 rounded-xl text-[#5C5249] hover:text-[#221D1A] hover:bg-[#F5ECDC] transition shrink-0"
            aria-label="Close Hall of Fame"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {/* Headline Trophy Stats */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-2xl p-3 sm:p-4 text-center min-w-0 bg-[#FFFBEB] border-2 border-[#FCD34D] shadow-[0_3px_0_rgba(217,119,6,0.18)]">
              <div className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#92400E]">
                Games Logged
              </div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#78350F] tabular-nums mt-0.5">
                {stats.totalSessions}
              </div>
            </div>
            <div className="rounded-2xl p-3 sm:p-4 text-center min-w-0 bg-[#EFF6FF] border-2 border-[#93C5FD] shadow-[0_3px_0_rgba(29,78,216,0.16)]">
              <div className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#1E40AF]">
                Titles Played
              </div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1E3A8A] tabular-nums mt-0.5">
                {stats.distinctGames} / {gameLookup.size}
              </div>
            </div>
            <div className="rounded-2xl p-3 sm:p-4 text-center min-w-0 bg-[#ECFDF5] border-2 border-[#6EE7B7] shadow-[0_3px_0_rgba(4,120,87,0.16)]">
              <div className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                Most Played
              </div>
              <div className="font-display text-sm sm:text-lg font-extrabold text-[#064E3B] mt-1.5 truncate">
                {stats.topGameTitle}
              </div>
            </div>
          </div>

          {/* Quick Jump to Active Game Leaderboards */}
          {stats.gameBreakdown.length > 0 && (
            <section>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#78350F] mb-2.5">
                Jump to a Game Leaderboard
              </h3>
              <div className="flex flex-wrap gap-2">
                {stats.gameBreakdown.map(([gid, count]) => {
                  const info = gameLookup.get(gid);
                  const theme = getGameTheme(gid);
                  return (
                    <button
                      key={gid}
                      type="button"
                      onClick={() => jumpToGame(gid)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border-2 shadow-2xs hover:-translate-y-0.5 transition"
                      style={{
                        backgroundColor: theme.badgeBg,
                        color: theme.badgeText,
                        borderColor: theme.border,
                      }}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: theme.primary }}
                      />
                      <span>{info?.title || gid}</span>
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FFFDF9] text-[#221D1A] tabular-nums">
                        {count}
                      </span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Recent Memories Feed */}
          <section>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#78350F] mb-2.5">
              Recent Game Night Memories
            </h3>

            {recentMemories.length === 0 ? (
              <div className="cardstock-card rounded-3xl p-6 sm:p-8 text-center">
                <TrophyCrestIllustration
                  className="w-40 h-32 mx-auto mb-2.5"
                  title="Trophy crest illustration"
                />
                <p className="font-display text-xl font-extrabold text-[#221D1A] mb-1">
                  Your Trophy Shelf Awaits!
                </p>
                <p className="text-xs sm:text-sm text-[#5C5249] max-w-md mx-auto leading-relaxed">
                  Open <strong>Hall of Fame</strong> inside any game or tap{' '}
                  <strong>Log to Hall of Fame</strong> after a match to save scores, winners, and favorite table quotes.
                </p>
                <div className="flex justify-center mt-3.5">
                  <TabletopMarkerDivider className="w-48 h-5" accentColor="#D97706" />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {recentMemories.map((entry) => {
                  const info = gameLookup.get(entry.gameId);
                  const theme = getGameTheme(entry.gameId);
                  const cfg = getLeaderboardConfig(entry.gameId);
                  const metric = cfg.computeSessionMetric(entry);
                  return (
                    <div
                      key={entry.id}
                      className="rounded-2xl p-4 border-2 shadow-[0_3px_0_rgba(34,29,26,0.08)]"
                      style={{
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                        borderLeftWidth: '6px',
                        borderLeftColor: theme.primary,
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Sparkles className="w-3.5 h-3.5" style={{ color: theme.primary }} />
                          <span
                            className="font-display font-extrabold text-base"
                            style={{ color: theme.ink }}
                          >
                            {info?.title || entry.gameId}
                          </span>
                          <span
                            className="px-2.5 py-0.5 rounded-full text-xs font-extrabold border tabular-nums"
                            style={{
                              backgroundColor: theme.badgeBg,
                              color: theme.badgeText,
                              borderColor: theme.border,
                            }}
                          >
                            {metric.display}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => jumpToGame(entry.gameId)}
                          className="inline-flex items-center gap-1 text-xs font-extrabold hover:underline"
                          style={{ color: theme.primary }}
                        >
                          Leaderboard
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#5C5249] mb-2">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(entry.date)}
                        </span>
                        {entry.players.length > 0 && (
                          <span>• {entry.players.map((p) => p.name).join(', ')}</span>
                        )}
                      </div>

                      {entry.comment && (
                        <div className="rounded-xl sticky-note px-3.5 py-2.5 flex items-start gap-2">
                          <MessageSquareQuote className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                          <p className="font-hand text-base font-bold text-[#292014] leading-snug">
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
            <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 text-sm font-extrabold text-[#221D1A] hover:bg-[#FBF6EC] transition select-none">
              <span className="inline-flex items-center gap-2 min-w-0">
                <Download className="w-4 h-4 text-[#B45309] shrink-0" />
                <span className="truncate">Backup &amp; Restore</span>
                <span className="text-[11px] font-bold text-[#5C5249] shrink-0">
                  (.json)
                </span>
              </span>
              <ChevronDown className="w-4 h-4 text-[#5C5249] transition-transform group-open:rotate-180 shrink-0" />
            </summary>

            <div className="px-4 sm:px-5 pb-4 pt-2.5 border-t border-[#EDE2CF] space-y-3">
              <p className="text-xs text-[#5C5249]">
                Leaderboards are saved privately on this device. Export a JSON backup anytime or import one onto a new phone or tablet.
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExport}
                  disabled={entries.length === 0}
                  className="btn-tactile inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold text-white bg-[#B45309] hover:bg-[#92400E] disabled:opacity-45 disabled:cursor-not-allowed transition whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  Export Backup
                </button>

                <select
                  value={importMode}
                  onChange={(e) => setImportMode(e.target.value as 'merge' | 'replace')}
                  aria-label="Import backup mode"
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-[#FFFDF9] text-[#221D1A] border-2 border-[#CEBFA7] focus:outline-none focus:ring-2 focus:ring-[#B45309]"
                >
                  <option value="merge">Merge</option>
                  <option value="replace">Replace</option>
                </select>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold text-[#1E3A8A] bg-[#EFF6FF] border-2 border-[#93C5FD] hover:bg-[#DBEAFE] transition whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" />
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
                <div className="pt-2.5 border-t border-[#EDE2CF] flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#5C5249]">
                    Reset local history
                  </span>
                  {!confirmClearAll ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold text-[#9F1239] bg-[#FFF1F2] border-2 border-[#FDA4AF] hover:bg-[#FFE4E6] transition whitespace-nowrap"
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
                        className="px-3 py-1.5 rounded-xl text-xs font-extrabold text-white bg-[#BE123C] hover:bg-[#9F1239] transition whitespace-nowrap"
                      >
                        Confirm Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(false)}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#FFFDF9] border-2 border-[#CEBFA7] text-[#221D1A] whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              )}

              {statusMsg && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs font-extrabold flex items-center gap-2 border-2 ${
                    statusMsg.ok
                      ? 'bg-[#ECFDF5] text-[#065F46] border-[#6EE7B7]'
                      : 'bg-[#FFF1F2] text-[#9F1239] border-[#FDA4AF]'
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
        <div className="px-4 sm:px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3 bg-[#FFFDF9] border-t-2 border-[#E5D9C5] flex justify-end">
          <button
            type="button"
            onClick={() => setHallOfFameOpen(false)}
            className="btn-tactile px-6 py-2 rounded-xl text-sm font-extrabold text-white bg-[#B45309] hover:bg-[#92400E] transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
